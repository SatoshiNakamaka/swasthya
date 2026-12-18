// Swasthya Profile Window, 1-Tap Weigh-In, Topbar Date Stepper,
// Footer Modals (About & Privacy), and Multi-Language UI Engine (English / Hindi / Kannada).

import { showGlobalErrorBanner } from './error-codes.js';

const PROFILE_KEY = 'desi_akhada_profile_v1';
const ALT_PROFILE_KEY = 'swasthya_profile_v1';
const BODY_LOGS_KEY = 'swasthya_body_logs_v1';
const LANG_KEY = 'swasthya_lang_v1';

const DEFAULT_PROFILE = {
  name: 'Sadhak',
  gender: 'male',
  age: 26,
  heightCm: 175,
  weightKg: 75,
  activity: 1.55,
  goal: 'maintain'
};

const TRANSLATIONS = {
  en: {
    greetingPrefix: 'Namaste,',
    navHome: 'Home',
    navVyayam: 'Vyayam',
    navAhar: 'Ahar',
    btnGraphs: 'Graphs',
    btnSummary: 'Day Summary',
    btnMonth: 'Panchang',
    btnLogSet: '+ Log Set',
    btnMyWorkouts: 'My Workouts',
    btnAiPosture: 'AI Posture',
    btnLogFood: '+ Log Food',
    btnMealBuilder: 'Meal Builder',
    btnCustomMeal: '+ Custom Meal',
    homeRingsTitle: 'Today at a Glance',
    homeRhythmTitle: 'Weekly Rhythm',
    homeQuickTitle: 'Log in One Tap',
    homeFocusTitle: 'Shareera Focus',
    vyTitle: "Today's Training",
    ahTitle: "Today's Nutrition",
    goVyayam: 'Go to Vyayam ›',
    viewAhar: 'View Ahar ›',
    footerAbout: 'About',
    footerPrivacy: 'Privacy & Data',
    footerProfile: 'Profile',
    footerLangLabel: 'Language'
  },
  hi: {
    greetingPrefix: 'नमस्ते,',
    navHome: 'होम',
    navVyayam: 'व्यायाम',
    navAhar: 'आहार',
    btnGraphs: 'ग्राफ',
    btnSummary: 'दैनिक सारांश',
    btnMonth: 'पञ्चाङ्ग',
    btnLogSet: '+ सेट जोड़ें',
    btnMyWorkouts: 'मेरे वर्कआउट',
    btnAiPosture: 'AI पॉश्चर',
    btnLogFood: '+ भोजन जोड़ें',
    btnMealBuilder: 'मील बिल्डर',
    btnCustomMeal: '+ कस्टम मील',
    homeRingsTitle: 'आज का संतुलन',
    homeRhythmTitle: 'साप्ताहिक साधना',
    homeQuickTitle: 'त्वरित लॉग',
    homeFocusTitle: 'शरीर फोकस',
    vyTitle: 'आज का व्यायाम',
    ahTitle: 'आज का पोषण',
    goVyayam: 'व्यायाम खोलें ›',
    viewAhar: 'आहार देखें ›',
    footerAbout: 'परिचय',
    footerPrivacy: 'गोपनीयता',
    footerProfile: 'प्रोफ़ाइल',
    footerLangLabel: 'भाषा'
  },
  kn: {
    greetingPrefix: 'ನಮಸ್ಕಾರ,',
    navHome: 'ಮುಖಪುಟ',
    navVyayam: 'ವ್ಯಾಯಾಮ',
    navAhar: 'ಆಹಾರ',
    btnGraphs: 'ಗ್ರಾಫ್‌ಗಳು',
    btnSummary: 'ದಿನದ ಸಾರಾಂಶ',
    btnMonth: 'ಪಂಚಾಂಗ',
    btnLogSet: '+ ಸೆಟ್ ಸೇರಿಸಿ',
    btnMyWorkouts: 'ನನ್ನ ವರ್ಕೌಟ್',
    btnAiPosture: 'AI ಭಂಗಿ',
    btnLogFood: '+ ಆಹಾರ ಸೇರಿಸಿ',
    btnMealBuilder: 'ಮೀಲ್ ಬಿಲ್ಡರ್',
    btnCustomMeal: '+ ಕಸ್ಟಮ್ ಊಟ',
    homeRingsTitle: 'ಇಂದಿನ ಸಮತೋಲನ',
    homeRhythmTitle: 'ವಾರದ ಸಾಧನೆ',
    homeQuickTitle: 'ಒಂದೇ ಟ್ಯಾಪ್ ಲಾಗ್',
    homeFocusTitle: 'ಶರೀರ ಫೋಕಸ್',
    vyTitle: 'ಇಂದಿನ ವ್ಯಾಯಾಮ',
    ahTitle: 'ಇಂದಿನ ಪೋಷಣೆ',
    goVyayam: 'ವ್ಯಾಯಾಮ ತೆರೆಯಿರಿ ›',
    viewAhar: 'ಆಹಾರ ನೋಡಿ ›',
    footerAbout: 'ಕುರಿತು',
    footerPrivacy: 'ಗೌಪ್ಯತೆ',
    footerProfile: 'ಪ್ರೊಫೈಲ್',
    footerLangLabel: 'ಭಾಷೆ'
  }
};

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
  const legacy = readJson(PROFILE_KEY, null);
  const current = readJson(ALT_PROFILE_KEY, null);
  return { ...DEFAULT_PROFILE, ...(current || {}), ...(legacy || {}) };
}

function writeProfile(prof) {
  try {
    const json = JSON.stringify(prof);
    localStorage.setItem(PROFILE_KEY, json);
    localStorage.setItem(ALT_PROFILE_KEY, json);
  } catch {
    showGlobalErrorBanner('SW-DATA-401', 5000);
  }
}

function computeTargets(p) {
  const w = Math.max(30, Number(p.weightKg) || 75);
  const h = Math.max(120, Number(p.heightCm) || 175);
  const a = Math.max(14, Number(p.age) || 26);
  const act = Number(p.activity) || 1.55;
  const bmr = Math.round(
    p.gender === 'female' ? 10 * w + 6.25 * h - 5 * a - 161 : 10 * w + 6.25 * h - 5 * a + 5
  );
  const tdee = Math.round(bmr * act);
  const delta = p.goal === 'cut' ? -450 : p.goal === 'bulk' ? 300 : 0;
  const calories = Math.max(1200, tdee + delta);
  const protein = Math.round(w * (p.goal === 'cut' ? 1.8 : 1.6));
  const bmi = Number((w / ((h / 100) ** 2)).toFixed(1));
  return { bmr, tdee, calories, protein, bmi };
}

function openBackdrop(el) {
  if (!el) return;
  el.classList.add('open');
  el.setAttribute('aria-hidden', 'false');
  document.body.classList.add('sheet-open');
}

function closeBackdrop(el) {
  if (!el) return;
  el.classList.remove('open');
  el.setAttribute('aria-hidden', 'true');
  if (!document.querySelector('.sheet-backdrop.open')) {
    document.body.classList.remove('sheet-open');
  }
}

// ==================== 1. BODY WEIGHT LOG HELPERS ====================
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
      if (idx >= 0) raw[idx] = { ...raw[idx], weightKg: cleanW };
      else raw.push({ date: dateKey, weightKg: cleanW });
      localStorage.setItem(BODY_LOGS_KEY, JSON.stringify(raw));
    } else {
      const map = raw && typeof raw === 'object' ? raw : {};
      const prev = map[dateKey] && typeof map[dateKey] === 'object' ? map[dateKey] : {};
      map[dateKey] = { ...prev, weightKg: cleanW };
      localStorage.setItem(BODY_LOGS_KEY, JSON.stringify(map));
    }

    const prof = readProfile();
    prof.weightKg = cleanW;
    writeProfile(prof);
  } catch {
    showGlobalErrorBanner('SW-DATA-401', 5000);
  }

  window.dispatchEvent(new CustomEvent('swasthya:profile-updated', { detail: { weightKg: cleanW } }));
  window.dispatchEvent(new CustomEvent('swasthya:logs-updated'));
}

// ==================== 2. PROFILE WINDOW (CLICKING "MAHI") ====================
function createProfileModal() {
  document.getElementById('swasthyaProfileSheet')?.remove();

  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.id = 'swasthyaProfileSheet';
  backdrop.setAttribute('aria-hidden', 'true');

  backdrop.innerHTML = `
    <div class="focus-sheet sheet-profile" role="dialog" aria-modal="true" aria-label="User Profile">
      <div class="sheet-grab" aria-hidden="true"></div>
      <div class="sheet-head">
        <div class="prof-head-id">
          <div class="prof-avatar-lg" id="profAvatarLg">M</div>
          <div>
            <span class="angle-badge">Sadhak Profile</span>
            <h2 class="sheet-title" id="profTitleName">Sadhak</h2>
          </div>
        </div>
        <button type="button" class="sb-close-btn" id="profCloseBtn" aria-label="Close Profile">✕</button>
      </div>

      <div class="sheet-body">
        <div class="prof-kpi-row" id="profKpiRow"></div>

        <form id="swProfileForm" class="prof-form">
          <div class="prof-form-grid">
            <label class="prof-span-2">
              <span>Display Name</span>
              <input type="text" id="profNameInput" maxlength="40" required />
            </label>
            <label>
              <span>3D Shareera Model</span>
              <select id="profGenderSelect">
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </label>
            <label>
              <span>Age (years)</span>
              <input type="number" id="profAgeInput" min="14" max="99" required />
            </label>
            <label>
              <span>Height (cm)</span>
              <input type="number" id="profHeightInput" min="120" max="240" step="0.5" required />
            </label>
            <label>
              <span>Weight (kg)</span>
              <input type="number" id="profWeightInput" min="30" max="250" step="0.1" required />
            </label>
            <label>
              <span>Activity Level</span>
              <select id="profActivitySelect">
                <option value="1.2">Sedentary (Desk)</option>
                <option value="1.375">Light (1–3 days/wk)</option>
                <option value="1.55">Moderate (3–5 days/wk)</option>
                <option value="1.725">Active (Daily Training)</option>
                <option value="1.9">Athlete (2× Daily)</option>
              </select>
            </label>
            <label>
              <span>Goal</span>
              <select id="profGoalSelect">
                <option value="cut">Fat Loss (−450 kcal)</option>
                <option value="maintain">Maintain / Recomp</option>
                <option value="bulk">Lean Bulk (+300 kcal)</option>
              </select>
            </label>
          </div>

          <p class="prof-save-status" id="profSaveStatus" hidden></p>

          <div class="prof-actions-row">
            <button type="submit" class="btn btn-primary">Save Profile</button>
            <button type="button" class="btn btn-ghost" id="profOpenAccountBtn">Cloud Account</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);
  return backdrop;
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
        <button type="button" class="sb-close-btn" id="weighCloseBtn" aria-label="Close">✕</button>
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
  return { backdrop, closeWeighIn, syncWeightChip };
}

// ==================== 4. TOPBAR < DATE > STEPPER ====================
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

// ==================== 5. ABOUT & PRIVACY MODALS ====================
function createInfoModal(id, badge, title, bodyHtml) {
  document.getElementById(id)?.remove();
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.id = id;
  backdrop.setAttribute('aria-hidden', 'true');
  backdrop.innerHTML = `
    <div class="focus-sheet sheet-compact" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-grab" aria-hidden="true"></div>
      <div class="sheet-head">
        <div>
          <span class="angle-badge">${esc(badge)}</span>
          <h2 class="sheet-title">${esc(title)}</h2>
        </div>
        <button type="button" class="sb-close-btn" data-close-info aria-label="Close">✕</button>
      </div>
      <div class="sheet-body info-modal-body">${bodyHtml}</div>
    </div>
  `;
  backdrop.querySelector('[data-close-info]')?.addEventListener('click', () => closeBackdrop(backdrop));
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeBackdrop(backdrop);
  });
  document.body.appendChild(backdrop);
  return backdrop;
}

// ==================== 6. LANGUAGE SWITCHER ====================
function applyLanguage(langCode) {
  const code = TRANSLATIONS[langCode] ? langCode : 'en';
  const t = TRANSLATIONS[code];
  document.documentElement.lang = code;

  try {
    localStorage.setItem(LANG_KEY, code);
  } catch {
    // ignore
  }

  // Updates every [data-i18n] span cleanly without overwriting SVG icons
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (key && t[key]) {
      el.textContent = t[key];
    }
  });

  const mapText = [
    ['#modeHomeBtn span', t.navHome],
    ['#modeVyayamBtn span', t.navVyayam],
    ['#modeAharBtn span', t.navAhar],
    ['#openQuickLogBtn', t.btnLogSet],
    ['#openWorkoutBuilderBtn', t.btnMyWorkouts],
    ['#openExercisePickerBtn', t.btnAiPosture],
    ['#openFoodExplorerBtn', t.btnLogFood],
    ['#openMealBuilderBtn', t.btnMealBuilder],
    ['#homeOpenVyayamBtn', t.goVyayam],
    ['#homeOpenAharBtn', t.viewAhar]
  ];

  for (const [sel, val] of mapText) {
    const node = document.querySelector(sel);
    if (node && val) node.textContent = val;
  }

  const langSelect = document.getElementById('footerLangSelect');
  if (langSelect && langSelect.value !== code) {
    langSelect.value = code;
  }
}

// ==================== MAIN INITIALIZER ====================
function initProfileAndSiteUtilities() {
  const profileSheet = createProfileModal();
  const weighIn = initQuickWeighIn();
  initDateStepper();

  const aboutSheet = createInfoModal(
    'swasthyaAboutSheet',
    'स्वास्थ्य • Swasthya',
    'About Swasthya',
    `
      <p><strong>Swasthya</strong> is a focused Indian training, Akhada conditioning, and macro-tracking web app built on ICMR-NIN IFCT 2017 nutrition and Sanatan Panchang rhythm.</p>
      <ul class="info-list">
        <li><strong>Shareera 3D Atlas:</strong> Interactive 14-zone physique with live 7-day training volume heatmap and tempo cues.</li>
        <li><strong>Vyayam:</strong> Supports Strength sets (with Working/Failure/Warmup/Drop tags and Epley e1RM) and Duration sports (badminton, cycling, sprinting, walking).</li>
        <li><strong>Ahar:</strong> Indian household portions (roti, bhakri, katori, ragi mudde), Tadka oil adjustment, custom meals, and click-to-rename dishes.</li>
        <li><strong>Sanatan Panchang:</strong> Astronomical Udaya Tithi, Purnima, Amavasya, Ekadashi, and Shubh/Caution training &amp; food cues.</li>
      </ul>
    `
  );

  const privacySheet = createInfoModal(
    'swasthyaPrivacySheet',
    'Privacy & Local-First Storage',
    'Privacy & Your Data',
    `
      <p>Swasthya runs offline-first directly inside your browser.</p>
      <ul class="info-list">
        <li><strong>Camera &amp; AI Posture:</strong> Pose tracking runs 100% on-device. Camera video is never recorded or uploaded.</li>
        <li><strong>Local Storage:</strong> Workouts, custom meals, weight logs, and profile targets stay stored locally on your device.</li>
        <li><strong>Cloud Sync (Optional):</strong> Only when signed in are your structured logs synced to your Cloudflare D1 account.</li>
      </ul>
    `
  );

  // ---- Profile Modal Logic ----
  const profAvatarLg = profileSheet.querySelector('#profAvatarLg');
  const profTitleName = profileSheet.querySelector('#profTitleName');
  const profKpiRow = profileSheet.querySelector('#profKpiRow');
  const profForm = profileSheet.querySelector('#swProfileForm');
  const profNameInput = profileSheet.querySelector('#profNameInput');
  const profGenderSelect = profileSheet.querySelector('#profGenderSelect');
  const profAgeInput = profileSheet.querySelector('#profAgeInput');
  const profHeightInput = profileSheet.querySelector('#profHeightInput');
  const profWeightInput = profileSheet.querySelector('#profWeightInput');
  const profActivitySelect = profileSheet.querySelector('#profActivitySelect');
  const profGoalSelect = profileSheet.querySelector('#profGoalSelect');
  const profSaveStatus = profileSheet.querySelector('#profSaveStatus');

  function renderProfileKpis(prof) {
    const t = computeTargets(prof);
    profAvatarLg.textContent = (prof.name || 'S').trim().charAt(0).toUpperCase() || 'S';
    profTitleName.textContent = prof.name || 'Sadhak';
    profKpiRow.innerHTML = `
      <div class="prof-kpi"><span>BMI</span><strong>${t.bmi}</strong></div>
      <div class="prof-kpi"><span>BMR</span><strong>${t.bmr} kcal</strong></div>
      <div class="prof-kpi"><span>Daily Target</span><strong>${t.calories} kcal</strong></div>
      <div class="prof-kpi"><span>Protein Goal</span><strong>${t.protein} g</strong></div>
    `;
  }

  function populateProfileForm() {
    const p = readProfile();
    profNameInput.value = p.name || 'Sadhak';
    profGenderSelect.value = p.gender === 'female' ? 'female' : 'male';
    profAgeInput.value = p.age;
    profHeightInput.value = p.heightCm;
    profWeightInput.value = p.weightKg;
    profActivitySelect.value = String(p.activity || 1.55);
    profGoalSelect.value = p.goal || 'maintain';
    profSaveStatus.hidden = true;
    renderProfileKpis(p);
  }

  function openProfileModal() {
    populateProfileForm();
    openBackdrop(profileSheet);
  }

  [profGenderSelect, profAgeInput, profHeightInput, profWeightInput, profActivitySelect, profGoalSelect, profNameInput].forEach((el) => {
    el?.addEventListener('input', () => {
      renderProfileKpis({
        name: profNameInput.value.trim() || 'Sadhak',
        gender: profGenderSelect.value,
        age: Number(profAgeInput.value) || 26,
        heightCm: Number(profHeightInput.value) || 175,
        weightKg: Number(profWeightInput.value) || 75,
        activity: Number(profActivitySelect.value) || 1.55,
        goal: profGoalSelect.value
      });
    });
  });

  profForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const prev = readProfile();
    const next = {
      ...prev,
      name: profNameInput.value.trim() || 'Sadhak',
      gender: profGenderSelect.value === 'female' ? 'female' : 'male',
      age: Math.max(14, Math.min(99, Number(profAgeInput.value) || 26)),
      heightCm: Math.max(120, Math.min(240, Number(profHeightInput.value) || 175)),
      weightKg: Math.max(30, Math.min(250, Number(profWeightInput.value) || 75)),
      activity: Number(profActivitySelect.value) || 1.55,
      goal: profGoalSelect.value || 'maintain'
    };

    writeProfile(next);

    const greetName = document.getElementById('greetingName');
    const greetAvatar = document.getElementById('greetingAvatar');
    if (greetName) greetName.textContent = next.name;
    if (greetAvatar) greetAvatar.textContent = next.name.charAt(0).toUpperCase() || 'S';

    window.dispatchEvent(new CustomEvent('swasthya:gender-preview', { detail: { gender: next.gender } }));
    window.dispatchEvent(new CustomEvent('swasthya:profile-updated', { detail: next }));
    window.dispatchEvent(new CustomEvent('swasthya:logs-updated'));

    weighIn.syncWeightChip();
    renderProfileKpis(next);
    profSaveStatus.textContent = '✓ Profile & daily macro targets updated.';
    profSaveStatus.hidden = false;
  });

  profileSheet.querySelector('#profCloseBtn')?.addEventListener('click', () => closeBackdrop(profileSheet));
  profileSheet.addEventListener('click', (e) => {
    if (e.target === profileSheet) closeBackdrop(profileSheet);
  });
  profileSheet.querySelector('#profOpenAccountBtn')?.addEventListener('click', () => {
    closeBackdrop(profileSheet);
    document.getElementById('openAuthScreenBtn')?.click();
  });

  // ---- Bind Triggers ----
  const bindProfileClick = (el) => {
    if (!el) return;
    el.addEventListener('click', (e) => {
      e.preventDefault();
      openProfileModal();
    });
  };

  bindProfileClick(document.getElementById('greetingProfileTrigger'));
  bindProfileClick(document.getElementById('greetingName'));
  bindProfileClick(document.getElementById('footerProfileBtn'));

  document.getElementById('footerAboutBtn')?.addEventListener('click', () => openBackdrop(aboutSheet));
  document.getElementById('footerPrivacyBtn')?.addEventListener('click', () => openBackdrop(privacySheet));
  document.getElementById('footerLangSelect')?.addEventListener('change', (e) => applyLanguage(e.target.value));

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (weighIn.backdrop.classList.contains('open')) weighIn.closeWeighIn();
    [profileSheet, aboutSheet, privacySheet].forEach((sheet) => {
      if (sheet.classList.contains('open')) closeBackdrop(sheet);
    });
  });

  window.addEventListener('swasthya:profile-updated', weighIn.syncWeightChip);
  window.addEventListener('storage', weighIn.syncWeightChip);

  let savedLang = 'en';
  try {
    savedLang = localStorage.getItem(LANG_KEY) || 'en';
  } catch {
    savedLang = 'en';
  }
  applyLanguage(savedLang);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initProfileAndSiteUtilities, { once: true });
} else {
  queueMicrotask(initProfileAndSiteUtilities);
}