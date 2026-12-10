#!/usr/bin/env node
/**
 * Snyk's wiring, read off the workflow files (owner 2026-11-15): Snyk runs once a
 * week on main and once per release, before the npm workflow packs and publishes,
 * and never on a pull request or a push.
 *
 * Pinned: snyk.yml's trigger block (a dispatch with no input, followed directly by
 * the call, so a dispatch on a branch cannot name a commit), the scan step exactly
 * (no `|| true`), the caller's secrets block (SNYK_TOKEN by name, never
 * `secrets: inherit`), and that publish needs snyk. The guard step is RUN under
 * bash the way the runner runs it. Then each planted fault must be reported, so
 * the checks can say no.
 *
 * The SNYK_DISABLED switch (owner 2026-12-10, SNYK_TOKEN expired): the job
 * conditions are EVALUATED for every state of the repository variable, as the
 * runner evaluates them: with 'true' Snyk is skipped and says so, publish proceeds
 * on that skip alone, a failed Snyk still blocks, and the release page names the
 * switch; with it unset, or any other value, everything is as before.
 *
 *   node scripts/snyk-workflow.test.mjs
 */

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createChecker } from './check-harness.mjs';
import { exitOrHang, resolveTool, runTool } from './tools.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const WF = join(ROOT, '.github', 'workflows');
const { check, failures, passed } = createChecker();

const TRIGGERS = '\non:\n  schedule:\n    - cron: "17 5 * * 1" # Mondays 05:17 UTC\n  workflow_dispatch:\n  workflow_call:\n    inputs:\n      ref:\n';
const SCAN = '\n      - name: Snyk test\n        env:\n          SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}\n        run: |\n          mkdir -p sarif\n          ./snyk test --severity-threshold=high --sarif-file-output=sarif/snyk.sarif\n' +
    "      - name: Upload SARIF to code scanning\n        # A called run scans another commit than the caller's github.sha; its findings are\n        # uploaded only when they belong to the commit code scanning files them under.\n" +
    "        if: always() && hashFiles('sarif/snyk.sarif') != '' && (inputs.ref == '' || inputs.ref == github.sha)\n";
const CHECKOUT = '\n        with:\n          ref: ${{ inputs.ref || github.sha }}\n          persist-credentials: false\n';
const PUBLISH_IF = "\n  publish:\n    needs: [snyk, mutation, server-e2e-api]\n    # After a passed scan and a passed mutation run, or a branch dry run with\n    # neither; never past a failed or cancelled one, and never a real publish\n    # without both - but for a scan skipped by the SNYK_DISABLED switch.\n    if: ${{ !cancelled() && (needs.snyk.result == 'success' || (needs.snyk.result == 'skipped' && ((github.event_name == 'workflow_dispatch' && inputs.dry_run) || vars.SNYK_DISABLED == 'true'))) && (needs.mutation.result == 'success' || (needs.mutation.result == 'skipped' && github.event_name == 'workflow_dispatch' && inputs.dry_run)) && (needs.server-e2e-api.result == 'success' || (github.event_name == 'workflow_dispatch' && inputs.dry_run)) }}\n";
const SECRETS = '\n    secrets:\n      SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}\n';
const CALLER = '\n  snyk:\n    name: Snyk (dependencies)\n    if: startsWith(github.ref, \'refs/tags/v\') && vars.SNYK_DISABLED != \'true\'\n    permissions:\n      contents: read\n      security-events: write\n    uses: ./.github/workflows/snyk.yml\n    with:\n      ref: ${{ github.sha }}\n' + SECRETS.slice(1);

const SHA40 = '0123456789abcdef0123456789abcdef01234567';
/** What the guard must answer: a wrong ref is exit 2, never a skip. */
const GUARD_CASES = [
    ['', 'refs/heads/feature', 2],
    ['', 'refs/pull/1/merge', 2],
    ['', 'refs/tags/v1.2.3', 2],
    ['', 'refs/heads/main', 0],
    [SHA40, 'refs/heads/feature', 0],
    ['v1.2.3', 'refs/heads/main', 2],
    [SHA40.toUpperCase(), 'refs/heads/main', 2],
    [SHA40.slice(1), 'refs/heads/main', 2],
];

/** The guard step's run block, dedented, as the runner hands it to bash. */
function guardOf(snyk) {
    const m = /\n {6}- name: The run scans main or a release's commit\n(?: {8}.*\n)*? {8}run: \|\n((?: {10}.*\n)+)/u.exec(snyk);
    return (m?.[1] ?? '').replace(/^ {10}/gmu, '');
}

function runGuard(script, ref, gitRef) {
    try {
        runTool(resolveTool('bash'), ['--noprofile', '--norc', '-eo', 'pipefail', '-c', script], { env: { PATH: process.env.PATH ?? '', REF_IN: ref, GITHUB_REF: gitRef }, stdio: 'ignore' });
        return 0;
    } catch (error) {
        return exitOrHang(error, 'snyk-workflow self-test').code;
    }
}

/** The text of one job: from `  <id>:` to the next job or the end. */
function job(text, id) {
    const jobs = text.slice(text.indexOf('\njobs:\n'));
    const start = jobs.indexOf(`\n  ${id}:\n`);
    if (start < 0) return '';
    const rest = jobs.slice(start + 1);
    const next = /\n {2}[a-z][\w-]*:\n/u.exec(rest.slice(1));
    return next === null ? rest : rest.slice(0, next.index + 1);
}

function faults(files) {
    const out = [];
    const sn = files['snyk.yml'] ?? '';
    const on = /\non:\n([^]*?)\n(?=[a-z])/u.exec(sn)?.[1] ?? '';
    const triggers = [...on.matchAll(/^ {2}([a-z_]+):/gmu)].map((m) => m[1]);
    if (triggers.join() !== 'schedule,workflow_dispatch,workflow_call') out.push(`snyk.yml runs on ${triggers.join(', ')}, not the weekly schedule, a dispatch and the release call alone`);
    if (!sn.includes(TRIGGERS)) out.push("snyk.yml's trigger block is not the weekly schedule, a dispatch with no input and the release call");
    if (!sn.includes(SCAN)) out.push("snyk.yml's scan step and SARIF upload are not exactly the high-threshold scan and the own-commit upload");
    if (!sn.includes(CHECKOUT)) out.push('snyk.yml does not check out ${{ inputs.ref || github.sha }}');
    if (sn.includes('continue-on-error')) out.push('snyk.yml carries continue-on-error');
    const guard = guardOf(sn);
    if (guard === '') out.push('snyk.yml has no guard step');
    else for (const [ref, gitRef, want] of GUARD_CASES) {
        const got = runGuard(guard, ref, gitRef);
        if (got !== want) out.push(`the guard exits ${got} for REF_IN="${ref}" on ${gitRef}, not ${want}`);
    }
    for (const [n, t] of Object.entries(files)) {
        if (n !== 'snyk.yml' && t.includes('snyk test')) out.push(`${n} runs the Snyk CLI; only snyk.yml does`);
        if (n !== 'publish.yml' && t.includes('workflows/snyk.yml')) out.push(`${n} references workflows/snyk.yml; only publish.yml calls it`);
        if (t.includes('secrets: inherit')) out.push(`${n} passes secrets: inherit`);
    }
    const pub = files['publish.yml'] ?? '';
    if (!pub.includes(CALLER)) out.push("publish.yml's snyk job does not call snyk.yml on the tagged commit with exactly SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}");
    if (!/^ {4}needs: \[snyk, mutation, server-e2e-api\]\n/mu.test(job(pub, 'publish'))) out.push("publish.yml's publish does not need snyk");
    if (!pub.includes(PUBLISH_IF)) out.push("publish.yml's publish does not run only after a passed scan or a branch dry run");
    return out;
}


/**
 * A job's `if:` evaluated the way the runner does, for the operators and functions
 * the workflows here use (`!`, `&&`, `||`, `==`, `!=`, parentheses, quoted strings,
 * `cancelled()`, `always()`, `startsWith()`). `==` compares like GitHub: strings
 * ignoring case, other equal types exactly, mixed types as numbers. A context path missing from `ctx` throws, so
 * a renamed input or variable cannot pass unnoticed.
 */
function evalExpr(src, ctx) {
    const toks = src.trim().replace(/^\$\{\{([^]*)\}\}$/u, '$1').match(/'[^']*'|&&|\|\||==|!=|!|\(|\)|,|[\w.-]+/gu) ?? [];
    let i = 0;
    const truthy = (v) => v !== null && v !== false && v !== '' && v !== 0;
    const num = (v) => (v === null ? 0 : typeof v === 'boolean' ? Number(v) : typeof v === 'string' && v.trim() === '' ? 0 : Number(v));
    // GitHub ignores case when it compares two strings
    const eq = (a, b) => {
        if (typeof a === 'string' && typeof b === 'string') return a.toLowerCase() === b.toLowerCase();
        return typeof a === typeof b && a !== null && b !== null ? a === b : num(a) === num(b);
    };
    function next() {
        const t = toks[i++];
        if (t === undefined) throw new Error(`the expression ends early: ${src}`);
        return t;
    }
    function call(name) {
        i += 1;
        const args = [];
        while (toks[i] !== ')') {
            args.push(or());
            if (toks[i] === ',') i += 1;
        }
        i += 1;
        // cancelled() reads the run's state, which a case may set as ctx['cancelled()']
        if (name === 'cancelled') return ctx['cancelled()'] === true;
        if (name === 'always') return true;
        if (name === 'startsWith') return String(args[0] ?? '').toLowerCase().startsWith(String(args[1] ?? '').toLowerCase());
        throw new Error(`unknown function ${name}`);
    }
    function primary() {
        const t = next();
        if (t === '(') {
            const v = or();
            if (next() !== ')') throw new Error(`no closing parenthesis: ${src}`);
            return v;
        }
        if (t === '!') return !truthy(primary());
        if (t.startsWith("'")) return t.slice(1, -1);
        if (t === 'true' || t === 'false') return t === 'true';
        if (toks[i] === '(') return call(t);
        if (!(t in ctx)) throw new Error(`unknown context ${t} in ${src}`);
        return ctx[t];
    }
    function cmp() {
        let v = primary();
        while (toks[i] === '==' || toks[i] === '!=') {
            const op = next();
            const w = primary();
            v = op === '==' ? eq(v, w) : !eq(v, w);
        }
        return v;
    }
    function and() {
        let v = cmp();
        while (toks[i] === '&&') {
            i += 1;
            const w = cmp();
            v = truthy(v) ? w : v;
        }
        return v;
    }
    function or() {
        let v = and();
        while (toks[i] === '||') {
            i += 1;
            const w = and();
            v = truthy(v) ? v : w;
        }
        return v;
    }
    const v = or();
    if (i !== toks.length) throw new Error(`unread tokens after ${toks.slice(0, i).join(' ')}: ${src}`);
    return v;
}

/** A job's `if:` (one line), or '' when it has none: the implicit success(). */
const jobIf = (jobText) => /^ {4}if: (.*)$/mu.exec(jobText)?.[1]?.trim() ?? '';

/** Whether a job runs: its condition, and the implicit success() when it names no status function. */
function runsJob(cond, ctx, ancestors) {
    const ok = ancestors.every((r) => r === 'success');
    if (cond === '') return ok;
    const v = evalExpr(cond, ctx);
    return /\b(?:cancelled|always|success|failure)\(\)/u.test(cond) ? Boolean(v) && v !== '' : ok && Boolean(v) && v !== '';
}

/** The switch takes 'true' in any case (GitHub compares strings ignoring case), nothing else. */
const SWITCHES = ['', 'true', 'false', 'TRUE', '1'];
const on = (v) => v.toLowerCase() === 'true';
const RESULTS = ['success', 'failure', 'cancelled', 'skipped'];

/** Every promise of the SNYK_DISABLED switch, against the files' texts; [] when all hold. */
function switchFaults(files) {
    const out = [];
    const sn = files['snyk.yml'] ?? '';
    const pub = files['publish.yml'] ?? '';
    const page = files['release-page.yml'] ?? '';
    const want = (label, got, expected, about) => {
        if (got !== expected) out.push(`${label} runs=${String(got)} with ${about}`);
    };
    const guarded = (label, fn) => {
        try {
            fn();
        } catch (error) {
            out.push(`${label}: ${error.message}`);
        }
    };
    for (const v of SWITCHES) {
        const ctx = { 'vars.SNYK_DISABLED': v };
        guarded("snyk.yml's snyk job", () => want("snyk.yml's snyk job", runsJob(jobIf(job(sn, 'snyk')), ctx, []), !on(v), `SNYK_DISABLED='${v}'`));
        guarded("snyk.yml's switched-off job", () => want("snyk.yml's switched-off job", runsJob(jobIf(job(sn, 'switched-off')), ctx, []), on(v), `SNYK_DISABLED='${v}'`));
    }
    const off = job(sn, 'switched-off');
    if (!off.includes('echo "::warning::Snyk was skipped by the switch') || !off.includes('>> "$GITHUB_STEP_SUMMARY"')) out.push("snyk.yml's switched-off job does not say in the run log and the summary that Snyk was skipped by the switch");
    const tagPush = { 'github.ref': 'refs/tags/v2.8.0', 'github.event_name': 'push', 'inputs.dry_run': null };
    const dryRun = { 'github.ref': 'refs/heads/feature', 'github.event_name': 'workflow_dispatch', 'inputs.dry_run': true };
    const publishIf = /^ {4}if: (.*)$/mu.exec(job(pub, 'publish'))?.[1] ?? '';
    for (const v of SWITCHES) {
        for (const [run, ev] of [['a tag push', tagPush], ['a branch dry run', dryRun]]) {
            const about = `SNYK_DISABLED='${v}' on ${run}`;
            const ctx = { ...ev, 'vars.SNYK_DISABLED': v };
            const scans = run === 'a tag push' && !on(v);
            guarded("publish.yml's snyk job", () => want("publish.yml's snyk job", runsJob(jobIf(job(pub, 'snyk')), ctx, []), scans, about));
            for (const result of RESULTS) {
                const c = { ...ctx, 'needs.snyk.result': result, 'needs.mutation.result': 'success', 'needs.server-e2e-api.result': 'success' };
                const expected = result === 'success' || (result === 'skipped' && (on(v) || run === 'a branch dry run'));
                guarded('publish', () => want('publish', runsJob(publishIf, c, []), expected, `${about}, snyk ${result}`));
            }
            if (run === 'a tag push') {
                guarded('the page input', () => {
                    const by = evalExpr(/^ {6}snyk_skipped_by: (.*)$/mu.exec(job(pub, 'release-page'))?.[1] ?? '', ctx);
                    const wantBy = on(v) ? 'the repository variable SNYK_DISABLED' : '';
                    if (by !== wantBy) out.push(`the release page is told Snyk was skipped by '${by}' with ${about}`);
                });
            }
        }
    }
    // image and the release page: only after a publish that passed, on a tag, never on a dry run.
    // Every publish result, with snyk (an ancestor) passed or skipped by the switch, in four runs.
    const tagDispatch = (dry) => ({ 'github.ref': 'refs/tags/v2.8.0', 'github.event_name': 'workflow_dispatch', 'inputs.dry_run': dry });
    const downstream = [['a tag push', tagPush, true], ['a tag dispatch with dry_run=false', tagDispatch(false), true],
        ['a tag dispatch with dry_run=true', tagDispatch(true), false], ['a branch dry run', dryRun, false]];
    for (const [run, ev, real] of downstream) {
        for (const snykResult of ['success', 'skipped']) {
            for (const pubResult of RESULTS) {
                const ctx = { ...ev, 'vars.SNYK_DISABLED': snykResult === 'skipped' ? 'true' : '', 'needs.snyk.result': snykResult, 'needs.publish.result': pubResult, 'cancelled()': pubResult === 'cancelled' };
                const expected = real && pubResult === 'success';
                for (const id of ['image', 'release-page']) {
                    guarded(id, () => want(`publish.yml's ${id}`, runsJob(jobIf(job(pub, id)), ctx, [snykResult, pubResult]), expected, `publish ${pubResult}, snyk ${snykResult}, on ${run}`));
                }
            }
        }
    }
    const warn = job(pub, 'publish');
    if (!warn.includes("      - name: Snyk was skipped by the switch\n        if: needs.snyk.result == 'skipped' && vars.SNYK_DISABLED == 'true'\n") || !warn.includes('echo "::warning::Snyk was skipped by the switch')) out.push('publish does not warn in the run log that Snyk was skipped by the switch');
    if (!page.includes("      snyk_skipped_by:\n        description: 'What skipped Snyk for this release, or empty'\n        required: false\n        type: string\n        default: ''\n")) out.push('release-page.yml takes no snyk_skipped_by input defaulting to empty');
    if (!page.includes("        if: steps.existing.outputs.state != 'published' && inputs.snyk_skipped_by != ''\n") || !page.includes("printf '\\n## Snyk\\n\\nSnyk was skipped by %s:") || !page.includes('>> "$RUNNER_TEMP/body.md"\n          echo "::warning::the release page says Snyk was skipped by')) out.push('release-page.yml does not add the Snyk section to the page body');
    // the page's step sits between the body and the publish step, so the section lands on the page
    const at = page.indexOf('      - name: The page says when Snyk was skipped\n');
    if (!(at > page.indexOf('      - name: Body, title and Latest from the tag')) || !(at < page.indexOf('      - name: Publish the draft, or create the page'))) out.push("release-page.yml's Snyk section is not written between the body and the publish");
    return out;
}

const files = Object.fromEntries(readdirSync(WF).filter((n) => n.endsWith('.yml')).map((n) => [n, readFileSync(join(WF, n), 'utf8')]));

console.log('the workflows as committed');
{
    const f = faults(files);
    check('Snyk runs weekly on main and once per release, before publish, and nowhere else', f.length === 0, f.join('; '));
    check('the guard step is found and run', guardOf(files['snyk.yml'] ?? '') !== '');
}

console.log('the SNYK_DISABLED switch, every state evaluated');
{
    const f = switchFaults(files);
    check("SNYK_DISABLED = 'true' skips Snyk and says so; publish proceeds on that skip alone; a failed Snyk still blocks; unset changes nothing", f.length === 0, f.join('; '));
}

console.log('each planted fault of the switch is reported');
{
    const plant = (n, from, to) => {
        const t = files[n] ?? '';
        if (!t.includes(from)) return null;
        return { ...files, [n]: t.replace(from, to) };
    };
    const cases = [
        ["the release's snyk job ignores the switch", "publish.yml's snyk job runs=true with SNYK_DISABLED='true' on a tag push", plant('publish.yml', " && vars.SNYK_DISABLED != 'true'\n    permissions:", '\n    permissions:')],
        ["publish refuses the switch's skip", "publish runs=false with SNYK_DISABLED='true' on a tag push, snyk skipped", plant('publish.yml', " || vars.SNYK_DISABLED == 'true'))) && ", '))) && ')],
        ['publish passes any skip', "publish runs=true with SNYK_DISABLED='' on a tag push, snyk skipped", plant('publish.yml', "(needs.snyk.result == 'skipped' && ((github.event_name", "(needs.snyk.result == 'skipped' || ((github.event_name")],
        ['publish passes a failed Snyk under the switch', "publish runs=true with SNYK_DISABLED='true' on a tag push, snyk failure", plant('publish.yml', "(needs.snyk.result == 'success' || (needs.snyk.result == 'skipped' &&", "(needs.snyk.result == 'success' || vars.SNYK_DISABLED == 'true' || (needs.snyk.result == 'skipped' &&")],
        ['the switch read as any value', "publish runs=true with SNYK_DISABLED='false' on a tag push, snyk skipped", plant('publish.yml', "|| vars.SNYK_DISABLED == 'true'))) && ", "|| vars.SNYK_DISABLED != ''))) && ")],
        ['the dry run lost', "publish runs=false with SNYK_DISABLED='' on a branch dry run, snyk skipped", plant('publish.yml', "((github.event_name == 'workflow_dispatch' && inputs.dry_run) || vars.SNYK_DISABLED == 'true')", "vars.SNYK_DISABLED == 'true'")],
        ['the weekly scan ignores the switch', "snyk.yml's snyk job runs=true with SNYK_DISABLED='true'", plant('snyk.yml', "    if: vars.SNYK_DISABLED != 'true'\n", '')],
        ['the weekly scan off for good', "snyk.yml's snyk job runs=false with SNYK_DISABLED=''", plant('snyk.yml', "    if: vars.SNYK_DISABLED != 'true'\n", "    if: vars.SNYK_DISABLED == 'never'\n")],
        ['the switched-off job silent', "snyk.yml's switched-off job runs=false with SNYK_DISABLED='true'", plant('snyk.yml', "    if: vars.SNYK_DISABLED == 'true'\n", "    if: vars.SNYK_DISABLED == 'yes'\n")],
        ['the switched-off job on every run', "snyk.yml's switched-off job runs=true with SNYK_DISABLED=''", plant('snyk.yml', "    if: vars.SNYK_DISABLED == 'true'\n", '')],
        ['no warning in the weekly run log', "snyk.yml's switched-off job does not say", plant('snyk.yml', 'echo "::warning::Snyk was skipped by the switch', 'echo "Snyk was skipped by the switch')],
        ['no warning in the release run log', 'publish does not warn', plant('publish.yml', 'echo "::warning::Snyk was skipped by the switch', 'echo "Snyk was skipped by the switch')],
        ['the image skipped behind a skipped Snyk', "publish.yml's image runs=false with publish success, snyk skipped, on a tag push", plant('publish.yml', "    needs: publish\n    if: ${{ !cancelled() && needs.publish.result == 'success' && startsWith", '    needs: publish\n    if: ${{ startsWith')],
        ['the page skipped behind a skipped Snyk', "publish.yml's release-page runs=false with publish success, snyk skipped, on a tag push", plant('publish.yml', "    needs: publish\n    if: ${{ !cancelled() && needs.publish.result == 'success' && startsWith(github.ref, 'refs/tags/v') && (github.event_name == 'push' || inputs.dry_run == false) }}\n    permissions:\n      contents: write\n", "    needs: publish\n    if: ${{ startsWith(github.ref, 'refs/tags/v') && (github.event_name == 'push' || inputs.dry_run == false) }}\n    permissions:\n      contents: write\n")],
        ['image after a failed publish', "publish.yml's image runs=true with publish failure, snyk skipped, on a tag push", plant('publish.yml', "    needs: publish\n    if: ${{ !cancelled() && needs.publish.result == 'success' && startsWith", '    needs: publish\n    if: ${{ !cancelled() && startsWith')],
        ['the page after a failed publish', "publish.yml's release-page runs=true with publish failure, snyk skipped, on a tag push", plant('publish.yml', "    needs: publish\n    if: ${{ !cancelled() && needs.publish.result == 'success' && startsWith(github.ref, 'refs/tags/v') && (github.event_name == 'push' || inputs.dry_run == false) }}\n    permissions:\n      contents: write\n", "    needs: publish\n    if: ${{ !cancelled() && startsWith(github.ref, 'refs/tags/v') && (github.event_name == 'push' || inputs.dry_run == false) }}\n    permissions:\n      contents: write\n")],
        ['image on a tag dry run', "publish.yml's image runs=true with publish success, snyk success, on a tag dispatch with dry_run=true", plant('publish.yml', "    needs: publish\n    if: ${{ !cancelled() && needs.publish.result == 'success' && startsWith(github.ref, 'refs/tags/v') && (github.event_name == 'push' || inputs.dry_run == false) }}\n    runs-on", "    needs: publish\n    if: ${{ !cancelled() && needs.publish.result == 'success' && startsWith(github.ref, 'refs/tags/v') }}\n    runs-on")],
        ['the page not told', "the release page is told Snyk was skipped by '' with SNYK_DISABLED='true'", plant('publish.yml', "      snyk_skipped_by: ${{ vars.SNYK_DISABLED == 'true' && 'the repository variable SNYK_DISABLED' || '' }}\n", "      snyk_skipped_by: ''\n")],
        ['the page drops the section', 'does not add the Snyk section', plant('release-page.yml', '>> "$RUNNER_TEMP/body.md"\n          echo "::warning::the release page says', '> /dev/null\n          echo "::warning::the release page says')],
        ['the section written after the publish', 'is not written between the body and the publish', plant('release-page.yml', '      - name: Publish the draft, or create the page', '      - name: Publish the page')],
    ];
    for (const [label, wanted, f] of cases) {
        if (f === null) { check(`${label}: the plant applies`, false, 'the planted text is not in the file'); continue; }
        const got = switchFaults(f).join('; ');
        check(`${label} is reported`, got.includes(wanted), got);
    }
}

console.log('each planted fault is reported');
{
    const plant = (n, from, to) => {
        const t = files[n] ?? '';
        if (!t.includes(from)) return null;
        return { ...files, [n]: t.replace(from, to) };
    };
    const cases = [
        ['guard exit 2 -> 0', 'the guard exits 0 for REF_IN="" on refs/heads/feature', plant('snyk.yml', 'not on $GITHUB_REF"; exit 2', 'not on $GITHUB_REF"; exit 0')],
        ['-n always true', 'the guard exits 2 for REF_IN="" on refs/heads/main', plant('snyk.yml', 'if [[ -n $REF_IN ]]; then', 'if [[ -n x ]]; then')],
        ['hex check removed', 'the guard exits 0 for REF_IN="v1.2.3"', plant('snyk.yml', '            [[ $REF_IN =~ ^[0-9a-f]{40}$ ]] || {', '            true || {')],
        ['a dispatch input', 'a dispatch with no input', plant('snyk.yml', '  workflow_dispatch:\n', '  workflow_dispatch:\n    inputs:\n      ref:\n        type: string\n')],
        ['a pull_request trigger', 'the weekly schedule, a dispatch and the release call alone', plant('snyk.yml', '  workflow_dispatch:\n', '  pull_request:\n  workflow_dispatch:\n')],
        ['a push trigger', 'the weekly schedule, a dispatch and the release call alone', plant('snyk.yml', '  workflow_dispatch:\n', '  push:\n    branches: [main]\n  workflow_dispatch:\n')],
        ['|| true on the scan', 'the high-threshold scan', plant('snyk.yml', '--sarif-file-output=sarif/snyk.sarif\n', '--sarif-file-output=sarif/snyk.sarif || true\n')],
        ['secrets: inherit', 'publish.yml passes secrets: inherit', plant('publish.yml', SECRETS, '\n    secrets: inherit\n')],
        ['publish not needing snyk', "publish.yml's publish does not need snyk", plant('publish.yml', '  publish:\n    needs: [snyk, mutation, server-e2e-api]\n', '  publish:\n')],
        ['the SARIF condition dropped', 'the own-commit upload', plant('snyk.yml', " && (inputs.ref == '' || inputs.ref == github.sha)", '')],
        ['a key inside the scan step', 'the high-threshold scan', plant('snyk.yml', '          SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}\n        run: |\n          mkdir', '          SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}\n        continue-on-error: true\n        run: |\n          mkdir')],
        ['checkout ref changed', 'snyk.yml does not check out', plant('snyk.yml', 'ref: ${{ inputs.ref || github.sha }}', 'ref: ${{ github.sha }}')],
        ['continue-on-error on the job', 'snyk.yml carries continue-on-error', plant('snyk.yml', '    timeout-minutes: 10\n', '    timeout-minutes: 10\n    continue-on-error: true\n')],
        ['a second caller', 'ci.yml references workflows/snyk.yml', plant('ci.yml', '\njobs:\n', '\njobs:\n  s:\n    uses: ./.github/workflows/snyk.yml\n')],
        ['snyk on a branch dispatch', "publish.yml's snyk job does not call", plant('publish.yml', "    if: startsWith(github.ref, 'refs/tags/v') && vars.SNYK_DISABLED != 'true'\n", "    if: vars.SNYK_DISABLED != 'true'\n")],
        ['publish if: always()', 'only after a passed scan or a branch dry run', plant('publish.yml', "    if: ${{ !cancelled() && (needs.snyk.result", "    if: always()\n    # ${{ !cancelled() && (needs.snyk.result")],
        ['a second Snyk run', 'ci.yml runs the Snyk CLI', plant('ci.yml', '\njobs:\n', '\njobs:\n  x:\n    steps:\n      - run: ./snyk test\n')],
    ];
    for (const [label, want, f] of cases) {
        if (f === null) { check(`${label}: the plant applies`, false, 'the planted text is not in the file'); continue; }
        const got = faults(f).join('; ');
        check(`${label} is reported`, got.includes(want), got);
    }
}

console.log(`\nsnyk-workflow self-test: ${passed()} passed, ${failures.length} failed`);
process.exit(failures.length === 0 ? 0 : 1);
