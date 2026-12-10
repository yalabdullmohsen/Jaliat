// tools/wq_kind.js — قاعدة عامة واحدة لنوع كتاب وثيقة (watheqa_docs.kind)، مطابقة لدالة القاعدة public.wq_kind_of (B22-kind).
// المصدر الموحّد: الاتجاه المصحّح (B20) + نمط رقم الكتاب (-0X) + الموقّع/المخاطَب + ربط الكتاب الأب + النص. لا تخمين من كلمات النص وحدها.
// القاعدة الدائمة: نوع الكتاب من مصدر وثيقة لا من كلمات النص؛ وتصحيح النوع لا يعني اعتمادًا.
// القاعدة (القاعدة) هي القاعدة الأساس؛ الواجهة تعرض d.kind من القاعدة مباشرة، وهذا الملف مرجع مشترك للفحص/الاختبار وأي عرض مستقبلي.
'use strict';

const RE = {
  out_req_verb: /يرجى التكرم|نأمل التكرم|نرجو التكرم|يرجى الموافقة|نأمل الموافقة|نرجو الموافقة|نرجو إصدار|نأمل إصدار|نطلب|نأمل اعتماد|نرجو اعتماد|يرجى اعتماد|نأمل التفضل|نرجو التفضل|يرجى موافاتنا|نأمل موافاتنا|نرجو موافاتنا|التكرم بالموافقة|التكرم بإصدار|التكرم بحجز/,
  out_notif: /ورداً على|وردا على|نحيطكم علم|نفيدكم علم|نحيطكم بأن|نفيدكم بأن|بناءً على موافقت|بناء على موافقت|تم اعتماد|نرفق لكم نسخة|مرفق طيه نسخة/,
  comm_to: /مساجد|المسجد الكبير|الإسناد/,
  comm_subj: /تصريح|درس|دروس|خطب|حلق|دورة|حجز|محاضر|جالي/,
  reject: /عدم الموافق|عدم موافق|لم يتم الموافق|نعتذر|يتعذر|تعذّر|تعذر|نأسف|لا نوافق|غير موافق|عدم إمكان|عدم امكان|لا يمكن|رفض/,
  reply_subj: /^\s*:?-?\s*(الرد|رد)/,
  reply_body: /كتابكم|الوارد إلينا|الوارد الينا/,
  sub_no: /-0[1-9]$/,
  subj_talab: /^\s*طلب/,
};

// d: { dir, no, subj, body, to_whom, approval, parent_dir }
function wqKindOf(d) {
  const dir = d.dir, no = d.no || '', subj = d.subj || '', body = d.body || '',
    to_whom = d.to_whom || '', approval = !!d.approval, parent_dir = d.parent_dir || null;
  if (dir === 'internal') return 'داخلي';
  if (dir === 'out') {
    if (RE.subj_talab.test(subj)) return 'طلب';
    const comm = RE.comm_to.test(to_whom) || RE.comm_subj.test(subj);
    if (comm && (!RE.out_notif.test(body) || RE.out_req_verb.test(body))) return 'طلب';
    return 'صادر';
  }
  if (dir === 'in') {
    if (approval) return 'موافقة';
    if (RE.reject.test(body)) return 'رفض';
    if (parent_dir === 'out' || RE.sub_no.test(no) || RE.reply_subj.test(subj) || RE.reply_body.test(body)) return 'رد';
    return 'وارد';
  }
  return null;
}

module.exports = { wqKindOf };
