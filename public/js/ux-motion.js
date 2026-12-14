// Swasthya UX Motion Controller
// Handles Boot Loader (masking 3D GLB load), Dedicated High-Contrast Realm Curtain Transitions,
// Left-Rail 7-Day Sadhana Weekly Rhythm Card, and Offline Error Feedback.

import { showGlobalErrorBanner } from './error-codes.js';

const LOGS_KEYS = ['swasthya_daily_logs_v1', 'desi_akhada_daily_logs_v1'];
const THEME_KEY = 'swasthya_theme_v1';

const BOOT_INFORMATICS = [
  {
    tag: 'Biomechanics',
    title: '3-1-X Eccentric Control',
    body: 'A controlled 3-second lowering phase builds mechanical tension per rep while protecting tendons and joints.'
  },
  {
    tag: 'Indian Nutrition',
    title: 'Protein Density Over Raw Weight',
    body: 'Cooked dal (~5.3g P/100 kcal) is carb-dominant. Pair staples with soya chunks, low-fat paneer, eggs, or whey to hit daily protein cleanly.'
  },
  {
    tag: 'Double Progression',
    title: 'Earn Every Load Jump',
    body: 'Hold the same weight until you clear the top of your target rep range cleanly across working sets, then add +2.5 kg.'
  },
  {
    tag: 'Hidden Calories',
    title: 'One Tablespoon of Oil = ~125 kcal',
    body: 'Use the Ahar Tadka modifier to separate base home-cooked macros from extra cooking oil or ghee without hunting restaurant entries.'
  },
  {
    tag: 'Shareera Atlas',
    title: '10–16 Weekly Sets Per Muscle',
    body: 'Switch the 3D icon dock to 7d Volume to spot undertrained muscle groups immediately on the spinning model.'
  }
];

const CURTAIN_META = {
  home: {
    kicker: 'शरीर • SHAREERA ATLAS',
    label: 'Home',
    sub: '3D Physique & Weekly Muscle Balance'
  },
  vyayam: {
    kicker: 'व्यायाम • TRAINING',
    label: 'Vyayam',
    sub: 'Strength, Akhada & Double Progression'
  },
  ahar: {
    kicker: 'आहार • NOURISHMENT',
    label: 'Ahar',
    sub: 'IFCT Indian Macros & Regular Thalis'
  }
};

// ==================== 1. FULL-SCREEN BOOT LOADER ====================
function initBootLoader() {
  const loader = document.getElementById('swasthyaBootLoader');
  if (!loader) {
    document.body.classList.remove('is-booting');
    return;
  }

  const barEl = document.getElementById('bootProgressBar');
  const pctEl = document.getElementById('bootProgressPct');
  const statusEl = document.getElementById('bootStatusText');
  const cardEl = document.getElementById('bootInfoCard');
  const tagEl = document.getElementById('bootInfoTag');
  const titleEl = document.getElementById('bootInfoTitle');
  const bodyEl = document.getElementById('bootInfoBody');

  const bootStart = performance.now();
  const MIN_BOOT_MS = 720;
  const MAX_BOOT_MS = 7500;

  let currentPct = 12;
  let dismissed = false;
  let infoIdx = Math.floor(Math.random() * BOOT_INFORMATICS.length);

  function renderInfoCard(idx) {
    const item = BOOT_INFORMATICS[idx % BOOT_INFORMATICS.length];
    if (!item || !tagEl || !titleEl || !bodyEl) return;
    tagEl.textContent = item.tag;
    titleEl.textContent = item.title;
    bodyEl.textContent = item.body;
  }

  renderInfoCard(infoIdx);

  const infoTimer = setInterval(() => {
    if (dismissed || !cardEl) return;
    cardEl.classList.add('is-swapping');
    setTimeout(() => {
      infoIdx = (infoIdx + 1) % BOOT_INFORMATICS.length;
      renderInfoCard(infoIdx);
      cardEl.classList.remove('is-swapping');
    }, 240);
  }, 2600);

  function setProgress(pct, statusText) {
    if (dismissed) return;
    const clamped = Math.max(currentPct, Math.min(100, Math.round(pct)));
    currentPct = clamped;
    if (barEl) barEl.style.width = `${clamped}%`;
    if (pctEl) pctEl.textContent = `${clamped}%`;
    if (statusText && statusEl) statusEl.textContent = statusText;
  }

  const trickleTimer = setInterval(() => {
    if (dismissed) return;
    if (currentPct < 80) {
      setProgress(currentPct + Math.max(1, Math.round((82 - currentPct) * 0.14)));
    }
  }, 260);

  function dismissBoot() {
    if (dismissed) return;
    dismissed = true;
    clearInterval(infoTimer);
    clearInterval(trickleTimer);
    clearTimeout(hardTimeout);

    if (barEl) barEl.style.width = '100%';
    if (pctEl) pctEl.textContent = '100%';
    if (statusEl) statusEl.textContent = 'Swasthya ready';

    const elapsed = performance.now() - bootStart;
    const waitMs = Math.max(180, MIN_BOOT_MS - elapsed);

    setTimeout(() => {
      loader.classList.add('is-done');
      document.body.classList.remove('is-booting');
      window.dispatchEvent(new CustomEvent('swasthya:boot-complete'));
      setTimeout(() => {
        loader.setAttribute('aria-hidden', 'true');
      }, 540);
    }, waitMs);
  }

  window.addEventListener('swasthya:3d-progress', (e) => {
    const p = e.detail?.percent;
    const s = e.detail?.status;
    if (typeof p === 'number') setProgress(p, s);
  });

  window.addEventListener('swasthya:3d-ready', () => {
    setProgress(100, 'Shareera Atlas ready');
    dismissBoot();
  }, { once: true });

  if (window.__swasthya3DReady) {
    dismissBoot();
  }

  const hardTimeout = setTimeout(() => {
    dismissBoot();
  }, MAX_BOOT_MS);
}

// ==================== 2. DEDICATED REALM SWITCH CURTAIN ====================
function detectVisibleRealm() {
  const homeView = document.getElementById('homeView');
  const vyayamView = document.getElementById('vyayamView');
  const aharView = document.getElementById('aharView');

  if (vyayamView && !vyayamView.hidden) return 'vyayam';
  if (aharView && !aharView.hidden) return 'ahar';
  if (homeView && !homeView.hidden) return 'home';

  const bodyView = document.body.dataset.view;
  if (bodyView && CURTAIN_META[bodyView]) return bodyView;
  return 'home';
}

function initRealmCurtain() {
  // Keep legacy #modeCurtain hidden so app.js cannot interfere with our overlay
  const legacyCurtain = document.getElementById('modeCurtain');
  if (legacyCurtain) {
    legacyCurtain.classList.remove('is-visible', 'active');
    legacyCurtain.setAttribute('aria-hidden', 'true');
  }

  let curtain = document.getElementById('swasthyaRealmCurtain');
  if (!curtain) {
    curtain = document.createElement('div');
    curtain.id = 'swasthyaRealmCurtain';
    curtain.className = 'mode-curtain';
    curtain.setAttribute('aria-hidden', 'true');
    curtain.innerHTML = `
      <div class="curtain-inner">
        <svg class="curtain-ring" viewBox="0 0 180 180" fill="none" aria-hidden="true">
          <circle cx="90" cy="90" r="82" stroke="currentColor" stroke-width="1.2" stroke-dasharray="5 8" />
          <circle cx="90" cy="90" r="58" stroke="currentColor" stroke-width="1.1" opacity="0.7" />
          <circle cx="90" cy="90" r="34" stroke="currentColor" stroke-width="0.9" stroke-dasharray="3 6" opacity="0.55" />
        </svg>
        <span class="curtain-kicker" id="swCurtainKicker"></span>
        <strong class="curtain-label" id="swCurtainLabel"></strong>
        <span class="curtain-sub" id="swCurtainSub"></span>
        <div class="curtain-progress-bar"><i id="swCurtainBar"></i></div>
      </div>
    `;
    document.body.appendChild(curtain);
  }

  const kickerEl = curtain.querySelector('#swCurtainKicker');
  const labelEl = curtain.querySelector('#swCurtainLabel');
  const subEl = curtain.querySelector('#swCurtainSub');
  const barEl = curtain.querySelector('#swCurtainBar');

  let activeRealm = detectVisibleRealm();
  let hideTimer = null;
  let lastTriggerTime = 0;

  function playCurtain(target) {
    const key = CURTAIN_META[target] ? target : null;
    if (!key) return;

    // Never flash the curtain over the boot loader or full-screen auth page
    if (document.body.classList.contains('is-booting') || document.body.classList.contains('auth-open')) {
      activeRealm = key;
      return;
    }

    const now = performance.now();
    if (key === activeRealm && now - lastTriggerTime < 250) return;
    if (key === activeRealm) return;

    activeRealm = key;
    lastTriggerTime = now;

    const meta = CURTAIN_META[key];
    if (kickerEl) kickerEl.textContent = meta.kicker;
    if (labelEl) labelEl.textContent = meta.label;
    if (subEl) subEl.textContent = meta.sub;

    // Restart the progress sweep cleanly on every switch
    curtain.classList.remove('is-visible');
    if (barEl) {
      barEl.style.animation = 'none';
      void barEl.offsetWidth;
      barEl.style.animation = '';
    }

    requestAnimationFrame(() => {
      curtain.classList.add('is-visible');
      curtain.setAttribute('aria-hidden', 'false');
    });

    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      curtain.classList.remove('is-visible');
      curtain.setAttribute('aria-hidden', 'true');
    }, 920);
  }

  // 1. Direct click listeners (capture phase ensures immediate curtain launch before view swaps)
  document.querySelectorAll('.realm-btn[data-target]').forEach((btn) => {
    btn.addEventListener('click', () => playCurtain(btn.dataset.target), true);
  });

  document.getElementById('homeOpenVyayamBtn')?.addEventListener('click', () => playCurtain('vyayam'), true);
  document.getElementById('homeOpenAharBtn')?.addEventListener('click', () => playCurtain('ahar'), true);
  document.getElementById('brandHome')?.addEventListener('click', () => playCurtain('home'), true);

  // 2. Watch actual view visibility for programmatic switches (Day Summary, Quick Log, etc.)
  const viewEls = [
    document.getElementById('homeView'),
    document.getElementById('vyayamView'),
    document.getElementById('aharView')
  ].filter(Boolean);

  const viewObserver = new MutationObserver(() => {
    const visibleNow = detectVisibleRealm();
    if (visibleNow !== activeRealm) {
      playCurtain(visibleNow);
    }
  });

  for (const el of viewEls) {
    viewObserver.observe(el, { attributes: true, attributeFilter: ['hidden', 'class'] });
  }
  viewObserver.observe(document.body, { attributes: true, attributeFilter: ['data-view', 'data-mode'] });

  window.addEventListener('swasthya:boot-complete', () => {
    activeRealm = detectVisibleRealm();
  });
}

// ==================== 3. LEFT-RAIL 7-DAY SADHANA WEEKLY RHYTHM ====================
function readMergedLogs() {
  const merged = {};
  for (let i = LOGS_KEYS.length - 1; i >= 0; i--) {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOGS_KEYS[i]) || '{}');
      if (parsed && typeof parsed === 'object') Object.assign(merged, parsed);
    } catch {
      // ignore
    }
  }
  return merged;
}

function renderSadhanaWeeklyRhythm() {
  const dotsHost = document.getElementById('homeSadhanaDots');
  const ratioBadge = document.getElementById('homeSadhanaRatioBadge');
  const avgText = document.getElementById('homeSadhanaAvgText');
  if (!dotsHost) return;

  const logs = readMergedLogs();
  const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let activeDays = 0;
  let vyDays = 0;
  let ahDays = 0;
  const cells = [];

  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const entry = logs[key];
    const hasVy = Array.isArray(entry?.workouts) && entry.workouts.length > 0;
    const hasAh = Array.isArray(entry?.foods) && entry.foods.length > 0;

    if (hasVy || hasAh) activeDays++;
    if (hasVy) vyDays++;
    if (hasAh) ahDays++;

    const cls = ['sadhana-day-cell'];
    if (offset === 0) cls.push('is-today');
    if (hasVy && hasAh) cls.push('has-both');
    else if (hasVy) cls.push('has-vy');
    else if (hasAh) cls.push('has-ah');

    const title = `${d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}: ${
      hasVy && hasAh ? 'Vyayam + Ahar' : hasVy ? 'Vyayam only' : hasAh ? 'Ahar only' : 'Unlogged'
    }`;

    cells.push(`
      <div class="${cls.join(' ')}" title="${title}">
        <span>${dayLetters[d.getDay()]}</span>
        <i class="sadhana-day-dot"></i>
      </div>
    `);
  }

  dotsHost.innerHTML = cells.join('');
  if (ratioBadge) ratioBadge.textContent = `${activeDays} / 7d`;
  if (avgText) {
    avgText.textContent = activeDays
      ? `${vyDays} Vyayam • ${ahDays} Ahar days logged this week`
      : 'Log Vyayam or Ahar to build your weekly rhythm';
  }
}

// ==================== 4. AUTH THEME TOGGLE & NETWORK WATCH ====================
function initUtilityHooks() {
  const authThemeBtn = document.getElementById('authThemeToggleBtn');
  authThemeBtn?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    document.documentElement.dataset.themePref = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore
    }
    const meta = document.getElementById('metaThemeColor');
    if (meta) meta.setAttribute('content', next === 'dark' ? '#0d0c0b' : '#f3ede3');
  });

  window.addEventListener('offline', () => {
    showGlobalErrorBanner('SW-NET-201', 6000);
  });

  window.addEventListener('swasthya:logs-updated', renderSadhanaWeeklyRhythm);
  window.addEventListener('storage', renderSadhanaWeeklyRhythm);
  window.addEventListener('focus', renderSadhanaWeeklyRhythm);
}

function bootUxMotion() {
  initBootLoader();
  initRealmCurtain();
  renderSadhanaWeeklyRhythm();
  initUtilityHooks();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootUxMotion, { once: true });
} else {
  queueMicrotask(bootUxMotion);
}