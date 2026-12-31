#!/usr/bin/env node
/**
 * How CI and the release are wired, read from the workflows and proved able to say no: `faults()` names everything that
 * would let a change through untested or publish something unchecked, the committed files have none, and each fault
 * planted below is reported. Beside it: the CI gate's refusals, the image smoke's checks, the Dockerfile and Stryker's
 * own test configuration. Offline: files on disk only.
 *
 *   node scripts/workflows.test.mjs        exit 0 when every case passes
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createChecker } from './check-harness.mjs';
import { jobsOf, workflows } from './check-timeouts.mjs';
import { judgeCi, runsOf } from './ci-gate.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WF = join(ROOT, '.github', 'workflows');
const { check, failures, passed } = createChecker();
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

/** Every `uses:` reference of a workflow text that is not pinned by a full commit SHA (or a digest). */
export function unpinned(text) {
    const out = [];
    for (const m of text.matchAll(/^\s*(?:-\s+)?uses:\s*(\S+)/gmu)) {
        const ref = m[1].replace(/^['"]|['"]$/gu, '');
        if (ref.startsWith('./')) continue;
        if (ref.startsWith('docker://')) {
            if (!/@sha256:[0-9a-f]{64}$/u.test(ref)) out.push(ref);
            continue;
        }
        if (!/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/u.test(ref)) out.push(ref);
    }
    return out;
}

console.log('every action pinned by its full commit SHA');
{
    const files = readdirSync(WF).filter((f) => /\.ya?ml$/u.test(f));
    check('the workflows are read ', files.includes('image.yml') && files.includes('ci.yml'), files.join(' '));
    for (const f of files) {
        const bad = unpinned(readFileSync(join(WF, f), 'utf8'));
        check(`${f}: every uses: is pinned`, bad.length === 0, bad.join(', '));
    }
    const sha = '3d3c42e5aac5ba805825da76410c181273ba90b1';
    for (const [label, line] of [
        ['a major tag', '      - uses: actions/checkout@v4'],
        ['a 39-hex SHA', `      - uses: actions/checkout@${sha.slice(1)}`],
        ['a branch', '    uses: actions/checkout@main'],
        ['no ref at all', '      - uses: actions/checkout'],
        ['a docker image by tag', '      - uses: docker://alpine:3.24'],
    ]) check(`the pin check refuses ${label}`, unpinned(`steps:\n${line}\n`).length === 1);
    check('the pin check passes a full SHA and a local workflow', unpinned(`      - uses: actions/checkout@${sha} # v7\n    uses: ./.github/workflows/mutation.yml\n`).length === 0);
}

/** The value of one key of a job, on its line. */
const keyOf = (body, key) => body.map((l) => new RegExp(`^ {4}${key}: (.*)$`, 'u').exec(l)?.[1]).find((v) => v !== undefined) ?? '';
const listOf = (value) => value.replace(/[[\]]/gu, '').split(',').map((v) => v.trim()).filter(Boolean);
/** The first of `texts` that does not come after the one before it, or undefined. */
function outOfOrder(text, texts) {
    let at = -1;
    for (const t of texts) {
        const next = text.indexOf(t, at + 1);
        if (next < 0) return t;
        at = next;
    }
    return undefined;
}
const CHECKED = ['gate', 'server-e2e-api'];
/** The steps of the night that judge the code: one of them red is a finding, which stops a release. */
const JUDGING = ['The mutants of the shard', 'Mutation testing', '5 days later', '70 days later', '400 days later'];

/** Each step of a night is a judging one, or has a name that scripts/night.sh knows as no finding (its BROKEN, read from it). */
export function stepFaults(texts, script) {
    const reportStep = /^REPORT_STEP='(.+)'$/mu.exec(script)?.[1];
    const pattern = /^BROKEN="(.+)"$/mu.exec(script)?.[1];
    if (reportStep === undefined || pattern === undefined) return ['scripts/night.sh does not say which steps are no finding'];
    const broken = new RegExp(pattern.replace('$REPORT_STEP', () => reportStep).replaceAll('\\$', () => '$'), 'u');
    const out = [];
    const judged = new Set();
    for (const step of texts.flatMap((t) => t.split(/^ {6}- /mu).slice(1))) {
        const uses = /^(?: {8})?uses: (\S+)/mu.exec(step)?.[1];
        // GitHub calls an action without a name "Run <action>"; a command without one is never known.
        const name = /^(?: {8})?name: (.+)$/mu.exec(step)?.[1] ?? (uses === undefined ? '' : `Run ${uses}`);
        if (JUDGING.includes(name) && uses === undefined) judged.add(name);
        else if (!broken.test(name)) out.push(`the step '${name}' neither judges nor says that it does not`);
    }
    for (const name of JUDGING) if (!judged.has(name)) out.push(`no step '${name}' judges`);
    return out;
}

/** The commands of a heavy test: a night's alone (scripts/night.sh). */
const HEAVY = ['scripts/mutation.mjs', 'npm run mutation', 'shifted-clock.mjs', 'workflows/mutation.yml'];

/** Everything wrong with the wiring of a set of workflows, one sentence each. */
function faults(files) {
    const out = [];
    const jobs = (name) => new Map([...jobsOf(files[name] ?? '')].map(([id, body]) => [id, body]));
    const textOf = (name, id) => (jobs(name).get(id) ?? []).join('\n');
    for (const [name, text] of Object.entries(files)) {
        if (!name.endsWith('-nightly.yml') && /^ {2}schedule:/mu.test(text)) out.push(`${name} runs on a schedule`);
        const commands = text.replace(/^ *#.*$/gmu, '');
        if (!name.endsWith('-nightly.yml') && name !== 'mutation.yml') for (const h of HEAVY) if (commands.includes(h)) out.push(`${name} runs a heavy test: ${h}`);
        if (/setup-qemu|linux\/arm64/u.test(text)) out.push(`${name} builds for another platform than linux/amd64`);
        if (text.includes('continue-on-error')) out.push(`${name} carries on after an error`);
    }

    // CI: every job is behind the tree question and in front of the result.
    const ci = jobs('ci.yml');
    const work = [...ci.keys()].filter((id) => id !== 'tree' && id !== 'result');
    if (work.length < 5) out.push('ci.yml has lost a job');
    for (const id of work) {
        if (keyOf(ci.get(id), 'needs') !== 'tree' || keyOf(ci.get(id), 'if') !== "needs.tree.outputs.green != 'true'") out.push(`ci.yml: ${id} is skipped for another reason than a green tree`);
    }
    const result = ci.get('result') ?? [];
    const awaited = listOf(keyOf(result, 'needs'));
    for (const id of ['tree', ...work]) if (!awaited.includes(id)) out.push(`ci.yml: the result does not wait for ${id}`);
    if (keyOf(result, 'if') !== 'always()') out.push('ci.yml: the result does not always run');
    const resultText = result.join('\n');
    if (outOfOrder(resultText, ['NEEDS: ${{ toJSON(needs) }}', 'run: scripts/needs-green.sh', 'name: green-${{ needs.tree.outputs.tree }}']) !== undefined) out.push('ci.yml: a tree is called green before every job was judged');
    if (!textOf('ci.yml', 'tree').includes("if: github.event_name == 'push'")) out.push('ci.yml: a pull request may skip its checks');
    for (const cmd of ['npm test', 'npm run check:tarball', 'check-leaks.mjs --history', 'npm run test:leaks', 'npm run test:gate', 'npm run check:docs', 'npm run check:readme', 'npm run check:sources', 'npm run check:source-names', 'npm run check:timeouts', 'npm run test:scripts', 'audit --omit=dev --audit-level=high', 'npm run typecheck', 'npm run check:operations', 'npm run test:e2e:mock', 'npm run test:mutation', 'scripts/image-smoke.sh', 'scripts/image-scan.sh']) {
        if (!(files['ci.yml'] ?? '').includes(cmd)) out.push(`ci.yml does not run ${cmd}`);
    }

    // The release: nothing is published before every check has succeeded.
    const pub = jobs('publish.yml');
    if (outOfOrder(textOf('publish.yml', 'gate'), ['      actions: read ', 'scripts/release-gate.sh', 'run: scripts/night.sh clear']) !== undefined) out.push('publish.yml: the gate does not ask for the release and for a red night');
    if (keyOf(pub.get('server-e2e-api') ?? [], 'needs') !== 'gate') out.push('publish.yml: server-e2e-api does not wait for the gate');
    if (outOfOrder(textOf('release-please.yml', 'tag'), ['node scripts/ci-gate.mjs "$SHA"', 'run: scripts/night.sh clear', 'git tag -a "$TAG"']) !== undefined) out.push('release-please.yml: tags without asking for CI and the nights');
    for (const id of ['publish', 'image']) {
        const body = pub.get(id) ?? [];
        const needs = listOf(keyOf(body, 'needs'));
        for (const c of CHECKED) if (!needs.includes(c) || !keyOf(body, 'if').includes(`needs.${c}.result == 'success'`)) out.push(`publish.yml: ${id} goes on without a successful ${c}`);
        if (keyOf(body, 'if').includes('||')) out.push(`publish.yml: ${id} has a way round its checks`);
    }
    const npm = outOfOrder(textOf('publish.yml', 'publish'), ['npm audit --omit=dev --audit-level=high', 'check-leaks.mjs --history --all-refs', 'npm pack --json', 'npm run check:tarball -- "${{ steps.pack.outputs.tarball }}"', 'npm publish --provenance --access public "${{ steps.pack.outputs.tarball }}"', 'scripts/verify-published.mjs']);
    if (npm !== undefined) out.push(`publish.yml: ${npm} is missing or out of order`);
    if (!/^ {4}environment: npm$/mu.test(textOf('publish.yml', 'publish'))) out.push('publish.yml: npm trusts the environment npm only');

    // The image: checked, pushed by digest, signed, verified, and only then tagged.
    const image = textOf('image.yml', 'publish');
    if (outOfOrder(textOf('image.yml', 'gate'), ['scripts/release-gate.sh', 'scripts/release-checks.sh "$GITHUB_REF_NAME"']) !== undefined) out.push('image.yml: the gate does not ask for the release and its checks');
    if (keyOf(jobs('image.yml').get('publish') ?? [], 'needs') !== 'gate' || /always\(\)|!cancelled\(\)/u.test(image)) out.push('image.yml: publishes past its gate');
    const step = outOfOrder(image, ['load: true', 'scripts/image-smoke.sh', 'scripts/image-scan.sh viafrei-mcp:check', 'docker/login-action@', 'scripts/ghcr-not-released.sh "$IMAGE" "$VERSION"', 'push-by-digest=true', 'does not hold the layers that were checked', 'cosign sign --yes "$IMAGE@$DIGEST"', 'actions/attest-build-provenance@', 'cosign attest --yes --type spdxjson', 'cosign verify "$IMAGE@$DIGEST" "${identity[@]}"', 'cosign verify-attestation "$IMAGE@$DIGEST" --type spdxjson "${identity[@]}"', 'gh attestation verify', 'docker buildx imagetools create', '[[ $got == "$DIGEST" ]] ||']);
    if (step !== undefined) out.push(`image.yml: ${step} is missing or out of order`);
    if (!image.includes('identity=(--certificate-identity-regexp "$IDENTITY" --certificate-oidc-issuer "$ISSUER" --certificate-github-workflow-sha "$COMMIT")')) out.push('image.yml: the signature is not held to this workflow and commit');

    // The mutants: planned once, judged in shards, and a shard that did not succeed is red.
    const gate = jobs('mutation.yml').get('mutation') ?? [];
    if (keyOf(gate, 'if') !== 'always()' || keyOf(gate, 'needs') !== '[plan, shards]') out.push('mutation.yml: the gate does not always judge the plan and the shards');
    const judge = outOfOrder(gate.join('\n'), ['[[ $PLAN == success ]] ||', '[[ $SHARDS == success || ( $SHARDS == skipped && $COUNT == 0 ) ]] ||', 'name: mutation-plan\n          path: ${{ runner.temp }}', 'pattern: mutation-shard-*\n          merge-multiple: true', 'cp -R "$RUNNER_TEMP/kept/." mutation/', 'scripts/mutation.mjs gather "$RUNNER_TEMP/mutation-plan.json"']);
    if (judge !== undefined) out.push(`mutation.yml: ${judge} is missing or out of order`);
    if (!textOf('mutation.yml', 'shards').includes('if-no-files-found: error')) out.push('mutation.yml: a shard may end without a report');
    if (/^ {2}(?:pull_request|push|workflow_dispatch):/mu.test(files['mutation.yml'] ?? '')) out.push('mutation.yml runs by itself');
    const plan = outOfOrder(textOf('mutation.yml', 'plan'), ['since=$(scripts/night.sh since mutation)', 'SINCE: ${{ steps.since.outputs.commit }}', 'if [[ -n $REPEAT ]] && scripts/mutation-repeat.sh "$REPEAT" "$FROM" mutation-plan; then exit 0; fi', 'scripts/mutation.mjs plan mutation-plan/mutation-plan.json "" "$SINCE" |', 'path: mutation-plan/']);
    if (plan !== undefined) out.push(`mutation.yml: ${plan} is missing or out of order`);
    if (!textOf('mutation.yml', 'shards').includes('"mutation-shard/mutation-shard-$SHARD"')) out.push('mutation.yml: a shard alone would lose its folder');

    // The night: one schedule and by hand, whole or the red parts of a run; every part, and a report that waits for all.
    const night = files['mutation-nightly.yml'] ?? '';
    if (!night.includes('\non:\n  schedule:\n    - cron: "47 1 * 1-3,11,12 *" # UTC, November to March\n    - cron: "47 0 * 4-10 *" # UTC, April to October\n  workflow_dispatch:\n    inputs:\n      repeat:\n')) out.push('mutation-nightly.yml: does not run once a night and by hand alone');
    if (!night.includes("run-name: Mutation nightly${{ inputs.repeat && format(', repeats run {0}', inputs.repeat) || '' }}\n")) out.push('mutation-nightly.yml: a repeat does not name the run it repeats');
    if (!night.includes('\nconcurrency:\n  group: mutation-nightly\n  cancel-in-progress: false\n')) out.push('mutation-nightly.yml: a repeat does not wait for the run it repeats');
    if (!textOf('mutation-nightly.yml', 'question').includes('scripts/night.sh plan mutation later-days | tee -a "$GITHUB_OUTPUT"')) out.push('mutation-nightly.yml: does not ask what to run');
    if (!textOf('mutation-nightly.yml', 'mutation').includes(`    if: contains(needs.question.outputs.parts, '"mutation"')\n`) || !textOf('mutation-nightly.yml', 'mutation').includes('    uses: ./.github/workflows/mutation.yml')) out.push('mutation-nightly.yml: does not judge every mutant when it must');
    const later = textOf('mutation-nightly.yml', 'later-days');
    if (!later.includes(`    if: contains(needs.question.outputs.parts, '"later-days"')\n`) || [5, 70, 400].some((days) => !new RegExp(`run: node server/scripts/shifted-clock\\.mjs ${String(days)}$`, 'mu').test(later))) out.push('mutation-nightly.yml: does not run the tests on later days');
    // A part is a job whose name ends in ": PART".
    if (!later.includes(': later-days"\n') || !gate.join('\n').includes('    name: "Mutation testing: mutation"\n')) out.push('a part of the night does not carry its name, so a repeat would run it again');
    const red = textOf('mutation-nightly.yml', 'report');
    if (!red.includes("    needs: [question, mutation, later-days]\n    if: ${{ always() && github.ref == 'refs/heads/main' }}\n") || !red.includes('          RESULTS: question=${{ needs.question.result }} mutation=${{ needs.mutation.result }} later-days=${{ needs.later-days.result }}\n') || !red.includes('run: scripts/night.sh report')) out.push('mutation-nightly.yml: a red night opens no issue');
    if ((night.match(/: write/gu) ?? []).length !== 2 || !red.includes('      issues: write ') || !red.includes('      actions: write ')) out.push('mutation-nightly.yml: more than the report may write');
    // GitHub calls a command without a name "Run <its first line>", and night.sh would read "Run scripts/x" as an action.
    for (const name of ['mutation-nightly.yml', 'mutation.yml']) if (/^ {6}- run:/mu.test(files[name] ?? '')) out.push(`${name}: a command has no name`);
    out.push(...stepFaults([night, files['mutation.yml'] ?? ''], read('scripts/night.sh')));
    for (const [name, text] of Object.entries(files)) if (/gh workflow run mutation/u.test(text.replace(/^ *#.*$/gmu, ''))) out.push(`${name} starts the run of every mutant`);
    return out;
}

console.log('the wiring of CI and the release');
{
    const files = workflows();
    const real = faults(files);
    check('the committed workflows have no fault', real.length === 0, real.join('; '));
    const plant = (name, from, to) => {
        const text = files[name].replace(from, to);
        return text === files[name] ? null : { ...files, [name]: text };
    };
    const planted = [
        ['a schedule', 'on a schedule', plant('version-sync.yml', 'on:\n', "on:\n  schedule:\n    - cron: '1 1 * * *'\n")],
        ['a second platform', 'another platform', plant('image.yml', 'platforms: linux/amd64\n', 'platforms: linux/amd64,linux/arm64\n')],
        ['an ignored error', 'carries on after an error', plant('ci.yml', '    timeout-minutes: 5\n', '    timeout-minutes: 5\n    continue-on-error: true\n')],
        ['a job the result does not wait for', 'does not wait for server', plant('ci.yml', 'needs: [tree, build-and-test, hygiene, scripts, server, image]', 'needs: [tree, build-and-test, hygiene, scripts, image]')],
        ['a job skipped for a reason of its own', 'hygiene is skipped for another reason', plant('ci.yml', "    name: Leak sweep and package gate\n    needs: tree\n    if: needs.tree.outputs.green != 'true'\n", "    name: Leak sweep and package gate\n    needs: tree\n    if: github.actor != 'x'\n")],
        ['a result that is skipped with a failed job', 'does not always run', plant('ci.yml', '    if: always()\n', '')],
        ['a result that judges nothing', 'before every job was judged', plant('ci.yml', 'run: scripts/needs-green.sh', 'run: true')],
        ['a pull request that may skip', 'a pull request may skip', plant('ci.yml', "        if: github.event_name == 'push'\n", '')],
        ['the leak sweep gone', 'does not run check-leaks.mjs --history', plant('ci.yml', 'node scripts/check-leaks.mjs --history', 'true')],
        ['the image past the real API', 'image goes on without a successful server-e2e-api', plant('publish.yml', /(name: Start the image[^]*?needs\.server-e2e-api\.result) == 'success'/u, "$1 != 'failure'")],
        ['a switch round a check', 'a way round its checks', plant('publish.yml', "needs.server-e2e-api.result == 'success' }}", "needs.server-e2e-api.result == 'success' || vars.SKIP }}")],
        ['the release not asked for', 'does not ask for the release', plant('publish.yml', 'run: scripts/release-gate.sh', 'run: true')],
        ['a release over a red night', 'for a red night', plant('publish.yml', 'run: scripts/night.sh clear', 'run: true')],
        ['a tag over a red night', 'CI and the nights', plant('release-please.yml', 'run: scripts/night.sh clear', 'run: true')],
        ['mutants in a release', 'publish.yml runs a heavy test', plant('publish.yml', '        run: npm run test:e2e:api', '        run: npm run mutation')],
        ['mutants on a pull request', 'ci.yml runs a heavy test', plant('ci.yml', '      - run: npm run typecheck\n', '      - run: node scripts/mutation.mjs full\n')],
        ['a release that starts every mutant', 'publish.yml starts the run', plant('publish.yml', 'gh workflow run image.yml', 'gh workflow run mutation-nightly.yml')],
        ['a second time a night', 'once a night', plant('mutation-nightly.yml', '* 4-10 *', '* * *')],
        ['a night that does not ask', 'what to run', plant('mutation-nightly.yml', 'night.sh plan mutation', 'night.sh plan')],
        ['a night without mutants', 'when it must', plant('mutation-nightly.yml', `'"mutation"')`, `'"none"')`)],
        ['a repeat nobody can follow', 'does not name the run', plant('mutation-nightly.yml', ', repeats run {0}', ', again {0}')],
        ['a repeat beside its run', 'does not wait for the run', plant('mutation-nightly.yml', 'cancel-in-progress: false', 'cancel-in-progress: true')],
        ['a part without its name', 'would run it again', plant('mutation.yml', 'name: "Mutation testing: mutation"', 'name: Mutation testing')],
        ['a red later day nobody hears of', 'opens no issue', plant('mutation-nightly.yml', ' later-days=${{ needs.later-days.result }}', '')],
        ['a second right to write', 'more than the report', plant('mutation-nightly.yml', '  actions: read # the earlier', '  actions: write # the earlier')],
        ['a command without a name', 'a command has no name', plant('mutation-nightly.yml', '      - name: 5 days later\n        run:', '      - run:')],
        ['a plan that reads as a finding', "'The plan, every mutant or", plant('mutation.yml', '- name: Prepare the plan,', '- name: The plan,')],
        ['a named upload that reads as a finding', "'The shard' neither judges", plant('mutation.yml', '      - uses: actions/upload-artifact', '      - name: The shard\n        uses: actions/upload-artifact')],
        ['a judging step that is no finding', "no step 'The mutants of the shard' judges", plant('mutation.yml', '- name: The mutants of the shard\n', '- name: Prepare the mutants of the shard\n')],
        ['a night that does not judge the change by itself', 'missing or out of order', plant('mutation.yml', 'mutation-plan.json "" "$SINCE"', 'mutation-plan.json')],
        ['a shard whose folder is lost', 'lose its folder', plant('mutation.yml', '"mutation-shard/mutation-shard-$SHARD"', 'mutation-shard')],
        ['a repeat that forgets what passed', 'missing or out of order', plant('mutation.yml', 'cp -R "$RUNNER_TEMP/kept/." mutation/', 'true')],
        ['a night without the later days', 'on later days', plant('mutation-nightly.yml', 'shifted-clock.mjs 400', 'shifted-clock.mjs 40')],
        ['a red night nobody hears of', 'opens no issue', plant('mutation-nightly.yml', 'always() && github.ref', 'success() && github.ref')],
        ['a cancelled night nobody hears of', 'opens no issue', plant('mutation-nightly.yml', 'always() && github.ref', '!cancelled() && github.ref')],
        ['a gate that cannot read the nights', 'for a red night', plant('publish.yml', '      actions: read # CI', '      actions: none # CI')],
        ['the mutants started by hand past the night', 'runs by itself', plant('mutation.yml', '  workflow_call:\n', '  workflow_dispatch:\n  workflow_call:\n')],
        ['a plan looked for in a folder that one artifact alone does not get', 'missing or out of order', plant('mutation.yml', '"$RUNNER_TEMP/mutation-plan.json" mutation mutation-report.md', 'mutation/mutation-plan/mutation-plan.json mutation mutation-report.md')],
        ['the tarball gate after the publish', 'out of order', plant('publish.yml', 'npm run check:tarball -- "${{ steps.pack.outputs.tarball }}"', 'true')],
        ['the image pushed before the scan', 'out of order', plant('image.yml', 'run: scripts/image-scan.sh viafrei-mcp:check', 'run: true')],
        ['an image without this release\'s checks', 'the release and its checks', plant('image.yml', 'run: scripts/release-checks.sh "$GITHUB_REF_NAME"', 'run: true')],
        ['any signature accepted', 'not held to this workflow', plant('image.yml', '--certificate-github-workflow-sha "$COMMIT")', ')')],
        ['a skipped shard that passes', 'missing or out of order', plant('mutation.yml', '( $SHARDS == skipped && $COUNT == 0 )', '$SHARDS == skipped')],
        ['a shard without a report', 'without a report', plant('mutation.yml', /(name: mutation-shard-[^]*?)if-no-files-found: error/u, '$1if-no-files-found: ignore')],
    ];
    for (const [label, want, text] of planted) {
        const got = text === null ? 'the planted text is not in the file' : faults(text).join('; ');
        check(`${label} is reported`, got.includes(want), got);
    }
    const identity = /\n {2}IDENTITY: (.+)\n/u.exec(files['image.yml'])?.[1] ?? '';
    const re = new RegExp(identity, 'u');
    const at = (path, ref) => re.test(`https://github.com/${path}@${ref}`);
    check('the signing identity is image.yml of this repository on a release tag, nothing else', at('mavrovde/viafrei-mcp/.github/workflows/image.yml', 'refs/tags/v2.7.0')
        && !at('mavrovde/viafrei-mcp/.github/workflows/ci.yml', 'refs/tags/v2.7.0') && !at('mavrovde/viafrei-mcp/.github/workflows/image.yml', 'refs/heads/main') && !at('someone/viafrei-mcp/.github/workflows/image.yml', 'refs/tags/v2.7.0'), identity);
}

console.log('the repeat of a night takes as many machines as the night');
{
    const night = /^export const PARALLEL_FULL = (\d+);$/mu.exec(read('server/scripts/mutation.mjs'))?.[1];
    const repeat = /^ {2}echo "parallel=(\d+)"$/mu.exec(read('scripts/mutation-repeat.sh'))?.[1];
    check('mutation-repeat.sh writes PARALLEL_FULL of mutation.mjs', night !== undefined && night === repeat, `${String(repeat)} and ${String(night)}`);
}

console.log('ci-gate.mjs: green only on a completed success of a trusted run on exactly the commit');
{
    const sha = 'a'.repeat(40);
    const repo = 'mavrovde/viafrei-mcp';
    const run = (o = {}) => ({ id: 1, path: '.github/workflows/ci.yml', head_sha: sha, head_branch: 'main', event: 'push', status: 'completed', conclusion: 'success', created_at: '2026-11-22T10:00:00Z', head_repository: { full_name: repo }, ...o });
    check('a push-to-main success is green', judgeCi([run()], sha, repo).ok);
    check('a dispatched success is green', judgeCi([run({ event: 'workflow_dispatch', head_branch: 'v2.7.0' })], sha, repo).ok);
    for (const [label, runs] of [
        ['no run', []],
        ['a failure', [run({ conclusion: 'failure' })]],
        ['a run still going', [run({ status: 'in_progress', conclusion: null })]],
        ['another commit', [run({ head_sha: 'b'.repeat(40) })]],
        ['a pull_request run', [run({ event: 'pull_request' })]],
        ['a push to another branch', [run({ head_branch: 'feature' })]],
        ['a fork', [run({ head_repository: { full_name: 'someone/viafrei-mcp' } })]],
        ['another workflow', [run({ path: '.github/workflows/mutation.yml' })]],
        ['an older success under a newer failure', [run({ id: 1 }), run({ id: 2, created_at: '2026-11-22T11:00:00Z', conclusion: 'failure' })]],
        ['the first attempt passed, the re-run failed', [run({ id: 1, run_attempt: 1 }), run({ id: 1, run_attempt: 2, conclusion: 'failure' })]],
    ]) check(`red on ${label}`, !judgeCi(runs, sha, repo).ok);
    check('red on a sha that is not 40-hex', !judgeCi([run()], 'v2.7.0', repo).ok);
    // Item 4 of the 2.7.11 round: an image run refused while CI was still going said only that.
    const going = judgeCi([run({ status: 'in_progress', conclusion: null })], sha, repo).lines.join('\n');
    check('a run still going says how to recover: re-run this job once it finished', going.includes('Recover: once that run has finished green, re-run this job'), going);
    let threw = false;
    try { runsOf({ message: 'Bad credentials' }); } catch { threw = true; }
    check('a listing without workflow_runs is an error, never green', threw);
    check('the slurped pages are read together', runsOf([{ workflow_runs: [run()] }, { workflow_runs: [run({ id: 2 })] }]).length === 2);
}

console.log('image-smoke.sh: non-root, read-only, /healthz');
{
    const smoke = read('scripts/image-smoke.sh');
    check('runs with a read-only root, uid 10001, no capabilities, no new privileges', smoke.includes('--read-only --tmpfs /tmp --user 10001:10001 --cap-drop ALL --security-opt no-new-privileges'));
    check('probes /healthz for 200', smoke.includes('"http://127.0.0.1:$port/healthz"') && smoke.includes('[[ $status == 200 ]] || fail'));
    check('asserts the uid and the read-only root from inside', smoke.includes('[[ $uid == 10001 ]] || fail') && smoke.includes("ReadonlyRootfs}}' \"$name\") == true ]] || fail"));
    check('asserts SIGTERM exits 143', smoke.includes('[[ $code == 143 ]] || fail'));
    check('removes only its own container', !/docker (rm|kill|stop)[^\n]*\$\(/u.test(smoke) && smoke.includes('name="viafrei-mcp-smoke-$$-$RANDOM"'));
}

console.log('server/Dockerfile: pinned, non-root, runtime only');
{
    const df = read('server/Dockerfile');
    const froms = [...df.matchAll(/^FROM (\S+)/gmu)].map((m) => m[1]);
    check('two stages on one base, pinned by digest', froms.length === 2 && froms[0] === froms[1] && /^node:\d+\.\d+\.\d+-alpine[\d.]+@sha256:[0-9a-f]{64}$/u.test(froms[0]), froms.join(' '));
    check('the runtime runs as uid 10001', /^USER 10001:10001$/mu.test(df) && df.lastIndexOf('USER 10001:10001') > df.lastIndexOf('FROM '));
    check('npm and npx are removed from the runtime', df.includes('rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx'));
    check('dev dependencies are pruned before the copy', df.includes('npm prune --omit=dev'));
    check('the runtime copies only node_modules, dist, package.json, the catalogue and the words of the facts', [...df.slice(df.lastIndexOf('FROM ')).matchAll(/^COPY (.+)$/gmu)].map((m) => m[1]).join(' | ') === '--from=build /src/node_modules ./node_modules | --from=build /src/dist ./dist | package.json ./ | catalogue/catalogue.json catalogue/fact-words.json ./catalogue/');
    check('a HEALTHCHECK on /healthz', /HEALTHCHECK[\s\S]*\/healthz/u.test(df));
    check('the HEALTHCHECK asks the configured port (MCP_PORT, then PORT), not a fixed one', /HEALTHCHECK[\s\S]*process\.env\.MCP_PORT\|\|process\.env\.PORT\|\|'8787'[\s\S]*'http:\/\/127\.0\.0\.1:'\+p\+'\/healthz'/u.test(df));
    const ignore = read('server/.dockerignore').split('\n').filter((l) => l && !l.startsWith('#'));
    check('the build context lets in only what it names', ignore[0] === '*' && ignore.every((l) => l === '*' || l.startsWith('!') || l === 'src/**/*.test.ts'), ignore.join(' '));
    check('no test, mock or env file is let in', !ignore.some((l) => /^!(test|mock|\.env|dist|node_modules)/u.test(l)));
}

/** What in .github/dependabot.yml would let its pull requests take the machines from our own work. */
function dependabotFaults(text) {
    const entries = text.split(/^ {2}- (?=package-ecosystem: )/mu).slice(1);
    if (entries.length === 0) return ['it watches nothing'];
    return entries.flatMap((e) => [
        [/^ {4}rebase-strategy: disabled$/mu, 'every merge restarts its pull requests'],
        [/^ {6}time: "2[23]:\d\d"\n {6}timezone: Europe\/Berlin$/mu, 'it does not run in its slot at night'],
        [/^ {4}open-pull-requests-limit: [0-2]\b/mu, 'more than two of its pull requests may be open'],
        [/^ {8}applies-to: security-updates\n {8}patterns: \["\*"\]$/mu, 'each security update is a pull request of its own'],
    ].flatMap(([want, fault]) => (want.test(e) ? [] : [fault])));
}

console.log("Dependabot takes no machine from our own work");
{
    const text = read('.github/dependabot.yml');
    check('the committed file has no fault', dependabotFaults(text).length === 0, dependabotFaults(text).join('; '));
    check('a file that watches nothing is refused', dependabotFaults('version: 2\n').length === 1);
    for (const [from, to, fault] of [
        ['    rebase-strategy: disabled\n', '', 'every merge restarts its pull requests'],
        ['time: "23:', 'time: "12:', 'it does not run in its slot at night'],
        ['open-pull-requests-limit: 0', 'open-pull-requests-limit: 5', 'more than two of its pull requests may be open'],
        ['applies-to: security-updates', 'applies-to: version-updates', 'each security update is a pull request of its own'],
    ]) check(`reported: ${fault}`, text.includes(from) && dependabotFaults(text.replace(from, to)).join() === fault);
}

console.log("Stryker's own test configuration");
{
    // CI runs this test without the server's packages, so nothing it reads there may import one (a laptop has them).
    const importsOf = (file, seen = new Map()) => {
        if (seen.has(file)) return seen;
        const names = [...read(file).matchAll(/^(?:import|export)\b[^;]*?\bfrom "([^"]+)"|^import "([^"]+)"/gmu)].map((m) => m[1] ?? m[2]);
        seen.set(file, names);
        for (const n of names) if (n.startsWith('.')) importsOf(join(dirname(file), n), seen);
        return seen;
    };
    const packages = [...importsOf('server/stryker.config.mjs').values()].flat().filter((n) => !n.startsWith('.') && !n.startsWith('node:'));
    check('the configuration imports no package', packages.length === 0, packages.join(' '));
    const stryker = (await import('../server/stryker.config.mjs')).default;
    const main = read('server/vitest.config.ts');
    const own = read(`server/${stryker.vitest?.configFile}`);
    check('every run of the suite starts at the same moment, whatever the day', [main, own, read('server/vitest.static.config.ts')].every((text) => /setupFiles:\s*\[[^\]]*test\/suite-clock\.ts"/u.test(text)) && existsSync(join(ROOT, 'server/test/suite-clock.ts')));
    const argvOf = (text) => /execArgv:\s*\[([^\]]*)\]/u.exec(text)?.[1] ?? '?';
    check('the main suite keeps --expose-gc, and Stryker runs on a config without a V8 flag, which its threads refuse', argvOf(main).includes('--expose-gc') && argvOf(own).trim() === '' && !own.includes('mergeConfig('));
    check('the garbage-collection case is left out there alone, by name', !main.includes('MUTATION_NO_GC') && /MUTATION_NO_GC:\s*"1"/u.test(own) && /it\.skipIf\(process\.env\.MUTATION_NO_GC === "1"\)\("a held stream survives a garbage collection/u.test(read('server/test/transport/session-cap.test.ts')));
    const testMs = Number(/testTimeout:\s*([\d_]+)/u.exec(own)?.[1]?.replaceAll('_', '') ?? NaN);
    check("a hanging test fails before Stryker's own limit", testMs > 0 && testMs < stryker.timeoutMS);
    check('a mutant has time for the whole suite while others run beside it', stryker.timeoutFactor >= 3);
    check('the files share one worker, and every file starts with fresh modules', /isolate: false/u.test(own) && own.includes('test/fresh-modules.ts') && existsSync(join(ROOT, 'server/test/fresh-modules.ts')));
    // Stryker changes the sources in place, so a case that reads them would see its code and fail the first run.
    check('the cases that read the sources are left out there alone, by one variable and no list of names', !main.includes('SOURCES_INSTRUMENTED') && /SOURCES_INSTRUMENTED:\s*"1"/u.test(own) && !/\bexclude:/u.test(own)
        && /itReadsSources = it\.skipIf\(process\.env\["SOURCES_INSTRUMENTED"\] === "1"\)/u.test(read('server/test/source-text.ts')));
    check('and a test holds every other test file to that one way of reading them', /it\("no other test file reads a file under src"/u.test(read('server/test/source-text.test.ts')));
}

console.log(`\n${String(passed())} passed, ${String(failures.length)} failed`);
process.exit(failures.length === 0 ? 0 : 1);
