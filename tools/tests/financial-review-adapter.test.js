const {test}=require('node:test');
const assert=require('node:assert/strict');
const a=require('../../finance/review-adapter.js');
const base={sermon_id:'s1',actual_khatib_id:'k1',sermon_date:'2026-12-18',reward_month:'2026-12',audio_verified:true,audio_accessible:true,audio_evidence_id:'record-1',assignment_verified:true,assignment_evidence_id:'task-1'};
test('verified sermon recommends 20 KWD, never creates or approves',()=>{
 const x=a.reviewSermon(base,[]);
 assert.equal(x.recommendation.status,'green');assert.equal(x.proposedAmountKwd,20);
 assert.equal(x.mayAutoCreateReward,false);assert.equal(x.mayAutoApproveReward,false);
});
test('unknown audio and assignment do not become verified',()=>{
 const x=a.reviewSermon({...base,audio_verified:'true',assignment_verified:1},[]);
 assert.equal(x.recommendation.status,'orange');assert.equal(x.proposedAmountKwd,null);
});
test('duplicate claim prevents recommendation',()=>{
 const x=a.reviewSermon(base,[{sermon_id:'s1',active:true}]);
 assert.equal(x.recommendation.status,'red');assert.equal(x.proposedAmountKwd,null);
});
test('missing claim inventory never passes as eligible',()=>{
 assert.equal(a.reviewSermon(base,undefined).recommendation.status,'orange');
 assert.throws(()=>a.reviewBatch([base],undefined));
});
test('batch is read-only and leaves input unchanged',()=>{
 const rows=[{...base}];const claims=[];const original=JSON.stringify(rows);
 assert.equal(a.reviewBatch(rows,claims).length,1);assert.equal(JSON.stringify(rows),original);
});
