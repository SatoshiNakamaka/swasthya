// Swasthya Unified Error Code Registry & Human-Readable Classifier
// Distinguishes user input mistakes, auth failures, offline states, 3D/WebGL issues, and true server outages.

export const ERROR_CATALOG = {
  // Authentication & Account (SW-AUTH-1xx)
  'SW-AUTH-101': {
    title: 'Incorrect Email or Password',
    message: 'The email or password you entered does not match our records. Check Caps Lock and try again.'
  },
  'SW-AUTH-102': {
    title: 'Account Already Exists',
    message: 'An account is already registered with this email. Switch to Sign In instead.'
  },
  'SW-AUTH-103': {
    title: 'Weak Password',
    message: 'Use at least 8 characters with uppercase, lowercase, and a number or symbol.'
  },
  'SW-AUTH-104': {
    title: 'Passwords Do Not Match',
    message: 'The confirmation password does not match. Re-enter both fields carefully.'
  },
  'SW-AUTH-105': {
    title: 'Invalid Email Address',
    message: 'Enter a valid email format (for example, name@domain.com).'
  },
  'SW-AUTH-106': {
    title: 'Missing Required Fields',
    message: 'Please fill in all required fields before continuing.'
  },
  'SW-AUTH-107': {
    title: 'Session Expired',
    message: 'You were signed out for security. Sign in again to resume syncing.'
  },
  'SW-AUTH-108': {
    title: 'Too Many Attempts',
    message: 'Too many failed tries in a row. Wait a minute before trying again.'
  },

  // Network & Connectivity (SW-NET-2xx)
  'SW-NET-201': {
    title: 'No Internet Connection',
    message: 'Your device appears offline. Reconnect to Wi-Fi or mobile data and retry.'
  },
  'SW-NET-202': {
    title: 'Connection Timed Out',
    message: 'Your network took too long to respond. Check your signal and try again.'
  },

  // 3D Shareera & Graphics (SW-3D-3xx)
  'SW-3D-301': {
    title: '3D Model Could Not Load',
    message: 'Could not download the 3D physique file. Showing the sculpted fallback model instead.'
  },
  'SW-3D-302': {
    title: '3D Graphics Unavailable',
    message: 'WebGL is disabled or unsupported in this browser. Enable hardware acceleration to view the 3D Shareera.'
  },

  // Local Storage & Input Validation (SW-DATA-4xx)
  'SW-DATA-401': {
    title: 'Browser Storage Restricted',
    message: 'Could not save data locally. Check if storage is full or if private/incognito restrictions are active.'
  },
  'SW-DATA-402': {
    title: 'Invalid Entry',
    message: 'One or more values are outside the valid range. Double-check your inputs.'
  },

  // Server & Backend (SW-SRV-5xx)
  'SW-SRV-500': {
    title: 'Swasthya Service Temporarily Unavailable',
    message: 'Our server ran into a temporary issue. Your local data is safe — try again in a moment.'
  },

  // Camera & AI Scanner (SW-AI-6xx)
  'SW-AI-601': {
    title: 'API Key Missing or Invalid',
    message: 'Your Gemini Vision API key was rejected or not set. Verify it in the scanner settings.'
  },
  'SW-AI-602': {
    title: 'Camera Access Denied',
    message: 'Browser camera permission is blocked. Allow camera access in site settings and reload.'
  }
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function getErrorInfo(code, overrideMessage = '') {
  const entry = ERROR_CATALOG[code] || ERROR_CATALOG['SW-SRV-500'];
  return {
    code: ERROR_CATALOG[code] ? code : 'SW-SRV-500',
    title: entry.title,
    message: overrideMessage || entry.message
  };
}

/**
 * Classifies authentication HTTP responses and network exceptions into precise user-friendly codes.
 * Prevents wrong passwords or offline connections from ever being mislabeled as "server errors".
 */
export function classifyAuthError({ status = 0, serverMessage = '', error = null, context = 'login' } = {}) {
  if (error) {
    if (error.name === 'AbortError' || /timeout/i.test(String(error.message || ''))) {
      return getErrorInfo('SW-NET-202');
    }
    if (!navigator.onLine || error instanceof TypeError || /failed to fetch|network/i.test(String(error.message || ''))) {
      return getErrorInfo('SW-NET-201');
    }
  }

  const msg = String(serverMessage || '').toLowerCase();

  if (status === 429 || /rate limit|too many/i.test(msg)) {
    return getErrorInfo('SW-AUTH-108');
  }
  if (status === 409 || /already exists|already registered|duplicate|in use|taken/i.test(msg)) {
    return getErrorInfo('SW-AUTH-102');
  }
  if (status === 401 || /invalid.*(password|credential|email|login)|wrong password|incorrect|no account|user not found/i.test(msg)) {
    return context === 'session'
      ? getErrorInfo('SW-AUTH-107')
      : getErrorInfo('SW-AUTH-101');
  }
  if (status === 400 || status === 422) {
    if (/password/i.test(msg)) return getErrorInfo('SW-AUTH-103');
    if (/email/i.test(msg)) return getErrorInfo('SW-AUTH-105');
    if (/missing|required/i.test(msg)) return getErrorInfo('SW-AUTH-106');
    return getErrorInfo('SW-DATA-402', serverMessage || '');
  }
  if (status >= 500) {
    return getErrorInfo('SW-SRV-500');
  }
  if (!navigator.onLine) {
    return getErrorInfo('SW-NET-201');
  }

  return context === 'login'
    ? getErrorInfo('SW-AUTH-101')
    : getErrorInfo('SW-SRV-500');
}

export function renderErrorBoxHtml(infoOrCode) {
  const info = typeof infoOrCode === 'string' ? getErrorInfo(infoOrCode) : infoOrCode;
  return `
    <div class="sw-err-head">
      <span class="sw-err-code">${escapeHtml(info.code)}</span>
      <strong class="sw-err-title">${escapeHtml(info.title)}</strong>
    </div>
    <p class="sw-err-msg">${escapeHtml(info.message)}</p>
  `;
}

let bannerTimer = null;

export function showGlobalErrorBanner(codeOrInfo, durationMs = 6000) {
  const info = typeof codeOrInfo === 'string' ? getErrorInfo(codeOrInfo) : codeOrInfo;
  let host = document.getElementById('swasthyaErrorBanner');

  if (!host) {
    host = document.createElement('div');
    host.id = 'swasthyaErrorBanner';
    host.className = 'sw-global-err';
    host.setAttribute('role', 'alert');
    document.body.appendChild(host);
  }

  host.innerHTML = `
    <div class="sw-global-err-body">
      ${renderErrorBoxHtml(info)}
    </div>
    <button type="button" class="sw-global-err-close" aria-label="Dismiss error">✕</button>
  `;

  host.querySelector('.sw-global-err-close')?.addEventListener('click', () => {
    host.classList.remove('open');
  });

  requestAnimationFrame(() => host.classList.add('open'));

  clearTimeout(bannerTimer);
  if (durationMs > 0) {
    bannerTimer = setTimeout(() => host.classList.remove('open'), durationMs);
  }
}