const STORAGE_KEY = 'anbinh_appointments';
const LANG_KEY = 'anbinh_lang';

const DOCTORS = [
  { id: 'minh-anh', name: 'Nguyễn Minh Anh', initials: 'MA', specialty: 'specialty_general', hue: 172 },
  { id: 'quoc-bao', name: 'Trần Quốc Bảo', initials: 'QB', specialty: 'specialty_cardiology', hue: 350 },
  { id: 'thu-ha', name: 'Lê Thu Hà', initials: 'TH', specialty: 'specialty_pediatrics', hue: 38 },
  { id: 'duc-huy', name: 'Phạm Đức Huy', initials: 'ĐH', specialty: 'specialty_dermatology', hue: 255 },
];

const SLOTS = {
  morning: ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30'],
  afternoon: ['13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30'],
};

const $ = (sel) => document.querySelector(sel);
const form = $('#booking');
const dateInput = $('#date');
const fileInput = $('#referral');

const state = {
  lang: localStorage.getItem(LANG_KEY) || 'vi',
  t: {},
  doctorId: null,
  time: null,
  appointments: loadAppointments(),
};

const tr = (key) => state.t[key] ?? key;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pad = (n) => String(n).padStart(2, '0');
const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayIso = () => isoDate(new Date());

function loadAppointments() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function persist(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  state.appointments = list;
}

function defaultDate() {
  const d = new Date();
  if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  return isoDate(d);
}

function formatDate(iso) {
  return new Intl.DateTimeFormat(state.lang === 'vi' ? 'vi-VN' : 'en-US', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(new Date(`${iso}T00:00`));
}

async function setLang(lang) {
  const res = await fetch(`locales/${lang}.json`);
  if (!res.ok) throw new Error(`Cannot load locale "${lang}" (${res.status})`);
  state.t = await res.json();
  state.lang = lang;
  localStorage.setItem(LANG_KEY, lang);

  document.documentElement.lang = lang;
  document.title = `${tr('book_appointment')} · ${tr('clinic_name')}`;
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = tr(el.dataset.i18n); });
  $('#lang-toggle').textContent = lang === 'vi' ? 'EN' : 'VI';

  renderDoctors();
  renderSlots();
  renderAppointments();
  updateFileLabel();
}

function renderDoctors() {
  $('#doctor-grid').innerHTML = DOCTORS.map((d) => `
    <label class="doctor">
      <input type="radio" name="doctor" value="${d.id}" ${state.doctorId === d.id ? 'checked' : ''}>
      <span class="avatar" style="--hue:${d.hue}">${d.initials}</span>
      <span class="doctor-info">
        <strong>${tr('doctor_prefix')} ${d.name}</strong>
        <small>${tr(d.specialty)}</small>
      </span>
      <span class="doctor-check" aria-hidden="true"></span>
    </label>`).join('');
}

function renderSlots() {
  const box = $('#slots');
  const date = dateInput.value;
  if (!date) {
    box.innerHTML = '';
    state.time = null;
    return;
  }
  if (new Date(`${date}T00:00`).getDay() === 0) {
    box.innerHTML = `<p class="slots-empty">${tr('closed_sunday')}</p>`;
    state.time = null;
    return;
  }

  const now = new Date();
  const taken = new Set(
    state.appointments.filter((a) => a.doctorId === state.doctorId && a.date === date).map((a) => a.time),
  );
  const isFree = (time) => !taken.has(time) && new Date(`${date}T${time}`) > now;
  if (state.time && !isFree(state.time)) state.time = null;

  if (!Object.values(SLOTS).flat().some(isFree)) {
    box.innerHTML = `<p class="slots-empty">${tr('no_slots')}</p>`;
    return;
  }

  box.innerHTML = Object.entries(SLOTS).map(([part, times]) => `
    <div class="slot-group">
      <span class="slot-label">${tr(part)}</span>
      <div class="slot-row">
        ${times.map((time) => `<button type="button" class="slot${state.time === time ? ' is-selected' : ''}" data-time="${time}" ${isFree(time) ? '' : 'disabled'}>${time}</button>`).join('')}
      </div>
    </div>`).join('');
}

function renderAppointments() {
  const today = todayIso();
  const upcoming = state.appointments
    .filter((a) => a.date >= today)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));

  $('#appointment-count').textContent = upcoming.length;
  $('#results-banner').hidden = !upcoming.some((a) => a.checkedIn);

  $('#appointment-list').innerHTML = upcoming.length
    ? upcoming.map((a, i) => appointmentCard(a, i === 0, a.date === today)).join('')
    : `<div class="empty">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>
        <p>${tr('no_appointments')}</p>
        <a href="#booking" class="btn btn--soft btn--sm">${tr('book_appointment')}</a>
      </div>`;
}

function appointmentCard(a, featured, isToday) {
  const d = DOCTORS.find((x) => x.id === a.doctorId);
  const checkIn = a.checkedIn
    ? `<span class="pill">${tr('checked_in')}</span>`
    : `<button type="button" class="btn btn--soft btn--sm" data-action="check-in" ${isToday ? '' : `disabled title="${esc(tr('check_in_hint'))}"`}>${tr('check_in')}</button>`;

  return `
    <article class="appt${featured ? ' appt--featured' : ''}" data-id="${a.id}">
      ${featured ? `<span class="appt-badge">${tr('upcoming_appointment')}</span>` : ''}
      <div class="appt-when">
        <span class="appt-time">${a.time}</span>
        <span class="appt-date">${formatDate(a.date)}</span>
      </div>
      <div class="appt-who">
        <span class="avatar avatar--sm" style="--hue:${d.hue}">${d.initials}</span>
        <div>
          <strong>${tr('doctor_prefix')} ${d.name}</strong>
          <small>${tr(d.specialty)}</small>
        </div>
      </div>
      <ul class="appt-meta">
        <li>${esc(a.name)} · ${esc(a.phone)}</li>
        ${a.insurance ? `<li>${tr('insurance_card')}: ${esc(a.insurance)}</li>` : ''}
        ${a.referral ? `<li>${esc(a.referral)}</li>` : ''}
      </ul>
      <div class="appt-actions">
        ${checkIn}
        <button type="button" class="btn btn--danger btn--sm" data-action="cancel">${tr('cancel_appointment')}</button>
      </div>
    </article>`;
}

function updateFileLabel() {
  const file = fileInput.files[0];
  $('#file-name').textContent = file ? file.name : tr('referral_hint');
  $('#dropzone').classList.toggle('has-file', Boolean(file));
}

let toastTimer;
function toast(message, type) {
  const el = $('#toast');
  el.textContent = message;
  el.className = `toast toast--${type} is-visible`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 4000);
}

$('#doctor-grid').addEventListener('change', (e) => {
  state.doctorId = e.target.value;
  renderSlots();
});

dateInput.addEventListener('change', renderSlots);

$('#slots').addEventListener('click', (e) => {
  const btn = e.target.closest('.slot');
  if (!btn || btn.disabled) return;
  state.time = btn.dataset.time;
  renderSlots();
});

fileInput.addEventListener('change', updateFileLabel);

const dropzone = $('#dropzone');
['dragenter', 'dragover'].forEach((type) => dropzone.addEventListener(type, (e) => {
  e.preventDefault();
  dropzone.classList.add('is-dragging');
}));
['dragleave', 'drop'].forEach((type) => dropzone.addEventListener(type, () => dropzone.classList.remove('is-dragging')));
dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  if (!e.dataTransfer.files.length) return;
  fileInput.files = e.dataTransfer.files;
  updateFileLabel();
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('#full-name').value.trim();
  const phone = $('#phone').value.trim();
  const date = dateInput.value;

  if (!state.doctorId || !date || !state.time || !name || !/^\+?[0-9 .]{9,15}$/.test(phone)) {
    toast(tr('fill_required'), 'error');
    return;
  }

  const appointment = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
    doctorId: state.doctorId,
    date,
    time: state.time,
    name,
    phone,
    insurance: $('#insurance').value.trim(),
    referral: fileInput.files[0]?.name ?? '',
    checkedIn: false,
  };

  try {
    persist([...state.appointments, appointment]);
  } catch {
    toast(tr('booking_failed'), 'error');
    return;
  }

  form.reset();
  state.doctorId = null;
  state.time = null;
  dateInput.value = defaultDate();
  renderDoctors();
  renderSlots();
  renderAppointments();
  updateFileLabel();
  toast(tr('booking_saved'), 'success');
  $('#appointments').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

$('#appointment-list').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const id = btn.closest('.appt').dataset.id;
  const action = btn.dataset.action;
  if (action === 'cancel' && !confirm(tr('cancel_confirm'))) return;

  const next = action === 'cancel'
    ? state.appointments.filter((a) => a.id !== id)
    : state.appointments.map((a) => (a.id === id ? { ...a, checkedIn: true } : a));

  try {
    persist(next);
  } catch {
    toast(tr('booking_failed'), 'error');
    return;
  }
  renderAppointments();
  renderSlots();
});

$('#lang-toggle').addEventListener('click', () => setLang(state.lang === 'vi' ? 'en' : 'vi'));

$('#year').textContent = new Date().getFullYear();
dateInput.min = todayIso();
dateInput.value = defaultDate();
setLang(state.lang);
