const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const portal=fs.readFileSync("portal.html","utf8");
function fixture(readonly=false){
 const nodes={};const $=k=>nodes[k]??={innerHTML:""};
 const e=s=>String(s??"").replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;");
 const ctx=vm.createContext({$,e,_t:s=>s,field:(name,html)=>html,NOFRI:()=>readonly,waCard:()=>"",helpCard:()=>"",LS:{g:k=>k==="civ"?"111111111111":""},S_:"",I:null,mode:"in"});
 const login=portal.slice(portal.indexOf("function savedRecorderChoice(){"),portal.indexOf("function pick(L)"));
 const restore=portal.match(/function chooseSavedRecorder\(t\)\{[\s\S]*?\n\}/)[0];
 vm.runInContext("let RESUME_REC=null,SGQ=0,FIX=null;"+login+restore,ctx);return {nodes,ctx};
}
test("دخول المنسق أولًا ولا يظهر المدني المحفوظ أو هوية المسجّل",()=>{
 const {nodes,ctx}=fixture();vm.runInContext('chooseSavedRecorder("synthetic-token",{me:{name:"SECRET-NAME"}})',ctx);
 const html=nodes.app.innerHTML;
 assert.doesNotMatch(html,/SECRET-NAME|synthetic-token|111111111111/);
 assert.ok(html.indexOf('data-form="login"')<html.indexOf("saved-recorder"));
 assert.match(html,/<details class="card pad saved-recorder"><summary>/);
 assert.match(html,/<button type="button" class="btn s" data-resume-recorder>/);
 assert.equal(vm.runInContext("RESUME_REC.token",ctx),"synthetic-token");
});
test("الزائر بلا جلسة محفوظة يرى رابط التسجيل المعتاد؛ لا يظهر خيار مستأنف في قسمي النساء",()=>{
 const {nodes,ctx}=fixture();vm.runInContext('login()',ctx);
 assert.match(nodes.app.innerHTML,/data-mode="rec"/);
 assert.doesNotMatch(nodes.app.innerHTML,/data-resume-recorder|111111111111/);
 const restricted=fixture(true);
 vm.runInContext('chooseSavedRecorder("synthetic-token")',restricted.ctx);
 assert.doesNotMatch(restricted.nodes.app.innerHTML,/data-resume-recorder|data-mode="rec"/);
});
test("استئناف المسجّل صريح ولا تعيد البوابة ملء المدني من التخزين العام",()=>{
 assert.match(portal,/if\(D\.resumeRecorder!==undefined\)\{const t=RESUME_REC\?\.token;RESUME_REC=null;if\(t\)return enter\(t\)/);
 assert.doesNotMatch(portal,/LS\.g\("civ"\)|LS\.s\("civ",c\)/);
 assert.match(portal,/LS\.s\("civ",""\)/);
 assert.match(portal,/<meta name="robots" content="noindex">/);
});
