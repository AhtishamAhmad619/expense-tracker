process.env.JWT_SECRET = 'test-secret';
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');

let db;
beforeAll(async () => {
  db = await MongoMemoryServer.create();
  await mongoose.connect(db.getUri());
});
afterAll(async () => { await mongoose.disconnect(); await db?.stop(); });

async function newUser(email) {
  const res = await request(app).post('/api/auth/register').send({ name: 'T', email, password: 'password123' });
  const h = { Authorization: `Bearer ${res.body.token}` };
  const accounts = (await request(app).get('/api/accounts').set(h)).body;
  const cats = (await request(app).get('/api/categories').set(h)).body;
  return { h, tx: { type: 'expense', amount: 2500, account: accounts[0]._id, category: cats.find((c) => c.type === 'expense')._id } };
}

test('rejects requests without a token', async () => {
  await request(app).get('/api/transactions').expect(401);
});

test('login works and a wrong password fails', async () => {
  await newUser('login@test.com');
  await request(app).post('/api/auth/login').send({ email: 'login@test.com', password: 'password123' }).expect(200);
  await request(app).post('/api/auth/login').send({ email: 'login@test.com', password: 'wrong' }).expect(401);
});

test('CRUD works and users are isolated', async () => {
  const a = await newUser('a@test.com');
  const b = await newUser('b@test.com');
  const { body } = await request(app).post('/api/transactions').set(a.h).send(a.tx).expect(201);
  const url = `/api/transactions/${body._id}`;

  await request(app).patch(url).set(b.h).send({ amount: 1 }).expect(404);
  await request(app).delete(url).set(b.h).expect(404);
  await request(app).post('/api/transactions').set(b.h).send(a.tx).expect(400);
  expect((await request(app).get('/api/transactions').set(b.h)).body.total).toBe(0);

  await request(app).patch(url).set(a.h).send({ amount: 3000 }).expect(200);
  await request(app).delete(url).set(a.h).expect(204);
});

test('recurring, budgets, analytics and CSV stay per user', async () => {
  const a = await newUser('r@test.com');
  const b = await newUser('s@test.com');
  await request(app).post('/api/recurring').set(a.h)
    .send({ ...a.tx, note: '=1+1', frequency: 'monthly', startDate: '2026-01-31' }).expect(201);
  const list = (await request(app).get('/api/transactions?limit=100').set(a.h)).body;
  expect(list.items.map((t) => t.date.slice(0, 10))).toContain('2026-02-28');

  await request(app).put('/api/budgets').set(a.h).send({ month: '2026-02', amount: 2000 }).expect(200);
  const [budget] = (await request(app).get('/api/budgets?month=2026-02').set(a.h)).body;
  expect(budget).toMatchObject({ spent: 2500, percent: 125, warning: 100 });

  const q = '/api/analytics?from=2026-02-01&to=2026-02-28&unit=month';
  expect((await request(app).get(q).set(a.h)).body.expense).toBe(2500);
  expect((await request(app).get(q).set(b.h)).body.expense).toBe(0);
  expect((await request(app).get('/api/transactions/export').set(a.h)).text).toContain("'=1+1");
  expect((await request(app).get('/api/accounts').set(a.h)).body[0].balance).toBeLessThan(0);
  await request(app).delete(`/api/accounts/${a.tx.account}`).set(b.h).expect(404);
  await request(app).delete(`/api/accounts/${a.tx.account}`).set(a.h).expect(409);
});
