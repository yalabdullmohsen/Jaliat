const {test}=require("node:test"), assert=require("node:assert/strict"),fs=require("node:fs");
const src=fs.readFileSync("src/modules/add204.js","utf8");
const chunk=src.slice(src.indexOf("const khOptionalBackup204"),src.indexOf("async function benSave"));
function setup(response, can=true){
  const calls=[],prefs=[],toasts=[],f={kind:"kh",rev:"2026-12-20T08:00:00.000Z"},S={form:f,me:{id:"test"},canWrite:true};
  const ctx={S,jlSec:()=>"com_m",canIban:()=>can,ibanOk:()=>true,toast:m=>toasts.push(m),putRow:(...a)=>calls.push(["put",...a]),
    sb:{rpc:async (...a)=>{calls.push(a);return response;}},srInvalidateSubstitutes:()=>prefs.push("swap-cache"),
    rhLoad:()=>prefs.push("rh"),ksLoad:()=>prefs.push("ks"),srLoad:()=>prefs.push("sr"),closeDrawer:()=>prefs.push("drawer"),render:()=>prefs.push("render")};
  const X=new Function(...Object.keys(ctx),chunk+"return {khSave204,khBankEdit204};")(...Object.values(ctx));
  return {X,calls,prefs,toasts};
}
const entry=(civil,iban="",old=iban)=>["pid","pri","الأساسي",{value:civil,focus(){}},{value:iban,defaultValue:old,focus(){}},null];
const success={data:{id:"test-id",dept:"com_m",data:{pri:"خطيب اصطناعي"}},error:null}, body=()=>({mosque:"مسجد اصطناعي",pri:"خطيب اصطناعي"});
test("تعديل المدني لا يعيد إرسال الآيبان المعروض، وينعكس بعد تأكيد الخادم",async()=>{
  const {X,calls,prefs}=setup(success);
  const raw=Array.from("000000000012",x=>String.fromCharCode(0x660+Number(x))).join("");
  await X.khSave204("test-id",body(),[entry(raw,"KW-SYNTHETIC")],{disabled:false});
  assert.equal(calls[0][0],"kh_staff_save"); assert.deepEqual(calls[0][1].p_bank,[]); assert.equal(calls[0][1].p_rev,"2026-12-20T08:00:00.000Z");
  assert.equal(calls[0][1].p_data.pid,"000000000012"); assert.equal(calls[1][0],"put"); assert.ok(prefs.includes("rh")&&prefs.includes("sr")&&prefs.includes("drawer"));
});
test("الآيبان المعدل صراحة يذهب مرة واحدة في نفس الإجراء",async()=>{
  const {X,calls}=setup(success);
  await X.khSave204("test-id",body(),[entry("000000000012","KW-SYNTHETIC-EDIT","KW-SYNTHETIC")],{});
  assert.equal(calls[0][1].p_bank.length,1); assert.equal(calls[0][1].p_bank[0].iban,"KW-SYNTHETIC-EDIT");
});
test("التعارض لا يغلق النموذج ولا يحدث العرض ولا يسرّب تفاصيل قاعدة البيانات",async()=>{
  const {X,calls,prefs,toasts}=setup({error:{code:"23505",message:"SENSITIVE-SYNTHETIC"}});
  await X.khSave204("test-id",body(),[entry("000000000012")],{});
  assert.equal(calls.length,1); assert.deepEqual(prefs,[]); assert.match(toasts[0],/مرتبط/); assert.doesNotMatch(toasts[0],/SENSITIVE/);
});

const reserve=(civil,iban="",old=iban)=>["bid","bak","الاحتياط",{value:civil,focus(){}},{value:iban,defaultValue:old,focus(){}},null];
test("يحفظ المسجد بلا احتياط أو عند إدخال لا يوجد دون إرسال أمر مصرفي",async()=>{
 for(const absent of ["","لا يوجد","  لا  يوجد  ","—"]){
  const {X,calls}=setup(success);
  await X.khSave204("test-id",{...body(),bak:absent,bph:absent},[entry("000000000012"),reserve(absent)],{});
  assert.equal(calls[0][1].p_data.bid,""); assert.equal(calls[0][1].p_data.bak,""); assert.equal(calls[0][1].p_data.bph,"");
  assert.deepEqual(calls[0][1].p_bank,[]);
 }
});
test("يبقى التحقق من المدني الحقيقي للاحتياط ومن صيغة مدني الأساسي",async()=>{
 for(const fields of [[entry("000000000012"),reserve("123")],[entry("لا يوجد"),reserve("")]]){
  const {X,calls,toasts}=setup(success);
  await X.khSave204("test-id",{...body(),bak:"احتياط اصطناعي"},fields,{});
  assert.equal(calls.length,0); assert.match(toasts[0],/12 رقمًا/);
 }
 const {X,calls}=setup(success);
 await X.khSave204("test-id",{...body(),bak:"احتياط اصطناعي"},[entry("000000000012"),reserve("٠٠٠٠٠٠٠٠٠٠٣٤")],{});
 assert.equal(calls[0][1].p_data.bid,"000000000034");
});
test("لا يقبل تعديل آيبان الاحتياط دون رقم مدني حتى لو كانت الخانة لا يوجد",async()=>{
 const {X,calls,toasts}=setup(success);
 await X.khSave204("test-id",{...body(),bak:"احتياط اصطناعي"},[entry("000000000012"),reserve("لا يوجد","KW-SYNTHETIC-NEW","")],{});
 assert.equal(calls.length,0); assert.match(toasts[0],/قبل حفظ آيبانه/);
});

test("خانات الاحتياط لا تعرض النص البديل وتحافظ على بيانات الاحتياط الحقيقية",()=>{
 const placeholder={value:"لا يوجد",defaultValue:"لا يوجد"},real={value:"احتياط اصطناعي",defaultValue:"احتياط اصطناعي"};
 const iban={value:"",removeAttribute(key){this.removed=key;}},empty={textContent:"اختر"},bank={querySelector:()=>empty};
 const nodes={a:placeholder,b:real,i:iban,k:bank};
 const start=src.indexOf("const khOptionalBackup204"),end=src.indexOf("const khCivil204");
 const blank=new Function("$",src.slice(start,end)+"return khBlankBackupFields204;")(s=>nodes[s.slice(1)]);
 blank(["a","b"],"i","k");
 assert.equal(placeholder.value,""); assert.equal(placeholder.defaultValue,"");
 assert.equal(real.value,"احتياط اصطناعي");
 assert.equal(iban.removed,"placeholder"); assert.equal(empty.textContent,"");
});
