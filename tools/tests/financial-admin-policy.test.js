const {test}=require('node:test');
const assert=require('node:assert/strict');
const p=require('../../finance/policy.js');
const sermon={sermonId:'S1',actualKhatibId:'K1',date:'2026-12-18',month:'2026-12',audioVerified:true,audioAccessible:true,assignmentVerified:true,audioEvidenceId:'audio-1',assignmentEvidenceId:'assignment-1'};
test('20 KWD per performed sermon, safe counts only',()=>{
 assert.equal(p.rewardTotal(0),0);assert.equal(p.rewardTotal(3),60);
 for(const v of [-1,1.2,'3',NaN,Infinity,Number.MAX_SAFE_INTEGER])assert.throws(()=>p.rewardTotal(v));
});
test('recommendations are explainable, no automatic financial writes',()=>{
 assert.equal(p.sermonEligibility(sermon,[]).status,'green');
 assert.equal(p.sermonEligibility({...sermon,audioAccessible:false},[]).status,'red');
 assert.equal(p.sermonEligibility({...sermon,audioVerified:null},[]).status,'orange');
 assert.equal(p.sermonEligibility(sermon,[{sermonId:'S1',active:true}]).status,'red');
 assert.equal(p.sermonEligibility(sermon,[{sermonId:'S1',active:false}]).status,'green');
 assert.equal(p.sermonEligibility({...sermon,month:'2026-11'},[]).status,'orange');
 assert.equal(p.sermonEligibility(null,[]).status,'gray');
 assert.equal(p.sermonEligibility(sermon,null).status,'orange');
 assert.equal(p.sermonEligibility(sermon).status,'orange');
 assert.equal(p.sermonEligibility({...sermon,audioEvidenceId:null},[]).status,'orange');
});
test('calendar dates validated including leap day and month end',()=>{
 assert.equal(p.validDate('2026-02-29'),false);assert.equal(p.validDate('2028-02-29'),true);
 assert.equal(p.dateAddMonths('2026-08-31',6),'2027-02-28');
});
const permit={type:'lesson',issuedOn:'2026-12-20',approvalStart:'2026-12-01',approvalEnd:'2027-12-31',activityId:'a',mosqueId:'m',coordinatorId:'c',speakerId:'s',approvalId:'p',approvalVerified:true};
test('permit duration differs by activity type, approval bounds checked',()=>{
 assert.equal(p.permitReview(permit).proposedEnd,'2027-06-20');
 assert.equal(p.permitReview({...permit,type:'lecture',endOn:'2026-12-25'}).proposedEnd,'2026-12-25');
 assert.equal(p.permitReview({...permit,type:'course',endOn:'2027-01-10'}).proposedEnd,'2027-01-10');
 assert.equal(p.permitReview({...permit,approvalEnd:'2027-01-01'}).status,'orange');
 assert.equal(p.permitReview({...permit,stopped:true}).status,'red');
 assert.equal(p.permitReview({...permit,type:'lecture'}).status,'orange');
});
test('conflict is advisory, never automatic rejection',()=>{
 assert.equal(p.conflictReview([{id:'a2',reason:'نفس المسجد'}]).automaticRejection,false);
 assert.equal(p.conflictReview([{id:'a2',reason:'نفس المسجد'}]).status,'orange');
});
test('circular publishing requires approval and scoped role',()=>{
 const staff={sameDepartment:true,active:true},head={...staff,isSectionHead:true};
 assert.equal(p.circularTransition('draft','submit',staff),true);
 assert.equal(p.circularTransition('submitted','approve',staff),false);
 assert.equal(p.circularTransition('submitted','approve',head),true);
 assert.equal(p.circularTransition('submitted','publish',head),false);
 assert.equal(p.circularTransition('approved','publish',{...staff,approvalRecorded:true}),true);
 assert.equal(p.circularTransition('approved','publish',staff),false);
});
test('financial delegation limited to department, action and time',()=>{
 const d={active:true,department:'com_m',grantedBySectionHead:true,from:'2026-12-01',to:'2026-12-31',actions:['reward_approve']};
 assert.equal(p.delegationValid(d,'reward_approve','2026-12-20'),true);
 assert.equal(p.delegationValid({...d,department:'other'},'reward_approve','2026-12-20'),false);
 assert.equal(p.delegationValid(d,'iban_edit','2026-12-20'),false);
 assert.equal(p.delegationValid(d,'reward_approve','2027-01-01'),false);
});
