const {test}=require('node:test');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const root=path.join(__dirname,'../..');
test('source inventory is evidence-based and does not mark external checks as complete',()=>{
 const x=JSON.parse(execFileSync('python3',[path.join(root,'tools/system_inventory.py')],{encoding:'utf8'}));
 assert.ok(x.module_count>100);assert.ok(x.javascript_test_files>10);
 assert.equal(x.live_database_verified,false);
 assert.equal(x.browser_e2e_verified_here,false);
 assert.equal(x.financial_ui_authenticated,false);
 assert.equal(x.finance_preview_isolated,true);
 assert.equal(x.production_publish_authorized,false);
});
