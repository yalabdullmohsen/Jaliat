const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'../..');
test('unauthenticated financial preview is not linked from staff rewards',()=>{
 const source=fs.readFileSync(path.join(root,'src/modules/add9.js'),'utf8');
 assert.doesNotMatch(source,/href="finance\/staff-review\.html"/);
});
test('unprotected financial review is not present in public repository tree',()=>{
 assert.equal(fs.existsSync(path.join(root,'finance/staff-review.html')),false);
 assert.equal(fs.existsSync(path.join(root,'tools/previews/staff-review.html')),false);
});
test('test database is explicitly isolated and not production migration',()=>{
 const sql=fs.readFileSync(path.join(root,'finance/testdb/schema.sql'),'utf8');
 assert.match(sql,/NOT a Supabase\/PostgreSQL migration/);
 assert.match(sql,/immutable approved reward/);
 assert.match(sql,/UNIQUE\(department,sermon_id\)/);
});
