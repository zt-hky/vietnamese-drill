/* UI.clinicapp: "Phòng khám An Bình" booking web app (content/app), deterministic component. Plain script.
   const a = UI.clinicapp.mount(el, {width:590, height:528, layout:'narrow'|'wide', base:16});
   a.set({view, scroll, copy:{key:0..1}, all:0..1, form:{...}, list, toast:{key,amount}, dialog:0..1,
          tip:0..1, build:0..1, hover, press, focus, t, listIn})        (full state each call, missing = default)
   a.rect(name) -> {x,y,w,h} | null   (component px, after scroll)      a.scrollFor(name, y) -> scroll value
   Full API in REF.md. */
(function () {
"use strict";
var UI = (window.UI = window.UI || {});

var B = {"appointments":"Lịch hẹn","book_appointment":"Đặt lịch khám","upcoming_appointment":"Lịch hẹn sắp tới","cancel_appointment":"Hủy lịch hẹn","upload_referral":"Tải lên giấy chuyển tuyến","insurance_card":"Thẻ bảo hiểm y tế","choose_doctor":"Chọn bác sĩ","booking_failed":"Đã có lỗi xảy ra. Vui lòng thử lại sau.","booking_saved":"Lịch hẹn của bạn đã được lưu thành công!","no_appointments":"Bạn chưa có lịch hẹn nào sắp tới.","check_in":"Làm thủ tục tại phòng khám","results_ready":"Kết quả xét nghiệm của bạn đã sẵn sàng để xem.","clinic_name":"Phòng khám An Bình","tagline":"Chăm sóc sức khỏe theo lịch của bạn","hero_text":"Chọn bác sĩ, chọn khung giờ phù hợp — mọi việc còn lại hãy để chúng tôi lo.","pick_time":"Chọn ngày & giờ khám","your_info":"Thông tin của bạn","full_name":"Họ và tên","phone":"Số điện thoại","date":"Ngày khám","morning":"Buổi sáng","afternoon":"Buổi chiều","optional":"Không bắt buộc","doctor_prefix":"BS.","specialty_general":"Nội tổng quát","specialty_cardiology":"Tim mạch","specialty_pediatrics":"Nhi khoa","specialty_dermatology":"Da liễu","referral_hint":"PDF, JPG hoặc PNG","fill_required":"Vui lòng chọn bác sĩ, khung giờ và nhập họ tên cùng số điện thoại hợp lệ.","closed_sunday":"Phòng khám nghỉ vào Chủ nhật.","no_slots":"Không còn khung giờ trống trong ngày này.","cancel_confirm":"Bạn có chắc chắn muốn hủy lịch hẹn này?","checked_in":"Đã làm thủ tục","check_in_hint":"Khả dụng vào ngày khám"};
var A = {"appointments":"Lịch khám","book_appointment":"Đặt lịch khám","upcoming_appointment":"Lịch khám sắp tới","cancel_appointment":"Hủy lịch khám","upload_referral":"Tải lên giấy chuyển tuyến","insurance_card":"Thẻ bảo hiểm y tế","choose_doctor":"Chọn bác sĩ","booking_failed":"Có lỗi nên chưa làm được. Bạn hãy thử lại sau ít phút.","booking_saved":"Bạn đã đặt lịch khám xong.","no_appointments":"Bạn chưa có lịch khám nào.","check_in":"Báo đã đến","results_ready":"Đã có kết quả xét nghiệm. Bạn có thể xem ngay.","clinic_name":"Phòng khám An Bình","tagline":"Đặt lịch khám vào giờ bạn rảnh","hero_text":"Bạn chỉ cần chọn bác sĩ và giờ khám. Phòng khám sẽ lo phần còn lại.","pick_time":"Chọn ngày và giờ khám","your_info":"Thông tin của bạn","full_name":"Họ và tên","phone":"Số điện thoại","date":"Ngày khám","morning":"Buổi sáng","afternoon":"Buổi chiều","optional":"Không bắt buộc","doctor_prefix":"BS.","specialty_general":"Nội tổng quát","specialty_cardiology":"Tim mạch","specialty_pediatrics":"Nhi khoa","specialty_dermatology":"Da liễu","referral_hint":"Ảnh chụp hoặc tệp PDF","fill_required":"Hãy chọn bác sĩ, giờ khám và nhập họ tên, số điện thoại.","closed_sunday":"Chủ nhật phòng khám nghỉ. Bạn hãy chọn ngày khác.","no_slots":"Ngày này đã kín lịch. Bạn hãy chọn ngày khác.","cancel_confirm":"Bạn có chắc muốn hủy lịch khám này không?","checked_in":"Đã báo đến","check_in_hint":"Chỉ bấm được vào đúng ngày khám"};
var KEYS = Object.keys(B).filter(function (k) { return B[k] !== A[k]; });          /* the 18 strings */
var CHANGED = {}; KEYS.forEach(function (k) { CHANGED[k] = 1; });
/* which occurrence rect(key) returns by default */
var PRIMARY = { appointments: "title", upcoming_appointment: "badge", check_in: "btn", booking_saved: "toast", booking_failed: "toast", fill_required: "toast" };

var DOCTORS = [
  { id: "minh-anh", name: "Nguyễn Minh Anh", ini: "MA", sp: "specialty_general", hue: 172 },
  { id: "quoc-bao", name: "Trần Quốc Bảo", ini: "QB", sp: "specialty_cardiology", hue: 350 },
  { id: "thu-ha", name: "Lê Thu Hà", ini: "TH", sp: "specialty_pediatrics", hue: 38 },
  { id: "duc-huy", name: "Phạm Đức Huy", ini: "ĐH", sp: "specialty_dermatology", hue: 255 }
];
var SLOTS = {
  morning: ["08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30"],
  afternoon: ["13:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30"]
};
var OFF = { "08:30": 1, "10:00": 1, "13:30": 1 };           /* already taken */
var TODAY = "28/12/2026", SUNDAY = "03/01/2027";

var PRESETS = {
  empty:    { doctor: null, slot: null, slots: "grid", date: TODAY, name: "", phone: "", ins: "", file: null, list: "none" },
  form:     { doctor: "minh-anh", slot: "09:30", slots: "grid", date: TODAY, name: "Trần Thu Hà", phone: "0901 234 567", ins: "DN 4 79 1234567890", file: null, list: "none" },
  filled:   { doctor: "minh-anh", slot: "09:30", slots: "grid", date: TODAY, name: "Trần Thu Hà", phone: "0901 234 567", ins: "DN 4 79 1234567890", file: "giay-chuyen-tuyen.pdf", list: "none" },
  noslots:  { doctor: "minh-anh", slot: null, slots: "none", date: TODAY, name: "", phone: "", ins: "", file: null, list: "none" },
  sunday:   { doctor: "minh-anh", slot: null, slots: "sunday", date: SUNDAY, name: "", phone: "", ins: "", file: null, list: "none" },
  booked:   { doctor: null, slot: null, slots: "grid", date: TODAY, name: "", phone: "", ins: "", file: null, list: "future" },
  today:    { doctor: null, slot: null, slots: "grid", date: TODAY, name: "", phone: "", ins: "", file: null, list: "today" },
  checked:  { doctor: null, slot: null, slots: "grid", date: TODAY, name: "", phone: "", ins: "", file: null, list: "checked" },
  two:      { doctor: null, slot: null, slots: "grid", date: TODAY, name: "", phone: "", ins: "", file: null, list: "two" }
};

function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
function ss(x) { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); }   /* smootherstep */
function easeOut(x) { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3); }
function lerp(a, b, t) { return a + (b - a) * t; }
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function r3(x) { return Math.round(x * 1000) / 1000; }

/* a string element: old and new text, both rendered, mixed by JS */
function tx(key, occ, cls) {
  if (!CHANGED[key]) return esc(B[key]);
  return '<span class="ca-tx ' + (cls || "") + '" data-k="' + key + '" data-o="' + (occ || "") + '"><span class="ca-hl"></span><span class="ca-c"><span class="ca-o">' + esc(B[key]) + '</span><span class="ca-n">' + esc(A[key]) + "</span></span></span>";
}
function t(key) { return esc(B[key]); }               /* unchanged keys */

var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
var CAL_ICO = '<svg class="ca-ico" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';

function mount(host, opts) {
  opts = opts || {};
  var W = opts.width || 590, H = opts.height || 528;
  var layout = opts.layout || (W < 800 ? "narrow" : "wide");
  var base = opts.base || (layout === "narrow" ? 16 : 17);
  var root = document.createElement("div");
  root.className = "clinicapp ca-" + layout;
  root.style.width = W + "px"; root.style.height = H + "px"; root.style.setProperty("--u", base + "px");
  host.appendChild(root);

  /* ---------- static shell ---------- */
  var docs = DOCTORS.map(function (d, i) {
    return '<div class="ca-doctor" data-r="doctor:' + i + '" data-p><span class="ca-avatar" style="--hue:' + d.hue + '">' + d.ini + '</span><span class="ca-doctor-info"><strong>' + t("doctor_prefix") + " " + d.name + "</strong><small>" + t(d.sp) + '</small></span><span class="ca-doctor-check">' + CHECK + "</span></div>";
  }).join("");
  root.innerHTML =
    '<header class="ca-topbar" data-r="topbar" data-p><div class="ca-container ca-topbar-in">' +
      '<div class="ca-brand" data-r="brand"><span class="ca-brand-mark"><svg viewBox="0 0 24 24"><path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z"/></svg></span><span>' + t("clinic_name") + "</span></div>" +
      '<nav class="ca-nav"><div class="ca-nav-link" data-r="nav:appts">' + tx("appointments", "nav") + '<span class="ca-count" data-count>0</span></div>' +
      '<div class="ca-btn ca-btn--primary ca-btn--sm" data-r="nav:book"><span>' + t("book_appointment") + '</span></div><div class="ca-lang" data-r="lang">EN</div></nav></div></header>' +
    '<div class="ca-page" data-page>' +
      '<section class="ca-hero" data-r="hero"><div class="ca-container ca-hero-in">' +
        '<div class="ca-hero-copy"><span class="ca-eyebrow" data-p>' + t("clinic_name") + "</span>" +
          '<h1 data-p="t" data-r="h1">' + tx("tagline", "h1", "b") + '</h1><p data-p="t" data-r="hero:text">' + tx("hero_text", "p", "b") + "</p>" +
          '<div class="ca-hero-actions"><div class="ca-btn ca-btn--primary ca-btn--lg" data-r="hero:book" data-p><span>' + t("book_appointment") + "</span></div>" +
          '<div class="ca-btn ca-btn--light ca-btn--lg" data-r="hero:upcoming" data-p>' + tx("upcoming_appointment", "hero") + "</div></div></div>" +
        '<div class="ca-hero-art" data-r="hero:art"><div class="ca-blob" data-p data-blob></div><div class="ca-art-card" data-p><svg viewBox="0 0 120 120" class="ca-art-cal">' +
          '<rect x="12" y="22" width="96" height="86" rx="18" fill="#fff"/><rect x="12" y="22" width="96" height="26" rx="18" fill="#0f9d8a"/><rect x="12" y="36" width="96" height="12" fill="#0f9d8a"/>' +
          '<rect x="34" y="12" width="8" height="20" rx="4" fill="#0b6f63"/><rect x="78" y="12" width="8" height="20" rx="4" fill="#0b6f63"/>' +
          '<g fill="#d7ece8"><rect x="26" y="58" width="16" height="12" rx="4"/><rect x="52" y="58" width="16" height="12" rx="4"/><rect x="78" y="58" width="16" height="12" rx="4"/><rect x="26" y="80" width="16" height="12" rx="4"/><rect x="78" y="80" width="16" height="12" rx="4"/></g><rect x="52" y="80" width="16" height="12" rx="4" fill="#ffb547"/></svg></div>' +
          '<div class="ca-chip ca-chip--a" data-p data-chip="0" data-r="chip:a"><span class="ca-chip-dot"></span><span>' + t("insurance_card") + "</span></div>" +
          '<div class="ca-chip ca-chip--b" data-p data-chip="1" data-r="chip:b"><span class="ca-chip-dot warm"></span>' + tx("check_in", "chip") + "</div></div>" +
      "</div></section>" +
      '<main class="ca-container ca-layout" data-layout>' +
        '<div class="ca-card ca-booking" data-r="form" data-p data-form>' +
          '<h2 class="ca-card-title" data-p="t">' + t("book_appointment") + "</h2>" +
          '<div class="ca-step" data-r="step:1"><div class="ca-step-h" data-p="t"><span class="ca-step-num">1</span><span data-r="choose_doctor">' + t("choose_doctor") + '</span></div><div class="ca-doctor-grid" data-r="doctors">' + docs + "</div></div>" +
          '<div class="ca-step" data-r="step:2"><div class="ca-step-h" data-p="t"><span class="ca-step-num">2</span>' + tx("pick_time", "legend") + "</div>" +
            '<div class="ca-field ca-field--date" data-p><span class="ca-field-label">' + t("date") + '</span><div class="ca-input" data-r="date"><span data-date></span>' + CAL_ICO + "</div></div>" +
            '<div class="ca-slots" data-r="slots" data-p data-slots></div></div>' +
          '<div class="ca-step" data-r="step:3"><div class="ca-step-h" data-p="t"><span class="ca-step-num">3</span><span>' + t("your_info") + "</span></div>" +
            '<div class="ca-field-grid" data-r="fields">' +
              '<div class="ca-field" data-p><span class="ca-field-label">' + t("full_name") + '</span><div class="ca-input" data-r="name" data-in="name"></div></div>' +
              '<div class="ca-field" data-p><span class="ca-field-label">' + t("phone") + '</span><div class="ca-input" data-r="phone" data-in="phone"></div></div>' +
              '<div class="ca-field ca-field--wide" data-p><span class="ca-field-label">' + t("insurance_card") + " <em>" + t("optional") + '</em></span><div class="ca-input" data-r="insurance" data-in="ins"></div></div></div>' +
            '<div class="ca-dropzone" data-r="dropzone" data-p data-drop></div></div>' +
          '<div class="ca-btn ca-btn--primary ca-btn--lg ca-btn--block" data-r="submit" data-p><span>' + t("book_appointment") + "</span></div>" +
        "</div>" +
        '<aside class="ca-side" data-r="side" data-side><div class="ca-card" data-p><h2 class="ca-card-title" data-p="t" data-r="side:title">' + tx("appointments", "title", "b") + '</h2><div data-sidebody></div></div></aside>' +
      "</main>" +
      '<footer class="ca-footer"><div class="ca-container">© 2026 ' + t("clinic_name") + "</div></footer>" +
      '<div class="ca-tip" data-r="tip" data-tip>' + tx("check_in_hint", "tip") + "</div>" +
    "</div>" +
    '<div class="ca-veil" data-veil></div>' +
    '<div class="ca-dialog" data-r="dialog" data-dialog><div class="ca-dialog-title">localhost:3000 says</div><div class="ca-dialog-msg">' + tx("cancel_confirm", "dialog", "b") + '</div><div class="ca-dialog-btns"><span class="ca-dbtn cancel" data-r="dialog:cancel">Cancel</span><span class="ca-dbtn ok" data-r="dialog:ok">OK</span></div></div>' +
    '<div class="ca-toast ok" data-r="toast" data-toast></div>';

  var $ = function (s) { return root.querySelector(s); };
  var page = $("[data-page]"), slotsEl = $("[data-slots]"), dropEl = $("[data-drop]"), sideBody = $("[data-sidebody]"),
      toastEl = $("[data-toast]"), dialogEl = $("[data-dialog]"), veilEl = $("[data-veil]"), tipEl = $("[data-tip]"),
      sideEl = $("[data-side]"), formEl = $("[data-form]"), layoutEl = $("[data-layout]"), blobEl = $("[data-blob]"), countEl = $("[data-count]"),
      dateEl = $("[data-date]"), dateWrap = $("[data-r=\"date\"]");
  var inputs = {}; [].forEach.call(root.querySelectorAll("[data-in]"), function (e) { inputs[e.getAttribute("data-in")] = e; });
  var pieces = [].slice.call(root.querySelectorAll("[data-p]")).map(function (e) { return { el: e, text: e.getAttribute("data-p") === "t", last: -1 }; });
  var chips = [].slice.call(root.querySelectorAll("[data-chip]"));
  var sig = {}, cur = null, S = null, dirty = true;

  /* ---------- dynamic parts ---------- */
  function docById(id) { for (var i = 0; i < DOCTORS.length; i++) if (DOCTORS[i].id === id) return DOCTORS[i]; return DOCTORS[0]; }
  function slotsHtml(c) {
    if (c.slots === "none") return '<div class="ca-slots-empty" data-r="slots:empty">' + tx("no_slots", "empty", "b") + "</div>";
    if (c.slots === "sunday") return '<div class="ca-slots-empty" data-r="slots:empty">' + tx("closed_sunday", "empty", "b") + "</div>";
    return Object.keys(SLOTS).map(function (part) {
      return '<div class="ca-slot-group"><span class="ca-slot-label">' + t(part) + '</span><div class="ca-slot-row">' + SLOTS[part].map(function (tm) {
        return '<div class="ca-slot' + (OFF[tm] ? " is-off" : "") + '" data-r="slot:' + tm + '" data-time="' + tm + '">' + tm + "</div>";
      }).join("") + "</div></div>";
    }).join("");
  }
  function dropHtml(c) {
    return '<span class="ca-dropzone-icon"><svg viewBox="0 0 24 24"><path d="M12 16V4m0 0-4.5 4.5M12 4l4.5 4.5M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg></span>' +
      '<span class="ca-dropzone-text"><span>' + t("upload_referral") + " <em>" + t("optional") + "</em></span><small>" + (c.file ? esc(c.file) : tx("referral_hint", "drop", "b")) + "</small></span>";
  }
  function card(c, i, featured, today, checked) {
    var d = docById("minh-anh");
    var date = today ? "thứ hai, 28 tháng 12, 2026" : "thứ tư, 30 tháng 12, 2026";
    var act = checked ? '<span class="ca-pill" data-r="pill">' + tx("checked_in", "pill") + "</span>"
      : '<div class="ca-btn ca-btn--soft ca-btn--sm' + (today ? "" : " is-off") + '" data-r="checkin' + (i ? ":" + i : "") + '" data-tipfor="' + (today ? 0 : 1) + '">' + tx("check_in", "btn") + "</div>";
    return '<article class="ca-appt' + (featured ? " ca-appt--featured" : "") + '" data-r="appt:' + i + '" data-appt>' +
      (featured ? '<span class="ca-appt-badge" data-r="badge">' + tx("upcoming_appointment", "badge") + "</span>" : "") +
      '<div class="ca-appt-when"><span class="ca-appt-time">09:30</span><span class="ca-appt-date">' + date + "</span></div>" +
      '<div class="ca-appt-who"><span class="ca-avatar ca-avatar--sm" style="--hue:' + d.hue + '">' + d.ini + "</span><div><strong>" + t("doctor_prefix") + " " + d.name + "</strong><small>" + t(d.sp) + "</small></div></div>" +
      '<ul class="ca-appt-meta"><li>Trần Thu Hà · 0901 234 567</li><li>' + t("insurance_card") + ": DN 4 79 1234567890</li>" + (c.list === "checked" ? "<li>giay-chuyen-tuyen.pdf</li>" : "") + "</ul>" +
      '<div class="ca-appt-actions">' + act + '<div class="ca-btn ca-btn--danger ca-btn--sm" data-r="cancel' + (i ? ":" + i : "") + '">' + tx("cancel_appointment", "btn") + "</div></div></article>";
  }
  function sideHtml(c) {
    var L = c.list, banner = L === "checked" ? '<div class="ca-banner" data-r="banner"><svg viewBox="0 0 24 24"><path d="M9 3h6m-5 0v6L4.5 18.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/></svg>' + tx("results_ready", "banner", "f") + "</div>" : "";
    var body;
    if (L === "none") body = '<div class="ca-empty" data-r="empty"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg><p>' + tx("no_appointments", "empty", "b") + '</p><div class="ca-btn ca-btn--soft ca-btn--sm" data-r="empty:book"><span>' + t("book_appointment") + "</span></div></div>";
    else if (L === "two") body = card(c, 0, true, true, false) + card(c, 1, false, false, false);
    else body = card(c, 0, true, L === "today" || L === "checked", L === "checked");
    return banner + '<div class="ca-appt-list">' + body + "</div>";
  }
  function inputHtml(name, val, ph, focus, caret) {
    var h = val ? '<span>' + esc(val) + "</span>" : (ph ? '<span class="ca-ph">' + ph + "</span>" : "");
    return h + (focus && caret ? '<span class="ca-caret"></span>' : "");
  }

  /* ---------- measuring the two sizes of every changing string ---------- */
  /* sizes are measured once per (layout, key, place) at identity transform (mount warms every view), then cached:
     later set() calls never read layout through a 3D-projected ancestor */
  var MC = {};
  function measure() {
    var list = [].filter.call(root.querySelectorAll(".ca-tx"), function (e) { return !e.__m; });
    if (!list.length) return;
    var todo = [];
    list.forEach(function (e) {
      var c = MC[e.getAttribute("data-k") + "|" + e.getAttribute("data-o")];
      if (c) bind(e, c); else todo.push(e);
    });
    if (!todo.length) return;
    var rr = root.getBoundingClientRect(); if (!rr.width) return;
    var sc = rr.width / W;
    todo.forEach(function (e) { e.__st = -1; e.removeAttribute("style"); e.setAttribute("data-s", "0"); });
    var o = todo.map(function (e) { var r = e.getBoundingClientRect(); return [r.width / sc, r.height / sc]; });
    todo.forEach(function (e) { e.setAttribute("data-s", "1"); });
    var n = todo.map(function (e) { var r = e.getBoundingClientRect(); return [r.width / sc, r.height / sc]; });
    todo.forEach(function (e, i) {
      var m = { wo: o[i][0], ho: o[i][1], wn: n[i][0], hn: n[i][1], pad: parseFloat(getComputedStyle(e).fontSize) * 0.16 };
      MC[e.getAttribute("data-k") + "|" + e.getAttribute("data-o")] = m; bind(e, m);
    });
  }
  function bind(e, m) {
    e.__m = m; e.__o = e.querySelector(".ca-o"); e.__n = e.querySelector(".ca-n"); e.__h = e.querySelector(".ca-hl"); e.__p = -1; e.__st = -1;
  }
  function applyTx(e, p) {
    var m = e.__m; if (!m) return;
    if (e.__p === p) return; e.__p = p;
    if (p <= 0 || p >= 1) {
      var s = p <= 0 ? "0" : "1";
      if (e.__st !== s) { e.__st = s; e.setAttribute("data-s", s); e.style.width = e.style.height = ""; e.__o.style.cssText = e.__n.style.cssText = ""; e.__h.style.opacity = 0; }
      return;
    }
    var k = ss(p), D = Math.max(m.ho, m.hn) + m.pad * 2 + 2;
    e.__st = "m"; e.setAttribute("data-s", "m");
    e.style.width = r3(lerp(m.wo, m.wn, k)) + "px"; e.style.height = r3(lerp(m.ho, m.hn, k)) + "px";
    e.__o.style.cssText = "width:" + r3(m.wo) + "px;transform:translateY(" + r3(-k * D) + "px);opacity:" + r3(1 - ss((k - .62) / .38));
    e.__n.style.cssText = "width:" + r3(m.wn) + "px;transform:translateY(" + r3((1 - k) * D) + "px);opacity:" + r3(ss(k / .38));
    e.__h.style.opacity = r3(.11 * Math.sin(Math.PI * p));
  }

  /* ---------- helpers ---------- */
  function norm(v) {                                  /* 'key' | {k,a} | [...] -> {key: amount} */
    var o = {}; if (v == null) return o;
    (Array.isArray(v) ? v : [v]).forEach(function (x) { if (typeof x === "string") o[x] = 1; else if (x && x.k) o[x.k] = x.a == null ? 1 : x.a; });
    return o;
  }
  var prevVar = {};                                   /* prop -> {key: el} */
  function setVar(prop, map) {
    var pv = prevVar[prop] || {}, nv = {};
    Object.keys(map).forEach(function (k) { var e = root.querySelector('[data-r="' + k + '"]'); if (e) { e.style.setProperty(prop, r3(map[k])); nv[k] = e; } });
    Object.keys(pv).forEach(function (k) { if (!nv[k]) pv[k].style.removeProperty(prop); });
    prevVar[prop] = nv;
  }
  function pageXY(e) { var x = 0, y = 0; while (e && e !== page) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return [x, y]; }
  function pageH() { return page.offsetHeight; }
  function byName(name) {
    var e = root.querySelector('[data-r="' + name + '"]'); if (e) return e;
    var key = name, occ = null, i = name.indexOf("@"); if (i > 0) { key = name.slice(0, i); occ = name.slice(i + 1); }
    var c = [].slice.call(root.querySelectorAll('.ca-tx[data-k="' + key + '"]')); if (!c.length) return null;
    occ = occ || PRIMARY[key];
    if (occ) for (var j = 0; j < c.length; j++) if (c[j].getAttribute("data-o") === occ) return c[j];
    return c[0];
  }

  /* ---------- state -> DOM ---------- */
  function set(st) {
    st = st || {};
    var c = {}, base0 = PRESETS[st.view || "empty"] || PRESETS.empty;
    Object.keys(base0).forEach(function (k) { c[k] = base0[k]; });
    var f = st.form || {};
    ["doctor", "slot", "slots", "date", "name", "phone", "file"].forEach(function (k) { if (f[k] !== undefined) c[k] = f[k]; });
    if (f.insurance !== undefined) c.ins = f.insurance;
    if (st.list !== undefined) c.list = st.list;
    var all = st.all || 0, copy = st.copy || {};

    var sg = c.slots + "|" + c.list + "|" + (c.file || "") + "|" + c.doctor;
    if (sig.slots !== c.slots) { slotsEl.innerHTML = slotsHtml(c); sig.slots = c.slots; dirty = true; }
    if (sig.file !== (c.file || "")) { dropEl.innerHTML = dropHtml(c); sig.file = c.file || ""; dropEl.classList.toggle("has-file", !!c.file); dirty = true; }
    if (sig.list !== c.list) { sideBody.innerHTML = sideHtml(c); sig.list = c.list; dirty = true; countEl.textContent = c.list === "none" ? 0 : (c.list === "two" ? 2 : 1); }
    var tk = st.toast && st.toast.key;
    if (sig.toast !== tk) { toastEl.innerHTML = tk ? tx(tk, "toast") : ""; toastEl.className = "ca-toast " + (tk === "booking_saved" ? "ok" : "err"); sig.toast = tk; dirty = true; }
    if (dirty) { dirty = false; measure(); }
    if ([].some.call(root.querySelectorAll(".ca-tx"), function (e) { return !e.__m; })) dirty = true;

    /* doctors, slots */
    var sel = {}, hasDoc = {};
    DOCTORS.forEach(function (d, i) { hasDoc["doctor:" + i] = d.id === c.doctor ? (f.doctorAmt == null ? 1 : f.doctorAmt) : 0; });
    setVar("--sel", (function () { var m = {}; for (var k in hasDoc) m[k] = hasDoc[k]; if (c.slot) m["slot:" + c.slot] = f.slotAmt == null ? 1 : f.slotAmt; return m; })());
    dateEl.textContent = c.date;
    var ty = f.typed || {}, foc = st.focus || null, caretOn = ((st.t || 0) % 1) < .5;
    function typed(key, full) { var p = ty[key]; if (p == null) return full; var ch = Array.from(full || ""); return ch.slice(0, Math.ceil(ch.length * clamp(p, 0, 1))).join(""); }
    dateWrap.classList.toggle("is-focus", foc === "date");
    var ph = { name: "", phone: "0901 234 567", ins: "DN 4 79 1234567890" };
    ["name", "phone", "ins"].forEach(function (k) {
      var v = typed(k, c[k]); inputs[k].innerHTML = inputHtml(k, v, ph[k], foc === k, caretOn);
      inputs[k].classList.toggle("is-focus", foc === k);
    });

    /* copy */
    [].forEach.call(root.querySelectorAll(".ca-tx"), function (e) {
      var k = e.getAttribute("data-k"), p = copy[k] != null ? copy[k] : all; applyTx(e, clamp(p, 0, 1));
    });

    /* scroll, sticky side */
    var maxS = Math.max(0, pageH() - H), sc = st.scroll; if (sc && typeof sc === 'object') sc = scrollFor(sc.to, sc.y); else if (typeof sc === 'string') sc = scrollFor(sc, 90); sc = clamp(sc || 0, 0, maxS);
    page.style.transform = "translateY(" + r3(-sc) + "px)";
    if (layout === "wide") {
      var sy = pageXY(sideEl)[1], shift = clamp(sc + 96 - sy, 0, Math.max(0, formEl.offsetHeight - sideEl.offsetHeight));
      sideEl.style.transform = shift ? "translateY(" + r3(shift) + "px)" : "";
    }

    /* build */
    var bd = st.build == null ? 1 : st.build, N = pieces.length;
    pieces.forEach(function (pc, i) {
      var x = bd >= 1 ? 1 : clamp((bd - i / N * .84) / .16, 0, 1);
      if (x === pc.last) return; pc.last = x; var s = pc.el.style;
      if (x >= 1) { s.opacity = ""; s.translate = ""; s.scale = ""; s.clipPath = ""; return; }
      var e = easeOut(x);
      if (pc.text) { s.opacity = r3(Math.min(1, e * 2.5)); s.translate = ""; s.clipPath = "inset(-.3em " + r3((1 - e) * 100) + "% -.3em -.3em)"; }
      else { s.opacity = r3(e); s.translate = "0 " + r3((1 - e) * 14) + "px"; s.scale = r3(.97 + .03 * e); }
    });

    /* hover / press / drop */
    setVar("--hv", norm(st.hover)); setVar("--pr", norm(st.press));

    /* tip (tooltip on the disabled check-in button) */
    var tp = clamp(st.tip || 0, 0, 1);
    var tgt = root.querySelector('[data-tipfor="1"]');
    if (tgt && tp > 0) {
      var xy = pageXY(tgt), tw = tipEl.offsetWidth;
      tipEl.style.left = r3(Math.min(xy[0] + tgt.offsetWidth * 0.45, W - 10 - tw)) + "px"; tipEl.style.top = r3(xy[1] + tgt.offsetHeight + 8) + "px";
    }
    tipEl.style.opacity = tp ? r3(tp) : 0; tipEl.style.translate = "0 " + r3((1 - tp) * 4) + "px";

    /* toast, dialog */
    var ta = st.toast ? clamp(st.toast.amount == null ? 1 : st.toast.amount, 0, 1) : 0;
    toastEl.style.opacity = r3(ta); toastEl.style.transform = "translateY(" + r3((1 - ta) * 20) + "px)";
    var dg = clamp(st.dialog || 0, 0, 1);
    dialogEl.style.opacity = r3(dg); dialogEl.style.visibility = dg > 0 ? "visible" : "hidden";
    dialogEl.style.transform = "translateY(" + r3((1 - dg) * -14) + "px) scale(" + r3(.96 + .04 * dg) + ")";
    veilEl.style.opacity = r3(.22 * dg);
    var li = st.listIn == null ? 1 : st.listIn;
    [].forEach.call(root.querySelectorAll("[data-appt]"), function (e) { e.style.opacity = r3(li); e.style.translate = "0 " + r3((1 - li) * 8) + "px"; });

    /* time: blob, chips */
    var tt = st.t || 0, u = (tt / 12) % 2; u = u > 1 ? 2 - u : u; u = u * u * (3 - 2 * u);
    blobEl.style.borderRadius = r3(lerp(42, 55, u)) + "% " + r3(lerp(58, 45, u)) + "% " + r3(lerp(55, 40, u)) + "% " + r3(lerp(45, 60, u)) + "% / " + r3(lerp(50, 45, u)) + "% " + r3(lerp(40, 60, u)) + "% " + r3(lerp(60, 40, u)) + "% " + r3(lerp(50, 55, u)) + "%";
    blobEl.style.transform = "rotate(" + r3(6 * u) + "deg)";
    chips.forEach(function (ch, i) { ch.style.transform = "translateY(" + r3(-5 * (1 - Math.cos(2 * Math.PI * (tt - i * 2.5) / 5))) + "px)"; });
    S = st;
  }

  function rect(name) {
    var e = byName(name); if (!e) return null;
    var rr = root.getBoundingClientRect(), r = e.getBoundingClientRect(), sc = rr.width / W || 1;
    return { x: (r.left - rr.left) / sc, y: (r.top - rr.top) / sc, w: r.width / sc, h: r.height / sc };
  }
  function scrollFor(name, y) {
    var e = byName(name); if (!e) return 0;
    var p = e.classList.contains("ca-tx") ? e : e; var xy = pageXY(p);
    return Math.max(0, Math.min(xy[1] - (y == null ? 100 : y), Math.max(0, pageH() - H)));
  }

  /* measure every place a string can appear */
  ["empty", "form", "filled", "noslots", "sunday", "booked", "today", "checked", "two"].forEach(function (v) { set({ view: v, tip: 1 }); });
  ["booking_saved", "booking_failed", "fill_required"].forEach(function (k) { set({ toast: { key: k, amount: 1 }, dialog: 1 }); });
  set({});
  return { root: root, width: W, height: H, layout: layout, keys: KEYS.slice(), set: set, rect: rect, scrollFor: scrollFor,
           maxScroll: function () { return Math.max(0, pageH() - H); },
           copy: function (key, p) { return (p >= 1 ? A : B)[key]; }, before: B, after: A };
}

UI.clinicapp = { fonts: function () { return Promise.all([400, 500, 600, 700, 800].map(function (w) { return document.fonts.load(w + ' 16px CABeVietnam', 'Đặt lịch khám ệ ữ ở'); })); }, mount: mount, keys: KEYS, before: B, after: A };
})();
