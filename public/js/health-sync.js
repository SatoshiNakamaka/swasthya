// Swasthya Profile Window, Health & Wearables Sync Hub (Apple Health / Google Fit / Health Connect / Google Health API),
// Footer Modals (About & Privacy), and Multi-Language UI Engine (English / Hindi / Kannada).

import { getErrorInfo, showGlobalErrorBanner } from './error-codes.js';

const PROFILE_KEY = 'desi_akhada_profile_v1';
const HEALTH_SYNC_KEY = 'swasthya_health_sync_v1';
const HEALTH_CONFIG_KEY = 'swasthya_health_oauth_v1';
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
    btnSummary: 'Summary',
    btnMonth: 'Month',
    btnHealth: 'Health Sync',
    btnLogSet: '+ Log Set',
    btnMyWorkouts: 'My Workouts',
    btnAiPosture: 'AI Posture',
    btnLogFood: '+ Log Food',
    btnMealBuilder: 'Meal Builder',
    btnCustomMeal: '+ Custom Meal',
    homeRingsTitle: 'Today at a Glance',
    homePulseTitle: 'Daily Pulse',
    homeRhythmTitle: 'Weekly Rhythm',
    homeQuickTitle: 'Log in One Tap',
    homeFocusTitle: 'Shareera Focus',
    vyTitle: "Today's Training",
    ahTitle: "Today's Nutrition",
    goVyayam: 'Go to Vyayam ›',
    viewAhar: 'View Ahar ›',
    footerAbout: 'About',
    footerPrivacy: 'Privacy & Data',
    footerHealth: 'Health Sync',
    footerProfile: 'Profile',
    footerLangLabel: 'Language'
  },
  hi: {
    greetingPrefix: 'नमस्ते,',
    navHome: 'होम',
    navVyayam: 'व्यायाम',
    navAhar: 'आहार',
    btnGraphs: 'ग्राफ',
    btnSummary: 'सारांश',
    btnMonth: 'माह',
    btnHealth: 'हेल्थ सिंक',
    btnLogSet: '+ सेट जोड़ें',
    btnMyWorkouts: 'मेरे वर्कआउट',
    btnAiPosture: 'AI पॉश्चर',
    btnLogFood: '+ भोजन जोड़ें',
    btnMealBuilder: 'मील बिल्डर',
    btnCustomMeal: '+ कस्टम मील',
    homeRingsTitle: 'आज का संतुलन',
    homePulseTitle: 'दैनिक गतिविधि',
    homeRhythmTitle: 'साप्ताहिक साधना',
    homeQuickTitle: 'त्वरित लॉग',
    homeFocusTitle: 'शरीर फोकस',
    vyTitle: 'आज का व्यायाम',
    ahTitle: 'आज का पोषण',
    goVyayam: 'व्यायाम खोलें ›',
    viewAhar: 'आहार देखें ›',
    footerAbout: 'परिचय',
    footerPrivacy: 'गोपनीयता',
    footerHealth: 'हेल्थ सिंक',
    footerProfile: 'प्रोफ़ाइल',
    footerLangLabel: 'भाषा'
  },
  kn: {
    greetingPrefix: 'ನಮಸ್ಕಾರ,',
    navHome: 'ಮುಖಪುಟ',
    navVyayam: 'ವ್ಯಾಯಾಮ',
    navAhar: 'ಆಹಾರ',
    btnGraphs: 'ಗ್ರಾಫ್‌ಗಳು',
    btnSummary: 'ಸಾರಾಂಶ',
    btnMonth: 'ತಿಂಗಳು',
    btnHealth: 'ಹೆಲ್ತ್ ಸಿಂಕ್',
    btnLogSet: '+ ಸೆಟ್ ಸೇರಿಸಿ',
    btnMyWorkouts: 'ನನ್ನ ವರ್ಕೌಟ್',
    btnAiPosture: 'AI ಭಂಗಿ',
    btnLogFood: '+ ಆಹಾರ ಸೇರಿಸಿ',
    btnMealBuilder: 'ಮೀಲ್ ಬಿಲ್ಡರ್',
    btnCustomMeal: '+ ಕಸ್ಟಮ್ ಊಟ',
    homeRingsTitle: 'ಇಂದಿನ ಸಮತೋಲನ',
    homePulseTitle: 'ದೈನಂದಿನ ಚಟುವಟಿಕೆ',
    homeRhythmTitle: 'ವಾರದ ಸಾಧನೆ',
    homeQuickTitle: 'ಒಂದೇ ಟ್ಯಾಪ್ ಲಾಗ್',
    homeFocusTitle: 'ಶರೀರ ಫೋಕಸ್',
    vyTitle: 'ಇಂದಿನ ವ್ಯಾಯಾಮ',
    ahTitle: 'ಇಂದಿನ ಪೋಷಣೆ',
    goVyayam: 'ವ್ಯಾಯಾಮ ತೆರೆಯಿರಿ ›',
    viewAhar: 'ಆಹಾರ ನೋಡಿ ›',
    footerAbout: 'ಕುರಿತು',
    footerPrivacy: 'ಗೌಪ್ಯತೆ',
    footerHealth: 'ಹೆಲ್ತ್ ಸಿಂಕ್',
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

function todayDateKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function readProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? { ...DEFAULT_PROFILE, ...JSON.parse(raw) } : { ...DEFAULT_PROFILE };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

function writeProfile(prof) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(prof));
  } catch {
    showGlobalErrorBanner('SW-DATA-401', 5000);
  }
}

function readHealthStore() {
  try {
    const raw = localStorage.getItem(HEALTH_SYNC_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      byDate: parsed?.byDate && typeof parsed.byDate === 'object' ? parsed.byDate : {},
      lastSource: parsed?.lastSource || 'Not synced yet',
      lastSyncedAt: parsed?.lastSyncedAt || 0
    };
  } catch {
    return { byDate: {}, lastSource: 'Not synced yet', lastSyncedAt: 0 };
  }
}

function writeHealthStore(store) {
  try {
    localStorage.setItem(HEALTH_SYNC_KEY, JSON.stringify(store));
  } catch {
    showGlobalErrorBanner('SW-DATA-401', 5000);
  }
  window.dispatchEvent(new CustomEvent('swasthya:health-updated', { detail: store }));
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

// ==================== 1. APPLE HEALTH & GOOGLE FIT / HEALTH CONNECT FILE PARSERS ====================
function normalizeDateStr(raw) {
  const s = String(raw || '').trim();
  const iso = s.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  }
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  return null;
}

function parseAppleHealthXml(xmlText) {
  const byDate = {};
  const ensure = (k) => {
    if (!byDate[k]) byDate[k] = { steps: 0, activeKcal: 0, sleepHours: 0, hrSum: 0, hrCount: 0 };
    return byDate[k];
  };

  // Scan <Record ...> tags efficiently without building a giant DOM tree
  const recordRe = /<Record\b[^>]+>/gi;
  let match;
  let matchedRecords = 0;

  while ((match = recordRe.exec(xmlText)) !== null) {
    const tag = match[0];
    const typeMatch = tag.match(/\btype="([^"]+)"/i);
    if (!typeMatch) continue;
    const type = typeMatch[1];

    if (
      type !== 'HKQuantityTypeIdentifierStepCount' &&
      type !== 'HKQuantityTypeIdentifierActiveEnergyBurned' &&
      type !== 'HKQuantityTypeIdentifierRestingHeartRate' &&
      type !== 'HKCategoryTypeIdentifierSleepAnalysis'
    ) {
      continue;
    }

    const startMatch = tag.match(/\bstartDate="([^"]+)"/i);
    const dateKey = normalizeDateStr(startMatch?.[1]);
    if (!dateKey) continue;

    const bucket = ensure(dateKey);
    matchedRecords++;

    if (type === 'HKQuantityTypeIdentifierStepCount') {
      const val = Number(tag.match(/\bvalue="([^"]+)"/i)?.[1]) || 0;
      bucket.steps += val;
    } else if (type === 'HKQuantityTypeIdentifierActiveEnergyBurned') {
      const val = Number(tag.match(/\bvalue="([^"]+)"/i)?.[1]) || 0;
      bucket.activeKcal += val;
    } else if (type === 'HKQuantityTypeIdentifierRestingHeartRate') {
      const val = Number(tag.match(/\bvalue="([^"]+)"/i)?.[1]) || 0;
      if (val > 25 && val < 200) {
        bucket.hrSum += val;
        bucket.hrCount += 1;
      }
    } else if (type === 'HKCategoryTypeIdentifierSleepAnalysis') {
      const endMatch = tag.match(/\bendDate="([^"]+)"/i);
      const valStr = tag.match(/\bvalue="([^"]+)"/i)?.[1] || '';
      if (!/Awake/i.test(valStr) && startMatch?.[1] && endMatch?.[1]) {
        const sMs = Date.parse(startMatch[1]);
        const eMs = Date.parse(endMatch[1]);
        if (Number.isFinite(sMs) && Number.isFinite(eMs) && eMs > sMs) {
          bucket.sleepHours += (eMs - sMs) / 3600000;
        }
      }
    }
  }

  if (!matchedRecords) return null;

  const out = {};
  for (const [k, v] of Object.entries(byDate)) {
    out[k] = {
      steps: Math.round(v.steps),
      activeKcal: Math.round(v.activeKcal),
      sleepHours: Number(Math.min(18, v.sleepHours).toFixed(1)),
      restingHr: v.hrCount ? Math.round(v.hrSum / v.hrCount) : 0,
      source: 'Apple Health'
    };
  }
  return out;
}

function parseGoogleFitCsv(csvText) {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return null;

  const headers = lines[0].split(',').map((h) => h.replace(/^"|"$/g, '').trim().toLowerCase());
  const dateIdx = headers.findIndex((h) => /date|day|time/.test(h));
  const stepIdx = headers.findIndex((h) => /step/.test(h));
  const calIdx = headers.findIndex((h) => /calor|kcal|energy/.test(h));
  const hrIdx = headers.findIndex((h) => /heart|bpm|resting/.test(h));
  const sleepIdx = headers.findIndex((h) => /sleep/.test(h));

  if (dateIdx === -1 || (stepIdx === -1 && calIdx === -1 && hrIdx === -1 && sleepIdx === -1)) {
    return null;
  }

  const out = {};
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
    const dateKey = normalizeDateStr(cols[dateIdx]);
    if (!dateKey) continue;

    const steps = stepIdx >= 0 ? Math.round(Number(cols[stepIdx]) || 0) : 0;
    const activeKcal = calIdx >= 0 ? Math.round(Number(cols[calIdx]) || 0) : 0;
    const restingHr = hrIdx >= 0 ? Math.round(Number(cols[hrIdx]) || 0) : 0;
    let sleepVal = sleepIdx >= 0 ? Number(cols[sleepIdx]) || 0 : 0;
    // Google Fit exports sleep in milliseconds or minutes in some sheets
    if (sleepVal > 10000) sleepVal = sleepVal / 3600000;
    else if (sleepVal > 24) sleepVal = sleepVal / 60;

    if (steps || activeKcal || restingHr || sleepVal) {
      out[dateKey] = {
        steps,
        activeKcal,
        restingHr,
        sleepHours: Number(Math.min(18, sleepVal).toFixed(1)),
        source: 'Google Fit / Health Connect'
      };
    }
  }
  return Object.keys(out).length ? out : null;
}

function parseHealthJson(jsonText) {
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return null;
  }

  const rows = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.days)
      ? parsed.days
      : Array.isArray(parsed?.records)
        ? parsed.records
        : Array.isArray(parsed?.bucket)
          ? parsed.bucket
          : null;

  const out = {};

  if (rows) {
    for (const r of rows) {
      const dateKey = normalizeDateStr(r.date || r.day || r.startDate || r.startTimeMillis);
      if (!dateKey) continue;
      const steps = Math.round(Number(r.steps ?? r.stepCount ?? 0) || 0);
      const activeKcal = Math.round(Number(r.activeKcal ?? r.activeCalories ?? r.calories ?? 0) || 0);
      const sleepHours = Number((Number(r.sleepHours ?? r.sleep ?? 0) || 0).toFixed(1));
      const restingHr = Math.round(Number(r.restingHr ?? r.heartRate ?? 0) || 0);
      out[dateKey] = { steps, activeKcal, sleepHours, restingHr, source: r.source || 'Health Import' };
    }
  } else if (parsed && typeof parsed === 'object') {
    for (const [k, v] of Object.entries(parsed)) {
      const dateKey = normalizeDateStr(k);
      if (!dateKey || !v || typeof v !== 'object') continue;
      out[dateKey] = {
        steps: Math.round(Number(v.steps ?? 0) || 0),
        activeKcal: Math.round(Number(v.activeKcal ?? v.calories ?? 0) || 0),
        sleepHours: Number((Number(v.sleepHours ?? 0) || 0).toFixed(1)),
        restingHr: Math.round(Number(v.restingHr ?? 0) || 0),
        source: v.source || 'Health Import'
      };
    }
  }

  return Object.keys(out).length ? out : null;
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
            <button type="button" class="btn btn-haldi" id="profOpenHealthBtn">Health &amp; Wearables</button>
            <button type="button" class="btn btn-ghost" id="profOpenAccountBtn">Cloud Account</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);
  return backdrop;
}

// ==================== 3. HEALTH & WEARABLES SYNC HUB ====================
function createHealthSyncModal() {
  document.getElementById('swasthyaHealthSheet')?.remove();

  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.id = 'swasthyaHealthSheet';
  backdrop.setAttribute('aria-hidden', 'true');

  backdrop.innerHTML = `
    <div class="focus-sheet sheet-wide sheet-health" role="dialog" aria-modal="true" aria-label="Health & Wearables Sync">
      <div class="sheet-grab" aria-hidden="true"></div>
      <div class="sheet-head">
        <div>
          <span class="angle-badge">Connected Health &amp; Wearables</span>
          <h2 class="sheet-title">Health Sync Hub</h2>
        </div>
        <button type="button" class="sb-close-btn" id="healthCloseBtn" aria-label="Close">✕</button>
      </div>

      <div class="sheet-body">
        <div class="health-today-strip" id="healthTodayStrip"></div>

        <div class="health-providers-grid">
          <div class="health-provider-card">
            <div class="health-prov-head">
              <strong>Apple Health</strong>
              <span class="health-badge badge-import">XML / JSON Import</span>
            </div>
            <p class="muted">Apple HealthKit is restricted to iOS apps. Export your data from iPhone Health → Profile → Export All Health Data, then drop <code>export.xml</code> or JSON here.</p>
            <label class="btn btn-haldi btn-sm health-file-btn">
              <span>Import Apple Health File</span>
              <input type="file" id="appleHealthFileInput" accept=".xml,.json" hidden />
            </label>
          </div>

          <div class="health-provider-card">
            <div class="health-prov-head">
              <strong>Google Fit &amp; Health Connect</strong>
              <span class="health-badge badge-import">CSV / JSON Import</span>
            </div>
            <p class="muted">Import Google Takeout <code>Daily activity metrics.csv</code> or Health Connect JSON exports to sync steps, active calories, sleep, and heart rate.</p>
            <label class="btn btn-haldi btn-sm health-file-btn">
              <span>Import Google Fit / CSV</span>
              <input type="file" id="googleFitFileInput" accept=".csv,.json" hidden />
            </label>
          </div>

          <div class="health-provider-card">
            <div class="health-prov-head">
              <strong>Google Health API (OAuth)</strong>
              <span class="health-badge badge-oauth">Web Connector</span>
            </div>
            <p class="muted">Google Fit REST API is deprecated; Google Health API requires a verified Google Cloud OAuth Client ID for live cloud sync.</p>
            <div class="health-oauth-row">
              <input type="text" id="googleHealthClientIdInput" placeholder="Paste Google OAuth Client ID (optional)" />
              <button type="button" class="btn btn-ghost btn-sm" id="saveGoogleHealthClientBtn">Save</button>
            </div>
          </div>
        </div>

        <form id="healthManualForm" class="health-manual-box">
          <div class="health-manual-head">
            <div>
              <strong>Quick Daily Health Entry</strong>
              <small class="muted" id="healthLastSyncNote">Log today's watch / phone metrics directly</small>
            </div>
            <input type="date" id="healthDateInput" aria-label="Health metrics date" />
          </div>

          <div class="health-manual-grid">
            <label>
              <span>Steps</span>
              <input type="number" id="hmStepsInput" min="0" max="150000" placeholder="e.g., 8500" />
            </label>
            <label>
              <span>Active Calories (kcal)</span>
              <input type="number" id="hmActiveKcalInput" min="0" max="10000" placeholder="e.g., 420" />
            </label>
            <label>
              <span>Sleep (hours)</span>
              <input type="number" id="hmSleepInput" min="0" max="24" step="0.1" placeholder="e.g., 7.5" />
            </label>
            <label>
              <span>Resting HR (bpm)</span>
              <input type="number" id="hmHrInput" min="30" max="200" placeholder="e.g., 62" />
            </label>
          </div>

          <p class="health-sync-msg" id="healthSyncMsg" hidden></p>

          <div class="health-manual-actions">
            <button type="submit" class="btn btn-primary btn-sm">Save Health Metrics</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);
  return backdrop;
}

// ==================== 4. ABOUT & PRIVACY MODALS (FOOTER) ====================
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

// ==================== 5. LANGUAGE SWITCHER ====================
function applyLanguage(langCode) {
  const code = TRANSLATIONS[langCode] ? langCode : 'en';
  const t = TRANSLATIONS[code];
  document.documentElement.lang = code;

  try {
    localStorage.setItem(LANG_KEY, code);
  } catch {
    // ignore
  }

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
    ['#openAnalyticsBtn', t.btnGraphs],
    ['#openDaySummaryBtn', t.btnSummary],
    ['#openCalendarBtn', t.btnMonth],
    ['#openHealthSyncBtn', t.btnHealth],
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
function initHealthAndProfileSuite() {
  const profileSheet = createProfileModal();
  const healthSheet = createHealthSyncModal();

  const aboutSheet = createInfoModal(
    'swasthyaAboutSheet',
    'स्वास्थ्य • Swasthya',
    'About Swasthya',
    `
      <p><strong>Swasthya</strong> is an Indian-first strength, Akhada conditioning, and macro-tracking web application built on empirical nutrition (ICMR-NIN IFCT 2017) and progressive overload principles.</p>
      <ul class="info-list">
        <li><strong>Shareera 3D Atlas:</strong> Interactive 14-zone physique with live 7-day training volume heatmap and tempo cues.</li>
        <li><strong>Vyayam:</strong> Supports both Strength (sets × reps × kg with double-progression prompts) and Duration sports (badminton, cycling, sprinting, walking, Akhada conditioning).</li>
        <li><strong>Ahar:</strong> Real Indian household portions (roti, bhakri, katori, ragi mudde), Tadka oil adjustment, protein-density scores, and 1-tap Regular Thalis.</li>
      </ul>
    `
  );

  const privacySheet = createInfoModal(
    'swasthyaPrivacySheet',
    'Privacy & Local-First Storage',
    'Privacy & Your Data',
    `
      <p>Swasthya works offline-first directly inside your browser.</p>
      <ul class="info-list">
        <li><strong>Camera &amp; AI Posture:</strong> Pose tracking runs 100% on-device. Camera video is never recorded or uploaded.</li>
        <li><strong>Health Imports:</strong> Apple Health XML and Google Fit CSV files are parsed locally in your browser memory; raw files are never uploaded to any server.</li>
        <li><strong>Cloud Sync (Optional):</strong> Only when signed in are your structured workout, meal, profile, and health summaries synced to your Cloudflare D1 account.</li>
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

    // Sync header greeting & 3D gender immediately
    const greetName = document.getElementById('greetingName');
    const greetAvatar = document.getElementById('greetingAvatar');
    if (greetName) greetName.textContent = next.name;
    if (greetAvatar) greetAvatar.textContent = next.name.charAt(0).toUpperCase() || 'S';

    window.dispatchEvent(new CustomEvent('swasthya:gender-preview', { detail: { gender: next.gender } }));
    window.dispatchEvent(new CustomEvent('swasthya:profile-updated', { detail: next }));
    window.dispatchEvent(new CustomEvent('swasthya:logs-updated'));

    renderProfileKpis(next);
    profSaveStatus.textContent = '✓ Profile & daily macro targets updated.';
    profSaveStatus.hidden = false;
  });

  profileSheet.querySelector('#profCloseBtn')?.addEventListener('click', () => closeBackdrop(profileSheet));
  profileSheet.addEventListener('click', (e) => {
    if (e.target === profileSheet) closeBackdrop(profileSheet);
  });
  profileSheet.querySelector('#profOpenHealthBtn')?.addEventListener('click', () => {
    closeBackdrop(profileSheet);
    openHealthModal();
  });
  profileSheet.querySelector('#profOpenAccountBtn')?.addEventListener('click', () => {
    closeBackdrop(profileSheet);
    document.getElementById('openAuthScreenBtn')?.click();
  });

  // ---- Health Sync Modal Logic ----
  const healthTodayStrip = healthSheet.querySelector('#healthTodayStrip');
  const healthLastSyncNote = healthSheet.querySelector('#healthLastSyncNote');
  const healthDateInput = healthSheet.querySelector('#healthDateInput');
  const hmStepsInput = healthSheet.querySelector('#hmStepsInput');
  const hmActiveKcalInput = healthSheet.querySelector('#hmActiveKcalInput');
  const hmSleepInput = healthSheet.querySelector('#hmSleepInput');
  const hmHrInput = healthSheet.querySelector('#hmHrInput');
  const healthSyncMsg = healthSheet.querySelector('#healthSyncMsg');
  const googleHealthClientIdInput = healthSheet.querySelector('#googleHealthClientIdInput');

  function syncHealthDisplays() {
    const store = readHealthStore();
    const tKey = todayDateKey();
    const todayData = store.byDate[tKey] || { steps: 0, activeKcal: 0, sleepHours: 0, restingHr: 0 };

    // Update compact Home steps badge if present
    const homeStepsEl = document.getElementById('homeStepsVal');
    if (homeStepsEl) {
      homeStepsEl.textContent = todayData.steps ? todayData.steps.toLocaleString('en-IN') : '—';
    }

    if (healthTodayStrip) {
      healthTodayStrip.innerHTML = `
        <div class="health-kpi"><span>Steps (Today)</span><strong>${todayData.steps ? todayData.steps.toLocaleString('en-IN') : '0'}</strong></div>
        <div class="health-kpi"><span>Active Burn</span><strong>${todayData.activeKcal || 0} kcal</strong></div>
        <div class="health-kpi"><span>Sleep</span><strong>${todayData.sleepHours ? `${todayData.sleepHours}h` : '—'}</strong></div>
        <div class="health-kpi"><span>Resting HR</span><strong>${todayData.restingHr ? `${todayData.restingHr} bpm` : '—'}</strong></div>
      `;
    }

    if (healthLastSyncNote) {
      if (store.lastSyncedAt) {
        const ts = new Date(store.lastSyncedAt).toLocaleString('en-IN', {
          day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
        });
        healthLastSyncNote.textContent = `Last updated via ${store.lastSource} • ${ts}`;
      } else {
        healthLastSyncNote.textContent = 'Import a health file above or enter daily watch metrics below';
      }
    }
  }

  function loadDateIntoHealthForm(dateKey) {
    const store = readHealthStore();
    const d = store.byDate[dateKey] || {};
    hmStepsInput.value = d.steps || '';
    hmActiveKcalInput.value = d.activeKcal || '';
    hmSleepInput.value = d.sleepHours || '';
    hmHrInput.value = d.restingHr || '';
  }

  function openHealthModal() {
    const tKey = todayDateKey();
    healthDateInput.value = tKey;
    loadDateIntoHealthForm(tKey);
    healthSyncMsg.hidden = true;
    try {
      const cfg = JSON.parse(localStorage.getItem(HEALTH_CONFIG_KEY) || '{}');
      if (googleHealthClientIdInput) googleHealthClientIdInput.value = cfg.googleClientId || '';
    } catch {
      // ignore
    }
    syncHealthDisplays();
    openBackdrop(healthSheet);
  }

  healthDateInput?.addEventListener('change', () => {
    if (healthDateInput.value) loadDateIntoHealthForm(healthDateInput.value);
  });

  function setHealthStatus(msg, isError = false) {
    healthSyncMsg.textContent = msg;
    healthSyncMsg.classList.toggle('is-error', isError);
    healthSyncMsg.hidden = !msg;
  }

  async function handleHealthFileImport(file, providerLabel) {
    if (!file) return;
    if (file.size > 45 * 1024 * 1024) {
      const err = getErrorInfo('SW-DATA-402', 'File is larger than 45 MB. Export a recent range or CSV summary for browser import.');
      showGlobalErrorBanner(err, 6000);
      setHealthStatus(`${err.code}: ${err.message}`, true);
      return;
    }

    setHealthStatus(`Reading ${file.name}...`, false);
    try {
      const text = await file.text();
      let imported = null;

      if (file.name.toLowerCase().endsWith('.xml') || text.trim().startsWith('<')) {
        imported = parseAppleHealthXml(text);
      } else if (file.name.toLowerCase().endsWith('.json') || text.trim().startsWith('{') || text.trim().startsWith('[')) {
        imported = parseHealthJson(text);
      } else {
        imported = parseGoogleFitCsv(text);
      }

      if (!imported || !Object.keys(imported).length) {
        const err = getErrorInfo('SW-DATA-402', `No recognizable step, calorie, sleep, or heart-rate records found in ${file.name}.`);
        showGlobalErrorBanner(err, 6000);
        setHealthStatus(`${err.code}: ${err.message}`, true);
        return;
      }

      const store = readHealthStore();
      Object.assign(store.byDate, imported);
      store.lastSource = providerLabel;
      store.lastSyncedAt = Date.now();
      writeHealthStore(store);

      const count = Object.keys(imported).length;
      const latestKey = Object.keys(imported).sort().pop();
      healthDateInput.value = latestKey;
      loadDateIntoHealthForm(latestKey);
      syncHealthDisplays();
      setHealthStatus(`✓ Imported ${count} day(s) of metrics from ${providerLabel} (latest: ${latestKey}).`, false);
    } catch {
      const err = getErrorInfo('SW-DATA-402', 'Could not parse the selected health export file.');
      showGlobalErrorBanner(err, 6000);
      setHealthStatus(`${err.code}: ${err.message}`, true);
    }
  }

  healthSheet.querySelector('#appleHealthFileInput')?.addEventListener('change', (e) => {
    handleHealthFileImport(e.target.files?.[0], 'Apple Health');
    e.target.value = '';
  });

  healthSheet.querySelector('#googleFitFileInput')?.addEventListener('change', (e) => {
    handleHealthFileImport(e.target.files?.[0], 'Google Fit / Health Connect');
    e.target.value = '';
  });

  healthSheet.querySelector('#saveGoogleHealthClientBtn')?.addEventListener('click', () => {
    const clientId = (googleHealthClientIdInput?.value || '').trim();
    try {
      localStorage.setItem(HEALTH_CONFIG_KEY, JSON.stringify({ googleClientId: clientId }));
    } catch {
      // ignore
    }
    setHealthStatus(
      clientId
        ? '✓ Google Health OAuth Client ID saved locally. Ready for Worker OAuth callback setup.'
        : 'Cleared saved Google Health Client ID.',
      false
    );
  });

  healthSheet.querySelector('#healthManualForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const dateKey = healthDateInput.value || todayDateKey();
    const store = readHealthStore();
    store.byDate[dateKey] = {
      steps: Math.max(0, Math.round(Number(hmStepsInput.value) || 0)),
      activeKcal: Math.max(0, Math.round(Number(hmActiveKcalInput.value) || 0)),
      sleepHours: Math.max(0, Math.min(24, Number((Number(hmSleepInput.value) || 0).toFixed(1)))),
      restingHr: Math.max(0, Math.round(Number(hmHrInput.value) || 0)),
      source: 'Manual Sync'
    };
    store.lastSource = 'Manual Sync';
    store.lastSyncedAt = Date.now();
    writeHealthStore(store);
    syncHealthDisplays();
    setHealthStatus(`✓ Saved health metrics for ${dateKey}.`, false);
  });

  healthSheet.querySelector('#healthCloseBtn')?.addEventListener('click', () => closeBackdrop(healthSheet));
  healthSheet.addEventListener('click', (e) => {
    if (e.target === healthSheet) closeBackdrop(healthSheet);
  });

  // ---- Bind Triggers (Clickable "Mahi" Name, Header & Footer Controls) ----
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

  document.getElementById('openHealthSyncBtn')?.addEventListener('click', openHealthModal);
  document.getElementById('footerHealthBtn')?.addEventListener('click', openHealthModal);
  document.getElementById('homeHealthTileBtn')?.addEventListener('click', openHealthModal);
  document.getElementById('footerAboutBtn')?.addEventListener('click', () => openBackdrop(aboutSheet));
  document.getElementById('footerPrivacyBtn')?.addEventListener('click', () => openBackdrop(privacySheet));

  document.getElementById('footerLangSelect')?.addEventListener('change', (e) => {
    applyLanguage(e.target.value);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    [profileSheet, healthSheet, aboutSheet, privacySheet].forEach((sheet) => {
      if (sheet.classList.contains('open')) closeBackdrop(sheet);
    });
  });

  // Restore saved language & initial health displays
  let savedLang = 'en';
  try {
    savedLang = localStorage.getItem(LANG_KEY) || 'en';
  } catch {
    savedLang = 'en';
  }
  applyLanguage(savedLang);
  syncHealthDisplays();

  window.addEventListener('storage', syncHealthDisplays);
  window.addEventListener('swasthya:health-updated', syncHealthDisplays);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initHealthAndProfileSuite, { once: true });
} else {
  queueMicrotask(initHealthAndProfileSuite);
}