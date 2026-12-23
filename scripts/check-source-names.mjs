#!/usr/bin/env node
/**
 * The server knows no source by name: which sources there are, how each is credited and what its terms ask comes from
 * the API's answers or from the API's list of sources, read at run time. So a source added to the API appears in the
 * answers without a release. This gate reads the server's code and its catalogue and refuses
 *
 *   1. a source's id: a text that is one of the register's ids (SOURCES.md's table) or one of the family ids the API's
 *      contract names, whole or as a part of a pattern;
 *   2. a decision by an id, known or not: a source field (family, sourceFamily, realtimeSource, registerId) compared
 *      with, searched for or matched against a text written in the code;
 *   3. a source's name in a text: the publishers of SOURCES.md's credit lines, and the short names below.
 *
 * What may stay is in source-names-exceptions.json, each entry with its reason and the files it holds for; an entry no
 * file needs any more is reported too, so the list only gets shorter.
 *
 *   node scripts/check-source-names.mjs      exit 0 none, 1 findings, 2 could not check (a failure, never a pass)
 */
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = join(dirname(fileURLToPath(import.meta.url)), '..');
const FIELD = /(?:^|\.|\?\.|!\.)(?:family|sourceFamily|realtimeSource|registerId)!?$/u;
/** Names a sentence uses for a source, which no credit line spells the same way. */
const SHORT = ['Autobahn GmbH', 'Mobilithek', 'Tankerkönig', 'MTS-K', 'Toll Collect', 'DELFI', 'DWD', 'Bundesnetzagentur', 'Deutsche Bahn', 'OpenStreetMap', 'FlixBus', 'FlixTrain', 'nextbike', 'Donkey Republic', 'VBB', 'VVS', 'MVG', 'HVV', 'KVB', 'MyRadl', 'VAG_Rad', 'GeoNames', 'BASt', 'Contargo', 'ParkenDD'];

/** SOURCES.md's table: each source's id and the publisher its credit line names. */
export function register(page) {
    const rows = [...page.matchAll(/^\| `([a-z0-9_-]+)` \| ([^|]+)\|/gmu)];
    const names = rows.flatMap(([, , line]) => {
        const rest = line.slice(line.indexOf(': ') + 1).trim();
        const cut = [' via ', ', ', ' — ', ' (', ' / ', ' – '].map((m) => rest.indexOf(m)).filter((i) => i > 0);
        const name = rest.slice(0, cut.length === 0 ? undefined : Math.min(...cut)).replace(/^(?:©|Die)\s+/u, '').trim();
        // A town or a Kreis is a place first, which the answers name: only an office's or a company's name is looked for.
        return /^(?:Stadt|Landeshauptstadt|Hansestadt|Kreis|Landkreis|Freie)\s/u.test(name) ? [] : [name];
    });
    return { ids: rows.map(([, id]) => id), names: names.filter((n) => n.length >= 6 && /\s/u.test(n)) };
}

/** The family ids the API's contract names in its examples. */
export const familiesOf = (contract) => [...contract.matchAll(/"(?:family|sourceFamily)":\s*"([a-z0-9_-]+)"/gu)].map((m) => m[1]);

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
/** `known`: { ids, names }. Every finding: { rule, name, line, text }. */
export function findingsIn(ts, file, text, known) {
    const ids = new Set(known.ids);
    const words = new RegExp(`(?<![\\p{L}\\d_])(${[...new Set([...known.names, ...SHORT])].sort((a, b) => b.length - a.length).map(escape).join('|')})(?![\\p{L}\\d_])`, 'gu');
    const parts = [...ids].filter((x) => x.includes('_')).map(escape);
    const inPattern = parts.length === 0 ? /(?!)/gu : new RegExp(`(?<![a-z0-9_])(${parts.join('|')})(?![a-z0-9_])`, 'gu');
    const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    const out = [];
    const add = (node, rule, name) => out.push({ rule, name, line: tree.getLineAndCharacterOfPosition(node.getStart()).line + 1, text: node.getText().replace(/\s+/gu, ' ').slice(0, 120) });
    const literal = (n) => (ts.isStringLiteralLike(n) && n.text !== '') || ts.isRegularExpressionLiteral(n) || (ts.isArrayLiteralExpression(n) && n.elements.some(literal)) || (ts.isNewExpression(n) && (n.arguments ?? []).some(literal));
    const isField = (n) => FIELD.test(n.getText());
    const visit = (n) => {
        // A type decides nothing, and an import names a file.
        if (ts.isImportDeclaration(n) || ts.isLiteralTypeNode(n)) return;
        if (ts.isBinaryExpression(n) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(n.operatorToken.kind)
            && ((isField(n.left) && literal(n.right)) || (isField(n.right) && literal(n.left)))) add(n, 'decides by a source id', literal(n.right) ? n.right.getText() : n.left.getText());
        if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) {
            const on = n.expression.expression;
            if ((isField(on) && n.arguments.some(literal)) || (literal(on) && n.arguments.some(isField))) add(n, 'decides by a source id', n.getText().slice(0, 60));
        }
        if (ts.isSwitchStatement(n) && isField(n.expression)) add(n, 'decides by a source id', n.expression.getText());
        if (ts.isStringLiteralLike(n) || ts.isRegularExpressionLiteral(n) || [ts.SyntaxKind.TemplateHead, ts.SyntaxKind.TemplateMiddle, ts.SyntaxKind.TemplateTail].includes(n.kind)) {
            if (ids.has(n.text)) add(n, 'a source id', n.text);
            else for (const m of n.text.matchAll(inPattern)) add(n, 'a source id', m[1]);
            for (const m of n.text.matchAll(words)) add(n, 'a source name', m[1]);
        }
        ts.forEachChild(n, visit);
    };
    visit(tree);
    return out;
}

/** The catalogue's descriptions: names only (an id is no word of a description). */
export function namesInCatalogue(ts, text, known) {
    return findingsIn(ts, 'catalogue.ts', `const c = ${text};`, { ids: [], names: known.names });
}

/** The findings no exception covers, and the exceptions nothing needs. */
export function judge(findings, exceptions) {
    const used = new Set();
    const open = findings.filter((f) => {
        const i = exceptions.findIndex((e) => e.name === f.name && e.files.some((x) => x === f.file || (x.endsWith('/') && f.file.startsWith(x))));
        if (i >= 0) used.add(i);
        const whole = exceptions.findIndex((e) => e.name === '*' && e.files.includes(f.file));
        if (whole >= 0) used.add(whole);
        return i < 0 && whole < 0;
    });
    return { open, unused: exceptions.filter((_, i) => !used.has(i)), unreasoned: exceptions.filter((e) => (e.reason ?? '').length < 20) };
}

export function filesOf(root, dir = 'server/src') {
    return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesOf(root, `${dir}/${e.name}`) : e.name.endsWith('.ts') ? [`${dir}/${e.name}`] : []));
}

function main() {
    const refuse = (m) => { console.error(`check-source-names: CANNOT CHECK - ${m}`); process.exit(2); };
    const read = (p) => { try { return readFileSync(join(HERE, p), 'utf8'); } catch (e) { return refuse(`${p}: ${e.message}`); } };
    let ts;
    try { ts = createRequire(join(HERE, 'x.js'))('typescript'); } catch { try { ts = createRequire(join(HERE, 'server', 'x.js'))('typescript'); } catch { refuse('typescript is not installed'); } }
    const known = register(read('SOURCES.md'));
    if (known.ids.length < 200) refuse(`SOURCES.md's table gave ${known.ids.length} ids, not the register`);
    known.ids.push(...familiesOf(read('server/test/fixtures/api-openapi.json')), ...familiesOf(read('server/test/fixtures/api-proposed.json')));
    const exceptions = JSON.parse(read('scripts/source-names-exceptions.json')).exceptions;
    const files = filesOf(HERE).filter((f) => f !== 'server/src/api/operations.ts');
    if (files.length < 50) refuse(`only ${files.length} files under server/src`);
    const findings = [...files.flatMap((f) => findingsIn(ts, f, read(f), known).map((x) => ({ file: f, ...x }))), ...namesInCatalogue(ts, read('catalogue.json'), known).map((x) => ({ file: 'catalogue.json', ...x }))];
    const { open, unused, unreasoned } = judge(findings, exceptions);
    for (const f of open) console.error(`${f.file}:${f.line} ${f.rule}: ${f.name} | ${f.text}`);
    for (const e of unused) console.error(`source-names-exceptions.json: "${e.name}" (${e.files.join(', ')}) is needed no more: remove it`);
    for (const e of unreasoned) console.error(`source-names-exceptions.json: "${e.name}" gives no reason`);
    if (open.length + unused.length + unreasoned.length > 0) {
        console.error(`check-source-names: ${open.length} source names in the code. Take the fact from the API's answer (server/src/sources.ts) instead.`);
        process.exit(1);
    }
    console.log(`check-source-names: ${files.length} files and the catalogue name no source beyond the ${exceptions.length} reasoned exceptions`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
