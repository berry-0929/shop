import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp, openDatabase } from '../backend/server.js';

const database = openDatabase(':memory:');
const server = createApp({ database }).listen(0, '127.0.0.1');
await once(server, 'listening');
const baseUrl = `http://127.0.0.1:${server.address().port}`;
const recipient = {
  name: '김하늘',
  phone: '010-1234-5678',
  address: '서울시 중구 바람길 12',
};

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  database.close();
});

test('비회원 주문은 서버 가격으로 계산되어 접수됨', async () => {
  const response = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recipient,
      items: [
        { productId: 'P01', quantity: 1, price: 1 },
        { productId: 'P03', quantity: 1, price: 1 },
      ],
    }),
  });

  assert.equal(response.status, 201);
  const { order } = await response.json();
  assert.deepEqual(order, {
    id: 1,
    status: 'received',
    subtotal: 17000,
    shippingFee: 3000,
    total: 20000,
  });

  const savedOrder = { ...database.prepare(`
    SELECT user_id, recipient_name, recipient_phone, recipient_address,
      subtotal, shipping_fee, total, status
    FROM orders
    WHERE id = ?
  `).get(order.id) };
  assert.deepEqual(savedOrder, {
    user_id: null,
    recipient_name: recipient.name,
    recipient_phone: recipient.phone,
    recipient_address: recipient.address,
    subtotal: 17000,
    shipping_fee: 3000,
    total: 20000,
    status: 'received',
  });

  const savedItems = database.prepare(`
    SELECT product_id, product_name, unit_price, quantity
    FROM order_items
    WHERE order_id = ?
    ORDER BY id
  `).all(order.id).map((item) => ({ ...item }));
  assert.deepEqual(savedItems, [
    { product_id: 'P01', product_name: '머그컵', unit_price: 12000, quantity: 1 },
    { product_id: 'P03', product_name: '노트', unit_price: 5000, quantity: 1 },
  ]);
});

test('로그인한 회원의 주문은 계정과 연결됨', async () => {
  const email = 'order-member@example.com';
  const signupResponse = await fetch(`${baseUrl}/api/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'sample-pass-123' }),
  });
  assert.equal(signupResponse.status, 201);
  const cookie = signupResponse.headers.get('set-cookie').split(';')[0];

  const response = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: {
      Cookie: cookie,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      recipient,
      items: [{ productId: 'P02', quantity: 2 }],
    }),
  });

  assert.equal(response.status, 201);
  const { order } = await response.json();
  assert.deepEqual(order, {
    id: 2,
    status: 'received',
    subtotal: 18000,
    shippingFee: 3000,
    total: 21000,
  });
  const savedUserId = database.prepare(
    'SELECT user_id FROM orders WHERE id = ?',
  ).get(order.id).user_id;
  assert.equal(
    savedUserId,
    database.prepare('SELECT id FROM users WHERE email = ?').get(email).id,
  );
});

test('잘못된 상품, 수량, 배송 정보는 주문으로 저장하지 않음', async () => {
  const invalidOrders = [
    { recipient, items: [] },
    { recipient, items: [{ productId: 'P99', quantity: 1 }] },
    { recipient, items: [{ productId: 'P01', quantity: 100 }] },
    {
      recipient: { ...recipient, phone: '전화번호 아님' },
      items: [{ productId: 'P01', quantity: 1 }],
    },
  ];

  for (const order of invalidOrders) {
    const response = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order),
    });
    assert.equal(response.status, 400);
  }

  assert.equal(database.prepare('SELECT COUNT(*) AS count FROM orders').get().count, 2);
});
