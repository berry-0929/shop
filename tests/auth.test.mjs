import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp, openDatabase } from '../backend/server.js';

const database = openDatabase(':memory:');
const server = createApp({ database }).listen(0, '127.0.0.1');
await once(server, 'listening');
const baseUrl = `http://127.0.0.1:${server.address().port}`;

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  database.close();
});

test('회원가입, 로그인, 세션 확인, 로그아웃 흐름', async () => {
  const email = 'learner@example.com';
  const password = 'sample-pass-123';
  const signupResponse = await fetch(`${baseUrl}/api/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(signupResponse.status, 201);
  assert.deepEqual(await signupResponse.json(), { user: { email } });

  const storedUser = database.prepare(
    'SELECT email, password_salt, password_hash FROM users WHERE email = ?',
  ).get(email);
  assert.equal(storedUser.password_salt.length, 32);
  assert.equal(storedUser.password_hash.length, 128);
  assert.notEqual(storedUser.password_hash, password);

  const signupCookie = signupResponse.headers.get('set-cookie');
  assert.match(signupCookie, /HttpOnly/i);
  assert.match(signupCookie, /SameSite=Lax/i);
  const signupTokenCookie = signupCookie.split(';')[0];

  const sessionResponse = await fetch(`${baseUrl}/api/session`, {
    headers: { Cookie: signupTokenCookie },
  });
  assert.deepEqual(await sessionResponse.json(), { user: { email } });

  const duplicateResponse = await fetch(`${baseUrl}/api/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(duplicateResponse.status, 409);

  const loginResponse = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(loginResponse.status, 200);
  assert.deepEqual(await loginResponse.json(), { user: { email } });
  const loginCookie = loginResponse.headers.get('set-cookie').split(';')[0];

  const wrongPasswordResponse = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'wrong-password' }),
  });
  assert.equal(wrongPasswordResponse.status, 401);
  assert.deepEqual(await wrongPasswordResponse.json(), {
    error: '이메일 또는 비밀번호가 올바르지 않습니다.',
  });

  const logoutResponse = await fetch(`${baseUrl}/api/logout`, {
    method: 'POST',
    headers: { Cookie: loginCookie },
  });
  assert.equal(logoutResponse.status, 200);
  const loggedOutResponse = await fetch(`${baseUrl}/api/session`, {
    headers: { Cookie: loginCookie },
  });
  assert.deepEqual(await loggedOutResponse.json(), { user: null });

  const reloginResponse = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.deepEqual(await reloginResponse.json(), { user: { email } });
});

test('잘못된 이메일과 짧은 비밀번호는 가입되지 않음', async () => {
  const response = await fetch(`${baseUrl}/api/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'not-an-email', password: 'short' }),
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: '올바른 이메일 주소를 입력해 주세요.',
  });
  assert.equal(database.prepare('SELECT COUNT(*) AS count FROM users').get().count, 1);
});

test('숨김 데이터베이스 파일은 웹에서 내려받을 수 없음', async () => {
  const response = await fetch(`${baseUrl}/.data/baram-shop.sqlite`);
  assert.notEqual(response.status, 200);
});

test('프런트엔드 화면, 상품 데이터, 이미지가 서버에서 제공됨', async () => {
  const homeResponse = await fetch(`${baseUrl}/`);
  assert.equal(homeResponse.status, 200);
  assert.match(await homeResponse.text(), /<title>바람상점/);

  const productsResponse = await fetch(`${baseUrl}/products.json`);
  assert.equal(productsResponse.status, 200);
  assert.deepEqual(
    (await productsResponse.json()).map(({ id }) => id),
    ['P01', 'P02', 'P03'],
  );

  const imageResponse = await fetch(`${baseUrl}/images/mug.png`);
  assert.equal(imageResponse.status, 200);
  assert.match(imageResponse.headers.get('content-type'), /image\/png/);
});
