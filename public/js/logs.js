// Swasthya Daily Vyayam & Ahar Logs — Complete Engine
// Includes Hindu Panchang Month Calendar (Purnima/Amavasya/Ekadashi/Shubh/Caution + Vyayam/Ahar guidance),
// Strength vs. Duration Workout Modes, Set Types, Live Epley e1RM, Double Progression,
// Custom Meal Composer, Click-to-Rename Saved Foods & Meals, Protein-Density Tags & Day Summary.

import {
  DAILY_VALUES,
  MICRO_META,
  AHAR_NUTRITION_NOTES,
  getAllLocalFoods,
  getProteinDensity,
  getPortionConfig,
  renameCustomDbFood,
  renameSavedDish,
  scaleNutrients,
  sumNutrients
} from './ahar.js';
import { matchPrimaryMuscleForExercise } from './muscle-data.js';
import { getPanchangForDate } from './panchang.js';

const LOGS_STORAGE_KEY = 'desi_akhada_daily_logs_v1';
const PROFILE_KEY = 'desi_akhada_profile_v1';
const THALIS_STORAGE_KEY = 'swasthya_saved_thalis_v1';
const SAVED_DISHES_KEY = 'desi_akhada_saved_foods_v1';
const MEAL_SLOTS = ['Breakfast', 'Lunch', 'Pre/Post-Workout', 'Dinner'];
const SET_TYPES = ['Working', 'Failure', 'Warmup', 'Drop'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const QUICK_ACTIVITY_PRESETS = [
  { label: 'Sadharan Dand', akhada: 'Akhada Push', mode: 'strength', sets: 3, reps: 15, unit: 'reps', weightKg: 0, kind: 'akhada' },
  { label: 'Sadharan Baithak', akhada: 'Akhada Squat', mode: 'strength', sets: 3, reps: 25, unit: 'reps', weightKg: 0, kind: 'akhada' },
  { label: 'Mugdar Swings', akhada: 'Club Conditioning', mode: 'strength', sets: 3, reps: 20, unit: 'reps', weightKg: 6, kind: 'akhada' },
  { label: 'Gada 360°', akhada: 'Mace Flow', mode: 'strength', sets: 3, reps: 12, unit: 'reps', weightKg: 8, kind: 'akhada' },
  { label: 'Badminton', akhada: 'Court Sport', mode: 'duration', durationMin: 45, intensity: 'Hard', kind: 'sport' },
  { label: 'Cycling', akhada: 'Cardio', mode: 'duration', durationMin: 30, distanceKm: 10, intensity: 'Moderate', kind: 'sport' },
  { label: 'Sprinting', akhada: 'Speed Work', mode: 'duration', durationMin: 15, intensity: 'Hard', kind: 'sport' },
  { label: 'Walking', akhada: 'Zone 2 Cardio', mode: 'duration', durationMin: 35, distanceKm: 3, intensity: 'Easy', kind: 'sport' },
  { label: 'Skipping', akhada: 'Footwork Cardio', mode: 'duration', durationMin: 15, intensity: 'Hard', kind: 'sport' },
  { label: 'Running', akhada: 'Endurance', mode: 'duration', durationMin: 25, distanceKm: 4, intensity: 'Moderate', kind: 'sport' }
];

const AKHADA_KEYWORDS = ['dand', 'baithak', 'mugdar', 'gada', 'surya namaskar', 'sapate', 'mallakhamb', 'akhada'];
const SPORT_KEYWORDS = ['badminton', 'cycling', 'sprint', 'walking', 'walk', 'running', 'run', 'jog', 'skipping', 'jump rope', 'swimming', 'football', 'cricket', 'trek', 'stairmaster', 'cardio', 'yoga'];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toDateKey(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function shiftDateKey(key, deltaDays) {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + deltaDays);
  return toDateKey(d);
}

function formatReadableDate(key) {
  const d = parseDateKey(key);
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function formatShortDate(key) {
  const d = parseDateKey(key);
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });
}

function formatTimeNow() {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function computeEpley1RM(weightKg, reps) {
  const kg = Number(weightKg) || 0;
  const r = Math.max(0, Number(reps) || 0);
  if (kg <= 0 || r <= 0) return 0;
  if (r === 1) return Number(kg.toFixed(1));
  const effReps = Math.min(r, 15);
  return Number((kg * (1 + effReps / 30)).toFixed(1));
}

function readLogs() {
  try {
    const raw = localStorage.getItem(LOGS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeLogs(logs) {
  try {
    localStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(logs));
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent('swasthya:logs-updated'));
}

function readSavedThalis() {
  try {
    const raw = localStorage.getItem(THALIS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSavedThalis(list) {
  try {
    localStorage.setItem(THALIS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

function readSavedDishes() {
  try {
    const raw = localStorage.getItem(SAVED_DISHES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readFallbackTargets() {
  let p = { gender: 'male', age: 26, heightCm: 175, weightKg: 75, activity: 1.55, goal: 'maintain' };
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) p = { ...p, ...JSON.parse(raw) };
  } catch {
    // fallback defaults
  }
  const w = Math.max(30, Number(p.weightKg) || 75);
  const h = Math.max(120, Number(p.heightCm) || 175);
  const a = Math.max(14, Number(p.age) || 26);
  const act = Number(p.activity) || 1.55;
  const bmr = p.gender === 'female' ? 10 * w + 6.25 * h - 5 * a - 161 : 10 * w + 6.25 * h - 5 * a + 5;
  const delta = p.goal === 'cut' ? -450 : p.goal === 'bulk' ? 300 : 0;
  const calories = Math.max(1200, Math.round(bmr * act + delta));
  const protein = Math.round(w * (p.goal === 'cut' ? 1.8 : 1.6));
  return { calories, protein };
}

function emptyDay() {
  return { workouts: [], foods: [] };
}

function sumLoggedFoods(foods) {
  const totals = {};
  for (const k of Object.keys(DAILY_VALUES)) totals[k] = 0;
  for (const item of foods) {
    const nu = item.nutrients || {};
    for (const k of Object.keys(totals)) {
      totals[k] += Number(nu[k]) || 0;
    }
  }
  return totals;
}

function isDurationWorkout(w) {
  return w?.metricMode === 'duration' || w?.unit === 'min';
}

function sumWorkouts(workouts) {
  let sets = 0;
  let reps = 0;
  let holdSec = 0;
  let activeMin = 0;
  let distanceKm = 0;
  let volumeKg = 0;

  for (const w of workouts) {
    const s = Number(w.sets) || 0;
    const r = Number(w.reps) || 0;
    const kg = Number(w.weightKg) || 0;
    if (isDurationWorkout(w)) {
      activeMin += Number(w.durationMin) || s * r;
      distanceKm += Number(w.distanceKm) || 0;
    } else if (w.unit === 'sec') {
      sets += s;
      holdSec += s * r;
    } else {
      sets += s;
      reps += s * r;
      volumeKg += s * r * kg;
    }
  }
  return {
    count: workouts.length,
    sets,
    reps,
    holdSec,
    activeMin: Math.round(activeMin),
    distanceKm: Number(distanceKm.toFixed(1)),
    volumeKg: Math.round(volumeKg)
  };
}

function classifyWorkoutKind(w) {
  const text = `${w.exerciseName || ''} ${w.akhadaName || ''} ${w.notes || ''}`.toLowerCase();
  if (isDurationWorkout(w) || SPORT_KEYWORDS.some((k) => text.includes(k))) return 'sport';
  if (AKHADA_KEYWORDS.some((k) => text.includes(k))) return 'akhada';
  return 'strength';
}

function looksLikeDurationActivity(rawName) {
  const lower = String(rawName || '').toLowerCase();
  return SPORT_KEYWORDS.some((k) => lower.includes(k));
}

function renderProteinDensityBadge(nu, showRatio = false) {
  const pd = getProteinDensity(nu);
  const text = showRatio ? `${pd.label} • ${pd.shortLabel}` : pd.label;
  return `<span class="pd-tag pd-${pd.tier}" title="${escapeHtml(pd.shortLabel)}">${escapeHtml(text)}</span>`;
}

function computeDoubleProgressionAdvice(prev) {
  if (!prev) return null;
  const isDur = isDurationWorkout(prev);
  const unit = prev.unit || 'reps';
  const sets = Math.max(1, Number(prev.sets) || 1);
  const reps = Math.max(1, Number(prev.reps) || 1);
  const kg = Math.max(0, Number(prev.weightKg) || 0);

  if (isDur) {
    const prevMin = Number(prev.durationMin) || reps;
    const nextMin = prevMin + 5;
    return {
      headline: 'Endurance / Sport Progression',
      detail: `Last session was ${prevMin} min${prev.distanceKm ? ` (${prev.distanceKm} km)` : ''}. Aim for ${nextMin} min or higher pace.`,
      btnLabel: `Set ${nextMin} min`,
      apply: { mode: 'duration', durationMin: nextMin, distanceKm: prev.distanceKm || '', intensity: prev.intensity || 'Moderate' }
    };
  }

  if (unit === 'sec') {
    const nextSec = reps + 5;
    return {
      headline: 'Isometric Progression',
      detail: `Add +5s per set (${nextSec}s hold) while keeping bracing clean.`,
      btnLabel: `Set ${nextSec}s`,
      apply: { mode: 'strength', sets, reps: nextSec, unit: 'sec', weightKg: kg }
    };
  }

  if (kg > 0) {
    if (reps >= 12) {
      const nextKg = Number((kg + 2.5).toFixed(1));
      const resetReps = Math.max(6, reps - 4);
      return {
        headline: 'Double Progression Ready',
        detail: `You cleared ${reps} reps @ ${kg} kg. Bump load to ${nextKg} kg × ${resetReps}–${reps} reps.`,
        btnLabel: `Apply ${nextKg} kg`,
        apply: { mode: 'strength', sets, reps: resetReps, unit: 'reps', weightKg: nextKg }
      };
    }
    const nextReps = reps + 1;
    return {
      headline: 'Double Progression',
      detail: `Hold ${kg} kg and aim for ${nextReps} reps (+1 rep at 3-1-X tempo).`,
      btnLabel: `Set ${nextReps} reps`,
      apply: { mode: 'strength', sets, reps: nextReps, unit: 'reps', weightKg: kg }
    };
  }

  const nextBwReps = reps + 2;
  return {
    headline: 'Bodyweight Progression',
    detail: `Aim for ${reps + 1}–${nextBwReps} clean reps or slow the lowering phase to 3s.`,
    btnLabel: `Set ${nextBwReps} reps`,
    apply: { mode: 'strength', sets, reps: nextBwReps, unit: 'reps', weightKg: 0 }
  };
}

// Reusable inline click-to-rename editor
function startInlineRename(targetEl, currentName, onCommit) {
  if (!targetEl || targetEl.dataset.editing === '1') return;
  targetEl.dataset.editing = '1';

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'inline-rename-input';
  input.value = currentName;
  input.maxLength = 64;
  input.setAttribute('aria-label', 'Rename item');

  const prevHtml = targetEl.innerHTML;
  targetEl.innerHTML = '';
  targetEl.appendChild(input);
  input.focus();
  input.select();

  let done = false;
  const finish = (save) => {
    if (done) return;
    done = true;
    delete targetEl.dataset.editing;
    const nextVal = input.value.trim();
    if (save && nextVal.length >= 2 && nextVal !== currentName) {
      const ok = onCommit(nextVal);
      if (ok !== false) {
        targetEl.textContent = nextVal;
        return;
      }
    }
    targetEl.innerHTML = prevHtml;
  };

  input.addEventListener('click', (e) => e.stopPropagation());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      finish(true);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      finish(false);
    }
  });
  input.addEventListener('blur', () => finish(true));
}

export function initLogs({
  getState,
  getTargets,
  getProfileTargets,
  getWaterForDate,
  onQuickWater,
  onDateChange,
  onDataChange,
  onSwitchRealm,
  openSheet,
  closeSheet
} = {}) {
  let logs = readLogs();
  let savedThalis = readSavedThalis();
  const todayKey = toDateKey();
  let selectedDate = todayKey;
  let calFocusDate = todayKey;
  let weekAnchorKey = todayKey;
  let calYear = new Date().getFullYear();
  let calMonth = new Date().getMonth();
  let calFilter = 'all'; // 'all' | 'shubh' | 'caution' | 'moon' | 'logged'
  let activeMealSlot = 'Lunch';
  let modalOpen = false;
  let modalDate = todayKey;
  let quickLogMetricMode = 'strength'; // 'strength' | 'duration'
  let selectedSetType = 'Working';     // 'Working' | 'Failure' | 'Warmup' | 'Drop'

  const els = {
    todayDateSub: document.getElementById('todayDateSub'),
    jumpTodayBtn: document.getElementById('jumpTodayBtn'),
    openDaySummaryBtn: document.getElementById('openDaySummaryBtn'),
    prevWeekBtn: document.getElementById('prevWeekBtn'),
    nextWeekBtn: document.getElementById('nextWeekBtn'),
    weekStrip: document.getElementById('weekStrip'),

    homePanchangPill: document.getElementById('homePanchangPill'),
    hpRatingTag: document.getElementById('hpRatingTag'),
    hpTithiTitle: document.getElementById('hpTithiTitle'),
    hpNakshatraSub: document.getElementById('hpNakshatraSub'),

    vyStreakPill: document.getElementById('vyStreakPill'),
    vyTodayKpis: document.getElementById('vyTodayKpis'),
    vyFeedDateLabel: document.getElementById('vyFeedDateLabel'),
    vyLogList: document.getElementById('vyLogList'),
    vyWaterText: document.getElementById('vyWaterText'),
    vyWaterFill: document.getElementById('vyWaterFill'),

    vyQuickLogDateLabel: document.getElementById('vyQuickLogDateLabel'),
    vyManualForm: document.getElementById('vyManualForm'),
    vyPullSelectedBtn: document.getElementById('vyPullSelectedBtn'),
    vyExNameInput: document.getElementById('vyExNameInput'),
    vyPrevSessionHint: document.getElementById('vyPrevSessionHint'),
    vySetsInput: document.getElementById('vySetsInput'),
    vyRepsInput: document.getElementById('vyRepsInput'),
    vyUnitSelect: document.getElementById('vyUnitSelect'),
    vyWeightInput: document.getElementById('vyWeightInput'),
    vyNotesInput: document.getElementById('vyNotesInput'),

    ahRemainingPill: document.getElementById('ahRemainingPill'),
    ahProgressPanel: document.getElementById('ahProgressPanel'),
    ahMacroPills: document.getElementById('ahMacroPills'),
    ahFeedDateLabel: document.getElementById('ahFeedDateLabel'),
    ahMealSlotsList: document.getElementById('ahMealSlotsList'),
    ahWaterText: document.getElementById('ahWaterText'),
    ahWaterFill: document.getElementById('ahWaterFill'),

    inspLogSlot: document.getElementById('inspLogSlot'),
    logInspFoodBtn: document.getElementById('logInspFoodBtn'),
    builderLogSlot: document.getElementById('builderLogSlot'),
    logBuilderToAharBtn: document.getElementById('logBuilderToAharBtn'),
    scanLogSlot: document.getElementById('scanLogSlot'),
    logScanToAharBtn: document.getElementById('logScanToAharBtn')
  };

  if (els.vyUnitSelect && !els.vyUnitSelect.querySelector('option[value="min"]')) {
    const minOpt = document.createElement('option');
    minOpt.value = 'min';
    minOpt.textContent = 'min';
    els.vyUnitSelect.appendChild(minOpt);
  }

  // Click Home Panchang strip -> open Hindu Calendar sheet
  els.homePanchangPill?.addEventListener('click', () => {
    calFocusDate = selectedDate;
    const d = parseDateKey(selectedDate);
    calYear = d.getFullYear();
    calMonth = d.getMonth();
    renderAllCalendars();
    if (openSheet) openSheet('calendarSheet');
    else document.getElementById('openCalendarBtn')?.click();
  });

  // ==================== STRENGTH vs DURATION MODE, SET TYPES & LIVE e1RM ====================
  let dpBannerEl = null;
  let bioDrawerEl = null;
  let setMetaBarEl = null;
  let e1rmPreviewEl = null;
  let modeStrengthBtn = null;
  let modeDurationBtn = null;
  let durMinInput = null;
  let durDistInput = null;
  let durIntensitySelect = null;
  let durBurnInput = null;

  function setActiveSetType(nextType) {
    selectedSetType = SET_TYPES.includes(nextType) ? nextType : 'Working';
    setMetaBarEl?.querySelectorAll('.vy-set-type-chip').forEach((chip) => {
      const isAct = chip.dataset.setType === selectedSetType;
      chip.classList.toggle('active', isAct);
      chip.setAttribute('aria-pressed', String(isAct));
    });
  }

  function updateE1rmPreview() {
    if (!e1rmPreviewEl) return;
    if (quickLogMetricMode !== 'strength' || els.vyUnitSelect?.value !== 'reps') {
      e1rmPreviewEl.textContent = '';
      return;
    }
    const kg = Number(els.vyWeightInput?.value) || 0;
    const reps = Number(els.vyRepsInput?.value) || 0;
    const est = computeEpley1RM(kg, reps);
    e1rmPreviewEl.textContent = est > 0 ? `Est. 1RM: ${est} kg` : 'Bodyweight';
  }

  function setQuickLogMetricMode(mode) {
    quickLogMetricMode = mode === 'duration' ? 'duration' : 'strength';
    const isDur = quickLogMetricMode === 'duration';

    modeStrengthBtn?.classList.toggle('active', !isDur);
    modeStrengthBtn?.setAttribute('aria-selected', String(!isDur));
    modeDurationBtn?.classList.toggle('active', isDur);
    modeDurationBtn?.setAttribute('aria-selected', String(isDur));

    els.vyManualForm?.querySelectorAll('.vy-strength-field').forEach((el) => {
      el.hidden = isDur;
    });
    els.vyManualForm?.querySelectorAll('.vy-duration-field').forEach((el) => {
      el.hidden = !isDur;
    });

    if (setMetaBarEl) setMetaBarEl.hidden = isDur;
    if (els.vySetsInput) els.vySetsInput.required = !isDur;
    if (els.vyRepsInput) els.vyRepsInput.required = !isDur;
    if (durMinInput) durMinInput.required = isDur;

    updateE1rmPreview();
  }

  if (els.vyManualForm && !els.vyManualForm.querySelector('#vyPresetStrip')) {
    const presetStrip = document.createElement('div');
    presetStrip.id = 'vyPresetStrip';
    presetStrip.className = 'vy-preset-strip';
    presetStrip.innerHTML = `
      <div class="vy-preset-head">
        <span>Akhada &amp; Sport Quick Fill</span>
        <span>1-Tap</span>
      </div>
      <div class="vy-preset-chips"></div>
    `;
    const chipsHost = presetStrip.querySelector('.vy-preset-chips');
    for (const preset of QUICK_ACTIVITY_PRESETS) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'vy-preset-chip';
      chip.dataset.kind = preset.kind;
      chip.textContent = preset.label;
      chip.addEventListener('click', () => {
        if (!els.vyExNameInput) return;
        els.vyExNameInput.value = `${preset.label} (${preset.akhada})`;
        if (preset.mode === 'duration') {
          setQuickLogMetricMode('duration');
          if (durMinInput) durMinInput.value = preset.durationMin || 30;
          if (durDistInput) durDistInput.value = preset.distanceKm || '';
          if (durIntensitySelect) durIntensitySelect.value = preset.intensity || 'Moderate';
          if (durBurnInput) durBurnInput.value = '';
        } else {
          setQuickLogMetricMode('strength');
          els.vySetsInput.value = preset.sets;
          els.vyRepsInput.value = preset.reps;
          els.vyUnitSelect.value = preset.unit;
          els.vyWeightInput.value = preset.weightKg > 0 ? preset.weightKg : '';
          updateE1rmPreview();
        }
        applyPreviousSessionPrefill(els.vyExNameInput.value);
      });
      chipsHost.appendChild(chip);
    }
    els.vyManualForm.prepend(presetStrip);

    const formGrid = els.vyManualForm.querySelector('.log-form-grid');
    if (formGrid) {
      [els.vySetsInput, els.vyRepsInput, els.vyUnitSelect, els.vyWeightInput].forEach((inp) => {
        inp?.closest('label')?.classList.add('vy-strength-field');
      });

      const modeSwitch = document.createElement('div');
      modeSwitch.className = 'vy-mode-switch log-span-2';
      modeSwitch.setAttribute('role', 'tablist');
      modeSwitch.setAttribute('aria-label', 'Workout Measurement Mode');
      modeSwitch.innerHTML = `
        <button type="button" class="vy-mode-btn active" id="vyModeStrengthBtn" role="tab" aria-selected="true">Strength (Sets × Reps)</button>
        <button type="button" class="vy-mode-btn" id="vyModeDurationBtn" role="tab" aria-selected="false">Duration (Time / Sport)</button>
      `;

      const exLabel = els.vyExNameInput?.closest('label');
      if (exLabel) exLabel.insertAdjacentElement('afterend', modeSwitch);
      else formGrid.prepend(modeSwitch);

      modeStrengthBtn = modeSwitch.querySelector('#vyModeStrengthBtn');
      modeDurationBtn = modeSwitch.querySelector('#vyModeDurationBtn');
      modeStrengthBtn.addEventListener('click', () => setQuickLogMetricMode('strength'));
      modeDurationBtn.addEventListener('click', () => setQuickLogMetricMode('duration'));

      const durFieldsFrag = document.createElement('template');
      durFieldsFrag.innerHTML = `
        <label class="vy-duration-field" hidden>
          <span>Duration (min)</span>
          <input type="number" id="vyDurationMinInput" min="1" max="600" value="30" />
        </label>
        <label class="vy-duration-field" hidden>
          <span>Distance (km)</span>
          <input type="number" id="vyDistanceKmInput" min="0" max="300" step="0.1" placeholder="Optional" />
        </label>
        <label class="vy-duration-field" hidden>
          <span>Intensity</span>
          <select id="vyIntensitySelect">
            <option value="Easy">Easy</option>
            <option value="Moderate" selected>Moderate</option>
            <option value="Hard">Hard / High</option>
          </select>
        </label>
        <label class="vy-duration-field" hidden>
          <span>Est. Burn (kcal)</span>
          <input type="number" id="vyBurnKcalInput" min="0" max="5000" placeholder="Optional" />
        </label>
      `;
      formGrid.appendChild(durFieldsFrag.content);

      durMinInput = formGrid.querySelector('#vyDurationMinInput');
      durDistInput = formGrid.querySelector('#vyDistanceKmInput');
      durIntensitySelect = formGrid.querySelector('#vyIntensitySelect');
      durBurnInput = formGrid.querySelector('#vyBurnKcalInput');

      setMetaBarEl = document.createElement('div');
      setMetaBarEl.id = 'vySetMetaBar';
      setMetaBarEl.className = 'vy-set-meta-bar';
      setMetaBarEl.innerHTML = `
        <div class="vy-set-type-group" role="group" aria-label="Set Type">
          ${SET_TYPES.map(
            (t) =>
              `<button type="button" class="vy-set-type-chip${t === 'Working' ? ' active' : ''}" data-set-type="${t}" aria-pressed="${t === 'Working'}">${t}</button>`
          ).join('')}
        </div>
        <span class="vy-e1rm-preview" id="vyE1rmPreview">Bodyweight</span>
      `;
      formGrid.insertAdjacentElement('afterend', setMetaBarEl);
      e1rmPreviewEl = setMetaBarEl.querySelector('#vyE1rmPreview');

      setMetaBarEl.querySelectorAll('.vy-set-type-chip').forEach((chip) => {
        chip.addEventListener('click', () => setActiveSetType(chip.dataset.setType));
      });
    }

    dpBannerEl = document.createElement('div');
    dpBannerEl.id = 'vyDoubleProgBanner';
    dpBannerEl.className = 'vy-dp-banner';
    dpBannerEl.hidden = true;

    bioDrawerEl = document.createElement('details');
    bioDrawerEl.id = 'vyBiomechanicsDrawer';
    bioDrawerEl.className = 'vy-bio-drawer';
    bioDrawerEl.hidden = true;

    if (els.vyPrevSessionHint && els.vyPrevSessionHint.parentElement) {
      els.vyPrevSessionHint.insertAdjacentElement('afterend', bioDrawerEl);
      els.vyPrevSessionHint.insertAdjacentElement('afterend', dpBannerEl);
    } else {
      els.vyManualForm.append(dpBannerEl, bioDrawerEl);
    }
  } else {
    dpBannerEl = document.getElementById('vyDoubleProgBanner');
    bioDrawerEl = document.getElementById('vyBiomechanicsDrawer');
    setMetaBarEl = document.getElementById('vySetMetaBar');
    e1rmPreviewEl = document.getElementById('vyE1rmPreview');
    modeStrengthBtn = document.getElementById('vyModeStrengthBtn');
    modeDurationBtn = document.getElementById('vyModeDurationBtn');
    durMinInput = document.getElementById('vyDurationMinInput');
    durDistInput = document.getElementById('vyDistanceKmInput');
    durIntensitySelect = document.getElementById('vyIntensitySelect');
    durBurnInput = document.getElementById('vyBurnKcalInput');
  }

  [els.vyWeightInput, els.vyRepsInput, els.vyUnitSelect].forEach((el) => {
    el?.addEventListener('input', updateE1rmPreview);
    el?.addEventListener('change', updateE1rmPreview);
  });
  updateE1rmPreview();

  // ==================== CUSTOM MEAL COMPOSER SHEET ====================
  document.getElementById('customMealComposerSheet')?.remove();
  const customMealBackdrop = document.createElement('div');
  customMealBackdrop.className = 'sheet-backdrop';
  customMealBackdrop.id = 'customMealComposerSheet';
  customMealBackdrop.setAttribute('aria-hidden', 'true');
  customMealBackdrop.innerHTML = `
    <div class="focus-sheet sheet-wide sheet-custom-meal" role="dialog" aria-modal="true" aria-label="Create Custom Meal">
      <div class="sheet-grab" aria-hidden="true"></div>
      <div class="sheet-head">
        <div>
          <span class="angle-badge">Ahar • Regular Thali Builder</span>
          <h2 class="sheet-title">Create Custom Meal</h2>
        </div>
        <button type="button" class="sb-close-btn" id="cmCloseBtn" aria-label="Close">✕</button>
      </div>
      <div class="sheet-body">
        <div class="cm-top-grid">
          <label>
            <span>Custom Meal Name *</span>
            <input type="text" id="cmNameInput" maxlength="54" placeholder="e.g., Afternoon Paneer & Ragi Plate" />
          </label>
          <label>
            <span>Default Meal Slot</span>
            <select id="cmSlotSelect">
              <option value="Breakfast">Breakfast</option>
              <option value="Lunch" selected>Lunch</option>
              <option value="Pre/Post-Workout">Pre/Post-Workout</option>
              <option value="Dinner">Dinner</option>
            </select>
          </label>
        </div>

        <div class="cm-add-box">
          <div class="cm-add-grid">
            <label class="cm-span-2">
              <span>Add Food from Swasthya Catalog</span>
              <input type="text" id="cmFoodSearchInput" list="cmFoodDatalist" placeholder="Search paneer, oats, ragi mudde, whey, dal..." />
              <datalist id="cmFoodDatalist"></datalist>
            </label>
            <label>
              <span>Grams (g)</span>
              <input type="number" id="cmFoodGramsInput" min="1" max="3000" value="100" />
            </label>
            <div class="cm-add-btn-wrap">
              <button type="button" class="btn btn-haldi btn-sm" id="cmAddCatalogBtn">+ Add Item</button>
            </div>
          </div>

          <details class="cm-manual-details">
            <summary>Or add a quick custom ingredient / macro entry</summary>
            <div class="cm-manual-grid">
              <input type="text" id="cmQuickName" placeholder="Item name (e.g., Home Sherva)" />
              <input type="number" id="cmQuickKcal" min="0" placeholder="kcal" />
              <input type="number" id="cmQuickPro" min="0" step="0.1" placeholder="Protein g" />
              <input type="number" id="cmQuickCarb" min="0" step="0.1" placeholder="Carbs g" />
              <input type="number" id="cmQuickFat" min="0" step="0.1" placeholder="Fat g" />
              <button type="button" class="btn btn-ghost btn-sm" id="cmAddQuickBtn">+ Add</button>
            </div>
          </details>
        </div>

        <div class="cm-draft-list" id="cmDraftList"></div>
        <div class="cm-summary-bar" id="cmSummaryBar"></div>
        <p class="cm-error-msg" id="cmErrorMsg" hidden></p>

        <div class="cm-footer-actions">
          <button type="button" class="btn btn-ghost" id="cmClearBtn">Clear</button>
          <button type="button" class="btn btn-haldi" id="cmSaveOnlyBtn">Save Custom Meal</button>
          <button type="button" class="btn btn-primary" id="cmSaveAndLogBtn">Save &amp; Log Now</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(customMealBackdrop);

  let cmDraftItems = [];

  function populateCustomMealDatalist() {
    const dl = customMealBackdrop.querySelector('#cmFoodDatalist');
    if (!dl) return;
    const foods = getAllLocalFoods();
    dl.innerHTML = foods.map((f) => `<option value="${escapeHtml(f.name)}"></option>`).join('');
  }

  function renderCustomMealDraft() {
    const listHost = customMealBackdrop.querySelector('#cmDraftList');
    const summaryHost = customMealBackdrop.querySelector('#cmSummaryBar');
    if (!listHost || !summaryHost) return;

    if (!cmDraftItems.length) {
      listHost.innerHTML = '<div class="log-empty-state">Add one or more foods above to build your reusable custom meal.</div>';
      summaryHost.innerHTML = '';
      return;
    }

    listHost.innerHTML = '';
    cmDraftItems.forEach((item, idx) => {
      const nu = item.nutrients || {};
      const row = document.createElement('div');
      row.className = 'log-entry-row';
      row.innerHTML = `
        <div class="log-entry-main">
          <div class="log-entry-top">
            <strong>${escapeHtml(item.name)}</strong>
            <span class="log-tag tag-food">${Math.round(nu.kcal || 0)} kcal</span>
            ${renderProteinDensityBadge(nu, false)}
          </div>
          <div class="log-entry-meta">
            ${escapeHtml(item.label)} • P: ${(nu.protein || 0).toFixed(1)}g • C: ${(nu.carbs || 0).toFixed(1)}g • F: ${(nu.fat || 0).toFixed(1)}g
          </div>
        </div>
        <button type="button" class="log-del-btn" aria-label="Remove item">✕</button>
      `;
      row.querySelector('.log-del-btn').addEventListener('click', () => {
        cmDraftItems.splice(idx, 1);
        renderCustomMealDraft();
      });
      listHost.appendChild(row);
    });

    const tot = sumLoggedFoods(cmDraftItems);
    summaryHost.innerHTML = `
      <div class="cm-tot-pills">
        <span><strong>${Math.round(tot.kcal)}</strong> kcal</span>
        <span>P <strong>${tot.protein.toFixed(1)}g</strong></span>
        <span>C <strong>${tot.carbs.toFixed(1)}g</strong></span>
        <span>F <strong>${tot.fat.toFixed(1)}g</strong></span>
        ${renderProteinDensityBadge(tot, true)}
      </div>
    `;
  }

  function openCustomMealComposer(defaultSlot = activeMealSlot) {
    populateCustomMealDatalist();
    customMealBackdrop.querySelector('#cmSlotSelect').value = defaultSlot || 'Lunch';
    customMealBackdrop.querySelector('#cmErrorMsg').hidden = true;
    renderCustomMealDraft();
    customMealBackdrop.classList.add('open');
    customMealBackdrop.setAttribute('aria-hidden', 'false');
    document.body.classList.add('sheet-open');
    setTimeout(() => customMealBackdrop.querySelector('#cmNameInput')?.focus(), 70);
  }

  function closeCustomMealComposer() {
    customMealBackdrop.classList.remove('open');
    customMealBackdrop.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.sheet-backdrop.open')) {
      document.body.classList.remove('sheet-open');
    }
  }

  customMealBackdrop.querySelector('#cmCloseBtn').addEventListener('click', closeCustomMealComposer);
  customMealBackdrop.addEventListener('click', (e) => {
    if (e.target === customMealBackdrop) closeCustomMealComposer();
  });

  customMealBackdrop.querySelector('#cmAddCatalogBtn').addEventListener('click', () => {
    const qInput = customMealBackdrop.querySelector('#cmFoodSearchInput');
    const gInput = customMealBackdrop.querySelector('#cmFoodGramsInput');
    const errEl = customMealBackdrop.querySelector('#cmErrorMsg');
    const query = (qInput.value || '').trim().toLowerCase();
    const grams = Math.max(1, Number(gInput.value) || 100);
    errEl.hidden = true;

    const allFoods = getAllLocalFoods();
    const match =
      allFoods.find((f) => f.name.toLowerCase() === query) ||
      allFoods.find((f) => f.name.toLowerCase().includes(query) || String(f.localName || '').toLowerCase().includes(query));

    if (!match) {
      errEl.textContent = 'Select a matching food from the dropdown list (or use quick macro entry below).';
      errEl.hidden = false;
      return;
    }

    const nutrients = scaleNutrients(match.per100g, grams);
    cmDraftItems.push({
      name: match.name,
      grams: Math.round(grams),
      label: `${Math.round(grams)}g`,
      nutrients
    });
    qInput.value = '';
    gInput.value = '100';
    renderCustomMealDraft();
  });

  customMealBackdrop.querySelector('#cmAddQuickBtn').addEventListener('click', () => {
    const nameEl = customMealBackdrop.querySelector('#cmQuickName');
    const kcalEl = customMealBackdrop.querySelector('#cmQuickKcal');
    const proEl = customMealBackdrop.querySelector('#cmQuickPro');
    const carbEl = customMealBackdrop.querySelector('#cmQuickCarb');
    const fatEl = customMealBackdrop.querySelector('#cmQuickFat');
    const errEl = customMealBackdrop.querySelector('#cmErrorMsg');
    errEl.hidden = true;

    const nm = (nameEl.value || '').trim();
    const kcal = Math.max(0, Number(kcalEl.value) || 0);
    const protein = Math.max(0, Number(proEl.value) || 0);
    const carbs = Math.max(0, Number(carbEl.value) || 0);
    const fat = Math.max(0, Number(fatEl.value) || 0);

    if (nm.length < 2) {
      errEl.textContent = 'Enter a name for the custom item.';
      errEl.hidden = false;
      return;
    }

    const nutrients = {};
    for (const k of Object.keys(DAILY_VALUES)) nutrients[k] = 0;
    nutrients.kcal = kcal || Math.round(protein * 4 + carbs * 4 + fat * 9);
    nutrients.protein = protein;
    nutrients.carbs = carbs;
    nutrients.fat = fat;

    cmDraftItems.push({
      name: nm,
      grams: 100,
      label: 'Custom portion',
      nutrients
    });
    nameEl.value = '';
    kcalEl.value = '';
    proEl.value = '';
    carbEl.value = '';
    fatEl.value = '';
    renderCustomMealDraft();
  });

  customMealBackdrop.querySelector('#cmClearBtn').addEventListener('click', () => {
    cmDraftItems = [];
    customMealBackdrop.querySelector('#cmNameInput').value = '';
    customMealBackdrop.querySelector('#cmErrorMsg').hidden = true;
    renderCustomMealDraft();
  });

  function commitCustomMeal(andLogNow) {
    const nameEl = customMealBackdrop.querySelector('#cmNameInput');
    const slotEl = customMealBackdrop.querySelector('#cmSlotSelect');
    const errEl = customMealBackdrop.querySelector('#cmErrorMsg');
    const mealName = (nameEl.value || '').trim();
    errEl.hidden = true;

    if (mealName.length < 2) {
      errEl.textContent = 'Give your custom meal a name (at least 2 characters).';
      errEl.hidden = false;
      nameEl.focus();
      return;
    }
    if (!cmDraftItems.length) {
      errEl.textContent = 'Add at least one food item to save this custom meal.';
      errEl.hidden = false;
      return;
    }

    const slot = slotEl.value || 'Lunch';
    const itemsCopy = cmDraftItems.map((it) => ({
      name: it.name,
      grams: it.grams,
      label: it.label,
      nutrients: { ...(it.nutrients || {}) }
    }));

    saveMealSlotAsThali(mealName, slot, itemsCopy);
    if (andLogNow) {
      addFoodBatch(itemsCopy, slot, selectedDate, mealName);
    }

    cmDraftItems = [];
    nameEl.value = '';
    closeCustomMealComposer();
  }

  customMealBackdrop.querySelector('#cmSaveOnlyBtn').addEventListener('click', () => commitCustomMeal(false));
  customMealBackdrop.querySelector('#cmSaveAndLogBtn').addEventListener('click', () => commitCustomMeal(true));

  const aharActionsBar = document.querySelector('#aharView .today-actions');
  if (aharActionsBar && !document.getElementById('openCustomMealBtn')) {
    const cmBtn = document.createElement('button');
    cmBtn.type = 'button';
    cmBtn.id = 'openCustomMealBtn';
    cmBtn.className = 'btn btn-haldi';
    cmBtn.dataset.i18n = 'btnCustomMeal';
    cmBtn.textContent = '+ Custom Meal';
    cmBtn.addEventListener('click', () => openCustomMealComposer(activeMealSlot));
    aharActionsBar.appendChild(cmBtn);
  }

  // ==================== AHAR THALIS BAR, NUTRITION NOTES & CLICK-TO-RENAME ====================
  let thaliBarEl = document.getElementById('ahQuickThaliBar');
  if (!thaliBarEl && els.ahMealSlotsList) {
    thaliBarEl = document.createElement('div');
    thaliBarEl.id = 'ahQuickThaliBar';
    thaliBarEl.className = 'ah-thali-bar';
    els.ahMealSlotsList.insertAdjacentElement('beforebegin', thaliBarEl);
  }

  if (els.ahMealSlotsList && !document.getElementById('ahNutritionNotesDrawer')) {
    const notesEl = document.createElement('details');
    notesEl.id = 'ahNutritionNotesDrawer';
    notesEl.className = 'ah-notes-drawer';
    notesEl.innerHTML = `
      <summary>
        <span>Indian Nutrition Field Notes (${AHAR_NUTRITION_NOTES.length} Empirical Guides)</span>
        <span class="vy-bio-pill">Tap to expand</span>
      </summary>
      <div class="ah-notes-grid">
        ${AHAR_NUTRITION_NOTES.map(
          (n) => `
          <article class="ah-note-card">
            <span>${escapeHtml(n.tag)}</span>
            <h5>${escapeHtml(n.title)}</h5>
            <p>${escapeHtml(n.body)}</p>
          </article>`
        ).join('')}
      </div>
    `;
    els.ahMealSlotsList.insertAdjacentElement('afterend', notesEl);
  }

  let inspDensityEl = document.getElementById('aharInspDensityNote');
  if (!inspDensityEl && els.logInspFoodBtn?.parentElement) {
    inspDensityEl = document.createElement('div');
    inspDensityEl.id = 'aharInspDensityNote';
    inspDensityEl.className = 'ahar-insp-density';
    inspDensityEl.hidden = true;
    els.logInspFoodBtn.parentElement.insertAdjacentElement('beforebegin', inspDensityEl);
  }

  function isRenameableSelectedFood(food) {
    if (!food) return false;
    const id = String(food.id || '');
    const src = String(food.source || '');
    if (id.startsWith('custom-db-food-') || src === 'Custom DB') return 'custom-db';
    if (id.startsWith('custom-') || src === 'Custom Dish' || src === 'Saved Dish') return 'saved-dish';
    const savedList = readSavedDishes();
    if (savedList.some((d) => d.id === id || d.name === food.name)) return 'saved-dish';
    return false;
  }

  const inspNameEl = document.getElementById('inspName');
  if (inspNameEl) {
    inspNameEl.addEventListener('click', () => {
      const st = getState?.();
      const food = st?.selectedFood;
      const kind = isRenameableSelectedFood(food);
      if (!kind) return;

      startInlineRename(inspNameEl, food.name, (nextName) => {
        const res =
          kind === 'custom-db'
            ? renameCustomDbFood(food.id || food.name, nextName)
            : renameSavedDish(food.id || food.name, nextName);
        if (!res.ok) {
          showToast(res.error || 'Could not rename food.');
          return false;
        }
        food.name = nextName;
        const searchInp = document.getElementById('foodSearchInput');
        searchInp?.dispatchEvent(new Event('input', { bubbles: true }));
        showToast(`✓ Renamed to "${nextName}"`);
        return true;
      });
    });
  }

  const savedFoodsGrid = document.getElementById('savedFoodsGrid');
  if (savedFoodsGrid) {
    const enhanceSavedDishTitles = () => {
      savedFoodsGrid.querySelectorAll('h3, h4, .ex-name, .food-name').forEach((el) => {
        if (el.dataset.renameBound === '1') return;
        el.dataset.renameBound = '1';
        el.classList.add('editable-name');
        el.title = 'Click name to rename saved dish';
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          const oldName = el.textContent.trim();
          startInlineRename(el, oldName, (nextName) => {
            const res = renameSavedDish(oldName, nextName);
            if (!res.ok) {
              showToast(res.error || 'Could not rename saved dish.');
              return false;
            }
            showToast(`✓ Renamed dish to "${nextName}"`);
            return true;
          });
        });
      });
    };
    const savedGridObs = new MutationObserver(enhanceSavedDishTitles);
    savedGridObs.observe(savedFoodsGrid, { childList: true, subtree: true });
    enhanceSavedDishTitles();
  }

  // Non-looping inspector enhancer (observes only #inspMacroGrid childList, coalesced via rAF)
  let lastInspSig = '';
  let inspRafPending = false;

  const updateInspectorEnhancements = () => {
    inspRafPending = false;
    const st = getState?.();
    const food = st?.selectedFood;

    if (inspNameEl) {
      const canRename = Boolean(isRenameableSelectedFood(food));
      if (inspNameEl.classList.contains('editable-name') !== canRename) {
        inspNameEl.classList.toggle('editable-name', canRename);
      }
      const nextTitle = canRename ? 'Click name to rename saved food' : '';
      if (inspNameEl.title !== nextTitle) {
        inspNameEl.title = nextTitle;
      }
    }

    if (!inspDensityEl) return;
    if (!food) {
      if (lastInspSig !== '') {
        lastInspSig = '';
        inspDensityEl.hidden = true;
      }
      return;
    }

    const grams = Math.max(1, Number(st.selectedGrams) || 100);
    const extraFat = Math.max(0, Number(st.tadkaFat) || 0);
    const sig = `${food.id}|${food.name}|${grams}|${extraFat}`;
    if (sig === lastInspSig) return;
    lastInspSig = sig;

    const base = scaleNutrients(food.per100g, grams);
    const effective = extraFat > 0
      ? { ...base, fat: base.fat + extraFat, kcal: base.kcal + extraFat * 9 }
      : base;
    const pd = getProteinDensity(effective);
    inspDensityEl.hidden = false;
    inspDensityEl.innerHTML = `
      <span>Protein Density${extraFat > 0 ? ' (with Tadka)' : ''}</span>
      <span class="pd-tag pd-${pd.tier}">${escapeHtml(pd.label)} • ${escapeHtml(pd.shortLabel)}</span>
    `;
  };

  const scheduleInspectorEnhancements = () => {
    if (inspRafPending) return;
    inspRafPending = true;
    requestAnimationFrame(updateInspectorEnhancements);
  };

  const macroGridEl = document.getElementById('inspMacroGrid');
  if (macroGridEl) {
    const macroObs = new MutationObserver(scheduleInspectorEnhancements);
    macroObs.observe(macroGridEl, { childList: true });
  }

  const explorerSheet = document.getElementById('foodExplorerSheet');
  if (explorerSheet) {
    explorerSheet.addEventListener('click', scheduleInspectorEnhancements);
    explorerSheet.addEventListener('input', scheduleInspectorEnhancements);
    explorerSheet.addEventListener('change', scheduleInspectorEnhancements);
  }

  function getTargetsNow() {
    return getProfileTargets ? getProfileTargets() : readFallbackTargets();
  }

  function getDay(dateKey) {
    return logs[dateKey] || emptyDay();
  }

  function ensureDay(dateKey) {
    if (!logs[dateKey]) logs[dateKey] = emptyDay();
    return logs[dateKey];
  }

  function cleanupDay(dateKey) {
    const d = logs[dateKey];
    if (d && !d.workouts.length && !d.foods.length) {
      delete logs[dateKey];
    }
  }

  function computeStreak() {
    let streak = 0;
    let cursor = todayKey;
    const todayData = getDay(todayKey);
    if (!todayData.workouts.length && !todayData.foods.length) {
      cursor = shiftDateKey(todayKey, -1);
    }
    while (true) {
      const d = getDay(cursor);
      if (d.workouts.length || d.foods.length) {
        streak += 1;
        cursor = shiftDateKey(cursor, -1);
      } else {
        break;
      }
    }
    return streak;
  }

  function syncMealSlotSelects(slot) {
    activeMealSlot = slot;
    document.querySelectorAll('.meal-slot-select').forEach((sel) => {
      if (sel.id !== 'weightMetricSelect') sel.value = activeMealSlot;
    });
  }

  document.querySelectorAll('.meal-slot-select').forEach((sel) => {
    if (sel.id === 'weightMetricSelect') return;
    sel.addEventListener('change', () => syncMealSlotSelects(sel.value));
  });

  // ==================== TOAST NOTIFICATION ====================
  const toastEl = document.createElement('div');
  toastEl.className = 'akhada-toast';
  toastEl.setAttribute('role', 'status');
  toastEl.setAttribute('aria-live', 'polite');
  document.body.appendChild(toastEl);

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2500);
  }

  // ==================== BIFURCATED DAY SUMMARY MODAL ====================
  const modalBackdrop = document.createElement('div');
  modalBackdrop.className = 'summary-backdrop';
  modalBackdrop.id = 'daySummaryBackdrop';
  modalBackdrop.innerHTML = `
    <div class="summary-modal" role="dialog" aria-modal="true" aria-labelledby="sumDateHeading">
      <div class="summary-modal-head">
        <div class="sum-date-nav">
          <button type="button" class="step-btn" id="sumPrevDayBtn" aria-label="Previous Day">‹</button>
          <div>
            <span class="angle-badge" id="sumStatusBadge">Logged Day</span>
            <h3 id="sumDateHeading">Today</h3>
          </div>
          <button type="button" class="step-btn" id="sumNextDayBtn" aria-label="Next Day">›</button>
        </div>
        <button type="button" class="sb-close-btn" id="sumCloseBtn" aria-label="Close Day Summary">✕</button>
      </div>

      <div class="summary-bifurcated" id="sumBifurcatedBody">
        <div class="sum-pane sum-pane-vyayam">
          <div class="sum-pane-head">
            <div>
              <span class="sum-pane-kicker">Vyayam • Training</span>
              <h4>Workout Summary</h4>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="sumLogWorkoutBtn">+ Log Here</button>
          </div>
          <div class="log-kpi-strip" id="sumVyKpis" style="margin-bottom:14px;"></div>
          <div id="sumVyList" class="log-entries-list"></div>
        </div>

        <div class="sum-pane sum-pane-ahar">
          <div class="sum-pane-head">
            <div>
              <span class="sum-pane-kicker">Ahar • Nourishment</span>
              <h4>Food &amp; Macro Summary</h4>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="sumLogFoodBtn">+ Log Here</button>
          </div>
          <div class="ahar-progress-panel" id="sumAhProgress"></div>
          <div class="macro-grid" id="sumAhMacros" style="margin-bottom:14px;"></div>
          <div id="sumAhList" class="log-entries-list"></div>
          <details class="sum-micro-details">
            <summary>View Full Day Micronutrients (12 Vitamins &amp; Minerals)</summary>
            <div class="micro-grid" id="sumAhMicros" style="margin-top:12px;"></div>
          </details>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modalBackdrop);

  // ==================== HISTORY LOOKUP & PROGRESSION CHECK ====================
  function findLastWorkoutLog(rawName) {
    const clean = String(rawName || '').replace(/\(.+?\)/g, '').trim().toLowerCase();
    if (clean.length < 2) return null;
    const sortedDates = Object.keys(logs).sort().reverse();
    for (const dKey of sortedDates) {
      const list = logs[dKey]?.workouts || [];
      const found = list.find((w) => String(w.exerciseName || '').trim().toLowerCase() === clean);
      if (found) return { ...found, dateKey: dKey };
    }
    return null;
  }

  function didBeatPrevious(prev, { sets, reps, unit, weightKg, durationMin, distanceKm }) {
    if (!prev) return false;
    if (isDurationWorkout(prev) && unit === 'min') {
      const prevMin = Number(prev.durationMin) || Number(prev.reps) || 0;
      const prevDist = Number(prev.distanceKm) || 0;
      return (Number(durationMin) || reps) > prevMin || (Number(distanceKm) || 0) > prevDist;
    }
    if ((prev.unit || 'reps') !== unit) return false;
    const prevVol = (Number(prev.sets) || 1) * (Number(prev.reps) || 1);
    const nextVol = sets * reps;
    if (unit === 'reps' && (weightKg > 0 || prev.weightKg > 0)) {
      if (weightKg > (Number(prev.weightKg) || 0)) return true;
      if (weightKg === (Number(prev.weightKg) || 0) && nextVol > prevVol) return true;
      return false;
    }
    return nextVol > prevVol;
  }

  // ==================== DATA MUTATIONS ====================
  function addWorkoutLogEntry({
    dateKey = selectedDate,
    exerciseName,
    akhadaName = '',
    metricMode = 'strength',
    setType = 'Working',
    sets = 1,
    reps = 1,
    unit = 'reps',
    weightKg = 0,
    durationMin = 0,
    distanceKm = 0,
    intensity = '',
    caloriesBurned = 0,
    source = 'manual',
    notes = '',
    silent = false
  }) {
    const isDur = metricMode === 'duration' || unit === 'min';
    const cleanDur = isDur ? Math.max(1, Number(durationMin || reps) || 1) : 0;
    const cleanDist = isDur ? Math.max(0, Number(distanceKm) || 0) : 0;
    const cleanBurn = isDur ? Math.max(0, Math.round(Number(caloriesBurned) || 0)) : 0;
    const cleanSets = isDur ? 1 : Math.max(1, Number(sets) || 1);
    const cleanReps = isDur ? cleanDur : Math.max(1, Number(reps) || 1);
    const cleanUnit = isDur ? 'min' : unit;
    const cleanKg = isDur ? 0 : Math.max(0, Number(weightKg) || 0);
    const cleanSetType = isDur ? '' : (SET_TYPES.includes(setType) ? setType : 'Working');
    const est1rm = !isDur && cleanUnit === 'reps' && cleanKg > 0
      ? computeEpley1RM(cleanKg, cleanReps)
      : 0;

    const prev = findLastWorkoutLog(exerciseName);
    const progressed = didBeatPrevious(prev, {
      sets: cleanSets,
      reps: cleanReps,
      unit: cleanUnit,
      weightKg: cleanKg,
      durationMin: cleanDur,
      distanceKm: cleanDist
    });

    const day = ensureDay(dateKey);
    day.workouts.unshift({
      id: `wk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      exerciseName,
      akhadaName,
      metricMode: isDur ? 'duration' : 'strength',
      setType: cleanSetType,
      sets: cleanSets,
      reps: cleanReps,
      unit: cleanUnit,
      weightKg: cleanKg,
      est1rm,
      durationMin: cleanDur,
      distanceKm: cleanDist,
      intensity: isDur ? intensity || 'Moderate' : '',
      caloriesBurned: cleanBurn,
      source,
      progressed,
      notes: (notes || '').trim(),
      time: formatTimeNow()
    });
    writeLogs(logs);
    syncAllViews();
    onDataChange?.();
    if (!silent) {
      const desc = isDur
        ? `${cleanDur} min${cleanDist ? ` • ${cleanDist} km` : ''}`
        : `${cleanSets} × ${cleanReps} ${cleanUnit}${cleanKg ? ` @ ${cleanKg} kg` : ''}`;
      showToast(`✓ Logged ${exerciseName} (${desc})${progressed ? ' • ↑ Progress' : ''}`);
    }
  }

  function logRoutineBatch(routine, dateKey = selectedDate) {
    if (!routine?.items?.length) return;
    const day = ensureDay(dateKey);
    const nowTime = formatTimeNow();
    [...routine.items].reverse().forEach((item) => {
      const isDur = item.mode === 'time';
      const cleanSets = isDur ? 1 : Math.max(1, Number(item.sets) || 1);
      const cleanReps = Math.max(1, Number(item.reps) || 1);
      const unit = item.mode === 'hold' ? 'sec' : isDur ? 'min' : 'reps';
      const cleanKg = isDur ? 0 : Math.max(0, Number(item.weightKg) || 0);
      const est1rm = !isDur && unit === 'reps' && cleanKg > 0 ? computeEpley1RM(cleanKg, cleanReps) : 0;
      const prev = findLastWorkoutLog(item.englishName);
      const progressed = didBeatPrevious(prev, {
        sets: cleanSets,
        reps: cleanReps,
        unit,
        weightKg: cleanKg,
        durationMin: isDur ? cleanReps : 0
      });

      day.workouts.unshift({
        id: `wk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        exerciseName: item.englishName,
        akhadaName: item.akhadaName || '',
        metricMode: isDur ? 'duration' : 'strength',
        setType: isDur ? '' : 'Working',
        sets: cleanSets,
        reps: cleanReps,
        unit,
        weightKg: cleanKg,
        est1rm,
        durationMin: isDur ? cleanReps : 0,
        distanceKm: 0,
        intensity: isDur ? 'Moderate' : '',
        caloriesBurned: 0,
        source: 'routine',
        progressed,
        notes: `Routine: ${routine.name}`,
        time: nowTime
      });
    });
    writeLogs(logs);
    syncAllViews();
    onDataChange?.();
    showToast(`✓ Logged full workout "${routine.name}" (${routine.items.length} exercises)`);
  }

  function addFoodLogEntry({ dateKey = selectedDate, mealSlot, name, grams, label, nutrients, silent = false }) {
    const day = ensureDay(dateKey);
    day.foods.unshift({
      id: `fd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      mealSlot: mealSlot || 'Lunch',
      name,
      grams: Math.round(grams),
      label: label || `${Math.round(grams)}g`,
      nutrients,
      time: formatTimeNow()
    });
    writeLogs(logs);
    syncAllViews();
    onDataChange?.();
    if (!silent) {
      showToast(`✓ Logged ${name} (${Math.round(nutrients.kcal)} kcal) to ${mealSlot}`);
    }
  }

  function addFoodBatch(items, targetSlot, dateKey = selectedDate, toastTitle = 'Meal') {
    if (!items?.length) return;
    const day = ensureDay(dateKey);
    const nowTime = formatTimeNow();
    [...items].reverse().forEach((item) => {
      day.foods.unshift({
        id: `fd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        mealSlot: targetSlot || item.mealSlot || 'Lunch',
        name: item.name,
        grams: Math.round(item.grams || 100),
        label: item.label || `${Math.round(item.grams || 100)}g`,
        nutrients: { ...(item.nutrients || {}) },
        time: nowTime
      });
    });
    writeLogs(logs);
    syncAllViews();
    onDataChange?.();
    const totals = sumLoggedFoods(items);
    showToast(`✓ Logged ${toastTitle} (${items.length} items • ${Math.round(totals.kcal)} kcal)`);
  }

  function saveMealSlotAsThali(name, slot, items) {
    if (!items?.length) return;
    const totals = sumLoggedFoods(items);
    const thali = {
      id: `thali-${Date.now()}`,
      name: String(name || `Regular ${slot}`).trim().slice(0, 54),
      mealSlot: slot,
      totalKcal: Math.round(totals.kcal),
      totalProtein: Number(totals.protein.toFixed(1)),
      items: items.map((f) => ({
        name: f.name,
        grams: f.grams,
        label: f.label,
        nutrients: { ...(f.nutrients || {}) }
      }))
    };
    savedThalis.unshift(thali);
    writeSavedThalis(savedThalis);
    syncAllViews();
    showToast(`✓ Saved Custom Meal "${thali.name}" for 1-tap logging`);
  }

  function renameSavedThali(id, nextName) {
    const clean = String(nextName || '').trim().slice(0, 54);
    if (clean.length < 2) return false;
    const target = savedThalis.find((t) => t.id === id);
    if (!target) return false;
    target.name = clean;
    writeSavedThalis(savedThalis);
    syncAllViews();
    showToast(`✓ Renamed meal to "${clean}"`);
    return true;
  }

  function renameLoggedFood(dateKey, foodId, nextName) {
    const clean = String(nextName || '').trim().slice(0, 64);
    if (clean.length < 2) return false;
    const day = logs[dateKey];
    const target = day?.foods?.find((f) => f.id === foodId);
    if (!target) return false;
    target.name = clean;
    writeLogs(logs);
    syncAllViews();
    onDataChange?.();
    showToast(`✓ Renamed to "${clean}"`);
    return true;
  }

  function deleteSavedThali(id) {
    savedThalis = savedThalis.filter((t) => t.id !== id);
    writeSavedThalis(savedThalis);
    syncAllViews();
  }

  function deleteWorkout(dateKey, id) {
    const day = logs[dateKey];
    if (!day) return;
    day.workouts = day.workouts.filter((w) => w.id !== id);
    cleanupDay(dateKey);
    writeLogs(logs);
    syncAllViews();
    onDataChange?.();
  }

  function deleteFood(dateKey, id) {
    const day = logs[dateKey];
    if (!day) return;
    day.foods = day.foods.filter((f) => f.id !== id);
    cleanupDay(dateKey);
    writeLogs(logs);
    syncAllViews();
    onDataChange?.();
  }

  // ==================== SHARED RENDER HELPERS ====================
  function renderMacroGridHtml(nu) {
    const tiles = [
      { label: 'Calories', val: `${Math.round(nu.kcal)} kcal`, hl: true },
      { label: 'Protein', val: `${nu.protein.toFixed(1)} g` },
      { label: 'Carbs', val: `${nu.carbs.toFixed(1)} g` },
      { label: 'Fats', val: `${nu.fat.toFixed(1)} g` },
      { label: 'Fiber', val: `${nu.fiber.toFixed(1)} g` }
    ];
    return tiles
      .map(
        (t) => `
        <div class="macro-tile ${t.hl ? 'highlight' : ''}">
          <span>${t.label}</span>
          <strong>${t.val}</strong>
        </div>`
      )
      .join('');
  }

  function renderProgressBarsHtml(nu) {
    const targets = getTargetsNow();
    const calPct = Math.min(100, Math.round((nu.kcal / targets.calories) * 100));
    const proPct = Math.min(100, Math.round((nu.protein / targets.protein) * 100));
    return `
      <div class="prog-bar-item">
        <div class="prog-bar-head">
          <span>Calories</span>
          <strong>${Math.round(nu.kcal)} / ${targets.calories} kcal (${calPct}%)</strong>
        </div>
        <div class="prog-bar-track"><i style="width:${calPct}%"></i></div>
      </div>
      <div class="prog-bar-item">
        <div class="prog-bar-head">
          <span>Protein Goal</span>
          <strong>${nu.protein.toFixed(1)} / ${targets.protein} g (${proPct}%)</strong>
        </div>
        <div class="prog-bar-track"><i class="pro-fill" style="width:${proPct}%"></i></div>
      </div>
    `;
  }

  function renderWorkoutKpisHtml(workouts) {
    const s = sumWorkouts(workouts);
    const timeLabel = s.activeMin
      ? `${s.activeMin}m${s.distanceKm ? ` • ${s.distanceKm}km` : ''}`
      : s.holdSec
        ? `${s.holdSec}s`
        : '0m';

    const volLabel = s.volumeKg
      ? `${s.volumeKg} kg`
      : s.reps
        ? `${s.reps} reps`
        : s.activeMin
          ? 'Cardio / Sport'
          : 'Bodyweight';

    return `
      <div class="log-kpi"><span>Sessions</span><strong>${s.count}</strong></div>
      <div class="log-kpi"><span>Strength Sets</span><strong>${s.sets}</strong></div>
      <div class="log-kpi"><span>Active Time</span><strong>${timeLabel}</strong></div>
      <div class="log-kpi"><span>Volume / Load</span><strong>${volLabel}</strong></div>
    `;
  }

  function renderWorkoutEntries(container, dateKey, workouts) {
    if (!container) return;
    container.innerHTML = '';
    if (!workouts.length) {
      container.innerHTML = `<div class="log-empty-state">No workouts logged for ${dateKey === todayKey ? 'today' : formatReadableDate(dateKey)} yet. Start a saved workout above or tap <strong>+ Log Set</strong>.</div>`;
      return;
    }
    workouts.forEach((w) => {
      const row = document.createElement('div');
      row.className = 'log-entry-row';
      const kind = classifyWorkoutKind(w);
      const isDur = isDurationWorkout(w);

      let srcTag = '<span class="log-tag">Strength</span>';
      if (w.source === 'camera') srcTag = '<span class="log-tag tag-ai">AI Camera</span>';
      else if (w.source === 'routine') srcTag = '<span class="log-tag tag-food">Routine</span>';
      else if (kind === 'akhada') srcTag = '<span class="log-tag tag-akhada">Akhada</span>';
      else if (kind === 'sport') srcTag = '<span class="log-tag tag-sport">Duration / Sport</span>';

      let setTypeTag = '';
      if (!isDur && w.setType === 'Failure') setTypeTag = '<span class="log-tag tag-failure">Failure</span>';
      else if (!isDur && w.setType === 'Warmup') setTypeTag = '<span class="log-tag tag-warmup">Warmup</span>';
      else if (!isDur && w.setType === 'Drop') setTypeTag = '<span class="log-tag tag-drop">Drop Set</span>';

      const prTag = w.progressed ? '<span class="log-tag tag-pr">↑ Progress</span>' : '';

      const est1rmVal = !isDur && w.unit === 'reps' && Number(w.weightKg) > 0
        ? (Number(w.est1rm) || computeEpley1RM(w.weightKg, w.reps))
        : 0;
      const e1rmTag = est1rmVal > 0 ? `<span class="log-tag tag-e1rm">e1RM ${est1rmVal} kg</span>` : '';

      let metricHtml = '';
      if (isDur) {
        const mins = Number(w.durationMin) || Number(w.reps) || 1;
        const parts = [`<strong>${mins} min</strong>`];
        if (Number(w.distanceKm) > 0) parts.push(`${w.distanceKm} km`);
        if (w.intensity) parts.push(escapeHtml(w.intensity));
        if (Number(w.caloriesBurned) > 0) parts.push(`${w.caloriesBurned} kcal`);
        metricHtml = parts.join(' • ');
      } else {
        const volText = w.weightKg > 0 ? ` • ${w.weightKg} kg` : '';
        metricHtml = `<strong>${w.sets} sets × ${w.reps} ${escapeHtml(w.unit)}</strong>${volText}`;
      }

      row.innerHTML = `
        <div class="log-entry-main">
          <div class="log-entry-top">
            <strong>${escapeHtml(w.exerciseName)}</strong>
            ${srcTag}
            ${setTypeTag}
            ${e1rmTag}
            ${prTag}
          </div>
          <div class="log-entry-meta">
            ${w.akhadaName ? `<span class="log-akhada-chip">${escapeHtml(w.akhadaName)}</span> • ` : ''}
            ${metricHtml} • ${escapeHtml(w.time)}
          </div>
          ${w.notes ? `<div class="log-entry-note">${escapeHtml(w.notes)}</div>` : ''}
        </div>
        <button type="button" class="log-del-btn" aria-label="Delete workout">✕</button>
      `;
      row.querySelector('.log-del-btn').addEventListener('click', () => deleteWorkout(dateKey, w.id));
      container.appendChild(row);
    });
  }

  function renderQuickThaliBar(dateKey, currentFoods) {
    if (!thaliBarEl) return;
    const prevKey = shiftDateKey(dateKey, -1);
    const prevFoods = getDay(prevKey).foods || [];

    const filledSlots = new Set(currentFoods.map((f) => f.mealSlot || 'Lunch'));
    const copyableFromYesterday = prevFoods.filter((f) => !filledSlots.has(f.mealSlot || 'Lunch'));

    thaliBarEl.hidden = false;
    thaliBarEl.innerHTML = `
      <div class="ah-thali-head">
        <span>Custom Meals &amp; Regular Thalis <small style="text-transform:none;font-weight:600;opacity:0.8;">(Click a name to rename)</small></span>
        <button type="button" class="ah-new-thali-btn" id="ahNewThaliBtn">+ New Custom Meal</button>
      </div>
      <div class="ah-thali-chips" id="ahThaliChipsHost"></div>
    `;

    thaliBarEl.querySelector('#ahNewThaliBtn').addEventListener('click', () => {
      openCustomMealComposer(activeMealSlot);
    });

    const host = thaliBarEl.querySelector('#ahThaliChipsHost');

    if (copyableFromYesterday.length) {
      const yTot = sumLoggedFoods(copyableFromYesterday);
      const repBtn = document.createElement('button');
      repBtn.type = 'button';
      repBtn.className = 'ah-repeat-btn';
      repBtn.textContent = currentFoods.length
        ? `↺ Fill Empty Slots from Yesterday (${copyableFromYesterday.length})`
        : `↺ Repeat Yesterday (${copyableFromYesterday.length} items • ${Math.round(yTot.kcal)} kcal)`;
      repBtn.addEventListener('click', () => {
        addFoodBatch(copyableFromYesterday, null, dateKey, "Yesterday's Meals");
      });
      host.appendChild(repBtn);
    }

    if (!savedThalis.length && !copyableFromYesterday.length) {
      const hint = document.createElement('span');
      hint.className = 'muted';
      hint.style.fontSize = '0.75rem';
      hint.textContent = 'Save any meal slot below or click "+ New Custom Meal" for 1-tap daily logging.';
      host.appendChild(hint);
      return;
    }

    for (const thali of savedThalis) {
      const pill = document.createElement('div');
      pill.className = 'ah-thali-chip';
      pill.innerHTML = `
        <span class="ah-thali-name editable-name" title="Click name to rename">${escapeHtml(thali.name)}</span>
        <small class="ah-thali-meta">${thali.totalKcal} kcal · ${thali.totalProtein}g P</small>
        <button type="button" class="ah-thali-add-btn" title="Log into ${escapeHtml(thali.mealSlot)}">+ Log</button>
        <button type="button" class="ah-thali-del-btn" aria-label="Remove saved meal">✕</button>
      `;

      const nameEl = pill.querySelector('.ah-thali-name');
      nameEl.addEventListener('click', (e) => {
        e.stopPropagation();
        startInlineRename(nameEl, thali.name, (nextName) => renameSavedThali(thali.id, nextName));
      });

      pill.querySelector('.ah-thali-add-btn').addEventListener('click', () => {
        addFoodBatch(thali.items, thali.mealSlot, dateKey, thali.name);
      });
      pill.querySelector('.ah-thali-del-btn').addEventListener('click', () => {
        deleteSavedThali(thali.id);
      });
      host.appendChild(pill);
    }
  }

  function renderMealSlotsBoard(container, dateKey, foods) {
    if (!container) return;
    container.innerHTML = '';

    renderQuickThaliBar(dateKey, foods);

    const grouped = new Map();
    MEAL_SLOTS.forEach((slot) => grouped.set(slot, []));
    foods.forEach((f) => {
      const slot = grouped.has(f.mealSlot) ? f.mealSlot : 'Lunch';
      grouped.get(slot).push(f);
    });

    const prevKey = shiftDateKey(dateKey, -1);
    const prevGrouped = new Map();
    MEAL_SLOTS.forEach((slot) => prevGrouped.set(slot, []));
    (getDay(prevKey).foods || []).forEach((f) => {
      const slot = prevGrouped.has(f.mealSlot) ? f.mealSlot : 'Lunch';
      prevGrouped.get(slot).push(f);
    });

    for (const [slot, items] of grouped.entries()) {
      const totals = sumLoggedFoods(items);
      const card = document.createElement('div');
      card.className = 'meal-slot-card';
      card.innerHTML = `
        <div class="meal-slot-card-head">
          <div>
            <strong>${slot}</strong>
            <small>${items.length ? `${Math.round(totals.kcal)} kcal • P ${totals.protein.toFixed(1)}g` : 'Not logged yet'}</small>
          </div>
          <div class="meal-slot-actions">
            ${items.length ? '<button type="button" class="meal-save-thali-btn" title="Save this slot as a Custom Meal">Save Meal</button>' : ''}
            <button type="button" class="meal-slot-add-btn" aria-label="Log food to ${slot}" title="Log food to ${slot}">+</button>
          </div>
        </div>
      `;

      card.querySelector('.meal-slot-add-btn').addEventListener('click', () => {
        syncMealSlotSelects(slot);
        openSheet?.('foodExplorerSheet');
      });

      const saveBtn = card.querySelector('.meal-save-thali-btn');
      if (saveBtn) {
        saveBtn.addEventListener('click', () => {
          const existingInline = card.querySelector('.thali-save-inline');
          if (existingInline) {
            existingInline.remove();
            return;
          }
          const inlineForm = document.createElement('form');
          inlineForm.className = 'thali-save-inline';
          inlineForm.innerHTML = `
            <input type="text" maxlength="54" value="Regular ${escapeHtml(slot)}" aria-label="Custom meal name" />
            <button type="submit" class="vy-dp-apply-btn">Save</button>
          `;
          inlineForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const val = inlineForm.querySelector('input').value.trim();
            saveMealSlotAsThali(val || `Regular ${slot}`, slot, items);
          });
          card.querySelector('.meal-slot-card-head').insertAdjacentElement('afterend', inlineForm);
          inlineForm.querySelector('input').select();
        });
      }

      if (!items.length) {
        const prevItems = prevGrouped.get(slot) || [];
        if (prevItems.length) {
          const prevTot = sumLoggedFoods(prevItems);
          const repSlotBtn = document.createElement('button');
          repSlotBtn.type = 'button';
          repSlotBtn.className = 'slot-repeat-btn';
          repSlotBtn.textContent = `↺ Repeat yesterday's ${slot} (${prevItems.length} items • ${Math.round(prevTot.kcal)} kcal)`;
          repSlotBtn.addEventListener('click', () => {
            addFoodBatch(prevItems, slot, dateKey, `Yesterday's ${slot}`);
          });
          card.appendChild(repSlotBtn);
        } else {
          const empty = document.createElement('div');
          empty.className = 'meal-slot-empty';
          empty.textContent = 'Tap + to log food';
          card.appendChild(empty);
        }
      } else {
        items.forEach((f) => {
          const nu = f.nutrients || {};
          const row = document.createElement('div');
          row.className = 'log-entry-row';
          row.innerHTML = `
            <div class="log-entry-main">
              <div class="log-entry-top">
                <strong class="editable-name" title="Click name to rename">${escapeHtml(f.name)}</strong>
                <span class="log-tag tag-food">${Math.round(nu.kcal || 0)} kcal</span>
                ${renderProteinDensityBadge(nu, false)}
              </div>
              <div class="log-entry-meta">
                ${escapeHtml(f.label)} • P: ${(nu.protein || 0).toFixed(1)}g • C: ${(nu.carbs || 0).toFixed(1)}g • F: ${(nu.fat || 0).toFixed(1)}g
              </div>
            </div>
            <button type="button" class="log-del-btn" aria-label="Delete food">✕</button>
          `;
          const nameEl = row.querySelector('.editable-name');
          nameEl.addEventListener('click', (e) => {
            e.stopPropagation();
            startInlineRename(nameEl, f.name, (nextName) => renameLoggedFood(dateKey, f.id, nextName));
          });
          row.querySelector('.log-del-btn').addEventListener('click', () => deleteFood(dateKey, f.id));
          card.appendChild(row);
        });
      }

      container.appendChild(card);
    }
  }

  function renderFoodEntriesList(container, dateKey, foods) {
    if (!container) return;
    container.innerHTML = '';
    if (!foods.length) {
      container.innerHTML = `<div class="log-empty-state">No foods logged for ${dateKey === todayKey ? 'today' : formatReadableDate(dateKey)} yet.</div>`;
      return;
    }

    const grouped = new Map();
    MEAL_SLOTS.forEach((slot) => grouped.set(slot, []));
    foods.forEach((f) => {
      const slot = grouped.has(f.mealSlot) ? f.mealSlot : 'Lunch';
      grouped.get(slot).push(f);
    });

    for (const [slot, items] of grouped.entries()) {
      if (!items.length) continue;
      const slotTotals = sumLoggedFoods(items);
      const groupWrap = document.createElement('div');
      groupWrap.className = 'meal-slot-group';
      groupWrap.innerHTML = `
        <div class="meal-slot-head">
          <span>${slot}</span>
          <small>${Math.round(slotTotals.kcal)} kcal • P ${slotTotals.protein.toFixed(1)}g</small>
        </div>
      `;

      items.forEach((f) => {
        const nu = f.nutrients || {};
        const row = document.createElement('div');
        row.className = 'log-entry-row';
        row.innerHTML = `
          <div class="log-entry-main">
            <div class="log-entry-top">
              <strong class="editable-name" title="Click name to rename">${escapeHtml(f.name)}</strong>
              <span class="log-tag tag-food">${Math.round(nu.kcal || 0)} kcal</span>
              ${renderProteinDensityBadge(nu, false)}
            </div>
            <div class="log-entry-meta">
              ${escapeHtml(f.label)} • P: ${(nu.protein || 0).toFixed(1)}g • C: ${(nu.carbs || 0).toFixed(1)}g • F: ${(nu.fat || 0).toFixed(1)}g • ${escapeHtml(f.time)}
            </div>
          </div>
          <button type="button" class="log-del-btn" aria-label="Delete food">✕</button>
        `;
        const nameEl = row.querySelector('.editable-name');
        nameEl.addEventListener('click', (e) => {
          e.stopPropagation();
          startInlineRename(nameEl, f.name, (nextName) => renameLoggedFood(dateKey, f.id, nextName));
        });
        row.querySelector('.log-del-btn').addEventListener('click', () => deleteFood(dateKey, f.id));
        groupWrap.appendChild(row);
      });

      container.appendChild(groupWrap);
    }
  }

  function syncWaterBars() {
    const info = getWaterForDate ? getWaterForDate(selectedDate) : { ml: 0, targetMl: 3000 };
    const pct = Math.min(100, Math.round((info.ml / info.targetMl) * 100));
    const txt = `${info.ml} / ${info.targetMl} ml`;

    if (els.vyWaterText) els.vyWaterText.textContent = txt;
    if (els.vyWaterFill) els.vyWaterFill.style.width = `${pct}%`;
    if (els.ahWaterText) els.ahWaterText.textContent = txt;
    if (els.ahWaterFill) els.ahWaterFill.style.width = `${pct}%`;
  }

  document.querySelectorAll('[data-quick-water]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ml = Number(btn.dataset.quickWater) || 250;
      onQuickWater?.(ml, selectedDate);
      syncWaterBars();
      showToast(`💧 +${ml} ml Jal logged`);
    });
  });

  // ==================== 7-DAY WEEK STRIP ====================
  function renderWeekStrip() {
    if (!els.weekStrip) return;
    const anchor = parseDateKey(weekAnchorKey);
    const sunday = new Date(anchor);
    sunday.setDate(anchor.getDate() - anchor.getDay());
    const todayDate = parseDateKey(todayKey);

    els.weekStrip.innerHTML = '';
    for (let i = 0; i < 7; i++) {
      const d = new Date(sunday);
      d.setDate(sunday.getDate() + i);
      const key = toDateKey(d);
      const entry = getDay(key);
      const hasVy = entry.workouts.length > 0;
      const hasAh = entry.foods.length > 0;
      const isFuture = d > todayDate;

      const classes = ['week-day-pill'];
      if (key === todayKey) classes.push('is-today');
      if (key === selectedDate) classes.push('is-selected');
      if (hasVy && hasAh) classes.push('state-both');
      else if (hasVy) classes.push('state-vyayam');
      else if (hasAh) classes.push('state-ahar');
      else if (!isFuture) classes.push('state-unlogged');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = classes.join(' ');
      btn.title = `${formatReadableDate(key)} — tap to view, tap again for bifurcated summary`;
      btn.innerHTML = `
        <span class="wk-dow">${WEEKDAYS[d.getDay()]}</span>
        <span class="wk-num">${d.getDate()}</span>
        <span class="wk-dots">
          ${hasVy ? '<i class="dot-vy"></i>' : ''}
          ${hasAh ? '<i class="dot-ah"></i>' : ''}
        </span>
      `;

      btn.addEventListener('click', () => {
        if (selectedDate === key) {
          openDaySummary(key);
        } else {
          selectedDate = key;
          calFocusDate = key;
          calYear = d.getFullYear();
          calMonth = d.getMonth();
          onDateChange?.(selectedDate);
          syncAllViews();
        }
      });

      els.weekStrip.appendChild(btn);
    }
  }

  // ==================== HINDU PANCHANG & MONTHLY CALENDAR ====================
  function formatMiniTithi(p) {
    if (p.isPurnima) return 'Purnima';
    if (p.isAmavasya) return 'Amavasya';
    if (p.isEkadashi) return 'Ekadashi';
    const px = p.paksha === 'Shukla' ? 'Sh.' : 'Kr.';
    const shortName = p.tithiName.length > 7 ? `${p.tithiName.slice(0, 6)}.` : p.tithiName;
    return `${px} ${shortName}`;
  }

  function renderPanchangInspectorHtml(dateKey) {
    const p = getPanchangForDate(dateKey);
    const day = getDay(dateKey);
    const moonIcon = p.isPurnima ? '🌕 ' : p.isAmavasya ? '🌑 ' : p.isEkadashi ? '✦ ' : '';
    const ratingClass = p.rating === 'shubh' ? 'shubh' : p.rating === 'caution' ? 'caution' : '';
    const tagsHtml = p.tags.length
      ? `<div class="pi-tags-row">${p.tags.map((t) => `<span class="pi-tag">${escapeHtml(t)}</span>`).join('')}</div>`
      : '';

    return `
      <div class="pi-head">
        <div>
          <h4 class="pi-date-title">${dateKey === todayKey ? 'Today • ' : ''}${escapeHtml(formatReadableDate(dateKey))}</h4>
          <span class="pi-vara-sub">${escapeHtml(p.varaName)} • ${escapeHtml(p.paksha)} Paksha</span>
        </div>
        <span class="pi-rating-pill ${ratingClass}">${escapeHtml(p.ratingLabel)}</span>
      </div>

      ${tagsHtml}

      <div class="pi-meta-grid">
        <div class="pi-meta-box">
          <span>Tithi</span>
          <strong>${moonIcon}${escapeHtml(p.fullTithi)}</strong>
        </div>
        <div class="pi-meta-box">
          <span>Nakshatra</span>
          <strong>${escapeHtml(p.nakshatra)}</strong>
        </div>
        <div class="pi-meta-box">
          <span>Moon Phase</span>
          <strong>${p.illuminationPct}% Lit</strong>
        </div>
        <div class="pi-meta-box">
          <span>Your Logs</span>
          <strong>${day.workouts.length} Vy • ${day.foods.length} Ah</strong>
        </div>
      </div>

      <p class="pi-reason">${escapeHtml(p.ratingReason)}</p>

      <div class="pi-guide-box">
        <h4>Vyayam (Training Guidance)</h4>
        <p>${escapeHtml(p.vyayamTip)}</p>
      </div>

      <div class="pi-guide-box">
        <h4>Ahar (Food &amp; Fasting Guidance)</h4>
        <p>${escapeHtml(p.aharTip)}</p>
      </div>

      <div class="pi-actions">
        <button type="button" class="btn btn-primary btn-sm" data-pi-select="${dateKey}">Jump to Date</button>
        <button type="button" class="btn btn-ghost btn-sm" data-pi-summary="${dateKey}">Day Summary</button>
      </div>
    `;
  }

  function renderCalendar(hostEl, slideDir = '') {
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

    let loggedCount = 0;
    let shubhCount = 0;
    let purnimaDay = null;
    let amavasyaDay = null;
    const cellsHtml = [];

    // Ensure calFocusDate belongs to the displayed month or stays valid
    const focusPrefix = `${calYear}-${pad2(calMonth + 1)}-`;
    if (!calFocusDate || !calFocusDate.startsWith(focusPrefix)) {
      calFocusDate = todayKey.startsWith(focusPrefix) ? todayKey : `${focusPrefix}01`;
    }

    for (let i = 0; i < firstDay; i++) {
      cellsHtml.push('<span class="cal-spacer"></span>');
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${calYear}-${pad2(calMonth + 1)}-${pad2(d)}`;
      const entry = getDay(key);
      const hasVy = entry.workouts.length > 0;
      const hasAh = entry.foods.length > 0;
      const isLogged = hasVy || hasAh;
      const p = getPanchangForDate(key);

      if (isLogged) loggedCount += 1;
      if (p.rating === 'shubh') shubhCount += 1;
      if (p.isPurnima) purnimaDay = d;
      if (p.isAmavasya) amavasyaDay = d;

      const classes = ['cal-day', 'panchang-day'];
      if (key === todayKey) classes.push('is-today');
      if (key === calFocusDate) classes.push('is-selected');
      if (p.isPurnima) classes.push('is-purnima');
      else if (p.isAmavasya) classes.push('is-amavasya');
      else if (p.rating === 'shubh') classes.push('is-shubh');
      else if (p.rating === 'caution') classes.push('is-caution');

      const isMoonOrVrat = p.isPurnima || p.isAmavasya || p.isEkadashi || p.isPradosh;
      if (calFilter === 'shubh' && p.rating !== 'shubh') classes.push('is-dimmed');
      if (calFilter === 'caution' && p.rating !== 'caution') classes.push('is-dimmed');
      if (calFilter === 'moon' && !isMoonOrVrat) classes.push('is-dimmed');
      if (calFilter === 'logged' && !isLogged) classes.push('is-dimmed');

      const moonBadge = p.isPurnima
        ? '<span class="cal-moon-badge" title="Purnima (Full Moon)">🌕</span>'
        : p.isAmavasya
          ? '<span class="cal-moon-badge" title="Amavasya (New Moon)">🌑</span>'
          : p.isEkadashi
            ? '<span class="cal-moon-badge" title="Ekadashi">✦</span>'
            : '';

      const ratePip =
        p.rating === 'shubh'
          ? '<i class="cal-rate-pip shubh" title="Shubh (Auspicious)"></i>'
          : p.rating === 'caution'
            ? '<i class="cal-rate-pip caution" title="Caution / Rest"></i>'
            : '';

      const titleAttr = `${formatReadableDate(key)} • ${p.fullTithi} (${p.nakshatra}) • ${p.ratingLabel}`;

      cellsHtml.push(`
        <button type="button" class="${classes.join(' ')}" data-cal-date="${key}" title="${escapeHtml(titleAttr)}">
          <div class="cal-day-top">
            <span class="cal-num">${d}</span>
            ${moonBadge}
          </div>
          <span class="cal-tithi-mini">${escapeHtml(formatMiniTithi(p))}</span>
          <div class="cal-day-foot">
            <span class="cal-dots">
              ${hasVy ? '<i class="dot-vy"></i>' : ''}
              ${hasAh ? '<i class="dot-ah"></i>' : ''}
            </span>
            ${ratePip}
          </div>
        </button>
      `);
    }

    const streak = computeStreak();
    const shortMonth = MONTHS[calMonth].slice(0, 3);
    hostEl.innerHTML = `
      <div class="panchang-layout">
        <div class="panchang-cal-side">
          <div class="cal-header">
            <div>
              <h3>${MONTHS[calMonth]} ${calYear}</h3>
            </div>
            <div class="cal-nav-btns">
              <button type="button" class="step-btn" data-cal-prev aria-label="Previous Month">‹</button>
              <button type="button" class="btn btn-ghost btn-sm" data-cal-today>Today</button>
              <button type="button" class="step-btn" data-cal-next aria-label="Next Month">›</button>
            </div>
          </div>

          <div class="cal-stats-bar">
            <span><strong>${shubhCount}</strong> Shubh</span>
            <span>🌕 <strong>${purnimaDay ? `${shortMonth} ${purnimaDay}` : '—'}</strong></span>
            <span>🌑 <strong>${amavasyaDay ? `${shortMonth} ${amavasyaDay}` : '—'}</strong></span>
            <span><strong>${loggedCount}</strong> Logged</span>
            <span><strong>${streak}d</strong> Streak</span>
          </div>

          <div class="cal-filter-row">
            <button type="button" class="gram-chip ${calFilter === 'all' ? 'active' : ''}" data-cal-filter="all">All Days</button>
            <button type="button" class="gram-chip ${calFilter === 'shubh' ? 'active' : ''}" data-cal-filter="shubh">Shubh (Good)</button>
            <button type="button" class="gram-chip ${calFilter === 'caution' ? 'active' : ''}" data-cal-filter="caution">Caution / Rest</button>
            <button type="button" class="gram-chip ${calFilter === 'moon' ? 'active' : ''}" data-cal-filter="moon">Moon &amp; Vrat</button>
            <button type="button" class="gram-chip ${calFilter === 'logged' ? 'active' : ''}" data-cal-filter="logged">Logged</button>
          </div>

          <div class="cal-weekdays">${WEEKDAYS.map((w) => `<span>${w}</span>`).join('')}</div>
          <div class="cal-grid ${slideDir ? `cal-slide-${slideDir}` : ''}">${cellsHtml.join('')}</div>

          <div class="cal-legend">
            <span>🌕 Purnima</span>
            <span>🌑 Amavasya</span>
            <span>✦ Ekadashi</span>
            <span><i class="dot-shubh"></i> Shubh</span>
            <span><i class="dot-caution"></i> Caution / Rest</span>
            <span><i class="dot-vy"></i> Vyayam</span>
            <span><i class="dot-ah"></i> Ahar</span>
          </div>
        </div>

        <aside class="panchang-inspector" data-panchang-inspector>
          ${renderPanchangInspectorHtml(calFocusDate)}
        </aside>
      </div>
    `;

    const bindInspectorActions = () => {
      const insp = hostEl.querySelector('[data-panchang-inspector]');
      if (!insp) return;
      insp.querySelector('[data-pi-select]')?.addEventListener('click', (e) => {
        const dk = e.currentTarget.dataset.piSelect;
        selectedDate = dk;
        calFocusDate = dk;
        weekAnchorKey = dk;
        onDateChange?.(selectedDate);
        syncAllViews();
        closeSheet?.('calendarSheet');
      });
      insp.querySelector('[data-pi-summary]')?.addEventListener('click', (e) => {
        const dk = e.currentTarget.dataset.piSummary;
        selectedDate = dk;
        calFocusDate = dk;
        weekAnchorKey = dk;
        onDateChange?.(selectedDate);
        syncAllViews();
        closeSheet?.('calendarSheet');
        openDaySummary(dk);
      });
    };

    bindInspectorActions();

    hostEl.querySelector('[data-cal-prev]').addEventListener('click', () => {
      calMonth -= 1;
      if (calMonth < 0) {
        calMonth = 11;
        calYear -= 1;
      }
      renderAllCalendars('prev');
    });

    hostEl.querySelector('[data-cal-next]').addEventListener('click', () => {
      calMonth += 1;
      if (calMonth > 11) {
        calMonth = 0;
        calYear += 1;
      }
      renderAllCalendars('next');
    });

    hostEl.querySelector('[data-cal-today]').addEventListener('click', () => {
      const now = new Date();
      calYear = now.getFullYear();
      calMonth = now.getMonth();
      selectedDate = todayKey;
      calFocusDate = todayKey;
      weekAnchorKey = todayKey;
      onDateChange?.(selectedDate);
      syncAllViews();
    });

    hostEl.querySelectorAll('[data-cal-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        calFilter = btn.dataset.calFilter;
        renderAllCalendars();
      });
    });

    hostEl.querySelectorAll('[data-cal-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dk = btn.dataset.calDate;
        calFocusDate = dk;
        hostEl.querySelectorAll('[data-cal-date]').forEach((b) => {
          b.classList.toggle('is-selected', b.dataset.calDate === dk);
        });
        const insp = hostEl.querySelector('[data-panchang-inspector]');
        if (insp) {
          insp.innerHTML = renderPanchangInspectorHtml(dk);
          bindInspectorActions();
        }
      });
    });
  }

  function renderAllCalendars(slideDir = '') {
    document.querySelectorAll('[data-calendar-host]').forEach((host) => {
      renderCalendar(host, slideDir);
    });
  }

  // ==================== BIFURCATED DAY SUMMARY RENDERER ====================
  function renderDaySummaryModal() {
    if (!modalOpen) return;
    const day = getDay(modalDate);
    const hasVy = day.workouts.length > 0;
    const hasAh = day.foods.length > 0;
    const p = getPanchangForDate(modalDate);

    modalBackdrop.querySelector('#sumDateHeading').textContent =
      modalDate === todayKey ? `Today • ${formatReadableDate(modalDate)}` : formatReadableDate(modalDate);

    const badge = modalBackdrop.querySelector('#sumStatusBadge');
    const logState = hasVy && hasAh ? 'Vyayam + Ahar' : hasVy ? 'Vyayam Only' : hasAh ? 'Ahar Only' : 'Unlogged';
    badge.textContent = `${logState} • ${p.fullTithi} (${p.ratingLabel})`;

    modalBackdrop.querySelector('#sumVyKpis').innerHTML = renderWorkoutKpisHtml(day.workouts);
    renderWorkoutEntries(modalBackdrop.querySelector('#sumVyList'), modalDate, day.workouts);

    const foodTotals = sumLoggedFoods(day.foods);
    modalBackdrop.querySelector('#sumAhProgress').innerHTML = renderProgressBarsHtml(foodTotals);
    modalBackdrop.querySelector('#sumAhMacros').innerHTML = renderMacroGridHtml(foodTotals);
    renderFoodEntriesList(modalBackdrop.querySelector('#sumAhList'), modalDate, day.foods);

    modalBackdrop.querySelector('#sumAhMicros').innerHTML = MICRO_META.map((m) => {
      const val = foodTotals[m.key] || 0;
      const dv = DAILY_VALUES[m.key] || 100;
      const pct = Math.min(100, Math.round((val / dv) * 100));
      const disp = val >= 10 ? val.toFixed(0) : val.toFixed(1);
      return `
        <div class="micro-tile">
          <div class="micro-row">
            <span>${m.label}</span>
            <span>${disp}${m.unit} (${pct}%)</span>
          </div>
          <div class="micro-bar"><i style="width:${pct}%"></i></div>
        </div>
      `;
    }).join('');
  }

  function openDaySummary(dateKey) {
    modalDate = dateKey;
    modalOpen = true;
    renderDaySummaryModal();
    modalBackdrop.classList.add('open');
    document.body.classList.add('summary-open');
  }

  function closeDaySummary() {
    modalOpen = false;
    modalBackdrop.classList.remove('open');
    document.body.classList.remove('summary-open');
  }

  // ==================== HOME PANCHANG STRIP SYNC ====================
  function syncHomePanchangStrip() {
    if (!els.homePanchangPill) return;
    const p = getPanchangForDate(selectedDate);
    els.homePanchangPill.classList.toggle('is-shubh', p.rating === 'shubh');
    els.homePanchangPill.classList.toggle('is-caution', p.rating === 'caution');

    const icon = p.isPurnima ? ' 🌕' : p.isAmavasya ? ' 🌑' : p.isEkadashi ? ' ✦' : '';
    if (els.hpRatingTag) els.hpRatingTag.textContent = `Panchang • ${p.ratingLabel}${icon}`;
    if (els.hpTithiTitle) els.hpTithiTitle.textContent = `${p.fullTithi} • ${p.varaName}`;
    if (els.hpNakshatraSub) els.hpNakshatraSub.textContent = `${p.nakshatra} Nakshatra • ${p.illuminationPct}% Moon`;
  }

  // ==================== MASTER SYNC ====================
  function syncAllViews() {
    const day = getDay(selectedDate);
    const isToday = selectedDate === todayKey;
    const readable = formatReadableDate(selectedDate);
    const shortLbl = formatShortDate(selectedDate);
    const streak = computeStreak();

    if (els.todayDateSub) {
      els.todayDateSub.textContent = isToday ? `Today • ${shortLbl}` : readable;
    }
    if (els.jumpTodayBtn) {
      els.jumpTodayBtn.hidden = isToday;
    }

    syncHomePanchangStrip();

    if (els.vyStreakPill) els.vyStreakPill.textContent = `${streak}d Streak`;
    if (els.vyTodayKpis) els.vyTodayKpis.innerHTML = renderWorkoutKpisHtml(day.workouts);
    if (els.vyFeedDateLabel) els.vyFeedDateLabel.textContent = isToday ? 'Logged Today' : `Logged • ${shortLbl}`;
    if (els.vyQuickLogDateLabel) els.vyQuickLogDateLabel.textContent = isToday ? 'Logging for Today' : `Logging for ${shortLbl}`;
    renderWorkoutEntries(els.vyLogList, selectedDate, day.workouts);

    const foodTotals = sumLoggedFoods(day.foods);
    const targets = getTargetsNow();
    const remaining = Math.round(targets.calories - foodTotals.kcal);
    const dayPd = getProteinDensity(foodTotals);

    if (els.ahRemainingPill) {
      els.ahRemainingPill.textContent =
        remaining >= 0 ? `${remaining} kcal left` : `${Math.abs(remaining)} kcal over`;
    }
    if (els.ahProgressPanel) els.ahProgressPanel.innerHTML = renderProgressBarsHtml(foodTotals);
    if (els.ahMacroPills) {
      els.ahMacroPills.innerHTML = `
        <span class="macro-mini-pill">Carbs <strong>${foodTotals.carbs.toFixed(1)}g</strong></span>
        <span class="macro-mini-pill">Fats <strong>${foodTotals.fat.toFixed(1)}g</strong></span>
        <span class="macro-mini-pill">Fiber <strong>${foodTotals.fiber.toFixed(1)}g</strong></span>
        <span class="macro-mini-pill">Sugar <strong>${foodTotals.sugar.toFixed(1)}g</strong></span>
        ${foodTotals.kcal > 0 ? `<span class="macro-mini-pill">Density <strong>${dayPd.per100Kcal.toFixed(1)}g P/100kcal</strong></span>` : ''}
      `;
    }
    if (els.ahFeedDateLabel) els.ahFeedDateLabel.textContent = isToday ? "Today's Meals" : `Meals • ${shortLbl}`;
    renderMealSlotsBoard(els.ahMealSlotsList, selectedDate, day.foods);

    syncWaterBars();
    renderWeekStrip();
    renderAllCalendars();
    if (modalOpen) renderDaySummaryModal();
  }

  // ==================== EVENT BINDINGS ====================
  els.prevWeekBtn?.addEventListener('click', () => {
    weekAnchorKey = shiftDateKey(weekAnchorKey, -7);
    renderWeekStrip();
  });

  els.nextWeekBtn?.addEventListener('click', () => {
    weekAnchorKey = shiftDateKey(weekAnchorKey, 7);
    renderWeekStrip();
  });

  els.jumpTodayBtn?.addEventListener('click', () => {
    selectedDate = todayKey;
    calFocusDate = todayKey;
    weekAnchorKey = todayKey;
    const now = new Date();
    calYear = now.getFullYear();
    calMonth = now.getMonth();
    onDateChange?.(selectedDate);
    syncAllViews();
  });

  els.openDaySummaryBtn?.addEventListener('click', () => openDaySummary(selectedDate));

  function updateBiomechanicsDrawer(rawName) {
    if (!bioDrawerEl) return;
    const muscle = matchPrimaryMuscleForExercise(rawName);
    if (!muscle) {
      bioDrawerEl.hidden = true;
      bioDrawerEl.open = false;
      return;
    }
    bioDrawerEl.hidden = false;
    bioDrawerEl.innerHTML = `
      <summary>
        <span>Biomechanics • ${escapeHtml(muscle.name)}</span>
        <span class="vy-bio-pill">Tempo ${escapeHtml(muscle.tempo || '3-1-X')}</span>
      </summary>
      <div class="vy-bio-body">
        <p>${escapeHtml(muscle.cue)}</p>
        <div><strong>Avoid:</strong> ${escapeHtml(muscle.commonFault)}</div>
      </div>
    `;
  }

  function applyPreviousSessionPrefill(rawName) {
    updateBiomechanicsDrawer(rawName);

    const prev = findLastWorkoutLog(rawName);
    if (!prev) {
      if (looksLikeDurationActivity(rawName) && quickLogMetricMode !== 'duration') {
        setQuickLogMetricMode('duration');
      }
      if (els.vyPrevSessionHint) els.vyPrevSessionHint.textContent = '';
      if (dpBannerEl) dpBannerEl.hidden = true;
      updateE1rmPreview();
      return;
    }

    if (isDurationWorkout(prev)) {
      setQuickLogMetricMode('duration');
      if (durMinInput) durMinInput.value = Number(prev.durationMin) || prev.reps || 30;
      if (durDistInput) durDistInput.value = prev.distanceKm || '';
      if (durIntensitySelect) durIntensitySelect.value = prev.intensity || 'Moderate';
      if (durBurnInput) durBurnInput.value = prev.caloriesBurned || '';
    } else {
      setQuickLogMetricMode('strength');
      els.vySetsInput.value = prev.sets;
      els.vyRepsInput.value = prev.reps;
      els.vyUnitSelect.value = prev.unit || 'reps';
      els.vyWeightInput.value = prev.weightKg > 0 ? prev.weightKg : '';
      if (prev.setType) setActiveSetType(prev.setType);
      updateE1rmPreview();
    }

    if (els.vyPrevSessionHint) {
      if (isDurationWorkout(prev)) {
        const mins = Number(prev.durationMin) || prev.reps;
        const dist = prev.distanceKm ? ` • ${prev.distanceKm} km` : '';
        els.vyPrevSessionHint.textContent = `Last session (${formatShortDate(prev.dateKey)}): ${mins} min${dist}`;
      } else {
        const wt = prev.weightKg > 0 ? ` @ ${prev.weightKg} kg` : ' (Bodyweight)';
        els.vyPrevSessionHint.textContent = `Last session (${formatShortDate(prev.dateKey)}): ${prev.sets} × ${prev.reps} ${prev.unit}${wt}`;
      }
    }

    if (dpBannerEl) {
      const advice = computeDoubleProgressionAdvice(prev);
      if (!advice) {
        dpBannerEl.hidden = true;
      } else {
        dpBannerEl.hidden = false;
        dpBannerEl.innerHTML = `
          <div class="vy-dp-text">
            <strong>${escapeHtml(advice.headline)}:</strong> ${escapeHtml(advice.detail)}
          </div>
          <button type="button" class="vy-dp-apply-btn">${escapeHtml(advice.btnLabel)}</button>
        `;
        dpBannerEl.querySelector('.vy-dp-apply-btn').addEventListener('click', () => {
          if (advice.apply.mode === 'duration') {
            setQuickLogMetricMode('duration');
            if (durMinInput) durMinInput.value = advice.apply.durationMin;
            if (durDistInput) durDistInput.value = advice.apply.distanceKm || '';
            if (durIntensitySelect) durIntensitySelect.value = advice.apply.intensity || 'Moderate';
          } else {
            setQuickLogMetricMode('strength');
            els.vySetsInput.value = advice.apply.sets;
            els.vyRepsInput.value = advice.apply.reps;
            els.vyUnitSelect.value = advice.apply.unit;
            els.vyWeightInput.value = advice.apply.weightKg > 0 ? advice.apply.weightKg : '';
            updateE1rmPreview();
          }
          showToast(`Target applied: ${advice.btnLabel}`);
        });
      }
    }
  }

  els.vyExNameInput?.addEventListener('change', () => applyPreviousSessionPrefill(els.vyExNameInput.value));
  els.vyExNameInput?.addEventListener('input', () => applyPreviousSessionPrefill(els.vyExNameInput.value));

  els.vyPullSelectedBtn?.addEventListener('click', () => {
    const st = getState?.();
    const tgt = getTargets?.();
    if (!st?.selected) return;
    setQuickLogMetricMode('strength');
    els.vyExNameInput.value = `${st.selected.englishName} (${st.selected.akhadaName})`;
    if (tgt) {
      els.vySetsInput.value = tgt.sets;
      els.vyRepsInput.value = tgt.reps;
    }
    els.vyUnitSelect.value = st.selected.mode === 'hold' ? 'sec' : 'reps';
    applyPreviousSessionPrefill(els.vyExNameInput.value);
  });

  els.vyManualForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const rawName = els.vyExNameInput.value.trim();
    if (!rawName) return;

    let exerciseName = rawName;
    let akhadaName = '';
    const match = rawName.match(/^(.+?)\s*\((.+?)\)$/);
    if (match) {
      exerciseName = match[1].trim();
      akhadaName = match[2].trim();
    }

    if (quickLogMetricMode === 'duration') {
      addWorkoutLogEntry({
        dateKey: selectedDate,
        exerciseName,
        akhadaName,
        metricMode: 'duration',
        durationMin: durMinInput?.value || 30,
        distanceKm: durDistInput?.value || 0,
        intensity: durIntensitySelect?.value || 'Moderate',
        caloriesBurned: durBurnInput?.value || 0,
        unit: 'min',
        source: 'manual',
        notes: els.vyNotesInput.value
      });
    } else {
      addWorkoutLogEntry({
        dateKey: selectedDate,
        exerciseName,
        akhadaName,
        metricMode: 'strength',
        setType: selectedSetType,
        sets: els.vySetsInput.value,
        reps: els.vyRepsInput.value,
        unit: els.vyUnitSelect.value,
        weightKg: els.vyWeightInput.value || 0,
        source: 'manual',
        notes: els.vyNotesInput.value
      });
    }

    els.vyNotesInput.value = '';
    setActiveSetType('Working');
    if (dpBannerEl) dpBannerEl.hidden = true;
    if (bioDrawerEl) {
      bioDrawerEl.hidden = true;
      bioDrawerEl.open = false;
    }
    closeSheet?.('quickLogSheet');
  });

  // Food Logging Buttons inside Focus Sheets
  els.logInspFoodBtn?.addEventListener('click', () => {
    const st = getState?.();
    if (!st?.selectedFood) return;
    const food = st.selectedFood;
    const grams = Math.max(1, Number(st.selectedGrams) || 100);
    const baseNutrients = scaleNutrients(food.per100g, grams);
    const extraFat = Math.max(0, Number(st.tadkaFat) || 0);
    const nutrients = extraFat > 0
      ? { ...baseNutrients, fat: baseNutrients.fat + extraFat, kcal: baseNutrients.kcal + extraFat * 9 }
      : baseNutrients;
    let label = `${grams}g`;
    if (st.unitMode === 'count') {
      const portion = getPortionConfig(food);
      const u = st.selectedCount === 1 ? portion.unit : portion.plural;
      label = `${st.selectedCount} × ${st.selectedSize} ${u} (${grams}g)`;
    }
    if (extraFat > 0) {
      label += ` • ${st.tadkaLabel}`;
    }
    addFoodLogEntry({
      dateKey: selectedDate,
      mealSlot: els.inspLogSlot?.value || activeMealSlot,
      name: food.name,
      grams,
      label,
      nutrients
    });
  });

  els.logBuilderToAharBtn?.addEventListener('click', () => {
    const st = getState?.();
    if (!st?.builderItems?.length) {
      showToast('Add at least one ingredient to the builder first.');
      return;
    }
    const nameInput = document.getElementById('customFoodNameInput');
    const dishName = nameInput?.value.trim() || `Custom Dish (${st.builderItems.length} items)`;
    const totalGrams = Math.round(st.builderItems.reduce((a, b) => a + b.grams, 0));
    const nutrients = sumNutrients(st.builderItems);
    addFoodLogEntry({
      dateKey: selectedDate,
      mealSlot: els.builderLogSlot?.value || activeMealSlot,
      name: dishName,
      grams: totalGrams,
      label: `${totalGrams}g combined meal`,
      nutrients
    });
    closeSheet?.('mealBuilderSheet');
  });

  els.logScanToAharBtn?.addEventListener('click', () => {
    const st = getState?.();
    const scan = st?.lastScan;
    if (!scan?.items?.length) return;
    const totalGrams = Math.round(scan.items.reduce((a, b) => a + b.grams, 0));
    const nutrients = sumNutrients(scan.items);
    addFoodLogEntry({
      dateKey: selectedDate,
      mealSlot: els.scanLogSlot?.value || activeMealSlot,
      name: scan.dishTitle || 'AI Scanned Plate',
      grams: totalGrams,
      label: `${scan.items.length} scanned items (${totalGrams}g)`,
      nutrients
    });
    closeSheet?.('foodScannerSheet');
  });

  // Bifurcated Modal Controls
  modalBackdrop.querySelector('#sumCloseBtn').addEventListener('click', closeDaySummary);
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeDaySummary();
  });

  modalBackdrop.querySelector('#sumPrevDayBtn').addEventListener('click', () => {
    modalDate = shiftDateKey(modalDate, -1);
    selectedDate = modalDate;
    calFocusDate = modalDate;
    weekAnchorKey = modalDate;
    const d = parseDateKey(modalDate);
    calYear = d.getFullYear();
    calMonth = d.getMonth();
    onDateChange?.(selectedDate);
    syncAllViews();
  });

  modalBackdrop.querySelector('#sumNextDayBtn').addEventListener('click', () => {
    modalDate = shiftDateKey(modalDate, 1);
    selectedDate = modalDate;
    calFocusDate = modalDate;
    weekAnchorKey = modalDate;
    const d = parseDateKey(modalDate);
    calYear = d.getFullYear();
    calMonth = d.getMonth();
    onDateChange?.(selectedDate);
    syncAllViews();
  });

  modalBackdrop.querySelector('#sumLogWorkoutBtn').addEventListener('click', () => {
    selectedDate = modalDate;
    calFocusDate = modalDate;
    weekAnchorKey = modalDate;
    onDateChange?.(selectedDate);
    closeDaySummary();
    syncAllViews();
    const needSwitch = getState?.()?.realm !== 'vyayam';
    if (needSwitch) onSwitchRealm?.('vyayam');
    setTimeout(() => {
      openSheet?.('quickLogSheet');
      setTimeout(() => els.vyExNameInput?.focus(), 180);
    }, needSwitch ? 1050 : 120);
  });

  modalBackdrop.querySelector('#sumLogFoodBtn').addEventListener('click', () => {
    selectedDate = modalDate;
    calFocusDate = modalDate;
    weekAnchorKey = modalDate;
    onDateChange?.(selectedDate);
    closeDaySummary();
    syncAllViews();
    const needSwitch = getState?.()?.realm !== 'ahar';
    if (needSwitch) onSwitchRealm?.('ahar');
    setTimeout(() => {
      openSheet?.('foodExplorerSheet');
    }, needSwitch ? 1050 : 120);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (customMealBackdrop.classList.contains('open')) closeCustomMealComposer();
    else if (modalOpen) closeDaySummary();
  });

  window.addEventListener('swasthya:profile-updated', syncAllViews);

  // Auto-log completed Vyayam AI camera workouts
  const completeOverlay = document.getElementById('completeOverlay');
  if (completeOverlay) {
    let wasHidden = completeOverlay.hidden;
    const obs = new MutationObserver(() => {
      if (wasHidden && !completeOverlay.hidden) {
        const st = getState?.();
        const tgt = getTargets?.();
        if (st?.selected && tgt) {
          const activeRunner = st.activeRoutineRunner;
          const runnerItem = activeRunner
            ? activeRunner.routine.items[activeRunner.index]
            : null;

          addWorkoutLogEntry({
            dateKey: selectedDate,
            exerciseName: st.selected.englishName,
            akhadaName: st.selected.akhadaName,
            metricMode: 'strength',
            setType: 'Working',
            sets: tgt.sets,
            reps: tgt.reps,
            unit: st.selected.mode === 'hold' ? 'sec' : 'reps',
            weightKg: runnerItem ? Number(runnerItem.weightKg) || 0 : 0,
            source: 'camera',
            notes: activeRunner
              ? `Routine: ${activeRunner.routine.name} (AI Posture)`
              : 'Tracked live with AI Posture Coach'
          });
        }
      }
      wasHidden = completeOverlay.hidden;
    });
    obs.observe(completeOverlay, { attributes: true, attributeFilter: ['hidden'] });
  }

  syncAllViews();

  return {
    refresh: syncAllViews,
    syncWaterBars,
    getLogs: () => logs,
    getSelectedDate: () => selectedDate,
    addWorkoutLogEntry,
    addFoodLogEntry,
    logRoutineBatch,
    openCustomMealComposer,
    showToast
  };
}