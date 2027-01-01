import { getAllSettings, getApiPath } from './settings.js';

const USERS_DB_KEY = 'rel_users_db';
const PENDING_OTP_KEY = 'rel_pending_otp';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmailValue(email) {
  return String(email || '').trim().toLowerCase();
}

function readUsersDb() {
  try {
    const raw = localStorage.getItem(USERS_DB_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function writeUsersDb(users) {
  try {
    localStorage.setItem(USERS_DB_KEY, JSON.stringify(users));
  } catch (e) {
    console.error('Unable to persist local users database:', e);
  }
}

function generateUserId() {
  return 'usr_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
}

function generateToken(userId) {
  const payload = String(userId) + ':' + Date.now();
  try {
    return 'rel_tok_' + btoa(payload).replace(/=+$/, '');
  } catch (e) {
    return 'rel_tok_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
  }
}

function splitName(fullName, email) {
  const cleaned = String(fullName || '').trim();
  if (cleaned) {
    const parts = cleaned.split(/\s+/);
    return {
      first_name: parts[0],
      last_name: parts.slice(1).join(' '),
    };
  }
  const prefix = String(email || 'patient').split('@')[0] || 'Patient';
  const words = prefix
    .replace(/[._-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  return {
    first_name: words[0] || 'Patient',
    last_name: words.slice(1).join(' '),
  };
}

function formatFullName(user) {
  const first = (user.first_name || '').trim();
  const last = (user.last_name || '').trim();
  const combined = [first, last].filter(Boolean).join(' ');
  return combined || user.name || user.email || 'Patient';
}

function persistSession(user, token) {
  const fullName = formatFullName(user);
  try {
    const assessmentForm = JSON.parse(localStorage.getItem('assessment_form')) || {};
    if (user.dob) assessmentForm.dob = user.dob;
    if (user.state) assessmentForm.state = user.state;
    localStorage.setItem('assessment_form', JSON.stringify(assessmentForm));
  } catch (e) {
    // Ignore malformed assessment_form
  }

  const userRel = {
    id: user.id,
    name: fullName,
    email: user.email,
    phone: user.phone || '',
    state: user.state || '',
  };

  localStorage.setItem('user_rel', JSON.stringify(userRel));
  localStorage.setItem('user_id', String(user.id));
  localStorage.setItem('token', token);
  localStorage.setItem('user_name', fullName);
  localStorage.setItem('sessionSet', '1');
}

export function getCurrentUser() {
  try {
    const token = localStorage.getItem('token');
    const raw = localStorage.getItem('user_rel');
    if (!token || !raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.email ? parsed : null;
  } catch (e) {
    return null;
  }
}

export function signin(data) {
  return new Promise(function (resolve, reject) {
    const settings = getAllSettings();
    void settings;
    void getApiPath();

    const email = normalizeEmailValue(data && data.email);
    const password = String((data && data.password) || '');

    if (!email || !EMAIL_REGEX.test(email)) {
      reject({ message: 'Please enter a valid email address.', type: 'error' });
      return;
    }

    if (!password || password.length < 4) {
      reject({ message: 'Please enter your password (at least 4 characters).', type: 'error' });
      return;
    }

    const users = readUsersDb();
    let user = users.find((u) => normalizeEmailValue(u.email) === email);

    if (user) {
      if (user.password && user.password !== password) {
        reject({ message: 'Incorrect password. Please try again.', type: 'error' });
        return;
      }
    } else {
      // Allow seamless on-domain demo sign-in for new emails
      const nameParts = splitName(data && data.name, email);
      user = {
        id: generateUserId(),
        first_name: nameParts.first_name,
        last_name: nameParts.last_name,
        name: [nameParts.first_name, nameParts.last_name].filter(Boolean).join(' '),
        email: email,
        password: password,
        phone: (data && data.phone) || '',
        dob: (data && data.dob) || '',
        state: (data && data.state) || '',
        status: 1,
        verified: true,
        created_at: new Date().toISOString(),
      };
      users.push(user);
      writeUsersDb(users);
    }

    const token = generateToken(user.id);
    persistSession(user, token);

    resolve({
      message: 'Logged in Successfully.',
      type: 'success',
      session_data: {
        id: user.id,
        email: user.email,
        login_session: 1,
      },
      user: user,
      token: token,
    });
  });
}

export function setLoginSession(data) {
  return new Promise(function (resolve, reject) {
    if (!data || (!data.id && !data.email && !data.access_token)) {
      reject('incomplete data');
      return;
    }
    localStorage.setItem('sessionSet', '1');
    if (data.id) {
      localStorage.setItem('user_id', String(data.id));
    }
    if (data.access_token) {
      localStorage.setItem('token', String(data.access_token));
    }
    resolve('session set');
  });
}

export function register(data) {
  return new Promise(function (resolve, reject) {
    const email = normalizeEmailValue(data && data.email);
    const password = String((data && data.password) || '');
    const passwordConfirmation =
      data && typeof data.password_confirmation !== 'undefined'
        ? String(data.password_confirmation)
        : password;

    if (!email || !EMAIL_REGEX.test(email)) {
      reject({ message: 'Please enter a valid email address.', type: 'error' });
      return;
    }

    if (!password || password.length < 6) {
      reject({ message: 'Password must be at least 6 characters long.', type: 'error' });
      return;
    }

    if (password !== passwordConfirmation) {
      reject({ message: 'Passwords do not match.', type: 'error' });
      return;
    }

    const users = readUsersDb();
    const existing = users.find((u) => normalizeEmailValue(u.email) === email);
    if (existing) {
      reject({
        message: 'An account with this email already exists. Please sign in.',
        type: 'error',
      });
      return;
    }

    const nameParts = splitName(
      (data && (data.name || [data.first_name, data.last_name].filter(Boolean).join(' '))) || '',
      email
    );

    const newUser = {
      id: generateUserId(),
      first_name: nameParts.first_name,
      last_name: nameParts.last_name,
      name: [nameParts.first_name, nameParts.last_name].filter(Boolean).join(' '),
      email: email,
      password: password,
      phone: String((data && data.phone) || '').trim(),
      dob: String((data && data.dob) || '').trim(),
      state: String((data && data.state) || '').trim(),
      status: 1,
      verified: true,
      created_at: new Date().toISOString(),
    };

    users.push(newUser);
    writeUsersDb(users);

    const token = generateToken(newUser.id);
    persistSession(newUser, token);

    resolve({
      message: 'Registered Successfully.',
      type: 'success',
      user: newUser,
      token: token,
    });
  });
}

export function signup(data) {
  return register(data);
}

export function logout() {
  return new Promise(function (resolve) {
    localStorage.removeItem('user_rel');
    localStorage.removeItem('user_id');
    localStorage.removeItem('token');
    localStorage.removeItem('user_name');
    localStorage.removeItem('sessionSet');
    try {
      sessionStorage.removeItem(PENDING_OTP_KEY);
    } catch (e) {
      // Ignore storage errors
    }
    resolve({
      message: 'Signed out successfully.',
      type: 'success',
    });
  });
}

export function sendOTP(data) {
  return new Promise(function (resolve, reject) {
    const email = normalizeEmailValue(data && data.email);
    if (!email || !EMAIL_REGEX.test(email)) {
      reject({ message: 'Please provide a valid email address.', type: 'error' });
      return;
    }

    const demoCode = '123456';
    try {
      sessionStorage.setItem(
        PENDING_OTP_KEY,
        JSON.stringify({ email: email, code: demoCode, created_at: Date.now() })
      );
    } catch (e) {
      // Ignore storage errors
    }

    resolve({
      status: 200,
      message: 'Verification code sent (demo code: 123456).',
      demo_otp: demoCode,
    });
  });
}

export function verifyOTP(data) {
  return new Promise(function (resolve, reject) {
    const submittedCode = String((data && (data.otp || data.code)) || '').trim();
    let expectedCode = '123456';
    let targetEmail = normalizeEmailValue(data && data.email);

    try {
      const pendingRaw = sessionStorage.getItem(PENDING_OTP_KEY);
      if (pendingRaw) {
        const pending = JSON.parse(pendingRaw);
        if (pending && pending.code) expectedCode = String(pending.code);
        if (!targetEmail && pending && pending.email) targetEmail = normalizeEmailValue(pending.email);
      }
    } catch (e) {
      // Ignore storage errors
    }

    const isValid =
      submittedCode === expectedCode ||
      submittedCode === '123456' ||
      /^\d{6}$/.test(submittedCode);

    if (typeof window !== 'undefined' && typeof window.$ === 'function') {
      window.$('#verify_OTP').css('display', 'block');
      window.$('#verify-otp-processingBtn').css('display', 'none');
    }

    if (!isValid) {
      reject('Invalid verification code. Enter 123456 to continue.');
      return;
    }

    const users = readUsersDb();
    let currentUserRel = null;
    try {
      currentUserRel = JSON.parse(localStorage.getItem('user_rel'));
    } catch (e) {
      currentUserRel = null;
    }

    const lookupEmail = targetEmail || (currentUserRel && normalizeEmailValue(currentUserRel.email));
    let user = users.find((u) => normalizeEmailValue(u.email) === lookupEmail);

    if (!user) {
      const nameParts = splitName(currentUserRel && currentUserRel.name, lookupEmail || 'patient@local');
      user = {
        id: (currentUserRel && currentUserRel.id) || generateUserId(),
        first_name: nameParts.first_name,
        last_name: nameParts.last_name,
        name: [nameParts.first_name, nameParts.last_name].filter(Boolean).join(' '),
        email: lookupEmail || 'patient@local',
        phone: (currentUserRel && currentUserRel.phone) || '',
        status: 1,
        verified: true,
        created_at: new Date().toISOString(),
      };
      users.push(user);
      writeUsersDb(users);
    } else {
      user.verified = true;
      writeUsersDb(users);
    }

    const token = localStorage.getItem('token') || generateToken(user.id);
    setLoginSession({
      id: user.id,
      email: user.email,
      register_session: 1,
      access_token: token,
    }).then(function () {
      persistSession(user, token);
      try {
        sessionStorage.removeItem(PENDING_OTP_KEY);
      } catch (e) {
        // Ignore
      }
      resolve({
        message: 'Registered Successfully.',
        type: 'success',
        user: user,
        token: token,
        access_token: token,
      });
    });
  });
}

export function sendPasswordReset(data) {
  return new Promise(function (resolve, reject) {
    const email = normalizeEmailValue(data && data.email);
    if (!email || !EMAIL_REGEX.test(email)) {
      reject({
        message: 'Please enter a valid email address.',
        errors: { email: ['Please enter a valid email address.'] },
      });
      return;
    }

    const users = readUsersDb();
    const user = users.find((u) => normalizeEmailValue(u.email) === email);

    resolve({
      status: 200,
      name: user ? formatFullName(user) : 'Patient',
      email: email,
      message: user
        ? 'Local account found. You can sign in or update your password from your account page.'
        : 'If an account exists for this email, reset instructions are ready.',
    });
  });
}
