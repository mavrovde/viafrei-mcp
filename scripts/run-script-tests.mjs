#!/usr/bin/env node
// Runs every self-test beside the scripts (scripts/*.test.mjs and *.test.sh), one program per processor at a time. They
// are found, not listed, so a new one cannot be forgotten. The slow ones of CI's leak-sweep job are named and left out.
//
//   node scripts/run-script-tests.mjs        exit 0 when every one passed, 1 otherwise, 2 when none was found
import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exitOf, resolveTool, runToolAsync } from './tools.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
/** Run by `npm run test:gate` and `npm run test:leaks`. */
const ELSEWHERE = new Set(['check-tarball.test.mjs', 'check-leaks.test.mjs', 'person-names.test.mjs']);

const tests = readdirSync(HERE).filter((f) => /\.test\.(?:mjs|sh)$/u.test(f) && !ELSEWHERE.has(f)).sort();
if (tests.length === 0) {
    console.error('run-script-tests: found no test, so nothing was tested');
    process.exit(2);
}

const results = new Map();
const todo = [...tests];
const worker = async () => {
    for (let f = todo.shift(); f !== undefined; f = todo.shift()) {
        const start = Date.now();
        let outcome = { code: 0, stdout: '' };
        try {
            await runToolAsync(f.endsWith('.sh') ? resolveTool('bash') : process.execPath, [join(HERE, f)], { cwd: join(HERE, '..'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
        } catch (error) {
            outcome = exitOf(error);
            if (outcome.timedOut) outcome.stdout = `${outcome.reason}\n${outcome.stdout}`;
        }
        results.set(f, outcome);
        console.log(`${outcome.code === 0 ? 'PASS' : 'FAIL'}  ${f} (${((Date.now() - start) / 1000).toFixed(1)} s)`);
    }
};
await Promise.all(Array.from({ length: availableParallelism() }, worker));

const failed = tests.filter((f) => results.get(f)?.code !== 0);
for (const f of failed) console.log(`\n--- ${f}\n${results.get(f)?.stdout ?? 'never ran'}`);
console.log(`\n${tests.length - failed.length} of ${tests.length} script tests passed`);
process.exit(failed.length === 0 ? 0 : 1);
