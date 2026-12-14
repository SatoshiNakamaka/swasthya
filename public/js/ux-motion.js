// Swasthya UX Motion Controller
// Handles Boot Loader (masking 3D GLB load), Isolated High-Contrast Realm Curtain Transitions,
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

function injectCurtainStyles() {
  if (document.getElementById('sw-realm-curtain-styles')) return;
  const style = document.createElement('style');
  style.id = 'sw-realm-curtain-styles';
  style.textContent = `
    #modeCurtain {
      display: none !important;
      visibility: hidden !important;
      pointer-events: none !important;
    }

    .sw-realm-curtain {
      position: fixed;
      inset: 0;
      z-index: 9700;
      display: flex;
      align-items: center;
      justify-content: center;
      background:
        radial-gradient(circle at 50% 48%, rgba(194, 65, 12, 0.2), rgba(180, 83, 9, 0.08) 44%, transparent 72%),
        rgba(243, 237, 227, 0.96);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
      transform: scale(1.025);
      transition:
        opacity 0.24s cubic-bezier(0.22, 1, 0.36, 1),
        transform 0.32s cubic-bezier(0.22, 1, 0.36, 1),
        visibility 0.24s ease;
    }

    html[data-theme="dark"] .sw-realm-curtain {
      background:
        radial-gradient(circle at 50% 48%, rgba(239, 98, 40, 0.24), rgba(240, 161, 26, 0.08) 44%, transparent 72%),
        rgba(13, 12, 11, 0.96);
    }

    .sw-realm-curtain.is-visible {
      opacity: 1;
      visibility: visible;
      transform: scale(1);
      pointer-events: auto;
    }

    .sw-curtain-inner {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 8px;
      padding: 40px 56px;
    }

    .sw-curtain-ring {
      position: absolute;
      width: 260px;
      height: 260px;
      color: var(--mitti, #c2410c);
      opacity: 0.44;
      pointer-events: none;
      animation: swCurtainSpin 16s linear infinite;
    }

    html[data-theme="dark"] .sw-curtain-ring {
      opacity: 0.34;
    }

    @keyframes swCurtainSpin {
      from { transform: rotate(0deg); }
      to   { transform: rotate(360deg); }
    }

    .sw-curtain-kicker {
      position: relative;
      z-index: 2;
      padding: 4px 13px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--mitti, #c2410c) 14%, var(--surface-solid, #ffffff));
      border: 1px solid color-mix(in srgb, var(--mitti, #c2410c) 36%, transparent);
      font-family: var(--font-ui, 'Plus Jakarta Sans', system-ui, sans-serif);
      font-size: 0.74rem;
      font-weight: 800;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: var(--mitti, #c2410c);
    }

    .sw-curtain-label {
      position: relative;
      z-index: 2;
      font-family: var(--font-ui, 'Plus Jakarta Sans', system-ui, sans-serif);
      font-size: 2.45rem;
      font-weight: 800;
      letter-spacing: -0.025em;
      color: var(--ink, #171310);
      line-height: 1.1;
    }

    .sw-curtain-sub {
      position: relative;
      z-index: 2;
      font-family: var(--font-ui, 'Plus Jakarta Sans', system-ui, sans-serif);
      font-size: 0.86rem;
      font-weight: 600;
      color: var(--muted, #524942);
    }

    .sw-curtain-progress {
      position: relative;
      z-index: 2;
      width: 136px;
      height: 3px;
      margin-top: 8px;
      border-radius: 999px;
      background: var(--border-strong, rgba(23, 19, 16, 0.2));
      overflow: hidden;
    }

    .sw-curtain-progress i {
      display: block;
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, var(--mitti, #c2410c), var(--haldi, #b45309));
    }

    .sw-realm-curtain.is-visible .sw-curtain-progress i {
      animation: swCurtainSweep 0.92s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }

    @keyframes swCurtainSweep {
      from { width: 0%; }
      to   { width: 100%; }
    }
  `;
  document.head.appendChild(style);
}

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

// ==================== 2. ISOLATED REALM SWITCH CURTAIN ====================
function detectVisibleRealm() {
  const vyayamView = document.getElementById('vyayamView');
  const aharView = document.getElementById('aharView');
  const homeView = document.getElementById('homeView');

  if (vyayamView && !vyayamView.hidden && vyayamView.classList.contains('active-view')) return 'vyayam';
  if (aharView && !aharView.hidden && aharView.classList.contains('active-view')) return 'ahar';
  if (homeView && !homeView.hidden && homeView.classList.contains('active-view')) return 'home';

  if (vyayamView && !vyayamView.hidden) return 'vyayam';
  if (aharView && !aharView.hidden) return 'ahar';
  if (homeView && !homeView.hidden) return 'home';

  const bodyView = document.body.dataset.view;
  if (bodyView && CURTAIN_META[bodyView]) return bodyView;
  return 'home';
}

function initRealmCurtain() {
  injectCurtainStyles();

  const legacyCurtain = document.getElementById('modeCurtain');
  if (legacyCurtain) {
    legacyCurtain.style.display = 'none';
    legacyCurtain.setAttribute('aria-hidden', 'true');
  }

  document.getElementById('swasthyaRealmCurtain')?.remove();

  const curtain = document.createElement('div');
  curtain.id = 'swasthyaRealmCurtain';
  curtain.className = 'sw-realm-curtain';
  curtain.setAttribute('aria-hidden', 'true');
  curtain.innerHTML = `
    <div class="sw-curtain-inner">
      <svg class="sw-curtain-ring" viewBox="0 0 180 180" fill="none" aria-hidden="true">
        <circle cx="90" cy="90" r="82" stroke="currentColor" stroke-width="1.3" stroke-dasharray="5 8" />
        <circle cx="90" cy="90" r="58" stroke="currentColor" stroke-width="1.15" opacity="0.72" />
        <circle cx="90" cy="90" r="34" stroke="currentColor" stroke-width="0.95" stroke-dasharray="3 6" opacity="0.58" />
      </svg>
      <span class="sw-curtain-kicker" id="swCurtainKicker"></span>
      <strong class="sw-curtain-label" id="swCurtainLabel"></strong>
      <span class="sw-curtain-sub" id="swCurtainSub"></span>
      <div class="sw-curtain-progress"><i id="swCurtainBar"></i></div>
    </div>
  `;
  document.body.appendChild(curtain);

  const kickerEl = curtain.querySelector('#swCurtainKicker');
  const labelEl = curtain.querySelector('#swCurtainLabel');
  const subEl = curtain.querySelector('#swCurtainSub');
  const barEl = curtain.querySelector('#swCurtainBar');

  let activeRealm = detectVisibleRealm();
  let hideTimer = null;
  let lastTriggerTarget = '';
  let lastTriggerAt = 0;

  function isOverlayBlocking() {
    const bootEl = document.getElementById('swasthyaBootLoader');
    const authEl = document.getElementById('swasthyaAuthScreen');
    const bootOpen = Boolean(bootEl && !bootEl.classList.contains('is-done'));
    const authOpen = Boolean(authEl && !authEl.hidden);
    return bootOpen || authOpen;
  }

  function playCurtain(target) {
    const key = CURTAIN_META[target] ? target : null;
    if (!key) return;

    if (isOverlayBlocking()) {
      activeRealm = key;
      return;
    }

    const now = performance.now();
    // Deduplicate click + MutationObserver firing for the same switch
    if (key === lastTriggerTarget && now - lastTriggerAt < 350) return;
    if (key === activeRealm) return;

    activeRealm = key;
    lastTriggerTarget = key;
    lastTriggerAt = now;

    const meta = CURTAIN_META[key];
    kickerEl.textContent = meta.kicker;
    labelEl.textContent = meta.label;
    subEl.textContent = meta.sub;

    curtain.classList.remove('is-visible');
    barEl.style.animation = 'none';
    void curtain.offsetWidth;
    barEl.style.animation = '';

    curtain.classList.add('is-visible');
    curtain.setAttribute('aria-hidden', 'false');

    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      curtain.classList.remove('is-visible');
      curtain.setAttribute('aria-hidden', 'true');
    }, 960);
  }

  // Document-level capture listener catches every realm trigger before any handler can stop propagation
  document.addEventListener(
    'click',
    (e) => {
      const targetEl = e.target?.closest?.(
        '.realm-btn[data-target], #homeOpenVyayamBtn, #homeOpenAharBtn, #brandHome'
      );
      if (!targetEl) return;

      if (targetEl.dataset?.target) {
        playCurtain(targetEl.dataset.target);
      } else if (targetEl.id === 'homeOpenVyayamBtn') {
        playCurtain('vyayam');
      } else if (targetEl.id === 'homeOpenAharBtn') {
        playCurtain('ahar');
      } else if (targetEl.id === 'brandHome') {
        playCurtain('home');
      }
    },
    true
  );

  // Also observe DOM view changes for programmatic switches (Day Summary, Quick Log, etc.)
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
    viewObserver.observe(el, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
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