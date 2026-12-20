const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const file = path.join(__dirname, '../../src/minify.js');
const code = fs.readFileSync(file, 'utf8');
const fn = code.slice(code.indexOf('function loadEsbuild()'), code.indexOf('const esbuild = loadEsbuild();'));
function run(env, resolver) {
 const sandbox = { process: {env}, require: resolver, Error };
 vm.runInNewContext(fn + '\nresult = loadEsbuild();', sandbox);
 return sandbox.result;
}
test('build resolves local dependency when override is absent', () => {
 const calls = [], expected = { transformSync() {} };
 const result = run({}, name => { calls.push(name); if (name === 'esbuild') return expected; const e = new Error(`Cannot find module '${name}'`); e.code = 'MODULE_NOT_FOUND'; throw e; });
 assert.equal(result, expected); assert.deepEqual(calls, ['esbuild']);
});
test('build prioritizes explicit dependency override', () => {
 const expected = {};
 assert.equal(run({ESBUILD_PATH:'/test/esbuild'}, name => { assert.equal(name, '/test/esbuild'); return expected; }), expected);
});
test('build fails clearly when dependency is missing', () => {
 assert.throws(() => run({}, name => { const e = new Error(`Cannot find module '${name}'`); e.code='MODULE_NOT_FOUND'; throw e; }), /esbuild غير متاح/);
});
test('build propagates unexpected dependency errors', () => {
 assert.throws(() => run({}, () => { throw new Error('broken binary'); }), /broken binary/);
});
