// Swasthya Full-Screen Auth, Structured Error Codes & Automatic Cloudflare D1 Cloud Sync
// Connects #swasthyaAuthScreen (logged out) and Account Sync Sheet (logged in) to /api/auth/* & /api/sync.

import {
  getErrorInfo,
  classifyAuthError,
  renderErrorBoxHtml,
  showGlobalErrorBanner
} from './error-codes.js';

const SYNC_KEYS = [
  'desi_akhada_profile_v1',
  'desi_akhada_daily_logs_v1',
  'desi_akhada_saved_foods_v1',
  'desi_akhada_custom_exercises_v1',
  'desi_akhada_custom_db_foods_v1',
  'swasthya_custom_db_foods_v1',
  'swasthya_saved_thalis_v1',
  'swasthya_shareera_view_mode_v1',
  'swasthya_body_logs_v1',
  'swasthya_water_v1',
  'swasthya_settings_v1',
  'swasthya_saved_routines_v1',
  'swasthya_theme_v1'
];

const LAST_SYNC_KEY = 'swasthya_last_sync_at_v1';
const GUEST_DISMISSED_KEY = 'swasthya_guest_dismissed_v1';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

let storagePatchInstalled = false;
let isHydratingFromCloud = false;
let activeAuthState = {
  user: null,
  apiAvailable: false,
  syncStatus: 'local' // 'local' | 'syncing' | 'synced' | 'error'
};

function collectLocalSnapshot() {
  const snapshot = {};
  for (const key of SYNC_KEYS) {
    const raw = localStorage.getItem(key);
    if (raw === null) continue;
    try {
      snapshot[key] = JSON.parse(raw);
    } catch {
      snapshot[key] = raw;
    }
  }
  return snapshot;
}

function applyCloudSnapshot(data, updatedAt, origSet, origRemove) {
  isHydratingFromCloud = true;
  try {
    for (const key of SYNC_KEYS) {
      if (data && Object.prototype.hasOwnProperty.call(data, key) && data[key] !== undefined && data[key] !== null) {
        const val = typeof data[key] === 'string' ? data[key] : JSON.stringify(data[key]);
        origSet.call(localStorage, key, val);
      } else {
        origRemove.call(localStorage, key);
      }
    }
    if (updatedAt) {
      origSet.call(localStorage, LAST_SYNC_KEY, String(updatedAt));
    }
  } finally {
    isHydratingFromCloud = false;
  }
}

function clearSyncedLocalData(origRemove) {
  isHydratingFromCloud = true;
  try {
    for (const key of SYNC_KEYS) {
      origRemove.call(localStorage, key);
    }
    origRemove.call(localStorage, LAST_SYNC_KEY);
  } finally {
    isHydratingFromCloud = false;
  }
}

function ensureProfileName(name, origSet) {
  if (!name) return;
  try {
    const raw = localStorage.getItem('desi_akhada_profile_v1');
    const prof = raw ? JSON.parse(raw) : {};
    if (!prof.name || prof.name === 'Sadhak' || prof.name === 'Pehalwan') {
      prof.name = name;
      origSet.call(localStorage, 'desi_akhada_profile_v1', JSON.stringify(prof));
    }
  } catch {
    // ignore malformed profile JSON
  }
}

function evaluatePasswordStrength(pw) {
  const val = String(pw || '');
  const checks = {
    len: val.length >= 8,
    upper: /[A-Z]/.test(val),
    lower: /[a-z]/.test(val),
    numOrSym: /[0-9]|[^A-Za-z0-9]/.test(val)
  };
  const score = Object.values(checks).filter(Boolean).length;
  const valid = checks.len && checks.upper && checks.lower && checks.numOrSym;

  const missing = [];
  if (!checks.len) missing.push('8+ characters');
  if (!checks.upper) missing.push('an uppercase letter');
  if (!checks.lower) missing.push('a lowercase letter');
  if (!checks.numOrSym) missing.push('a number or symbol');

  return {
    score,
    valid,
    pct: score * 25,
    color: score <= 1 ? 'var(--red)' : score <= 3 ? 'var(--haldi)' : 'var(--green)',
    hint: valid
      ? 'Strong password — ready to create account'
      : `Add ${missing.join(', ')}`
  };
}

async function apiRequest(path, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res;
  try {
    res = await fetch(path, {
      credentials: 'same-origin',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      ...options
    });
  } catch (networkErr) {
    clearTimeout(timer);
    throw networkErr;
  }
  clearTimeout(timer);

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const err = new Error('Cloudflare backend API is not reachable on this preview.');
    err.isOfflineApi = true;
    err.status = res.status;
    throw err;
  }

  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  if (!res.ok) {
    const err = new Error(body?.error || body?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.serverMessage = body?.error || body?.message || '';
    throw err;
  }
  return body;
}

export function initAuth() {
  const origSetItem = Storage.prototype.setItem;
  const origRemoveItem = Storage.prototype.removeItem;

  // 1. Bind Topbar Trigger Button (#openAuthScreenBtn in index.html)
  let topbarAuthBtn = document.getElementById('openAuthScreenBtn');
  if (!topbarAuthBtn) {
    const topbarControls = document.querySelector('.topbar-controls');
    topbarAuthBtn = document.createElement('button');
    topbarAuthBtn.type = 'button';
    topbarAuthBtn.id = 'openAuthScreenBtn';
    topbarAuthBtn.className = 'btn btn-ghost btn-sm topbar-auth-btn';
    topbarAuthBtn.textContent = 'Sign In';
    topbarControls?.prepend(topbarAuthBtn);
  }

  // 2. Full-Screen Auth Screen DOM References (defined in index.html)
  const authScreen = document.getElementById('swasthyaAuthScreen');
  const authGuestBtn = document.getElementById('authGuestBtn');
  const authTabLogin = document.getElementById('authTabLogin');
  const authTabSignup = document.getElementById('authTabSignup');
  const authFormHeading = document.getElementById('authFormHeading');
  const authFormSub = document.getElementById('authFormSub');
  const authErrorBox = document.getElementById('authErrorBox');
  const authForm = document.getElementById('swasthyaAuthForm');
  const authNameWrap = document.getElementById('authNameWrap');
  const authNameInput = document.getElementById('authNameInput');
  const authEmailInput = document.getElementById('authEmailInput');
  const authPasswordInput = document.getElementById('authPasswordInput');
  const authTogglePassBtn = document.getElementById('authTogglePassBtn');
  const authStrengthWrap = document.getElementById('authStrengthWrap');
  const authStrengthBar = document.getElementById('authStrengthBar');
  const authStrengthText = document.getElementById('authStrengthText');
  const authConfirmWrap = document.getElementById('authConfirmWrap');
  const authConfirmInput = document.getElementById('authConfirmInput');
  const authSubmitBtn = document.getElementById('authSubmitBtn');

  let authMode = 'login'; // 'login' | 'signup'

  // 3. Compact Logged-In Account & Cloud Sync Sheet (no duplicate auth tabs)
  const existingAccountSheet = document.getElementById('authAccountSheet');
  if (existingAccountSheet) existingAccountSheet.remove();

  const accountBackdrop = document.createElement('div');
  accountBackdrop.className = 'sheet-backdrop';
  accountBackdrop.id = 'authAccountSheet';
  accountBackdrop.setAttribute('aria-hidden', 'true');
  accountBackdrop.innerHTML = `
    <div class="focus-sheet sheet-compact" role="dialog" aria-modal="true" aria-label="Swasthya Account">
      <div class="sheet-grab" aria-hidden="true"></div>
      <div class="sheet-head">
        <div style="display:flex;align-items:center;gap:10px;">
          <img src="./logo.svg" alt="Swasthya" style="width:32px;height:32px;border-radius:9px;" />
          <div>
            <span class="angle-badge">Swasthya Account</span>
            <h2 class="sheet-title">Cloud Sync &amp; Profile</h2>
          </div>
        </div>
        <button type="button" class="sb-close-btn" id="accCloseBtn" aria-label="Close">✕</button>
      </div>
      <div class="sheet-body">
        <div class="auth-account-card" style="display:flex;align-items:center;gap:12px;padding:14px;border-radius:16px;background:var(--bg);border:1px solid var(--border);">
          <div style="width:40px;height:40px;border-radius:12px;background:color-mix(in srgb,var(--mitti) 14%,transparent);color:var(--mitti);font-weight:800;display:flex;align-items:center;justify-content:center;" id="accAvatarLetter">S</div>
          <div style="min-width:0;flex:1;">
            <strong id="accUserName" style="display:block;font-size:0.95rem;">Sadhak</strong>
            <small id="accUserEmail" class="muted" style="display:block;font-size:0.78rem;overflow:hidden;text-overflow:ellipsis;">you@example.com</small>
            <span class="streak-pill" id="accSyncBadge" style="display:inline-block;margin-top:6px;">Cloud Synced</span>
          </div>
        </div>

        <p class="muted" id="accLastSyncText" style="font-size:0.8rem;line-height:1.5;margin:12px 0 14px;">
          Workouts, meals, Regular Thalis, water limits, and profile settings sync automatically to Cloudflare D1.
        </p>

        <div class="sw-auth-error" id="accountErrorBox" role="alert" hidden></div>
        <p class="muted" id="accountSuccessMsg" style="font-size:0.8rem;font-weight:700;color:var(--green);margin:0 0 12px;" hidden></p>

        <div style="display:flex;gap:10px;margin-top:8px;">
          <button type="button" class="btn btn-haldi" id="accSyncNowBtn" style="flex:1;">Sync Now</button>
          <button type="button" class="btn btn-danger" id="accLogoutBtn" style="flex:1;">Log Out</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(accountBackdrop);

  const accCloseBtn = accountBackdrop.querySelector('#accCloseBtn');
  const accAvatarLetter = accountBackdrop.querySelector('#accAvatarLetter');
  const accUserName = accountBackdrop.querySelector('#accUserName');
  const accUserEmail = accountBackdrop.querySelector('#accUserEmail');
  const accSyncBadge = accountBackdrop.querySelector('#accSyncBadge');
  const accLastSyncText = accountBackdrop.querySelector('#accLastSyncText');
  const accountErrorBox = accountBackdrop.querySelector('#accountErrorBox');
  const accountSuccessMsg = accountBackdrop.querySelector('#accountSuccessMsg');
  const accSyncNowBtn = accountBackdrop.querySelector('#accSyncNowBtn');
  const accLogoutBtn = accountBackdrop.querySelector('#accLogoutBtn');

  function showAuthError(infoOrCode) {
    if (!authErrorBox) return;
    authErrorBox.innerHTML = renderErrorBoxHtml(infoOrCode);
    authErrorBox.hidden = false;
  }

  function clearAuthError() {
    if (!authErrorBox) return;
    authErrorBox.hidden = true;
    authErrorBox.innerHTML = '';
  }

  function showAccountError(infoOrCode) {
    accountSuccessMsg.hidden = true;
    accountErrorBox.innerHTML = renderErrorBoxHtml(infoOrCode);
    accountErrorBox.hidden = false;
  }

  function clearAccountFeedback() {
    accountErrorBox.hidden = true;
    accountErrorBox.innerHTML = '';
    accountSuccessMsg.hidden = true;
    accountSuccessMsg.textContent = '';
  }

  function updateStrengthUI() {
    if (!authStrengthWrap || !authPasswordInput || authMode !== 'signup') return;
    const res = evaluatePasswordStrength(authPasswordInput.value);
    if (authStrengthBar) {
      authStrengthBar.style.width = `${res.pct}%`;
      authStrengthBar.style.background = res.color;
    }
    if (authStrengthText) {
      authStrengthText.textContent = res.hint;
    }
  }

  function setAuthMode(mode) {
    authMode = mode === 'signup' ? 'signup' : 'login';
    const isSignup = authMode === 'signup';

    authTabLogin?.classList.toggle('active', !isSignup);
    authTabLogin?.setAttribute('aria-selected', String(!isSignup));
    authTabSignup?.classList.toggle('active', isSignup);
    authTabSignup?.setAttribute('aria-selected', String(isSignup));

    if (authNameWrap) authNameWrap.hidden = !isSignup;
    if (authConfirmWrap) authConfirmWrap.hidden = !isSignup;
    if (authStrengthWrap) authStrengthWrap.hidden = !isSignup;

    if (authNameInput) authNameInput.required = isSignup;
    if (authConfirmInput) authConfirmInput.required = isSignup;
    if (authPasswordInput) {
      authPasswordInput.autocomplete = isSignup ? 'new-password' : 'current-password';
      authPasswordInput.placeholder = isSignup ? 'Min 8 chars (A-Z, a-z, 0-9/symbol)' : 'Enter your password';
    }

    if (authFormHeading) authFormHeading.textContent = isSignup ? 'Create your account' : 'Welcome back';
    if (authFormSub) {
      authFormSub.textContent = isSignup
        ? 'Existing local workouts, meals, and profile settings transfer into your account automatically.'
        : 'Sign in to sync your workouts, Thalis, and Sadhana history.';
    }
    if (authSubmitBtn) {
      authSubmitBtn.textContent = isSignup ? 'Create Account & Sync' : 'Sign In to Swasthya';
    }

    clearAuthError();
    if (isSignup) updateStrengthUI();
  }

  function openAuthScreen(mode = 'login') {
    if (!authScreen) return;
    setAuthMode(mode);
    authScreen.hidden = false;
    authScreen.setAttribute('aria-hidden', 'false');
    document.body.classList.add('auth-open');
    setTimeout(() => {
      if (mode === 'signup') authNameInput?.focus();
      else authEmailInput?.focus();
    }, 60);
  }

  function closeAuthScreen() {
    if (!authScreen) return;
    authScreen.hidden = true;
    authScreen.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('auth-open');
    clearAuthError();
  }

  function openAccountSheet() {
    clearAccountFeedback();
    updateAuthUI();
    accountBackdrop.classList.add('open');
    accountBackdrop.setAttribute('aria-hidden', 'false');
    document.body.classList.add('sheet-open');
  }

  function closeAccountSheet() {
    accountBackdrop.classList.remove('open');
    accountBackdrop.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.sheet-backdrop.open')) {
      document.body.classList.remove('sheet-open');
    }
  }

  // Compatible entry point for app.js / sidebar.js
  function openAuthSheet(mode = 'login') {
    if (activeAuthState.user) {
      openAccountSheet();
    } else {
      openAuthScreen(mode);
    }
  }

  function updateAuthUI() {
    const { user, syncStatus } = activeAuthState;

    if (user) {
      const firstName = String(user.name || 'Account').trim().split(/\s+/)[0];
      const dot = syncStatus === 'syncing' ? '• ' : syncStatus === 'error' ? '! ' : '';
      if (topbarAuthBtn) {
        topbarAuthBtn.textContent = `${dot}${firstName}`;
        topbarAuthBtn.title = `Signed in as ${user.email}`;
      }

      if (accAvatarLetter) accAvatarLetter.textContent = firstName.charAt(0).toUpperCase() || 'S';
      if (accUserName) accUserName.textContent = user.name || 'Sadhak';
      if (accUserEmail) accUserEmail.textContent = user.email || '';

      if (accSyncBadge) {
        if (syncStatus === 'syncing') accSyncBadge.textContent = 'Syncing to Cloud...';
        else if (syncStatus === 'error') accSyncBadge.textContent = 'Sync Retrying';
        else accSyncBadge.textContent = 'Cloud Synced ✓';
      }

      const lastTs = Number(localStorage.getItem(LAST_SYNC_KEY)) || 0;
      if (lastTs && accLastSyncText) {
        const formatted = new Date(lastTs).toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit'
        });
        accLastSyncText.textContent = `Last synced with Cloudflare D1 at ${formatted}. Changes save automatically.`;
      }
    } else if (topbarAuthBtn) {
      topbarAuthBtn.textContent = 'Sign In';
      topbarAuthBtn.title = 'Sign in or create a Swasthya account';
    }
  }

  // ==================== CLOUD SYNC ENGINE ====================
  let syncTimer = null;

  async function pushToCloud() {
    if (!activeAuthState.user || !activeAuthState.apiAvailable) return { ok: false };
    activeAuthState.syncStatus = 'syncing';
    updateAuthUI();

    try {
      const snapshot = collectLocalSnapshot();
      const res = await apiRequest('/api/sync', {
        method: 'PUT',
        body: JSON.stringify({ data: snapshot })
      });
      if (res?.updatedAt) {
        origSetItem.call(localStorage, LAST_SYNC_KEY, String(res.updatedAt));
      }
      activeAuthState.syncStatus = 'synced';
      updateAuthUI();
      return { ok: true };
    } catch (err) {
      activeAuthState.syncStatus = 'error';
      updateAuthUI();
      const errInfo = classifyAuthError({
        status: err.status || 0,
        serverMessage: err.serverMessage || err.message,
        error: err,
        context: 'session'
      });
      if (err.status === 401) {
        activeAuthState.user = null;
        updateAuthUI();
        showGlobalErrorBanner(errInfo, 7000);
      }
      return { ok: false, errInfo };
    }
  }

  function scheduleCloudSync() {
    if (!activeAuthState.user || !activeAuthState.apiAvailable) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(pushToCloud, 900);
  }

  function installAutoSyncHook() {
    if (storagePatchInstalled) return;
    storagePatchInstalled = true;

    Storage.prototype.setItem = function patchedSetItem(key, value) {
      origSetItem.call(this, key, value);
      if (this === window.localStorage && !isHydratingFromCloud && SYNC_KEYS.includes(key)) {
        scheduleCloudSync();
      }
    };

    Storage.prototype.removeItem = function patchedRemoveItem(key) {
      origRemoveItem.call(this, key);
      if (this === window.localStorage && !isHydratingFromCloud && SYNC_KEYS.includes(key)) {
        scheduleCloudSync();
      }
    };
  }

  // ==================== EVENT BINDINGS ====================
  topbarAuthBtn?.addEventListener('click', () => openAuthSheet('login'));
  accCloseBtn?.addEventListener('click', closeAccountSheet);
  accountBackdrop.addEventListener('click', (e) => {
    if (e.target === accountBackdrop) closeAccountSheet();
  });

  authTabLogin?.addEventListener('click', () => setAuthMode('login'));
  authTabSignup?.addEventListener('click', () => setAuthMode('signup'));

  authGuestBtn?.addEventListener('click', () => {
    try {
      sessionStorage.setItem(GUEST_DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
    closeAuthScreen();
  });

  authTogglePassBtn?.addEventListener('click', () => {
    if (!authPasswordInput) return;
    const isHidden = authPasswordInput.type === 'password';
    authPasswordInput.type = isHidden ? 'text' : 'password';
    authTogglePassBtn.textContent = isHidden ? 'Hide' : 'Show';
    authTogglePassBtn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
  });

  authPasswordInput?.addEventListener('input', updateStrengthUI);

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (accountBackdrop.classList.contains('open')) {
      closeAccountSheet();
    } else if (authScreen && !authScreen.hidden) {
      try {
        sessionStorage.setItem(GUEST_DISMISSED_KEY, '1');
      } catch {
        // ignore
      }
      closeAuthScreen();
    }
  });

  window.addEventListener('swasthya:open-auth', (e) => {
    openAuthSheet(e.detail?.mode || 'login');
  });

  // UNIFIED LOGIN / SIGNUP SUBMIT WITH PRECISE ERROR CODES
  authForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAuthError();

    const email = (authEmailInput?.value || '').trim();
    const password = authPasswordInput?.value || '';
    const name = (authNameInput?.value || '').trim();
    const confirm = authConfirmInput?.value || '';

    // Client-side validation (never mislabeled as server error)
    if (authMode === 'signup') {
      if (!name || !email || !password || !confirm) {
        showAuthError('SW-AUTH-106');
        return;
      }
      if (name.length < 2) {
        showAuthError(getErrorInfo('SW-DATA-402', 'Enter a display name with at least 2 characters.'));
        return;
      }
      if (!EMAIL_RE.test(email)) {
        showAuthError('SW-AUTH-105');
        return;
      }
      const strength = evaluatePasswordStrength(password);
      if (!strength.valid) {
        showAuthError('SW-AUTH-103');
        return;
      }
      if (password !== confirm) {
        showAuthError('SW-AUTH-104');
        return;
      }
    } else {
      if (!email || !password) {
        showAuthError('SW-AUTH-106');
        return;
      }
      if (!EMAIL_RE.test(email)) {
        showAuthError('SW-AUTH-105');
        return;
      }
    }

    if (!navigator.onLine) {
      showAuthError('SW-NET-201');
      return;
    }

    const busyLabel = authMode === 'signup' ? 'Creating account...' : 'Signing in...';
    if (authSubmitBtn) {
      authSubmitBtn.disabled = true;
      authSubmitBtn.textContent = busyLabel;
    }

    try {
      if (authMode === 'login') {
        const res = await apiRequest('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password })
        });
        activeAuthState.user = res.user;
        activeAuthState.apiAvailable = true;

        const syncRes = await apiRequest('/api/sync', { method: 'GET' });
        if (syncRes?.data && Object.keys(syncRes.data).length > 0) {
          applyCloudSnapshot(syncRes.data, syncRes.updatedAt, origSetItem, origRemoveItem);
        } else {
          ensureProfileName(res.user.name, origSetItem);
          await pushToCloud();
        }
        window.location.reload();
      } else {
        ensureProfileName(name, origSetItem);
        const initialData = collectLocalSnapshot();

        const res = await apiRequest('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, password, initialData })
        });
        activeAuthState.user = res.user;
        activeAuthState.apiAvailable = true;
        origSetItem.call(localStorage, LAST_SYNC_KEY, String(Date.now()));
        window.location.reload();
      }
    } catch (err) {
      if (err.isOfflineApi) {
        showAuthError(
          getErrorInfo(
            'SW-NET-201',
            'Cloud login requires the deployed Cloudflare Worker URL (or local Wrangler dev server). Click "Continue Offline" to use Swasthya locally.'
          )
        );
      } else {
        const info = classifyAuthError({
          status: err.status || 0,
          serverMessage: err.serverMessage || err.message,
          error: err,
          context: authMode
        });
        showAuthError(info);
      }
    } finally {
      if (authSubmitBtn) {
        authSubmitBtn.disabled = false;
        authSubmitBtn.textContent =
          authMode === 'signup' ? 'Create Account & Sync' : 'Sign In to Swasthya';
      }
    }
  });

  // MANUAL SYNC NOW
  accSyncNowBtn?.addEventListener('click', async () => {
    accSyncNowBtn.disabled = true;
    accSyncNowBtn.textContent = 'Syncing...';
    clearAccountFeedback();

    const result = await pushToCloud();
    if (result.ok) {
      accountSuccessMsg.textContent = '✓ All Swasthya data synced to Cloudflare D1.';
      accountSuccessMsg.hidden = false;
    } else {
      showAccountError(result.errInfo || 'SW-NET-201');
    }

    accSyncNowBtn.disabled = false;
    accSyncNowBtn.textContent = 'Sync Now';
  });

  // LOG OUT
  accLogoutBtn?.addEventListener('click', async () => {
    accLogoutBtn.disabled = true;
    accLogoutBtn.textContent = 'Logging out...';
    try {
      await pushToCloud();
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session cleanly even if offline
    }
    clearSyncedLocalData(origRemoveItem);
    try {
      sessionStorage.removeItem(GUEST_DISMISSED_KEY);
    } catch {
      // ignore
    }
    window.location.reload();
  });

  // ==================== BOOTSTRAP SESSION CHECK ====================
  async function checkSessionOnLoad() {
    installAutoSyncHook();
    try {
      const me = await apiRequest('/api/auth/me', { method: 'GET' });
      activeAuthState.apiAvailable = true;
      activeAuthState.user = me.user || null;

      if (activeAuthState.user) {
        activeAuthState.syncStatus = 'synced';
        updateAuthUI();

        const syncRes = await apiRequest('/api/sync', { method: 'GET' });
        const localLastSync = Number(localStorage.getItem(LAST_SYNC_KEY)) || 0;
        const cloudUpdatedAt = Number(syncRes?.updatedAt) || 0;

        if (syncRes?.data && cloudUpdatedAt > localLastSync + 1500) {
          applyCloudSnapshot(syncRes.data, cloudUpdatedAt, origSetItem, origRemoveItem);
          window.location.reload();
          return;
        }
        if (!syncRes?.data && Object.keys(collectLocalSnapshot()).length > 0) {
          await pushToCloud();
        }
      } else {
        updateAuthUI();
        const guestDismissed = sessionStorage.getItem(GUEST_DISMISSED_KEY) === '1';
        if (!guestDismissed) {
          openAuthScreen('login');
        }
      }
    } catch {
      // Static preview without Worker backend — stay functional offline
      activeAuthState.apiAvailable = false;
      activeAuthState.user = null;
      updateAuthUI();
    }
  }

  checkSessionOnLoad();

  return {
    openAuthSheet,
    getUser: () => activeAuthState.user
  };
}