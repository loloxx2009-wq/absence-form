/**
 * حفظ شهادات الشكر والتقدير في Google Drive (خاص بصاحبة الحساب).
 *
 * الإعداد (مرة واحدة):
 *  1) script.google.com > مشروع جديد > الصقي هذا الكود في Code.gs.
 *  2) غيّري ADMIN_CODE أدناه إلى كلمة سر تختارينها، ثم احفظي.
 *  3) نشر (Deploy) > نشر جديد (New deployment) > النوع: تطبيق ويب (Web app)
 *       تنفيذ باسم (Execute as): أنا (Me)
 *       من لديه صلاحية الوصول (Who has access): أي شخص (Anyone)
 *     ثم وافقي على الأذونات (Drive + Sheets).
 *  4) انسخي رابط تطبيق الويب (ينتهي بـ /exec) وأرسليه لـ Claude ليضعه في صفحة الأسماء.
 *
 * ما الذي يُحفظ: عند ضغطك زر الواتساب لطالبة، تُحفظ نسخة PDF من الشهادة في مجلد
 * الشهادات الذي حددتِه (FOLDER_ID) في درايفك، ويُضاف سطر في ملف «سجل شهادات الشكر»
 * (التاريخ الهجري، اسم الطالبة، رابط الشهادة، رابط الملف). لا يُحفظ رقم الجوال.
 * لا يقبل التطبيق أي طلب بدون كلمة السر.
 */

var ADMIN_CODE = 'غيّري-هذه-الكلمة';
var FOLDER_ID = '1dtNEvNjD02glz6TmQbr-_dN8lL4_Mc8f'; // مجلد الشهادات في درايفك
var SHEET_NAME = 'سجل شهادات الشكر';
var LINK_PREFIX = 'https://loloxx2009-wq.github.io/';
var LOGO_URL = 'https://loloxx2009-wq.github.io/absence-form/shukr-admin/logo.png';

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function folder_() {
  return DriveApp.getFolderById(FOLDER_ID);
}

function sheet_() {
  var f = folder_();
  var it = f.getFilesByName(SHEET_NAME);
  if (it.hasNext()) return SpreadsheetApp.open(it.next()).getSheets()[0];
  var ss = SpreadsheetApp.create(SHEET_NAME);
  var file = DriveApp.getFileById(ss.getId());
  f.addFile(file);
  DriveApp.getRootFolder().removeFile(file);
  var sh = ss.getSheets()[0];
  sh.setRightToLeft(true);
  sh.appendRow(['التاريخ الهجري', 'اسم الطالبة', 'رابط الشهادة', 'ملف PDF']);
  sh.setFrozenRows(1);
  return sh;
}

function doGet() {
  return out_({ ok: true, msg: 'خدمة حفظ شهادات الشكر تعمل' });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var body = JSON.parse(e.postData.contents);
    if (!ADMIN_CODE || ADMIN_CODE === 'غيّري-هذه-الكلمة' || body.code !== ADMIN_CODE)
      return out_({ ok: false, error: 'كلمة السر غير صحيحة' });
    var student = String(body.student || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!student) return out_({ ok: false, error: 'اسم الطالبة ناقص' });
    var hijri = String(body.hijri || '').slice(0, 40);
    var link = String(body.link || '').slice(0, 400);
    if (link.indexOf(LINK_PREFIX) !== 0) link = '';
    var pdf = makePdf_(student, hijri);
    var f = folder_();
    var old = f.getFilesByName(pdf.getName());
    while (old.hasNext()) old.next().setTrashed(true);
    var saved = f.createFile(pdf);
    sheet_().appendRow([hijri, student, link, saved.getUrl()]);
    return out_({ ok: true, pdfUrl: saved.getUrl() });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function logo_() {
  try {
    return '<img src="data:image/png;base64,' + Utilities.base64Encode(UrlFetchApp.fetch(LOGO_URL).getContent()) + '" width="130"/>';
  } catch (e) { return ''; }
}

function esc_(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function makePdf_(student, hijri) {
  var P = '<p style="margin:10px 0;font-size:17px;line-height:1.9">';
  var html =
    '<html><head><meta charset="utf-8"></head><body dir="rtl" style="margin:0;font-family:Arial,sans-serif;direction:rtl;text-align:center;color:#3a2347">' +
    '<div style="border:3px double #c79d45;padding:16px 22px">' +
    '<table width="100%" cellpadding="0" cellspacing="0"><tr>' +
    '<td width="33%" align="right" valign="top" style="font-size:14px;font-weight:bold">المملكة العربية السعودية</td>' +
    '<td width="34%" align="center">' + logo_() + '</td>' +
    '<td width="33%"></td></tr></table>' +
    '<div style="font-size:18px;font-weight:bold;color:#5a2a6e;margin:8px 0 12px">ابتدائية الأبناء الخامسة للطفولة المبكرة</div>' +
    '<table align="center" cellpadding="6" cellspacing="0" style="background:#5a2a6e;border:3px solid #c79d45;margin:6px auto 14px"><tr>' +
    '<td style="color:#f3de9c;font-size:30px;font-weight:bold;padding:4px 46px">شهادة شكر وتقدير</td></tr></table>' +
    '<div style="border:2px solid #c79d45;padding:8px 12px;font-size:20px;font-weight:bold;color:#5a2a6e;margin:0 0 10px">إلى ولي/ـة أمر الطالبة: ' + esc_(student) + '</div>' +
    P + 'تتقدم إدارة المدرسة بخالص الشكر وعظيم التقدير لكم؛ تقديرًا لحرصكم واهتمامكم ومتابعتكم المستمرة لابنتكم، وما أظهرتموه من وعي بأهمية الانتظام الدراسي، وحرص على <b style="color:#5a2a6e">تعزيز قيمة الانضباط المدرسي</b>، مما أسهم في عدم تكرار غيابها وانتظامها في الحضور عبر منصة مدرستي.</p>' +
    P + '<b>إن اهتمامكم ومتابعتكم دليل على وعيكم بمسؤوليتكم التربوية، وحرصكم الصادق على مستقبل ابنتكم التعليمي.</b></p>' +
    '<div style="background:#efe2f6;border:1px solid #d6bde3;padding:10px 24px;font-size:17px;font-weight:bold;line-height:1.9;color:#3a1750;margin:12px 0">شكرًا لكم، فخلف كل طالبة منضبطة أسرة واعية تؤمن بأن التعليم مسؤولية، وأن الحضور أول خطوات النجاح.</div>' +
    P + 'نسأل الله أن يبارك في جهودكم، وأن يجعل حرصكم واهتمامكم في ميزان حسناتكم، وأن يقر أعينكم بصلاح أبنائكم وتوفيقهم.</p>' +
    P + '<b>مع خالص الشكر والتقدير.</b></p>' +
    '<table width="100%" cellpadding="4" cellspacing="0" style="margin-top:14px"><tr>' +
    '<td width="50%" align="center"><div style="font-size:15px;font-weight:bold;color:#3a1750">وكيلة الشؤون الطلابية</div><div style="border:2px solid #c79d45;padding:6px;font-size:18px;font-weight:bold;margin:6px 24px">لطيفة الشهري</div></td>' +
    '<td width="50%" align="center"><div style="font-size:15px;font-weight:bold;color:#3a1750">مديرة المدرسة</div><div style="border:2px solid #c79d45;padding:6px;font-size:18px;font-weight:bold;margin:6px 24px">نورة آل عازب</div></td>' +
    '</tr></table>' +
    '<div style="font-size:13px;margin-top:10px;color:#5b4668">التاريخ: ' + esc_(hijri) + '</div>' +
    '</div></body></html>';
  var name = 'شهادة_شكر_' + student.replace(/[\\/:*?"<>|]/g, '') + '_' + Utilities.formatDate(new Date(), 'Asia/Riyadh', 'yyyy-MM-dd') + '.pdf';
  return Utilities.newBlob(html, 'text/html', 'f.html').getAs('application/pdf').setName(name);
}
