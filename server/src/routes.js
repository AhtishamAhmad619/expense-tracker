const router = require('express').Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const { User, Account, Category, Transaction } = require('./models');
const { auth, validate } = require('./middleware');
const s = require('./schemas');

const fail = (status, message) => Object.assign(new Error(message), { status });
const session = (user) => ({
  token: jwt.sign({}, process.env.JWT_SECRET, { subject: String(user._id), expiresIn: '1d' }),
  user: { id: user._id, name: user.name, email: user.email },
});
const defaults = {
  expense: ['Food', 'Travel', 'Shopping', 'Bills', 'Rent', 'Entertainment', 'Health', 'Education', 'Subscription', 'Other'],
  income: ['Salary', 'Freelance', 'Business', 'Investment', 'Gift', 'Other'],
};
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20 });

router.post('/auth/register', limiter, validate(s.register), async (req, res) => {
  const { name, password } = req.valid;
  const email = req.valid.email.toLowerCase();
  if (await User.exists({ email })) throw fail(409, 'Email already registered');
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12) });
  await Account.create({ user: user._id, name: 'Cash', kind: 'Cash' });
  await Category.insertMany(Object.entries(defaults).flatMap(([type, names]) =>
    names.map((n) => ({ user: user._id, type, name: n }))));
  res.status(201).json(session(user));
});

router.post('/auth/login', limiter, validate(s.login), async (req, res) => {
  const user = await User.findOne({ email: req.valid.email.toLowerCase() }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(req.valid.password, user.passwordHash))) {
    throw fail(401, 'Invalid email or password');
  }
  res.json(session(user));
});
// Logout: the client discards its token.

router.use(auth);
router.param('id', (req, res, next, value) =>
  s.id.safeParse(value).success ? next() : next(fail(400, 'Invalid id')));

// The account and category must belong to this user, and the category type must match
async function checkRefs(userId, { account, category, type }) {
  const [a, c] = await Promise.all([
    Account.exists({ _id: account, user: userId }),
    Category.exists({ _id: category, user: userId, type }),
  ]);
  if (!a || !c) throw fail(400, 'Invalid account or category');
}

function buildFilter(userId, f) {
  const filter = { user: userId };
  for (const k of ['type', 'category', 'account']) if (f[k]) filter[k] = f[k];
  if (f.from || f.to) filter.date = { ...(f.from && { $gte: f.from }), ...(f.to && { $lte: f.to }) };
  if (f.min != null || f.max != null) {
    filter.amount = { ...(f.min != null && { $gte: f.min }), ...(f.max != null && { $lte: f.max }) };
  }
  return filter;
}

async function searchFilter(userId, f) {
  const filter = buildFilter(userId, f);
  if (f.q) {
    const rx = new RegExp(f.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const cats = await Category.find({ user: userId, name: rx }).distinct('_id');
    filter.$or = [{ note: rx }, { category: { $in: cats } }];
    if (Number.isFinite(Number(f.q))) filter.$or.push({ amount: Math.round(Number(f.q) * 100) });
  }
  return filter;
}

router.get('/transactions', validate(s.listQuery, 'query'), async (req, res) => {
  const { page = 1, limit = 20 } = req.valid;
  const filter = await searchFilter(req.userId, req.valid);
  const [items, total] = await Promise.all([
    Transaction.find(filter).sort({ date: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)
      .populate('account category', 'name'),
    Transaction.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
});

router.post('/transactions', validate(s.transaction), async (req, res) => {
  await checkRefs(req.userId, req.valid);
  res.status(201).json(await Transaction.create({ ...req.valid, user: req.userId }));
});

router.patch('/transactions/:id', validate(s.transaction.partial()), async (req, res) => {
  const doc = await Transaction.findOne({ _id: req.params.id, user: req.userId });
  if (!doc) throw fail(404, 'Not found');
  doc.set(req.valid);
  await checkRefs(req.userId, doc);
  res.json(await doc.save());
});

router.delete('/transactions/:id', async (req, res) => {
  const doc = await Transaction.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!doc) throw fail(404, 'Not found');
  res.status(204).end();
});

require('./extras')(router, { fail, checkRefs, searchFilter });

for (const [path, Model, schema] of [['accounts', Account, s.account], ['categories', Category, s.category]]) {
  router.get(`/${path}`, async (req, res) => res.json(await Model.find({ user: req.userId })));
  router.post(`/${path}`, validate(schema), async (req, res) =>
    res.status(201).json(await Model.create({ ...req.valid, user: req.userId })));
}

module.exports = router;
