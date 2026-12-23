#!/usr/bin/env node
/**
 * check-source-names.mjs passes on the code as committed and says no to each planted fault: a source's id, an id inside
 * a pattern, a decision by an id nobody listed, a source's name in a text or in the catalogue, an exception nothing
 * needs and one without a reason. Text about places, our own fields and comments are left alone.
 *
 *   node scripts/check-source-names.test.mjs
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createChecker } from './check-harness.mjs';
import { familiesOf, findingsIn, judge, namesInCatalogue, register } from './check-source-names.mjs';

const { check, failures, passed } = createChecker();
const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = join(HERE, 'check-source-names.mjs');
const load = (dir) => { try { return createRequire(join(HERE, dir, 'x.js'))('typescript'); } catch { return undefined; } };
const ts = load('..') ?? load('../server');

console.log('the code as committed');
{
    const r = spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8' });
    check('the gate exits 0', r.status === 0, `${r.status} ${r.stderr.slice(0, 600)}`);
    const known = register(readFileSync(join(HERE, '..', 'SOURCES.md'), 'utf8'));
    check('the register is read from SOURCES.md', known.ids.length >= 200 && known.ids.includes('autobahn') && known.names.includes('Autobahn GmbH des Bundes'), `${known.ids.length} ids, ${known.names.length} names`);
    check('a town is no source name', !known.names.some((n) => /^Stadt /u.test(n)), known.names.filter((n) => /^Stadt /u.test(n)).join());
}

const known = { ids: ['city_lifts', 'osm'], names: ['Musterwerke GmbH'] };
const of = (code) => findingsIn(ts, 'x.ts', code, known).map((f) => `${f.rule}: ${f.name}`).join('; ');

console.log('each planted fault is reported');
for (const [label, code, want] of [
    ['an id', 'const x = "city_lifts";', 'a source id: city_lifts'],
    ['an id in a list', 'const x = new Set(["a", "osm"]);', 'a source id: osm'],
    ['an id inside a pattern', 'const x = /^city_lifts/u;', 'a source id: city_lifts'],
    ['a new id compared with a field', 'if (r.sourceFamily === "never_listed") f();', 'decides by a source id: "never_listed"'],
    ['the comparison turned round', 'if ("never_listed" !== a?.family) f();', 'decides by a source id: "never_listed"'],
    ['a prefix of a field', 'if (a.family.startsWith("never")) f();', 'decides by a source id'],
    ['a pattern on a field', 'if (/^never/u.test(d.realtimeSource)) f();', 'decides by a source id'],
    ['a list searched for a field', 'if (["never", "other"].includes(a.family)) f();', 'decides by a source id'],
    ['a switch on a field', 'switch (a.registerId) { default: f(); }', 'decides by a source id: a.registerId'],
    ['a publisher in a text', 'const x = "laut Musterwerke GmbH";', 'a source name: Musterwerke GmbH'],
    ['a short name in a template', 'const x = `Daten: ${y} von FlixBus`;', 'a source name: FlixBus'],
]) check(`${label} is reported`, of(code).includes(want), of(code));

console.log('what is no source name passes');
for (const [label, code] of [
    ['a comment', '// city_lifts by Musterwerke GmbH\nconst x = 1;'],
    ['an import', 'import { a } from "./osm";'],
    ['a type', 'type X = { from: "osm" | "other" };'],
    ['another field', 'if (r.kind === "roadworks") f();'],
    ['a field compared with a field', 'if (a.family === b.sourceFamily) f();'],
    ['a longer word', 'const x = "Musterwerke GmbHs osmose";'],
]) check(`${label} is left alone`, of(code) === '', of(code));

console.log('the catalogue, the contract and the exceptions');
{
    const names = namesInCatalogue(ts, JSON.stringify({ tools: [{ description: 'bikes (Musterwerke GmbH; Donkey Republic), osm' }] }), known).map((f) => f.name).join();
    check('a name in a description is reported, an id there is not', names === 'Musterwerke GmbH,Donkey Republic', names);
    check('the contract\'s families are read', familiesOf('{"family": "a_b", "sourceFamily":"c"}').join() === 'a_b,c');
    const findings = [{ file: 'server/src/a.ts', name: 'X' }, { file: 'server/src/tools/b.ts', name: 'X' }, { file: 'server/src/a.ts', name: 'Y' }];
    const reason = 'a reason long enough to say why';
    const j = (e) => judge(findings, e);
    check('an exception holds for its file alone', j([{ name: 'X', files: ['server/src/a.ts'], reason }]).open.length === 2);
    check('a directory holds for its files', j([{ name: 'X', files: ['server/src/'], reason }]).open.map((f) => f.name).join() === 'Y');
    check('a whole file may be excepted', j([{ name: '*', files: ['server/src/a.ts'], reason }]).open.length === 1);
    check('an exception nothing needs is reported', j([{ name: 'Z', files: ['server/src/'], reason }]).unused.length === 1);
    check('an exception without a reason is reported', j([{ name: 'X', files: ['server/src/'], reason: 'why' }]).unreasoned.length === 1);
}

console.log(`\ncheck-source-names self-test: ${passed()} passed, ${failures.length} failed`);
process.exit(failures.length === 0 ? 0 : 1);
