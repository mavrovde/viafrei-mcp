#!/usr/bin/env node
/** The self-test of check-links.mjs, on made-up documents: what is right passes, and each planted fault is found. */
import { judgeDocs } from './check-links.mjs';

const judge = (readme) => judgeDocs(new Map([
  ['README.md', readme],
  ['guide/a.md', '# One `two`\n\n# Same\n\n# Same\n\n`src/x.ts` and `b.ts`'],
  ['guide/src/x.ts', ''],
  ['src/y.ts', ''],
]), ['lint']);
const own = 'https://github.com/mavrovde/viafrei-mcp/blob/main/';

const cases = [
  ['what exists', '# 🧰 Here\n[a](guide/a.md) [b](guide/a.md#one-two) [c](guide/a.md#same-1) [d](#-here) [e](guide) `src/y.ts` `src/` `/v1/x` `npm run lint` '
    + `[f](https://github.com/mavrovde/viafrei-api/issues) [g](${own}guide/a.md#same)\n\`\`\`sh\ncat src/none.ts\n\`\`\``, null],
  ['a dead link', '[x](guide/none.md)', 'no file for the link guide/none.md'],
  ['a dead heading', '[x](guide/a.md#none)', 'no heading for the link guide/a.md#none'],
  ['a dead heading of its own', '[x](#none)', 'no heading for the link #none'],
  ['a dead link to its own file on GitHub', `[x](${own}none.md)`, `no file for the link ${own}none.md`],
  ['a missing file', '`src/none.ts`', 'no file src/none.ts'],
  ['a missing script', '`npm run none`', 'no script none'],
  ['a project that is not public', '[x](https://github.com/mavrovde/none)', 'a link to a project that is not public: none'],
];
let failed = 0;
for (const [name, text, fault] of cases) {
  const got = judge(text).join('\n');
  const want = fault === null ? '' : `README.md: ${fault}`;
  if (got !== want) {
    failed++;
    console.log(`  ✗ ${name}: want "${want}", got "${got}"`);
  }
}
console.log(`check-links self-test: ${cases.length - failed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
