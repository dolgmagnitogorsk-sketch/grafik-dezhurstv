const API_URL = 'https://script.google.com/macros/s/AKfycbzmgXhr0frq19XJJUTnOhWwd4lGlOISkeY-Uc9QNSmEwt1iLu3nC5D2pEr4D9PRWoU92g/exec';

const $ = id => document.getElementById(id);

// уже установлено как приложение? (Android/Chrome — matchMedia, iOS — navigator.standalone)
const isStandalone =
  window.matchMedia('(display-mode: standalone)').matches ||
  window.navigator.standalone === true;

function todayLocal() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
function esc(s) { return String(s).replace(/</g, '&lt;'); }

async function apiCall(action, params = {}) {
  const qs = Object.entries(params)
    .map(([k, v]) => encodeURIComponent(k) + '=' + encodeURIComponent(v)).join('&');
  const res = await fetch(API_URL + '?action=' + action + '&' + qs);
  return res.json();
}

function renderMorg(morg) {
  if (!morg || !morg.name) return '';
  const text = morg.hours ? esc(morg.name) + ', ' + esc(morg.hours) : esc(morg.name);
  return '<div class="morg-card"><div class="morg-label">Морг</div>' +
    '<div class="morg-text">' + text + '</div></div>';
}
function renderRoles(roles) {
  return roles.map(e =>
    '<div class="card"><div class="role">' + esc(e.role) + '</div>' +
    e.persons.map(p => '<span class="chip">' + esc(p) + '</span>').join('') + '</div>'
  ).join('');
}

document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
  document.querySelectorAll('.panel').forEach(x => x.classList.remove('active'));
  t.classList.add('active');
  $('tab-' + t.dataset.tab).classList.add('active');
  if (t.dataset.tab === 'person' && $('personSelect').options.length <= 1) loadPersons();
}));

$('dateInput').value = todayLocal();
$('dateInput').addEventListener('change', showByDate);
$('btnToday').addEventListener('click', () => { $('dateInput').value = todayLocal(); showByDate(); });
$('personSelect').addEventListener('change', showByPerson);

async function showByDate() {
  const v = $('dateInput').value;
  if (!v) return;
  $('dateResult').innerHTML = '<div class="loading">Загрузка…</div>';
  try {
    const r = await apiCall('getScheduleByDate', { dateStr: v });
    if (r.error) throw new Error(r.error);
    if (!r.found) { $('dateResult').innerHTML = '<div class="empty">Нет данных на ' + esc(r.date) + '</div>'; return; }
    $('dateResult').innerHTML =
      '<div class="day-title">' + esc(r.date) + (r.day ? ' · ' + esc(r.day) : '') + '</div>' +
      renderRoles(r.roles) + renderMorg(r.morg);
  } catch (err) {
    $('dateResult').innerHTML = '<div class="empty off">Ошибка: ' + esc(err.message) + '</div>';
  }
}

async function loadPersons() {
  $('personSelect').innerHTML = '<option>Загрузка…</option>';
  try {
    const list = await apiCall('getPersonsList');
    if (Array.isArray(list)) {
      $('personSelect').innerHTML = '<option value="">— выберите сотрудника —</option>' +
        list.map(p => '<option>' + esc(p) + '</option>').join('');
    } else throw new Error(list.error || 'Не удалось загрузить список');
  } catch (err) {
    $('personSelect').innerHTML = '<option>Ошибка загрузки</option>';
  }
}

async function showByPerson() {
  const name = $('personSelect').value;
  if (!name) { $('personResult').innerHTML = ''; return; }
  $('personResult').innerHTML = '<div class="loading">Загрузка…</div>';
  try {
    const days = await apiCall('getScheduleByPerson', { name });
    if (days.error) throw new Error(days.error);
    if (!days.length) { $('personResult').innerHTML = '<div class="empty">У «' + esc(name) + '» нет смен в графике</div>'; return; }
    $('personResult').innerHTML =
      '<div class="day-title">' + esc(name) + ' — ' + days.length + ' ' + plural(days.length) + '</div>' +
      days.map(d =>
        '<div class="card"><div class="role">' + esc(d.date) + (d.day ? ' · ' + esc(d.day) : '') + '</div>' +
        d.roles.map(r => '<span class="chip">' + esc(r) + '</span>').join('') + '</div>'
      ).join('');
  } catch (err) {
    $('personResult').innerHTML = '<div class="empty off">Ошибка: ' + esc(err.message) + '</div>';
  }
}

function plural(n) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'день';
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return 'дня';
  return 'дней';
}

/* ---------- баннер установки: не показываем, если уже в standalone ---------- */

let deferredPrompt;
if (!isStandalone) {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    $('installBanner').hidden = false;
  });
}
$('installBtn').addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  $('installBanner').hidden = true;
});
$('installClose').addEventListener('click', () => { $('installBanner').hidden = true; });
window.addEventListener('appinstalled', () => {
  $('installBanner').hidden = true;
  deferredPrompt = null;
});

showByDate();
