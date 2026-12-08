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
 *
 * الشهادة تُحفظ بالعرض (A4 أفقي). عند تحديث الكود: شغّلي الدالة testPdf_ مرة واحدة من المحرر
 * ووافقي على الأذونات الجديدة، ثم نشر > إدارة عمليات النشر > تعديل > إصدار جديد > نشر.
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

function makePdfPortrait_(student, hijri) {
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

var FONT = 'Tajawal';
var TITLE_FONT = 'Reem Kufi';
var PLUM = '#5a2a6e';
var GOLD = '#c79d45';
var INK = '#3a2347';

function rtl_(par, align) {
  par.setLeftToRight(false).setAlignment(align || DocumentApp.HorizontalAlignment.CENTER);
  return par;
}

function cellText_(cell, text, o) {
  cell.setText(text);
  rtl_(cell.getChild(0).asParagraph(), o.align).setSpacingBefore(0).setSpacingAfter(0);
  cell.editAsText().setFontFamily(o.font || FONT).setFontSize(o.size || 13)
    .setBold(!!o.bold).setForegroundColor(o.color || INK);
  if (o.bg) cell.setBackgroundColor(o.bg);
  cell.setPaddingTop(o.pad || 4).setPaddingBottom(o.pad || 4);
}

function para_(body, text, o) {
  var p = body.appendParagraph(text);
  rtl_(p, o.align);
  p.setSpacingBefore(o.sb || 0).setSpacingAfter(o.sa || 0).setLineSpacing(o.ls || 1.15);
  p.editAsText().setFontFamily(FONT).setFontSize(o.size || 13)
    .setBold(!!o.bold).setForegroundColor(o.color || INK);
  return p;
}

function box_(body, text, o) {
  var t = body.appendTable([[text]]);
  t.setBorderColor(o.border || GOLD).setBorderWidth(o.bw || 1.5);
  cellText_(t.getCell(0, 0), text, o);
  return t;
}

function spacer_(body, size) {
  para_(body, '', { size: size || 4 });
}

function makePdf_(student, hijri) {
  try {
    return makePdfLandscape_(student, hijri);
  } catch (err) {
    return makePdfPortrait_(student, hijri);
  }
}

// الشهادة بالعرض (A4 أفقي) عبر مستند Google مؤقت يُحوَّل إلى PDF ثم يُحذف
function makePdfLandscape_(student, hijri) {
  var doc = DocumentApp.create('tmp-shukr');
  var id = doc.getId();
  var blob;
  try {
    var body = doc.getBody();
    body.setPageWidth(842).setPageHeight(595);
    body.setMarginTop(22).setMarginBottom(18).setMarginLeft(36).setMarginRight(36);
    body.clear();
    var first = body.getChild(0).asParagraph();
    first.editAsText().setFontSize(2);

    var h = body.insertTable(0, [['', '', 'المملكة العربية السعودية']]);
    h.setBorderWidth(0);
    cellText_(h.getCell(0, 0), '', {});
    cellText_(h.getCell(0, 2), 'المملكة العربية السعودية', { size: 12, bold: true });
    h.getCell(0, 0).setWidth(260);
    h.getCell(0, 1).setWidth(262);
    h.getCell(0, 2).setWidth(260);
    try {
      var logo = UrlFetchApp.fetch(LOGO_URL).getBlob();
      var lp = h.getCell(0, 1).getChild(0).asParagraph();
      lp.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
      lp.appendInlineImage(logo).setWidth(112).setHeight(66);
    } catch (e) { /* بدون شعار إذا تعذر التحميل */ }

    para_(body, 'ابتدائية الأبناء الخامسة للطفولة المبكرة', { size: 16, bold: true, color: PLUM, sb: 2, sa: 4 });
    box_(body, 'شهادة شكر وتقدير', { bg: PLUM, color: '#f3de9c', size: 26, bold: true, font: TITLE_FONT, border: GOLD, bw: 3, pad: 4 });
    spacer_(body, 5);
    box_(body, 'إلى ولي/ـة أمر الطالبة: ' + student, { bg: '#f7ecfb', color: PLUM, size: 17, bold: true, font: TITLE_FONT, pad: 3 });
    spacer_(body, 6);

    var t1 = 'تتقدم إدارة المدرسة بخالص الشكر وعظيم التقدير لكم؛ تقديرًا لحرصكم واهتمامكم ومتابعتكم المستمرة لابنتكم، وما أظهرتموه من وعي بأهمية الانتظام الدراسي، وحرص على تعزيز قيمة الانضباط المدرسي، مما أسهم في عدم تكرار غيابها وانتظامها في الحضور عبر منصة مدرستي.';
    var p1 = para_(body, t1, { size: 13, ls: 1.2, sa: 4 });
    var key = 'تعزيز قيمة الانضباط المدرسي';
    var k = t1.indexOf(key);
    if (k > -1) p1.editAsText().setBold(k, k + key.length - 1, true).setForegroundColor(k, k + key.length - 1, PLUM);

    para_(body, 'إن اهتمامكم ومتابعتكم دليل على وعيكم بمسؤوليتكم التربوية، وحرصكم الصادق على مستقبل ابنتكم التعليمي.', { size: 13, bold: true, sa: 5 });
    box_(body, 'شكرًا لكم، فخلف كل طالبة منضبطة أسرة واعية تؤمن بأن التعليم مسؤولية، وأن الحضور أول خطوات النجاح.', { bg: '#efe2f6', color: '#3a1750', size: 14, bold: true, border: '#d6bde3', pad: 5 });
    spacer_(body, 5);
    para_(body, 'نسأل الله أن يبارك في جهودكم، وأن يجعل حرصكم واهتمامكم في ميزان حسناتكم، وأن يقر أعينكم بصلاح أبنائكم وتوفيقهم.', { size: 13, sa: 3 });
    para_(body, 'مع خالص الشكر والتقدير.', { size: 13, bold: true, sa: 6 });

    var sg = body.appendTable([
      ['مديرة المدرسة', 'وكيلة الشؤون الطلابية'],
      ['نورة آل عازب', 'لطيفة الشهري']
    ]);
    sg.setBorderWidth(0);
    for (var c = 0; c < 2; c++) {
      cellText_(sg.getCell(0, c), sg.getCell(0, c).getText(), { size: 13, bold: true, color: '#3a1750' });
      cellText_(sg.getCell(1, c), sg.getCell(1, c).getText(), { size: 17, bold: true, font: TITLE_FONT, color: PLUM });
    }
    para_(body, 'التاريخ: ' + hijri, { size: 11, color: '#5b4668', sb: 4 });

    doc.saveAndClose();
    var name = 'شهادة_شكر_' + student.replace(/[\\/:*?"<>|]/g, '') + '_' + Utilities.formatDate(new Date(), 'Asia/Riyadh', 'yyyy-MM-dd') + '.pdf';
    blob = DriveApp.getFileById(id).getAs('application/pdf').setName(name);
  } finally {
    try { DriveApp.getFileById(id).setTrashed(true); } catch (x) {}
  }
  return blob;
}

// شغّليها مرة واحدة من المحرر: تطلب الأذونات وتحفظ شهادة تجريبية في مجلدك
function testPdf_() {
  var pdf = makePdf_('طالبة تجربة', '١ رجب ١٤٤٨');
  folder_().createFile(pdf);
}
