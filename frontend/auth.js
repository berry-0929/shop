const authToggle = document.querySelector('#auth-toggle');
const authDialog = document.querySelector('#auth-dialog');
const authClose = document.querySelector('#auth-close');
const authHeading = document.querySelector('#auth-heading');
const authStatus = document.querySelector('#auth-status');
const authFormView = document.querySelector('#auth-form-view');
const authSessionView = document.querySelector('#auth-session-view');
const authAccountEmail = document.querySelector('#auth-account-email');
const authModeLogin = document.querySelector('#auth-login-mode');
const authModeSignup = document.querySelector('#auth-signup-mode');
const authForm = document.querySelector('#auth-form');
const authEmail = document.querySelector('#auth-email');
const authPassword = document.querySelector('#auth-password');
const authConfirmField = document.querySelector('#auth-confirm-field');
const authConfirmPassword = document.querySelector('#auth-confirm-password');
const authSubmit = document.querySelector('#auth-submit');
const authLogout = document.querySelector('#auth-logout');

let currentUser = null;
let currentMode = 'login';
let authAvailable = false;

async function requestApi(endpoint, options = {}) {
  let response;
  const headers = { ...options.headers };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    response = await fetch(`/api/${endpoint}`, {
      ...options,
      credentials: 'same-origin',
      headers,
    });
  } catch (error) {
    throw new Error('서버에 연결할 수 없습니다. 로컬 서버를 실행해 주세요.', { cause: error });
  }

  let result;
  try {
    result = await response.json();
  } catch (error) {
    const message = response.status === 404
      ? '회원 기능 서버를 찾을 수 없습니다. 로컬 서버를 실행해 주세요.'
      : '서버 응답 형식이 올바르지 않습니다.';
    const responseError = new Error(message, { cause: error });
    responseError.status = response.status;
    throw responseError;
  }

  if (!response.ok) {
    const responseError = new Error(result.error || '요청을 처리하지 못했습니다.');
    responseError.status = response.status;
    throw responseError;
  }

  return result;
}

function validateAuthResult(result) {
  if (
    !result
    || typeof result !== 'object'
    || !('user' in result)
    || (
      result.user !== null
      && (
        typeof result.user !== 'object'
        || typeof result.user.email !== 'string'
      )
    )
  ) {
    throw new Error('회원 서버 응답 형식이 올바르지 않습니다.');
  }

  return result;
}

function setAuthStatus(message, isError = false) {
  authStatus.textContent = message;
  if (isError) {
    authStatus.dataset.state = 'error';
  } else {
    delete authStatus.dataset.state;
  }
}

function setMode(mode) {
  currentMode = mode;
  const isSignup = mode === 'signup';
  authModeLogin.setAttribute('aria-pressed', String(!isSignup));
  authModeSignup.setAttribute('aria-pressed', String(isSignup));
  authConfirmField.hidden = !isSignup;
  authConfirmPassword.required = isSignup;
  authPassword.autocomplete = isSignup ? 'new-password' : 'current-password';
  authSubmit.textContent = isSignup ? '회원가입' : '로그인';
  setAuthStatus('');
  authPassword.value = '';
  authConfirmPassword.value = '';
}

function showAccountState() {
  authHeading.textContent = '바람상점 계정';
  authToggle.setAttribute(
    'aria-label',
    currentUser ? `계정: ${currentUser.email}` : '회원 로그인',
  );
  authFormView.hidden = Boolean(currentUser) || !authAvailable;
  authSessionView.hidden = !currentUser;
  authAccountEmail.textContent = currentUser?.email || '';
}

function openAuthDialog() {
  setAuthStatus(currentUser
    ? '로그인되어 있습니다.'
    : '');
  showAccountState();

  if (!authAvailable) {
    setAuthStatus('회원 기능을 사용할 수 없습니다. PowerShell에서 npm start로 로컬 서버를 실행해 주세요.', true);
  } else if (!currentUser) {
    setMode('login');
  }

  authDialog.showModal();
}

async function handleSubmit(event) {
  event.preventDefault();
  if (!authForm.reportValidity()) {
    return;
  }

  if (currentMode === 'signup' && authPassword.value !== authConfirmPassword.value) {
    setAuthStatus('비밀번호가 서로 다릅니다. 다시 확인해 주세요.', true);
    return;
  }

  authSubmit.disabled = true;
  setAuthStatus('');
  try {
    const result = validateAuthResult(await requestApi(
      currentMode === 'signup' ? 'signup' : 'login',
      {
        method: 'POST',
        body: JSON.stringify({
          email: authEmail.value,
          password: authPassword.value,
        }),
      },
    ));
    currentUser = result.user;
    authAvailable = true;
    showAccountState();
    authPassword.value = '';
    authConfirmPassword.value = '';
    setAuthStatus(currentMode === 'signup'
      ? '회원가입이 완료되었습니다.'
      : '로그인되었습니다.');
    authDialog.close();
  } catch (error) {
    setAuthStatus(error.message, true);
  } finally {
    authSubmit.disabled = false;
  }
}

async function handleLogout() {
  authLogout.disabled = true;
  setAuthStatus('');
  try {
    await requestApi('logout', { method: 'POST' });
    currentUser = null;
    showAccountState();
    setMode('login');
    authDialog.close();
  } catch (error) {
    setAuthStatus(error.message, true);
  } finally {
    authLogout.disabled = false;
  }
}

export async function initializeAuth() {
  authToggle.addEventListener('click', openAuthDialog);
  authClose.addEventListener('click', () => authDialog.close());
  authModeLogin.addEventListener('click', () => setMode('login'));
  authModeSignup.addEventListener('click', () => setMode('signup'));
  authForm.addEventListener('submit', handleSubmit);
  authLogout.addEventListener('click', handleLogout);
  authDialog.addEventListener('close', () => {
    authPassword.value = '';
    authConfirmPassword.value = '';
  });

  try {
    const result = validateAuthResult(await requestApi('session'));
    currentUser = result.user;
    authAvailable = true;
    showAccountState();
  } catch (error) {
    authAvailable = false;
    currentUser = null;
    authToggle.setAttribute('aria-label', '회원 기능 안내');
    if (error.status !== 404) {
      console.error('회원 기능 서버를 확인할 수 없습니다.', error);
    }
  }

  return { user: currentUser };
}
