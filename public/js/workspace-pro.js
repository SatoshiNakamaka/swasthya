// Swasthya Workspace Pro Module
// Powers Ctrl+K Command Palette, Floating Rest Timer Dock (with Audio Chime),
// 1-Tap Weigh-In, Live Daily Coach Signal, < Date > Stepper, and Vyayam e1RM / PR Board.

import { MUSCLE_ATLAS, getAllWeeklyMuscleStats } from './muscle-data.js';

const LOGS_KEY = 'desi_akhada_daily_logs_v1';
const PROFILE_KEY = 'desi_akhada_profile_v1';
const BODY_LOGS_KEY = 'swasthya_body_logs_v1';
const WATER_KEY = 'swasthya_water_v1';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatShortDate(key) {
  if (!key) return '';
  const parts = String(key).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return String(key);
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function readProfile() {
  return {
    name: 'Sadhak',
    gender: 'male',
    age: 26,
    heightCm: 175,
    weightKg: 75,
    activity: 1.55,
    goal: 'maintain',
    ...readJson(PROFILE_KEY, {})
  };
}

function computeMacroTargets(p) {
  const w = Math.max(30, Number(p.weightKg) || 75);
  const h = Math.max(120, Number(p.heightCm) || 175);
  const a = Math.max(14, Number(p.age) || 26);
  const act = Number(p.activity) || 1.55;
  const bmr = p.gender === 'female' ? 10 * w + 6.25 * h - 5 * a - 161 : 10 * w + 6.25 * h - 5 * a + 5;
  const delta = p.goal === 'cut' ? -450 : p.goal === 'bulk' ? 300 : 0;
  return {
    calories: Math.max(1200, Math.round(bmr * act + delta)),
    protein: Math.round(w * (p.goal === 'cut' ? 1.8 : 1.6))
  };
}

// ==================== 1. BODY WEIGHT STORE (OBJECT OR ARRAY COMPATIBLE) ====================
function getBodyLogEntries() {
  const raw = readJson(BODY_LOGS_KEY, {});
  const list = [];

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || !item.date) continue;
      const w = Number(item.weightKg);
      if (Number.isFinite(w) && w > 0) list.push({ date: String(item.date), weightKg: w });
    }
  } else if (raw && typeof raw === 'object') {
    for (const [date, item] of Object.entries(raw)) {
      const w = Number(item?.weightKg ?? item?.weight ?? item);
      if (Number.isFinite(w) && w > 0) list.push({ date, weightKg: w });
    }
  }

  return list.sort((a, b) => a.date.localeCompare(b.date));
}

function saveWeightEntry(dateKey, weightKg) {
  const cleanW = Number(weightKg.toFixed(1));
  const raw = readJson(BODY_LOGS_KEY, {});

  try {
    if (Array.isArray(raw)) {
      const idx = raw.findIndex((item) => item?.date === dateKey);
      if (idx >= 0) {
        raw[idx] = { ...raw[idx], weightKg: cleanW };
      } else {
        raw.push({ date: dateKey, weightKg: cleanW });
      }
      localStorage.setItem(BODY_LOGS_KEY, JSON.stringify(raw));
    } else {
      const map = raw && typeof raw === 'object' ? raw : {};
      const prev = map[dateKey] && typeof map[dateKey] === 'object' ? map[dateKey] : {};
      map[dateKey] = { ...prev, weightKg: cleanW };
      localStorage.setItem(BODY_LOGS_KEY, JSON.stringify(map));
    }

    // Keep profile weight synced for accurate calorie & protein calculations
    const prof = readProfile();
    prof.weightKg = cleanW;
    localStorage.setItem(PROFILE_KEY, JSON.stringify(prof));
  } catch {
    // ignore storage errors
  }

  window.dispatchEvent(new CustomEvent('swasthya:profile-updated', { detail: { weightKg: cleanW } }));
  window.dispatchEvent(new CustomEvent('swasthya:logs-updated'));
}

// ==================== 2. FLOATING REST TIMER DOCK (WITH WEB AUDIO CHIME) ====================
function playTimerChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [528, 792].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.68);
    });
  } catch {
    // Audio playback blocked or unavailable
  }
}

function formatClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function initRestTimerDock() {
  document.getElementById('swRestTimerDock')?.remove();
  document.getElementById('swRestMiniFab')?.remove();

  const dock = document.createElement('aside');
  dock.id = 'swRestTimerDock';
  dock.className = 'rest-dock';
  dock.setAttribute('aria-label', 'Workout Rest Timer');
  dock.innerHTML = `
    <div class="rest-dock-head">
      <span>Vyayam • Rest Timer</span>
      <button type="button" class="rest-dock-close" id="restDockMinBtn" aria-label="Minimize Rest Timer">✕</button>
    </div>
    <div class="rest-dock-time" id="restDockTime">01:30</div>
    <div class="rest-dock-track"><i id="restDockBar" style="width:100%"></i></div>
    <div class="rest-dock-presets">
      <button type="button" class="rest-preset-btn" data-sec="60">60s</button>
      <button type="button" class="rest-preset-btn active" data-sec="90">90s</button>
      <button type="button" class="rest-preset-btn" data-sec="120">2m</button>
      <button type="button" class="rest-preset-btn" data-sec="180">3m</button>
    </div>
    <div class="rest-dock-controls">
      <button type="button" class="rest-ctrl-btn primary" id="restStartPauseBtn">Start</button>
      <button type="button" class="rest-ctrl-btn" id="restAdd15Btn">+15s</button>
      <button type="button" class="rest-ctrl-btn" id="restResetBtn">Reset</button>
    </div>
  `;

  const miniFab = document.createElement('button');
  miniFab.type = 'button';
  miniFab.id = 'swRestMiniFab';
  miniFab.className = 'rest-mini-fab';
  miniFab.hidden = true;
  miniFab.innerHTML = `<span class="rest-mini-dot"></span><span id="restMiniTime">01:30</span>`;

  document.body.append(dock, miniFab);

  const timeEl = dock.querySelector('#restDockTime');
  const barEl = dock.querySelector('#restDockBar');
  const startPauseBtn = dock.querySelector('#restStartPauseBtn');
  const add15Btn = dock.querySelector('#restAdd15Btn');
  const resetBtn = dock.querySelector('#restResetBtn');
  const minBtn = dock.querySelector('#restDockMinBtn');
  const miniTimeEl = miniFab.querySelector('#restMiniTime');
  const presetBtns = Array.from(dock.querySelectorAll('.rest-preset-btn'));

  let totalSec = 90;
  let remainingSec = 90;
  let running = false;
  let endTimeMs = 0;
  let tickTimer = null;

  function renderTimer() {
    const formatted = formatClock(remainingSec);
    timeEl.textContent = formatted;
    miniTimeEl.textContent = formatted;
    const pct = totalSec > 0 ? Math.max(0, Math.min(100, (remainingSec / totalSec) * 100)) : 0;
    barEl.style.width = `${pct}%`;
    startPauseBtn.textContent = running ? 'Pause' : remainingSec <= 0 ? 'Restart' : 'Start';
    dock.classList.toggle('is-done', remainingSec <= 0 && !running);
    miniFab.hidden = dock.classList.contains('is-open') || !running;
  }

  function stopInterval() {
    clearInterval(tickTimer);
    tickTimer = null;
    running = false;
  }

  function startTimer() {
    if (remainingSec <= 0) remainingSec = totalSec;
    running = true;
    endTimeMs = Date.now() + remainingSec * 1000;
    clearInterval(tickTimer);
    tickTimer = setInterval(() => {
      remainingSec = Math.max(0, (endTimeMs - Date.now()) / 1000);
      if (remainingSec <= 0) {
        stopInterval();
        remainingSec = 0;
        dock.classList.add('is-open');
        playTimerChime();
      }
      renderTimer();
    }, 200);
    renderTimer();
  }

  function setDuration(sec, autoStart = false) {
    stopInterval();
    totalSec = Math.max(10, Number(sec) || 90);
    remainingSec = totalSec;
    presetBtns.forEach((btn) => btn.classList.toggle('active', Number(btn.dataset.sec) === totalSec));
    renderTimer();
    if (autoStart) startTimer();
  }

  function openDock(autoStartSec = 0) {
    dock.classList.add('is-open');
    if (autoStartSec > 0) setDuration(autoStartSec, true);
    else renderTimer();
  }

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => setDuration(Number(btn.dataset.sec), false));
  });

  startPauseBtn.addEventListener('click', () => {
    if (running) {
      remainingSec = Math.max(0, (endTimeMs - Date.now()) / 1000);
      stopInterval();
      renderTimer();
    } else {
      startTimer();
    }
  });

  add15Btn.addEventListener('click', () => {
    totalSec += 15;
    remainingSec += 15;
    if (running) endTimeMs += 15000;
    renderTimer();
  });

  resetBtn.addEventListener('click', () => setDuration(totalSec, false));

  minBtn.addEventListener('click', () => {
    dock.classList.remove('is-open');
    renderTimer();
  });

  miniFab.addEventListener('click', () => openDock());

  document.getElementById('openRestTimerBtn')?.addEventListener('click', () => {
    if (dock.classList.contains('is-open')) {
      dock.classList.remove('is-open');
      renderTimer();
    } else {
      openDock();
    }
  });

  renderTimer();
  return { openDock, setDuration };
}

// ==================== 3. 1-TAP WEIGH-IN MODAL ====================
function initQuickWeighIn() {
  document.getElementById('swWeighBackdrop')?.remove();

  const backdrop = document.createElement('div');
  backdrop.id = 'swWeighBackdrop';
  backdrop.className = 'weigh-backdrop';
  backdrop.setAttribute('aria-hidden', 'true');
  backdrop.innerHTML = `
    <div class="weigh-modal" role="dialog" aria-modal="true" aria-label="Log Body Weight">
      <div class="weigh-modal-head">
        <div>
          <span class="kicker-quiet">Poshan • Morning Check-In</span>
          <h3>Log Today's Weight</h3>
        </div>
        <button type="button" class="rest-dock-close" id="weighCloseBtn" aria-label="Close">✕</button>
      </div>
      <form id="swWeighForm">
        <div class="weigh-input-row">
          <input type="number" id="swWeighInput" min="30" max="250" step="0.1" placeholder="kg" required />
          <button type="submit" class="btn btn-primary">Save</button>
        </div>
        <p class="weigh-delta-hint" id="swWeighHint">Updates your weight trend graph and macro targets.</p>
      </form>
    </div>
  `;
  document.body.appendChild(backdrop);

  const input = backdrop.querySelector('#swWeighInput');
  const hint = backdrop.querySelector('#swWeighHint');
  const form = backdrop.querySelector('#swWeighForm');
  const closeBtn = backdrop.querySelector('#weighCloseBtn');

  function syncWeightChip() {
    const valEl = document.getElementById('homeLatestWeightVal');
    if (!valEl) return;
    const entries = getBodyLogEntries();
    const latest = entries[entries.length - 1];
    if (latest) {
      valEl.textContent = `${latest.weightKg} kg`;
    } else {
      const prof = readProfile();
      valEl.textContent = prof.weightKg ? `${prof.weightKg} kg` : 'Log kg';
    }
  }

  function openWeighIn() {
    const entries = getBodyLogEntries();
    const latest = entries[entries.length - 1];
    const prof = readProfile();
    input.value = latest ? latest.weightKg : prof.weightKg || '';

    if (entries.length >= 2) {
      const prev = entries[entries.length - 2];
      const diff = Number((latest.weightKg - prev.weightKg).toFixed(1));
      const sign = diff > 0 ? '+' : '';
      hint.textContent = `Last logged ${latest.weightKg} kg (${formatShortDate(latest.date)}) • ${sign}${diff} kg vs prior entry.`;
    } else if (latest) {
      hint.textContent = `Last logged ${latest.weightKg} kg on ${formatShortDate(latest.date)}.`;
    } else {
      hint.textContent = 'Log your morning weigh-in to start tracking your 7-day trend.';
    }

    backdrop.classList.add('open');
    backdrop.setAttribute('aria-hidden', 'false');
    setTimeout(() => {
      input.focus();
      input.select();
    }, 50);
  }

  function closeWeighIn() {
    backdrop.classList.remove('open');
    backdrop.setAttribute('aria-hidden', 'true');
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const w = Number(input.value);
    if (!Number.isFinite(w) || w < 30 || w > 250) return;
    saveWeightEntry(todayKey(), w);
    syncWeightChip();
    closeWeighIn();
  });

  closeBtn.addEventListener('click', closeWeighIn);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeWeighIn();
  });

  document.getElementById('homeQuickWeightBtn')?.addEventListener('click', openWeighIn);

  syncWeightChip();
  return { openWeighIn, closeWeighIn, syncWeightChip };
}

// ==================== 4. LIVE DAILY COACH SIGNAL ====================
function renderDailyCoachSignal() {
  const tagEl = document.getElementById('homeCoachTag');
  const textEl = document.getElementById('homeCoachText');
  if (!tagEl || !textEl) return;

  const logs = readJson(LOGS_KEY, {});
  const tKey = todayKey();
  const today = logs[tKey] || { workouts: [], foods: [] };
  const prof = readProfile();
  const targets = computeMacroTargets(prof);

  const foods = Array.isArray(today.foods) ? today.foods : [];
  const workouts = Array.isArray(today.workouts) ? today.workouts : [];

  let kcal = 0;
  let protein = 0;
  for (const f of foods) {
    kcal += Number(f?.nutrients?.kcal) || 0;
    protein += Number(f?.nutrients?.protein) || 0;
  }

  const waterMap = readJson(WATER_KEY, {});
  const waterMl = Number(waterMap?.[tKey]) || 0;
  const hour = new Date().getHours();
  const weekly = getAllWeeklyMuscleStats();

  const proteinGap = Math.max(0, Math.round(targets.protein - protein));
  const kcalLeft = Math.round(targets.calories - kcal);

  if (!foods.length && !workouts.length) {
    const nextMuscleId = weekly.undertrained[0];
    const nextMuscle = nextMuscleId ? MUSCLE_ATLAS[nextMuscleId]?.name.replace(/\s*\(.+?\)/, '') : null;
    tagEl.textContent = 'Start Strong';
    textEl.textContent = nextMuscle
      ? `No logs yet today. ${nextMuscle} has 0 sets this week — log breakfast or hit a focused session.`
      : 'Log your first meal or workout today to calibrate live targets and your 3D Shareera heatmap.';
    return;
  }

  if (proteinGap >= 35 && hour >= 14) {
    tagEl.textContent = 'Protein Priority';
    textEl.textContent = `${proteinGap}g protein remaining today (${Math.max(0, kcalLeft)} kcal left). Anchor your next meal with paneer, soya chunks, eggs, or protein shake.`;
    return;
  }

  if (waterMl < 1500 && hour >= 13) {
    tagEl.textContent = 'Hydration Check';
    textEl.textContent = `Only ${(waterMl / 1000).toFixed(2)}L Jal logged so far. Add 500 ml now to support recovery and training output.`;
    return;
  }

  if (!workouts.length && weekly.undertrained.length) {
    const names = weekly.undertrained
      .slice(0, 2)
      .map((id) => MUSCLE_ATLAS[id]?.name.replace(/\s*\(.+?\)/, '') || id)
      .join(' & ');
    tagEl.textContent = 'Training Focus';
    textEl.textContent = `${names} need work this week (0 sets in 7d). Tap either muscle on the 3D model for form cues & movements.`;
    return;
  }

  if (proteinGap <= 15 && workouts.length > 0) {
    tagEl.textContent = 'On Target';
    textEl.textContent = `Solid discipline — ${workouts.length} session(s) logged and protein is within ${proteinGap}g of your ${targets.protein}g goal.`;
    return;
  }

  tagEl.textContent = 'Daily Pulse';
  textEl.textContent = `${Math.round(kcal)} / ${targets.calories} kcal and ${Math.round(protein)} / ${targets.protein}g protein logged. Keep the streak alive.`;
}

// ==================== 5. VYAYAM PERSONAL RECORDS & ESTIMATED 1RM BOARD ====================
function renderVyayamPrBoard() {
  const host = document.getElementById('vyPrList');
  if (!host) return;

  const logs = readJson(LOGS_KEY, {});
  const byExercise = new Map();

  for (const [dateKey, day] of Object.entries(logs)) {
    const workouts = Array.isArray(day?.workouts) ? day.workouts : [];
    for (const w of workouts) {
      const name = String(w?.exerciseName || '').trim();
      if (!name) continue;
      if (w.metricMode === 'duration' || w.unit === 'min' || w.unit === 'sec') continue;

      const kg = Number(w.weightKg) || 0;
      const reps = Math.max(1, Number(w.reps) || 1);
      if (kg <= 0) continue;

      // Epley estimated 1RM formula (capped at 15 reps for realism)
      const effReps = Math.min(reps, 15);
      const e1rm = effReps === 1 ? kg : kg * (1 + effReps / 30);
      const key = name.toLowerCase();
      const prev = byExercise.get(key);

      if (!prev || e1rm > prev.e1rm) {
        byExercise.set(key, {
          name,
          kg,
          reps,
          e1rm: Number(e1rm.toFixed(1)),
          dateKey
        });
      }
    }
  }

  const topPrs = Array.from(byExercise.values())
    .sort((a, b) => b.e1rm - a.e1rm)
    .slice(0, 5);

  if (!topPrs.length) {
    host.innerHTML =
      '<p class="focus-empty-hint">Log weighted strength sets (kg) to auto-track your Personal Records and Epley estimated 1RM here.</p>';
    return;
  }

  host.innerHTML = topPrs
    .map(
      (pr) => `
      <div class="vy-pr-row">
        <div class="vy-pr-left">
          <strong>${esc(pr.name)}</strong>
          <small>Best: ${pr.kg} kg × ${pr.reps} reps • ${esc(formatShortDate(pr.dateKey))}</small>
        </div>
        <div class="vy-pr-right">
          <span class="vy-pr-badge">e1RM ${pr.e1rm} kg</span>
        </div>
      </div>`
    )
    .join('');
}

// ==================== 6. < PREV / NEXT > DATE STEPPER ====================
function initDateStepper() {
  const prevBtn = document.getElementById('quickDatePrevBtn');
  const nextBtn = document.getElementById('quickDateNextBtn');

  function stepDay(dir) {
    const strip = document.getElementById('weekStrip');
    if (!strip) return;
    const selected = strip.querySelector('.week-day-pill.is-selected');
    if (!selected) return;

    if (dir < 0) {
      if (selected.previousElementSibling) {
        selected.previousElementSibling.click();
      } else {
        document.getElementById('prevWeekBtn')?.click();
        requestAnimationFrame(() => {
          const pills = strip.querySelectorAll('.week-day-pill');
          pills[pills.length - 1]?.click();
        });
      }
    } else {
      if (selected.nextElementSibling) {
        selected.nextElementSibling.click();
      } else {
        document.getElementById('nextWeekBtn')?.click();
        requestAnimationFrame(() => {
          const pills = strip.querySelectorAll('.week-day-pill');
          pills[0]?.click();
        });
      }
    }
  }

  prevBtn?.addEventListener('click', () => stepDay(-1));
  nextBtn?.addEventListener('click', () => stepDay(1));
}

// ==================== 7. GLOBAL CTRL+K COMMAND PALETTE ====================
function initCommandPalette({ restTimer, weighIn }) {
  document.getElementById('swCmdBackdrop')?.remove();

  const backdrop = document.createElement('div');
  backdrop.id = 'swCmdBackdrop';
  backdrop.className = 'cmd-backdrop';
  backdrop.setAttribute('aria-hidden', 'true');
  backdrop.innerHTML = `
    <div class="cmd-modal" role="dialog" aria-modal="true" aria-label="Quick Command Palette">
      <div class="cmd-search-row">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input type="text" class="cmd-input" id="swCmdInput" placeholder="Type a command: log workout, log food, rest timer, weight..." autocomplete="off" />
        <span class="cmd-kbd">ESC</span>
      </div>
      <div class="cmd-list" id="swCmdList"></div>
    </div>
  `;
  document.body.appendChild(backdrop);

  const input = backdrop.querySelector('#swCmdInput');
  const listHost = backdrop.querySelector('#swCmdList');

  const COMMANDS = [
    {
      title: 'Log Workout (Sets or Duration Sport)',
      sub: 'Open Vyayam Quick Log for strength sets, badminton, cycling, or walking',
      keys: 'workout log set gym badminton sport duration',
      badge: 'Log',
      run: () => document.getElementById('openQuickLogBtn')?.click()
    },
    {
      title: 'Log Food / Meal (IFCT & Global)',
      sub: 'Search foods, adjust Tadka oil, and log to Ahar',
      keys: 'food meal eat calories protein ahar log',
      badge: 'Log',
      run: () => document.getElementById('openFoodExplorerBtn')?.click()
    },
    {
      title: 'Create Custom Meal / Regular Thali',
      sub: 'Compose and save a named multi-item meal for 1-tap logging',
      keys: 'custom meal thali save dish ahar',
      badge: 'Ahar',
      run: () => {
        document.getElementById('modeAharBtn')?.click();
        setTimeout(() => document.getElementById('openCustomMealBtn')?.click(), 120);
      }
    },
    {
      title: 'Add +250 ml Jal (Water)',
      sub: 'Quickly log one glass of water for today',
      keys: 'water jal drink hydration glass',
      badge: '+250ml',
      run: () => document.getElementById('homeQuickWaterBtn')?.click()
    },
    {
      title: 'Log Morning Body Weight (kg)',
      sub: 'Update weight trend chart and calorie/protein goals',
      keys: 'weight weigh kg body composition scale',
      badge: 'Check-In',
      run: () => weighIn.openWeighIn()
    },
    {
      title: 'Start 90s Rest Timer',
      sub: 'Launch the floating gym rest timer with audio bell',
      keys: 'timer rest countdown clock 90s gym',
      badge: '90s',
      run: () => restTimer.openDock(90)
    },
    {
      title: 'Start 2-Minute Rest Timer',
      sub: 'Launch 120s rest countdown for heavy compound sets',
      keys: 'timer rest 120s 2m compound',
      badge: '2m',
      run: () => restTimer.openDock(120)
    },
    {
      title: 'Go to Home (3D Shareera Atlas)',
      sub: 'View daily rings, coach signal, and 14-zone 3D model',
      keys: 'home shareera 3d atlas dashboard',
      badge: 'View',
      run: () => document.getElementById('modeHomeBtn')?.click()
    },
    {
      title: 'Go to Vyayam (Training & PRs)',
      sub: 'View training logs, saved routines, and estimated 1RM board',
      keys: 'vyayam training workouts pr 1rm',
      badge: 'View',
      run: () => document.getElementById('modeVyayamBtn')?.click()
    },
    {
      title: 'Go to Ahar (Nutrition & Meals)',
      sub: 'View calorie/protein bars, 2x2 meal slots, and Regular Thalis',
      keys: 'ahar nutrition diet macros',
      badge: 'View',
      run: () => document.getElementById('modeAharBtn')?.click()
    },
    {
      title: 'Open Progress & Graphs',
      sub: 'Inspect 7D/14D/30D Sadhana, Bala, Poshan, and weight charts',
      keys: 'graphs analytics charts trends sadhana bala',
      badge: 'Insights',
      run: () => document.getElementById('openAnalyticsBtn')?.click()
    },
    {
      title: 'Open Day Summary',
      sub: 'Inspect side-by-side Vyayam and Ahar breakdown for selected date',
      keys: 'summary report day overview',
      badge: 'Insights',
      run: () => document.getElementById('openDaySummaryBtn')?.click()
    },
    {
      title: 'Open Health & Wearables Sync Hub',
      sub: 'Import Apple Health XML, Google Fit CSV, or log daily steps',
      keys: 'health sync apple google fit steps sleep watch',
      badge: 'Sync',
      run: () => document.getElementById('openHealthSyncBtn')?.click()
    },
    {
      title: 'Open Profile & Macro Targets',
      sub: 'Edit name, gender/3D model, height, weight, and goal',
      keys: 'profile settings targets bmi bmr',
      badge: 'Profile',
      run: () => document.getElementById('greetingProfileTrigger')?.click()
    }
  ];

  let filtered = [...COMMANDS];
  let activeIdx = 0;

  function renderList() {
    if (!filtered.length) {
      listHost.innerHTML = '<div class="log-empty-state" style="margin:6px;">No matching commands. Try "workout", "food", "timer", or "weight".</div>';
      return;
    }

    listHost.innerHTML = '';
    filtered.forEach((cmd, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cmd-item${idx === activeIdx ? ' is-active' : ''}`;
      btn.innerHTML = `
        <div>
          <strong>${esc(cmd.title)}</strong>
          <small>${esc(cmd.sub)}</small>
        </div>
        <span class="cmd-kbd">${esc(cmd.badge)}</span>
      `;
      btn.addEventListener('mouseenter', () => {
        activeIdx = idx;
        listHost.querySelectorAll('.cmd-item').forEach((el, i) => el.classList.toggle('is-active', i === idx));
      });
      btn.addEventListener('click', () => execute(cmd));
      listHost.appendChild(btn);
    });
  }

  function execute(cmd) {
    closePalette();
    setTimeout(() => cmd?.run?.(), 40);
  }

  function openPalette() {
    input.value = '';
    filtered = [...COMMANDS];
    activeIdx = 0;
    renderList();
    backdrop.classList.add('open');
    backdrop.setAttribute('aria-hidden', 'false');
    setTimeout(() => input.focus(), 40);
  }

  function closePalette() {
    backdrop.classList.remove('open');
    backdrop.setAttribute('aria-hidden', 'true');
  }

  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    filtered = q
      ? COMMANDS.filter((c) => `${c.title} ${c.sub} ${c.keys}`.toLowerCase().includes(q))
      : [...COMMANDS];
    activeIdx = 0;
    renderList();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length) {
        activeIdx = (activeIdx + 1) % filtered.length;
        renderList();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length) {
        activeIdx = (activeIdx - 1 + filtered.length) % filtered.length;
        renderList();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[activeIdx]) execute(filtered[activeIdx]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closePalette();
    }
  });

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closePalette();
  });

  document.getElementById('openCmdPaletteBtn')?.addEventListener('click', openPalette);

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (backdrop.classList.contains('open')) closePalette();
      else openPalette();
    } else if (e.key === 'Escape') {
      if (backdrop.classList.contains('open')) closePalette();
    }
  });
}

// ==================== BOOTSTRAP ====================
function bootWorkspacePro() {
  const restTimer = initRestTimerDock();
  const weighIn = initQuickWeighIn();
  initDateStepper();
  initCommandPalette({ restTimer, weighIn });

  const refreshProWidgets = () => {
    renderDailyCoachSignal();
    renderVyayamPrBoard();
    weighIn.syncWeightChip();
  };

  refreshProWidgets();

  window.addEventListener('swasthya:logs-updated', refreshProWidgets);
  window.addEventListener('swasthya:profile-updated', refreshProWidgets);
  window.addEventListener('swasthya:health-updated', refreshProWidgets);
  window.addEventListener('storage', refreshProWidgets);
  window.addEventListener('focus', refreshProWidgets);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootWorkspacePro, { once: true });
} else {
  queueMicrotask(bootWorkspacePro);
}