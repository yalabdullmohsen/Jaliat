/* Read-only mapping of verified server-side review evidence into advisory rules.
 * Caller must fetch rows through an authorized API/RLS. No credentials or network access here.
 */
(function(root, factory) {
  const policy = typeof module === 'object' && module.exports ? require('./policy.js') : root.EnjazPolicy;
  const api = factory(policy);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.EnjazReview = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function(policy) {
function isObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function normalizeSermon(row) {
  if (!isObject(row)) throw new TypeError('سجل الخطبة غير صالح');
  return {
    sermonId: row.sermon_id,
    actualKhatibId: row.actual_khatib_id,
    date: row.sermon_date,
    month: row.reward_month,
    audioVerified: row.audio_verified === true ? true : row.audio_verified === false ? false : null,
    audioAccessible: row.audio_accessible === true ? true : row.audio_accessible === false ? false : null,
    audioEvidenceId: row.audio_evidence_id,
    assignmentVerified: row.assignment_verified === true ? true : row.assignment_verified === false ? false : null,
    assignmentEvidenceId: row.assignment_evidence_id
  };
}
function reviewSermon(row, claims) {
  const prior = Array.isArray(claims) ? claims.map(x => ({sermonId:x?.sermon_id,active:x?.active !== false})) : null;
  const recommendation = policy.sermonEligibility(normalizeSermon(row),prior);
  return Object.freeze({
    sermonId: row.sermon_id == null ? null : String(row.sermon_id),
    recommendation,
    proposedAmountKwd: recommendation.status === 'green' ? policy.RATE_KWD : null,
    mayAutoCreateReward: false,
    mayAutoApproveReward: false
  });
}
function reviewBatch(rows, claims) {
  if (!Array.isArray(rows)) throw new TypeError('قائمة الخطب غير صالحة');
  if (!Array.isArray(claims)) throw new TypeError('لا يمكن التحقق من الاستحقاقات السابقة');
  return rows.map(row => reviewSermon(row,claims));
}
return {normalizeSermon,reviewSermon,reviewBatch};
});
