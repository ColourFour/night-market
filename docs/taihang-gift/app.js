import { API_BASE } from '../config.js';

const API_URL = new URL('./taihang-gift', API_BASE).href;
const DEADLINE_ISO = '2026-12-30T23:59:59+08:00';
const DEADLINE_MS = Date.parse(DEADLINE_ISO);
const STORAGE_KEY = 'taihang_gift_2027_pass_v1';

const GRADE_LABELS = {
  G10: '十年级 · Grade 10',
  G11: '十一年级 · Grade 11',
  G12: '十二年级 · Grade 12',
};

function makeUuid() {
  if (crypto?.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function makePassCode(id) {
  return 'TH-27-' + id.slice(0, 4).toUpperCase();
}

// 1. Live Countdown to Wednesday, Dec 30, 2026 23:59:59 (UTC+8)
function updateCountdown() {
  const diff = DEADLINE_MS - Date.now();
  const dEl = document.getElementById('cdDays');
  const hEl = document.getElementById('cdHours');
  const mEl = document.getElementById('cdMins');
  const sEl = document.getElementById('cdSecs');
  const dot = document.getElementById('statusDot');
  const text = document.getElementById('statusText');
  const submitBtn = document.getElementById('submitBtn');

  if (diff <= 0) {
    dEl.textContent = '00';
    hEl.textContent = '00';
    mEl.textContent = '00';
    sEl.textContent = '00';
    if (dot) dot.classList.add('closed');
    if (text) text.textContent = '报名已截止 · Closed Dec 30';
    if (submitBtn) {
      submitBtn.disabled = true;
      document.getElementById('submitBtnText').textContent = '报名已截止 / Registration Closed';
    }
    return false;
  }

  const days = Math.floor(diff / 86400000);
  const hrs = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  dEl.textContent = String(days).padStart(2, '0');
  hEl.textContent = String(hrs).padStart(2, '0');
  mEl.textContent = String(mins).padStart(2, '0');
  sEl.textContent = String(secs).padStart(2, '0');
  return true;
}

// 2. Interactive 3D Perspective Tilt + Specular Glare
function attachTilt(el, glareEl, maxTilt = 9) {
  if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    const rx = (0.5 - py) * maxTilt * 2;
    const ry = (px - 0.5) * maxTilt * 2;
    el.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    if (glareEl) {
      glareEl.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      glareEl.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    }
  });
  el.addEventListener('pointerleave', () => {
    el.style.transform = 'rotateX(0deg) rotateY(0deg)';
  });
}

// 3. Confetti Burst on Sign-Up
function launchConfetti() {
  const layer = document.getElementById('confettiLayer');
  if (!layer || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  layer.innerHTML = '';
  const colors = ['#f0c65a', '#fae094', '#9ec5fe', '#224a88', '#ffffff'];
  for (let i = 0; i < 56; i++) {
    const bit = document.createElement('span');
    bit.className = 'confetti-bit';
    const angle = Math.random() * Math.PI * 2;
    const dist = 120 + Math.random() * 340;
    bit.style.left = `${40 + Math.random() * 20}%`;
    bit.style.top = `${38 + Math.random() * 14}%`;
    bit.style.background = colors[i % colors.length];
    bit.style.setProperty('--dx', `${(Math.cos(angle) * dist).toFixed(0)}px`);
    bit.style.setProperty('--dy', `${(Math.sin(angle) * dist + 140).toFixed(0)}px`);
    bit.style.setProperty('--rot', `${(Math.random() * 720 - 360).toFixed(0)}deg`);
    bit.style.animationDelay = `${(Math.random() * 0.18).toFixed(2)}s`;
    layer.appendChild(bit);
  }
  setTimeout(() => { layer.innerHTML = ''; }, 2100);
}

// 4. Progress Tracker
function updateProgress() {
  const nameOk = document.getElementById('studentName').value.trim().length > 0;
  const gradeOk = Boolean(document.querySelector('input[name="grade"]:checked'));
  const pledgeOk = document.getElementById('budgetConfirm').checked;
  const done = [nameOk, gradeOk, pledgeOk].filter(Boolean).length;
  document.getElementById('progressFill').style.width = `${(done / 3) * 100}%`;
  document.getElementById('progressText').textContent = `${done} / 3`;
}

// 5. Render Confirmation Pass
function showPass(record, isDemo = false) {
  document.getElementById('signupForm').hidden = true;
  document.getElementById('passStage').hidden = false;
  document.getElementById('passName').textContent = record.student_name;
  document.getElementById('passGrade').textContent = GRADE_LABELS[record.grade] || record.grade;
  document.getElementById('passCode').textContent = makePassCode(record.id);

  const noteBox = document.getElementById('passNoteBox');
  if (record.gift_note) {
    noteBox.textContent = `礼物小提示 / Note: ${record.gift_note}`;
    noteBox.hidden = false;
  } else {
    noteBox.hidden = true;
  }
  document.getElementById('passDemoBanner').hidden = !isDemo;
  document.getElementById('progressFill').style.width = '100%';
  document.getElementById('progressText').textContent = '3 / 3';
}

// 6. Fetch Live Public Count (Safe Aggregate Only)
async function loadCount() {
  if (location.protocol === 'file:') return;
  try {
    const r = await fetch(`${API_URL}?public=count`, { cache: 'no-store' });
    if (!r.ok) return;
    const data = await r.json();
    if (typeof data.count === 'number') {
      document.getElementById('packCountText').textContent =
        `已有 ${data.count} 位太行伙伴报名 · ${data.count} joined`;
    }
  } catch {
    // Silent fallback when offline or before function deploy
  }
}

document.addEventListener('DOMContentLoaded', () => {
  updateCountdown();
  setInterval(updateCountdown, 1000);
  loadCount();

  attachTilt(document.getElementById('wolfStage'), document.getElementById('wolfGlare'), 9);
  attachTilt(document.getElementById('passWrap'), document.getElementById('passGlare'), 7);

  const form = document.getElementById('signupForm');
  const nameInput = document.getElementById('studentName');
  const noteInput = document.getElementById('giftNote');
  const noteCount = document.getElementById('noteCount');
  const errorBox = document.getElementById('formError');
  const submitBtn = document.getElementById('submitBtn');
  const submitText = document.getElementById('submitBtnText');

  nameInput.addEventListener('input', updateProgress);
  document.querySelectorAll('input[name="grade"]').forEach((el) => el.addEventListener('change', updateProgress));
  document.getElementById('budgetConfirm').addEventListener('change', updateProgress);
  noteInput.addEventListener('input', () => {
    noteCount.textContent = `${[...noteInput.value].length} / 120`;
  });

  // Restore saved pass on reload if already signed up on this device
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved?.id && saved?.student_name) {
      showPass(saved, Boolean(saved._demo));
    }
  } catch {}

  document.getElementById('registerAnotherBtn').addEventListener('click', () => {
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
    form.reset();
    noteCount.textContent = '0 / 120';
    errorBox.hidden = true;
    document.getElementById('passStage').hidden = true;
    form.hidden = false;
    updateProgress();
    nameInput.focus();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.hidden = true;

    if (Date.now() > DEADLINE_MS) {
      errorBox.textContent = '报名已于 12月30日 截止 · Registration closed on Dec 30, 2026.';
      errorBox.hidden = false;
      return;
    }

    const student_name = nameInput.value.trim().replace(/\s+/g, ' ');
    const gradeEl = document.querySelector('input[name="grade"]:checked');
    const budget_confirmed = document.getElementById('budgetConfirm').checked;
    const gift_note = noteInput.value.trim().replace(/\s+/g, ' ');

    if (!student_name) {
      errorBox.textContent = '请填写你的名字 · Please enter your name.';
      errorBox.hidden = false;
      nameInput.focus();
      return;
    }
    if (!gradeEl) {
      errorBox.textContent = '请选择你的年级 · Please select your grade.';
      errorBox.hidden = false;
      return;
    }
    if (!budget_confirmed) {
      errorBox.textContent = '请先勾选确认 ¥30–¥50 礼物交换约定 · Please confirm the ¥30–¥50 gift rule.';
      errorBox.hidden = false;
      return;
    }

    const payload = {
      id: makeUuid(),
      version: 1,
      student_name,
      grade: gradeEl.value,
      budget_confirmed: true,
      gift_note,
    };

    submitBtn.disabled = true;
    submitText.textContent = '正在登记入列… / Submitting…';

    try {
      const isLocalPreview = location.protocol === 'file:' || location.hostname === 'localhost';
      if (isLocalPreview) {
        await new Promise((r) => setTimeout(r, 380));
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...payload, _demo: true })); } catch {}
        launchConfetti();
        showPass(payload, true);
        return;
      }

      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || '提交失败，请重试 / Please retry.');
      }

      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(payload)); } catch {}
      launchConfetti();
      showPass(payload, false);
      loadCount();
    } catch (err) {
      errorBox.textContent = err.message || '网络异常，请稍后再试 · Network error, please retry.';
      errorBox.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitText.textContent = '确认报名，领取太行礼契 / Lock In My Spot ✦';
    }
  });
});
