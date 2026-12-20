const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
test('GitHub Pages build failure is not swallowed by deployment workflow',()=>{
  const y=fs.readFileSync(path.join(__dirname,'../../.github/workflows/gate.yml'),'utf8');
  assert.match(y,/run:\s*gh api -X POST repos\/\$\{\{ github\.repository \}\}\/pages\/builds/);
  assert.doesNotMatch(y,/pages\/builds\s*\|\|/);
});
