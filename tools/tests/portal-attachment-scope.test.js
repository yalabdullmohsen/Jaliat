const {test}=require('node:test'), a=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), p=require('node:path'), http=require('node:http');
const html=fs.readFileSync(p.join(__dirname,'../../portal.html'),'utf8');
const code=html.slice(html.indexOf('async function addFiles('),html.indexOf('document.addEventListener("change"'));
const file=new Blob(['%PDF-1.4 synthetic fixture'],{type:'application/pdf'});
function staged(){let resolve;return {promise:new Promise(r=>{resolve=r}),resolve};}
function fixture(o={}){
 const msg=[],requests=[],c={FILES:o.files??[],S_:'first',K:'synthetic',FN:o.sign??'https://fixture.invalid/sign',
 URL:{createObjectURL:()=>'',revokeObjectURL(){}},attDraw(){},say:m=>msg.push(m),
 UPCHK:{check:o.check??(async()=>({ok:true}))},netT:p=>p,
 fetch:(u,opt)=>{requests.push(opt.method);return o.fetch?.(u,opt)??Promise.resolve({ok:true,json:async()=>({ok:true,url:'https://fixture.invalid/object',path:'fixture.pdf'})});}};
 vm.runInNewContext(code,c);return {c,msg,requests};
}
test('form switch during validation does not move old attachment into new form',async()=>{
 const gate=staged(),f=fixture({check:()=>gate.promise});
 const t=f.c.addFiles([file]);f.c.FILES=[];gate.resolve({ok:true});await t;
 a.deepEqual(f.c.FILES,[]);a.deepEqual(f.requests,[]);
});
test('switch while signing stops the pending PUT and later files',async()=>{
 const gate=staged(),called=staged(),f=fixture({fetch:()=>{called.resolve();return gate.promise;}});
 const t=f.c.addFiles([file,file]);await called.promise;f.c.FILES=[];
 gate.resolve({json:async()=>({ok:true,url:'https://fixture.invalid/blob',path:'one.pdf'})});await t;
 a.deepEqual(f.requests,['POST']);a.deepEqual(f.c.FILES,[]);
});
test('upload failure leaves previously attached file intact',async()=>{
 const saved={path:'kept.pdf'},f=fixture({files:[saved],fetch:(u,o)=>o.method==='PUT'?Promise.resolve({ok:false}):undefined});
 await f.c.addFiles([file]);a.deepEqual(f.c.FILES,[saved]);a.match(f.msg[0],/تعذّر رفع/);
});
test('actual HTTP transfer on loopback preserves bytes before linking path',async t=>{
 let bytes=null;const server=http.createServer(async(req,res)=>{
  if(req.url==='/sign'&&req.method==='POST'){for await(const _ of req){};res.end(JSON.stringify({ok:true,path:'fixture.pdf',url:'http://127.0.0.1:'+server.address().port+'/object'}));return;}
  if(req.url==='/object'&&req.method==='PUT'){const blocks=[];for await(const b of req)blocks.push(b);bytes=Buffer.concat(blocks);res.writeHead(200);res.end();return;}
  res.writeHead(404);res.end();
 });await new Promise(ok=>server.listen(0,'127.0.0.1',ok));t.after(()=>new Promise(ok=>server.close(ok)));
 const f=fixture({sign:'http://127.0.0.1:'+server.address().port+'/sign',fetch});
 await f.c.addFiles([file]);
 a.deepEqual(bytes,Buffer.from(await file.arrayBuffer()));a.equal(f.c.FILES[0].path,'fixture.pdf');a.deepEqual(f.requests,['POST','PUT']);
});
