#!/usr/bin/env node
// The small gates of CI and the release, each run for real against a stub `gh` and a throwaway repository: every one
// must say yes to the good case and no to each bad one. Offline.
//
//   node scripts/release-scripts.test.mjs        exit 0 when every case passes
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createChecker } from './check-harness.mjs';
import { exitOrHang, resolveTool, runTool } from './tools.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const { check, failures, passed } = createChecker();
const work = mkdtempSync(join(tmpdir(), 'viafrei-release-scripts-'));
const REPO = 'mavrovde/viafrei-mcp';

/** Runs a script in `cwd`; `gh` maps a part of the request to its answer (null: the request fails). */
function run(script, args, { gh = {}, env = {}, cwd = work } = {}) {
    const stub = join(work, 'gh');
    const cases = Object.entries(gh).map(([part, answer]) => `  *'${part}'*) ${answer === null ? 'echo refused >&2; exit 1' : `cat <<'ANSWER'\n${answer}\nANSWER\n`} ;;`);
    writeFileSync(stub, `#!/bin/bash\ncase "$*" in\n${cases.join('\n')}\n  *) echo "stub: unexpected $*" >&2; exit 9 ;;\nesac\n`);
    chmodSync(stub, 0o755);
    try {
        const out = runTool(resolveTool('bash'), [join(HERE, script), ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GITHUB_OUTPUT: '/dev/null', GH_REPO: REPO, GH_BIN: stub, ...env } });
        return { code: 0, out };
    } catch (error) {
        const { code, stdout } = exitOrHang(error, 'release-scripts self-test');
        return { code, out: stdout };
    }
}
const git = (cwd, ...args) => runTool(resolveTool('git'), ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

console.log('needs-green.sh: a job that did not succeed is red, a skipped one too');
{
    const needs = (o) => JSON.stringify(Object.fromEntries(Object.entries({ tree: 'success', a: 'success', b: 'success', ...o }).map(([k, result]) => [k, { result, outputs: {} }])));
    const judge = (o, green = '') => run('needs-green.sh', [], { env: { NEEDS: needs(o), GREEN: green } }).code;
    check('every job succeeded: green', judge({}) === 0);
    for (const result of ['failure', 'cancelled', 'skipped']) check(`one job ${result}: red`, judge({ b: result }) === 1);
    check('the tree is green and every job was skipped: green', judge({ a: 'skipped', b: 'skipped' }, 'true') === 0);
    check('the tree is green and one job failed: red', judge({ a: 'skipped', b: 'failure' }, 'true') === 1);
    check('every job skipped without a green tree: red', judge({ a: 'skipped', b: 'skipped' }) === 1);
    check('the tree job itself failed: red', judge({ tree: 'failure', a: 'skipped', b: 'skipped' }, 'true') === 1);
    check('no results at all: refused', run('needs-green.sh', [], { env: { NEEDS: '' } }).code === 2 && run('needs-green.sh', [], { env: { NEEDS: '{}' } }).code === 2);
}

console.log('tree-green.sh: only a completed, green CI run on exactly this tree');
{
    const tree = 'a'.repeat(40);
    const ask = (gh, arg = tree) => run('tree-green.sh', [arg], { gh });
    const says = (r, yes) => r.code === 0 && r.out.trimEnd().endsWith(`green=${yes}`);
    const list = `actions/artifacts?name=green-${tree}`;
    check('a green CI run wrote it: yes', says(ask({ [list]: '71', 'actions/runs/71': '.github/workflows/ci.yml completed success' }), true));
    check('no artefact: no', says(ask({ [list]: '' }), false));
    check('the listing cannot be read: no', says(ask({ [list]: null }), false));
    for (const [label, answer] of [['a red run', '.github/workflows/ci.yml completed failure'], ['a run still going', '.github/workflows/ci.yml in_progress null'], ['another workflow', '.github/workflows/mutation.yml completed success'], ['a run that cannot be read', null]]) {
        check(`${label}: no`, says(ask({ [list]: '71', 'actions/runs/71': answer }), false));
    }
    check('not a tree: a wrong call', ask({}, 'main').code === 2);
    // A release's mutants: the same question of another workflow, by the release they were counted from.
    const judged = (gh, args = ['mutants-v1.2.0', 'mutation-release.yml']) => run('tree-green.sh', [tree, ...args], { gh });
    const mutants = `actions/artifacts?name=mutants-v1.2.0-${tree}`;
    const yes = judged({ [mutants]: '81', 'actions/runs/81': '.github/workflows/mutation-release.yml completed success' });
    check('the mutants judged on the proposal: yes, by that run', says(yes, true) && yes.out.includes('\nrun=81\n'), yes.out);
    for (const [label, gh] of [
        ['judged against another release', { [`actions/artifacts?name=mutants-v1.1.0-${tree}`]: '81', 'actions/runs/81': '.github/workflows/mutation-release.yml completed success' }],
        ['a green CI run under that name', { [mutants]: '81', 'actions/runs/81': '.github/workflows/ci.yml completed success' }],
        ['a red run', { [mutants]: '81', 'actions/runs/81': '.github/workflows/mutation-release.yml completed failure' }],
        ['a run still going', { [mutants]: '81', 'actions/runs/81': '.github/workflows/mutation-release.yml in_progress null' }],
        ['none', { [mutants]: '' }],
        ['a listing that cannot be read', { [mutants]: null }],
    ]) {
        const r = judged(gh);
        check(`the mutants, ${label}: no`, says(r, false) && !r.out.includes('run='), r.out);
    }
    check('a name without its workflow, or another name: a wrong call', judged({}, ['mutants-v1.2.0']).code === 2 && judged({}, ['mutants-', 'mutation-release.yml']).code === 2);
}

console.log('mutation-base.sh: the last published release a change is counted from');
{
    const ask = (published, version, on) => run('mutation-base.sh', [version, on], { gh: { 'releases?per_page=100': published } });
    const is = (r, base) => r.code === 0 && r.out.trim() === base;
    const list = 'v1.10.0\nv1.9.1\nv1.2.0';
    check('a proposal and its tag: the newest published one below, by version and not by letter', is(ask(list, 'v1.10.2', 'branch'), 'v1.10.0') && is(ask(list, 'v1.10.2', 'tag'), 'v1.10.0'));
    check('a version published already: itself on a branch, the one below on its tag', is(ask(list, 'v1.10.0', 'branch'), 'v1.10.0') && is(ask(list, 'v1.10.0', 'tag'), 'v1.9.1'));
    check('a newer one published is no base', is(ask(list, 'v1.9.2', 'tag'), 'v1.9.1'));
    check('none published: none', is(ask('', 'v0.1.0', 'tag'), '') && is(ask('nightly', 'v0.1.0', 'branch'), ''));
    check('the releases cannot be read: red', ask(null, 'v1.10.2', 'tag').code === 1);
    check('a wrong call is refused', ask(list, '1.10.2', 'tag').code === 2 && ask(list, 'v1.10.2', 'main').code === 2);
}

console.log('release-checks.sh: the mutants and the real API, both with success');
{
    const ok = 'success Release gate\nsuccess Mutation / Mutation testing\nsuccess Server e2e (real API)';
    const ask = (id, jobs) => run('release-checks.sh', ['v1.2.3'], { gh: { 'publish.yml/runs?branch=v1.2.3': id, 'actions/runs/9/jobs': jobs } }).code;
    check('both passed: yes', ask('9', ok) === 0);
    check('no release run: no', ask('', ok) === 1);
    for (const job of ['Mutation / Mutation testing', 'Server e2e (real API)']) {
        for (const result of ['failure', 'skipped', 'cancelled', 'null']) check(`'${job}' ${result}: no`, ask('9', ok.replace(`success ${job}`, `${result} ${job}`)) === 1);
    }
    check('the jobs cannot be read: no', ask('9', null) === 1);
}

console.log('release-gate.sh: an annotated tag of main with both versions and green CI');
{
    const origin = join(work, 'origin.git');
    const repo = join(work, 'repo');
    git(work, 'init', '-q', '--bare', '-b', 'main', origin);
    git(work, 'init', '-q', '-b', 'main', repo);
    git(repo, 'remote', 'add', 'origin', origin);
    mkdirSync(join(repo, 'scripts'));
    mkdirSync(join(repo, 'server'));
    copyFileSync(join(HERE, 'ci-gate.mjs'), join(repo, 'scripts', 'ci-gate.mjs'));
    const commit = (version, server = version) => {
        writeFileSync(join(repo, 'package.json'), JSON.stringify({ version }));
        writeFileSync(join(repo, 'server', 'package.json'), JSON.stringify({ version: server }));
        git(repo, 'add', '-A');
        git(repo, 'commit', '-q', '-m', version);
        return git(repo, 'rev-parse', 'HEAD');
    };
    commit('1.2.2');
    git(repo, 'tag', '-a', 'v1.2.2', '-m', 'x');
    const good = commit('1.2.3');
    git(repo, 'tag', '-a', 'v1.2.3', '-m', 'x');
    const uneven = commit('1.2.4', '1.2.3');
    git(repo, 'tag', '-a', 'v1.2.4', '-m', 'x');
    git(repo, 'push', '-q', 'origin', 'main');
    const aside = commit('1.2.5');
    git(repo, 'tag', '-a', 'v1.2.5', '-m', 'x');
    const ci = (sha, o = {}) => JSON.stringify([{ workflow_runs: [{ id: 1, path: '.github/workflows/ci.yml', head_sha: sha, head_branch: 'main', event: 'push', status: 'completed', conclusion: 'success', created_at: '2026-01-01T00:00:00Z', head_repository: { full_name: REPO }, ...o }] }]);
    const ask = (tag, sha, { runs = ci(sha), type = 'tag', ref = `refs/tags/${tag}` } = {}) => {
        git(repo, 'checkout', '-q', sha);
        return run('release-gate.sh', [], { cwd: repo, env: { GITHUB_REF: ref, GITHUB_SHA: sha }, gh: { [`git/ref/tags/${tag}`]: type, 'actions/runs?head_sha=': runs } });
    };
    const yes = ask('v1.2.3', good);
    check('the good tag: yes, with its version, minor and commit', yes.code === 0 && yes.out.includes('version=1.2.3\nminor=1.2\n') && yes.out.includes(`commit=${good}`), yes.out);
    check('an older tag is not the highest', yes.out.includes('highest=false\nhighest_in_minor=false'), yes.out);
    check('a branch: no', ask('v1.2.3', good, { ref: 'refs/heads/main' }).code === 1);
    check('a tag with a suffix: no', ask('v1.2.3-rc1', good).code === 1);
    check('a lightweight tag: no', ask('v1.2.3', good, { type: 'commit' }).code === 1);
    check('the two versions differ: no', ask('v1.2.4', uneven).code === 1);
    check('a commit that is not on main: no', ask('v1.2.5', aside).out.includes('not on main'));
    check('the tag moved after the run started: no', run('release-gate.sh', [], { cwd: repo, env: { GITHUB_REF: 'refs/tags/v1.2.5', GITHUB_SHA: good }, gh: { 'git/ref/tags': 'tag' } }).code === 1);
    for (const [label, runs] of [['red CI', ci(good, { conclusion: 'failure' })], ['CI still running', ci(good, { status: 'in_progress', conclusion: null })], ['no CI run', '[{"workflow_runs": []}]'], ['CI cannot be read', null]]) {
        check(`${label}: no`, ask('v1.2.3', good, { runs }).code === 1);
    }

    console.log('mutation-night.sh: every mutant once a night, and one issue for a red one');
    check('its self-test passes', run('mutation-night.test.sh', []).code === 0);
}

rmSync(work, { recursive: true, force: true });
console.log(`\n${String(passed())} passed, ${String(failures.length)} failed`);
process.exit(failures.length === 0 ? 0 : 1);
