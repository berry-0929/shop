import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { isValidQuantity, summarize } from '../frontend/cart.js';

const BACKEND_ROOT = dirname(fileURLToPath(import.meta.url));
const FRONTEND_ROOT = resolve(BACKEND_ROOT, '..', 'frontend');
const PRODUCTS = JSON.parse(readFileSync(join(FRONTEND_ROOT, 'products.json'), 'utf8'));
const PRODUCT_BY_ID = new Map(PRODUCTS.map((product) => [product.id, product]));
const SESSION_COOKIE = 'baram_shop_session';
const SESSION_LIFETIME = 7 * 24 * 60 * 60 * 1000;
const PASSWORD_HASH_LENGTH = 64;
const DUMMY_SALT = Buffer.alloc(16, 0x5a).toString('hex');
const DUMMY_HASH = Buffer.alloc(PASSWORD_HASH_LENGTH);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const scrypt = promisify(scryptCallback);

export function openDatabase(databasePath = resolve(BACKEND_ROOT, '.data', 'baram-shop.sqlite')) {
  if (databasePath !== ':memory:') {
    mkdirSync(dirname(databasePath), { recursive: true });
  }

  const database = new DatabaseSync(databasePath);
  database.exec('PRAGMA foreign_keys = ON;');
  if (databasePath !== ':memory:') {
    database.exec('PRAGMA journal_mode = WAL;');
  }
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS auth_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS auth_sessions_expiry
      ON auth_sessions (expires_at);

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      recipient_name TEXT NOT NULL,
      recipient_phone TEXT NOT NULL,
      recipient_address TEXT NOT NULL,
      subtotal INTEGER NOT NULL CHECK (subtotal >= 0),
      shipping_fee INTEGER NOT NULL CHECK (shipping_fee >= 0),
      total INTEGER NOT NULL CHECK (total >= 0),
      status TEXT NOT NULL DEFAULT 'received',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS orders_user_created
      ON orders (user_id, created_at);

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
      quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 99)
    );
  `);
  return database;
}

function hashSessionToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function readSessionToken(request) {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) {
    return null;
  }

  const cookie = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  const token = cookie?.slice(SESSION_COOKIE.length + 1);
  return token && /^[A-Za-z0-9_-]{43}$/u.test(token) ? token : null;
}

function createSession(database, response, userId) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = Date.now() + SESSION_LIFETIME;
  database.prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').run(Date.now());
  database.prepare(`
    INSERT INTO auth_sessions (token_hash, user_id, expires_at)
    VALUES (?, ?, ?)
  `).run(hashSessionToken(token), userId, expiresAt);
  response.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_LIFETIME,
  });
}

function getSessionUser(database, request) {
  const token = readSessionToken(request);
  if (!token) {
    return null;
  }

  return database.prepare(`
    SELECT users.id, users.email
    FROM auth_sessions
    JOIN users ON users.id = auth_sessions.user_id
    WHERE auth_sessions.token_hash = ? AND auth_sessions.expires_at > ?
  `).get(hashSessionToken(token), Date.now()) || null;
}

function readCredentials(body) {
  return {
    email: typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '',
    password: typeof body?.password === 'string' ? body.password : '',
  };
}

function validEmail(email) {
  return email.length <= 254 && EMAIL_PATTERN.test(email);
}

function validPassword(password) {
  const byteLength = Buffer.byteLength(password, 'utf8');
  return byteLength >= 8 && byteLength <= 128;
}

function validateOrder(body) {
  const recipient = body?.recipient;
  const name = typeof recipient?.name === 'string' ? recipient.name.trim() : '';
  const phone = typeof recipient?.phone === 'string' ? recipient.phone.trim() : '';
  const address = typeof recipient?.address === 'string' ? recipient.address.trim() : '';

  if (!name || name.length > 80) {
    return { error: '받는 분 이름을 입력해 주세요. (최대 80자)' };
  }
  if (!/^[0-9+() -]{8,30}$/u.test(phone)) {
    return { error: '전화번호를 확인해 주세요.' };
  }
  if (!address || address.length > 300) {
    return { error: '주소를 입력해 주세요. (최대 300자)' };
  }
  if (
    !Array.isArray(body?.items)
    || body.items.length === 0
    || body.items.length > PRODUCTS.length
  ) {
    return { error: '주문할 상품을 장바구니에 담아 주세요.' };
  }

  const seenProductIds = new Set();
  const items = [];
  for (const item of body.items) {
    if (
      !item
      || typeof item !== 'object'
      || !PRODUCT_BY_ID.has(item.productId)
      || !isValidQuantity(item.quantity)
      || seenProductIds.has(item.productId)
    ) {
      return { error: '주문 상품이나 수량이 올바르지 않습니다.' };
    }

    seenProductIds.add(item.productId);
    items.push({ productId: item.productId, quantity: item.quantity });
  }

  return {
    data: {
      recipient: { name, phone, address },
      items,
    },
  };
}

function saveOrder(database, orderData, userId) {
  const totals = summarize(orderData.items, PRODUCTS);
  database.exec('BEGIN IMMEDIATE');

  try {
    const result = database.prepare(`
      INSERT INTO orders (
        user_id,
        recipient_name,
        recipient_phone,
        recipient_address,
        subtotal,
        shipping_fee,
        total
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      orderData.recipient.name,
      orderData.recipient.phone,
      orderData.recipient.address,
      totals.subtotal,
      totals.shipping,
      totals.payable,
    );
    const orderId = Number(result.lastInsertRowid);
    const insertItem = database.prepare(`
      INSERT INTO order_items (
        order_id,
        product_id,
        product_name,
        unit_price,
        quantity
      )
      VALUES (?, ?, ?, ?, ?)
    `);

    for (const item of orderData.items) {
      const product = PRODUCT_BY_ID.get(item.productId);
      insertItem.run(orderId, product.id, product.name, product.price, item.quantity);
    }

    database.exec('COMMIT');
    return {
      id: orderId,
      status: 'received',
      subtotal: totals.subtotal,
      shippingFee: totals.shipping,
      total: totals.payable,
    };
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

export function createApp({ database = openDatabase() } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' },
  });
  const orderLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: '주문 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' },
  });

  app.get('/api/session', (request, response) => {
    database.prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').run(Date.now());
    const user = getSessionUser(database, request);
    response.json({ user: user ? { email: user.email } : null });
  });

  app.post('/api/orders', orderLimiter, (request, response) => {
    const validated = validateOrder(request.body);
    if (validated.error) {
      response.status(400).json({ error: validated.error });
      return;
    }

    const user = getSessionUser(database, request);
    const order = saveOrder(database, validated.data, user?.id || null);
    response.status(201).json({ order });
  });

  app.post('/api/signup', authLimiter, async (request, response) => {
    const { email, password } = readCredentials(request.body);
    if (!validEmail(email)) {
      response.status(400).json({ error: '올바른 이메일 주소를 입력해 주세요.' });
      return;
    }
    if (!validPassword(password)) {
      response.status(400).json({ error: '비밀번호는 8자 이상, 128바이트 이하여야 합니다.' });
      return;
    }

    const salt = randomBytes(16).toString('hex');
    const passwordHash = await scrypt(password, salt, PASSWORD_HASH_LENGTH);
    try {
      const result = database.prepare(`
        INSERT INTO users (email, password_salt, password_hash)
        VALUES (?, ?, ?)
      `).run(email, salt, passwordHash.toString('hex'));
      const userId = Number(result.lastInsertRowid);
      createSession(database, response, userId);
      response.status(201).json({ user: { email } });
    } catch (error) {
      if (error.code === 'ERR_SQLITE_ERROR' && error.errcode === 2067) {
        response.status(409).json({ error: '이미 가입된 이메일 주소입니다.' });
        return;
      }
      throw error;
    }
  });

  app.post('/api/login', authLimiter, async (request, response) => {
    const { email, password } = readCredentials(request.body);
    const user = validEmail(email)
      ? database.prepare(`
        SELECT id, email, password_salt, password_hash
        FROM users
        WHERE email = ?
      `).get(email)
      : null;
    const passwordWithinLimit = Buffer.byteLength(password, 'utf8') <= 128;
    const salt = user?.password_salt || DUMMY_SALT;
    const passwordHash = await scrypt(
      passwordWithinLimit ? password : '',
      salt,
      PASSWORD_HASH_LENGTH,
    );
    const storedHash = user ? Buffer.from(user.password_hash, 'hex') : DUMMY_HASH;
    const passwordMatches = timingSafeEqual(passwordHash, storedHash);

    if (!user || !passwordWithinLimit || !passwordMatches) {
      response.status(401).json({ error: '이메일 또는 비밀번호가 올바르지 않습니다.' });
      return;
    }

    createSession(database, response, user.id);
    response.json({ user: { email: user.email } });
  });

  app.post('/api/logout', (request, response) => {
    const token = readSessionToken(request);
    if (token) {
      database.prepare('DELETE FROM auth_sessions WHERE token_hash = ?')
        .run(hashSessionToken(token));
    }

    response.clearCookie(SESSION_COOKIE, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    });
    response.json({ ok: true });
  });

  app.use('/api', (request, response) => {
    response.status(404).json({ error: '요청한 API를 찾을 수 없습니다.' });
  });

  app.use(express.static(FRONTEND_ROOT, { dotfiles: 'deny' }));
  app.use((request, response) => {
    response.status(404).send('페이지를 찾을 수 없습니다.');
  });

  app.use((error, request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }
    if (error.type === 'entity.parse.failed') {
      response.status(400).json({ error: '요청 형식이 올바르지 않습니다.' });
      return;
    }
    if (error.type === 'entity.too.large') {
      response.status(413).json({ error: '요청 데이터가 너무 큽니다.' });
      return;
    }

    console.error('서버 요청 처리 중 오류가 발생했습니다.', error);
    response.status(500).json({ error: '서버에서 요청을 처리하지 못했습니다.' });
  });

  return app;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8080);
  const host = process.env.HOST || '127.0.0.1';
  const database = process.env.DATABASE_PATH
    ? openDatabase(process.env.DATABASE_PATH)
    : openDatabase();
  const app = createApp({ database });
  app.listen(port, host, () => {
    console.log(`바람상점 서버 실행 중: http://${host}:${port}`);
  });
}
