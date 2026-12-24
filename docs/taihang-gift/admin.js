import { API_BASE } from '../config.js';

const API_URL = new URL('./taihang-gift', API_BASE).href;
const KEY_STORAGE = 'night_market_teacher_key';

let rows = [];
let currentLoop = [];

function escCsv(val) {
  const s = String(val ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadCsv(filename, header, dataRows) {
  const csv = [header, ...dataRows].map((r) => r.map(escCsv).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

function fmtBeijing(iso) {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Shanghai',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function renderKpis(list, open) {
  const counts = { G10: 0, G11: 0, G12: 0 };
  list.forEach((r) => { if (counts[r.grade] !== undefined) counts[r.grade]++; });
  document.getElementById('kpis').innerHTML = `
    <div class="kpi"><div class="kpi-val">${list.length}</div><div class="kpi-lbl">Total Signed Up</div></div>
    <div class="kpi"><div class="kpi-val">${counts.G10}</div><div class="kpi-lbl">Grade 10</div></div>
    <div class="kpi"><div class="kpi-val">${counts.G11}</div><div class="kpi-lbl">Grade 11</div></div>
    <div class="kpi"><div class="kpi-val">${counts.G12}</div><div class="kpi-lbl">Grade 12</div></div>
    <div class="kpi"><div class="kpi-val" style="font-size:1.25rem;padding-top:0.35rem;">${open ? 'OPEN' : 'CLOSED'}</div><div class="kpi-lbl">Closes Dec 30 (Wed)</div></div>
  `;
}

function getFiltered() {
  const g = document.getElementById('gradeFilter').value;
  const q = document.getElementById('searchInput').value.trim().toLowerCase();
  return rows.filter((r) => {
    if (g && r.grade !== g) return false;
    if (q && !r.student_name.toLowerCase().includes(q) && !(r.gift_note || '').toLowerCase().includes(q)) return false;
    return true;
  });
}

function renderTable() {
  const list = getFiltered();
  const body = document.getElementById('rosterBody');
  const empty = document.getElementById('emptyMsg');
  body.innerHTML = '';
  empty.hidden = list.length > 0;
  list.forEach((r, idx) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${idx + 1}</td>
      <td style="font-weight:700;color:#fff;"></td>
      <td><span class="badge"></span></td>
      <td style="color:var(--ice-200);"></td>
      <td style="font-family:var(--font-mono);font-size:0.82rem;color:rgba(205,226,255,0.68);"></td>
    `;
    tr.children[1].textContent = r.student_name;
    tr.children[2].firstChild.textContent = r.grade;
    tr.children[3].textContent = r.gift_note || '—';
    tr.children[4].textContent = fmtBeijing(r.submitted_at);
    body.appendChild(tr);
  });
}

function generateGiftLoop() {
  if (rows.length < 2) {
    alert('Need at least 2 signed-up students to generate a gift exchange loop.');
    return;
  }
  const shuffled = [...rows];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  currentLoop = shuffled.map((giver, i) => ({
    step: i + 1,
    giver,
    receiver: shuffled[(i + 1) % shuffled.length],
  }));

  const body = document.getElementById('loopBody');
  body.innerHTML = '';
  currentLoop.forEach(({ step, giver, receiver }) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${step}</td><td style="font-weight:700;color:#fff;"></td><td style="color:var(--gold-400);">→</td><td style="font-weight:700;color:var(--gold-300);"></td><td style="color:var(--ice-200);"></td>`;
    tr.children[1].textContent = `${giver.student_name} (${giver.grade})`;
    tr.children[3].textContent = `${receiver.student_name} (${receiver.grade})`;
    tr.children[4].textContent = receiver.gift_note || '—';
    body.appendChild(tr);
  });
  document.getElementById('loopPanel').hidden = false;
  document.getElementById('loopPanel').scrollIntoView({ behavior: 'smooth' });
}

async function fetchRoster(key) {
  const status = document.getElementById('status');
  status.textContent = 'Loading Taihang Gift Exchange roster…';
  try {
    const res = await fetch(API_URL, {
      headers: { Authorization: 'Bearer ' + key },
      cache: 'no-store',
    });
    if (res.status === 401) {
      sessionStorage.removeItem(KEY_STORAGE);
      status.textContent = 'Invalid teacher key. Please check your Night Market teacher key.';
      document.getElementById('loginForm').hidden = false;
      document.getElementById('dashboard').hidden = true;
      return;
    }
    if (!res.ok) throw new Error('Unable to load roster.');
    const data = await res.json();
    rows = data.rows || [];
    sessionStorage.setItem(KEY_STORAGE, key);
    document.getElementById('loginForm').hidden = true;
    document.getElementById('dashboard').hidden = false;
    document.getElementById('lockBtn').hidden = false;
    status.textContent = `Loaded ${rows.length} sign-up(s). Budget: ¥30–¥50 RMB · Deadline: Wed Dec 30, 2026 23:59 (Beijing Time).`;
    renderKpis(rows, data.open);
    renderTable();
  } catch (err) {
    status.textContent = err.message || 'Could not reach Supabase Edge Function yet.';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('loginForm');
  const savedKey = sessionStorage.getItem(KEY_STORAGE);
  if (savedKey) fetchRoster(savedKey);

  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const key = loginForm.elements.key.value.trim();
    if (key) fetchRoster(key);
  });

  document.getElementById('lockBtn').addEventListener('click', () => {
    sessionStorage.removeItem(KEY_STORAGE);
    rows = [];
    document.getElementById('dashboard').hidden = true;
    document.getElementById('lockBtn').hidden = true;
    document.getElementById('loginForm').hidden = false;
    document.getElementById('status').textContent = 'Locked.';
  });

  document.getElementById('gradeFilter').addEventListener('change', renderTable);
  document.getElementById('searchInput').addEventListener('input', renderTable);
  document.getElementById('refreshBtn').addEventListener('click', () => {
    const k = sessionStorage.getItem(KEY_STORAGE);
    if (k) fetchRoster(k);
  });

  document.getElementById('exportCsvBtn').addEventListener('click', () => {
    const list = getFiltered();
    downloadCsv(
      'taihang_gift_exchange_2027_roster.csv',
      ['#', 'Student Name', 'Grade', 'Budget Confirmed (30-50 RMB)', 'Gift Hint', 'Submitted At (Beijing)'],
      list.map((r, i) => [i + 1, r.student_name, r.grade, 'Yes', r.gift_note || '', fmtBeijing(r.submitted_at)])
    );
  });

  document.getElementById('generateLoopBtn').addEventListener('click', generateGiftLoop);
  document.getElementById('exportLoopCsvBtn').addEventListener('click', () => {
    if (!currentLoop.length) return;
    downloadCsv(
      'taihang_gift_exchange_2027_loop.csv',
      ['Step', 'Giver Name', 'Giver Grade', 'Receiver Name', 'Receiver Grade', 'Receiver Hint'],
      currentLoop.map(({ step, giver, receiver }) => [
        step,
        giver.student_name,
        giver.grade,
        receiver.student_name,
        receiver.grade,
        receiver.gift_note || '',
      ])
    );
  });
});
