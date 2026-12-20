/* ENJAZ finance/administration policy: pure advisory functions, no writes or approvals.
 * Never treat a client-side recommendation as server-side authorization.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.EnjazPolicy = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const RATE_KWD = 20;
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  const YM = /^\d{4}-(0[1-9]|1[0-2])$/;
  function validDate(s) {
    if (typeof s !== 'string' || !ISO.test(s)) return false;
    const d = new Date(s + 'T00:00:00Z');
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === s;
  }
  function dateAddMonths(s, months) {
    if (!validDate(s) || !Number.isInteger(months) || months < 0) return null;
    const [y,m,d] = s.split('-').map(Number);
    const first = new Date(Date.UTC(y,m-1+months,1));
    const last = new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
    return new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth(),Math.min(d,last))).toISOString().slice(0,10);
  }
  const result = (status, reasons, evidence = []) => Object.freeze({status, reasons, evidence});
  function sermonEligibility(row, existing) {
    if (!row || typeof row !== 'object') return result('gray',['لم تُراجع الحالة']);
    const reasons=[], evidence=[];
    const id = row.sermonId == null ? '' : String(row.sermonId).trim();
    const person = row.actualKhatibId == null ? '' : String(row.actualKhatibId).trim();
    const date = row.date;
    if (!id || !person || !validDate(date) || !YM.test(String(row.month)) || date.slice(0,7) !== row.month) {
      reasons.push('بيانات الخطبة أو الخطيب الفعلي أو شهر الاستحقاق غير مكتملة');
    } else evidence.push('معرّف الخطبة والخطيب والشهر');
    if (row.audioVerified === false || row.audioAccessible === false) reasons.push('التسجيل الصوتي مفقود أو غير متاح');
    else if (row.audioVerified !== true || row.audioAccessible !== true) reasons.push('لم يُتحقق من وجود التسجيل الصوتي وإمكانية الوصول إليه');
    else if (!row.audioEvidenceId) reasons.push('مرجع التحقق من التسجيل الصوتي غير موثق');
    else evidence.push('تسجيل صوتي: ' + String(row.audioEvidenceId));
    if (row.assignmentVerified === false) reasons.push('التكليف أو الاستبدال غير صحيح');
    else if (row.assignmentVerified !== true) reasons.push('التكليف أو الاستبدال يحتاج مراجعة');
    else if (!row.assignmentEvidenceId) reasons.push('مرجع التكليف أو الاستبدال غير موثق');
    else evidence.push('تكليف: ' + String(row.assignmentEvidenceId));
    const dup = id && Array.isArray(existing) && existing.some(x => x && String(x.sermonId) === id && x.active !== false);
    if (dup) reasons.push('يوجد استحقاق سابق نشط للخطبة نفسها');
    if (!Array.isArray(existing)) reasons.push('تعذر فحص الاستحقاقات السابقة');
    const red = dup || row.audioVerified === false || row.audioAccessible === false || row.assignmentVerified === false;
    return result(red ? 'red' : reasons.length ? 'orange' : 'green',reasons,evidence);
  }
  function rewardTotal(count) {
    if (!Number.isSafeInteger(count) || count < 0) throw new RangeError('عدد الخطب غير صحيح');
    const total = count * RATE_KWD;
    if (!Number.isSafeInteger(total)) throw new RangeError('الإجمالي يتجاوز النطاق الآمن');
    return total;
  }
  function permitReview(p) {
    if (!p || typeof p !== 'object') return result('gray',['لا توجد بيانات للتصريح']);
    const reasons=[], evidence=[];
    const types=['lesson','lecture','course'];
    if (!types.includes(p.type)) reasons.push('نوع النشاط غير معروف');
    if (!validDate(p.issuedOn)) reasons.push('تاريخ الإصدار غير صحيح');
    if (!validDate(p.approvalStart) || !validDate(p.approvalEnd) || p.approvalStart > p.approvalEnd) reasons.push('حدود الموافقة غير مثبتة');
    if (!p.activityId || !p.mosqueId || !p.coordinatorId || !p.speakerId || !p.approvalId) reasons.push('روابط الموافقة أو النشاط أو الأطراف غير مكتملة');
    let end = null;
    if (p.type === 'lesson' && validDate(p.issuedOn)) {
      end = dateAddMonths(p.issuedOn,6);
    } else if ((p.type === 'lecture' || p.type === 'course') && validDate(p.endOn)) end = p.endOn;
    else if (types.includes(p.type)) reasons.push('مواعيد النشاط المعتمدة غير محددة');
    if (end && validDate(p.approvalEnd) && end > p.approvalEnd) {
      reasons.push('المدة المقترحة تتجاوز نهاية الموافقة؛ يلزم تحقق الموظف');
    }
    if (validDate(p.issuedOn) && validDate(p.approvalStart) && p.issuedOn < p.approvalStart) reasons.push('الإصدار قبل بداية الموافقة');
    if (end && validDate(p.issuedOn) && end < p.issuedOn) reasons.push('نهاية النشاط قبل الإصدار');
    if (p.stopped === true) reasons.push('يوجد قرار إيقاف ساري');
    if (p.approvalVerified === true) evidence.push('الموافقة الرسمية جرى التحقق منها');
    else reasons.push('الموافقة الرسمية تحتاج تحققًا');
    return {...result(p.stopped === true ? 'red' : reasons.length ? 'orange' : 'green',reasons,evidence), proposedEnd:end};
  }
  function conflictReview(matches) {
    if (!Array.isArray(matches)) return result('gray',['لم يُفحص التعارض']);
    const found=matches.filter(x=>x && x.id && x.reason).map(x=>({id:String(x.id),reason:String(x.reason)}));
    return {status:found.length?'orange':'green',reasons:found.length?['يوجد تعارض يحتاج قرار الموظف']:[],related:found,automaticRejection:false};
  }
  function circularTransition(state,action,actor) {
    const flow={draft:['submit'],submitted:['approve','return','reject'],returned:['submit'],approved:['publish'],rejected:[],published:[]};
    if (!flow[state] || !flow[state].includes(action)) return false;
    if (action==='approve'||action==='return'||action==='reject') return actor?.isSectionHead===true && actor?.sameDepartment===true;
    if (action==='publish') return actor?.sameDepartment===true && actor?.approvalRecorded===true;
    return actor?.sameDepartment===true && actor?.active===true;
  }
  function delegationValid(d, action, at) {
    if (!d || !validDate(at) || !validDate(d.from) || !validDate(d.to)) return false;
    return d.active === true && d.department === 'com_m' && d.grantedBySectionHead === true && d.from <= at && at <= d.to && Array.isArray(d.actions) && d.actions.includes(action);
  }
  return Object.freeze({RATE_KWD,validDate,dateAddMonths,sermonEligibility,rewardTotal,permitReview,conflictReview,circularTransition,delegationValid});
});
