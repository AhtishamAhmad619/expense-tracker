const { Types } = require('mongoose');
const { Account, Category, Transaction, Rule, Budget, Goal } = require('./models');
const { validate } = require('./middleware');
const s = require('./schemas');

// nth occurrence counted from the start date, so the 31st clamps in short months without drifting
function occurrence(start, frequency, n) {
  const d = new Date(start);
  if (frequency === 'daily') d.setUTCDate(d.getUTCDate() + n);
  else if (frequency === 'weekly') d.setUTCDate(d.getUTCDate() + 7 * n);
  else {
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + n * (frequency === 'yearly' ? 12 : 1));
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(new Date(start).getUTCDate(), last));
  }
  return d;
}

async function runDue(userId) {
  for (const rule of await Rule.find({ user: userId, nextRunAt: { $lte: new Date() } })) {
    const { user, type, amount, account, category, note } = rule;
    while (rule.nextRunAt <= new Date()) {
      await Transaction.updateOne({ recurring: rule._id, date: rule.nextRunAt },
        { $setOnInsert: { user, type, amount, account, category, note } }, { upsert: true });
      rule.count += 1;
      rule.nextRunAt = occurrence(rule.startDate, rule.frequency, rule.count);
    }
    await rule.save();
  }
}

const cell = (v) => {
  let t = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`; // stop spreadsheet formula injection
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
const sum = { $sum: '$amount' };

module.exports = (router, { fail, checkRefs, searchFilter }) => {
  router.use(async (req, res, next) => { await runDue(req.userId); next(); });
  const mine = (req) => ({ _id: req.params.id, user: req.userId });
  const found = (doc) => { if (!doc) throw fail(404, 'Not found'); return doc; };
  const list = (path, Model) => router.get(path, async (req, res) => res.json(await Model.find({ user: req.userId })));
  const remove = (path, Model, inUse) => router.delete(`${path}/:id`, async (req, res) => {
    found(await Model.exists(mine(req)));
    if (inUse && await inUse(req.params.id)) throw fail(409, 'Still in use');
    await Model.deleteOne(mine(req));
    res.status(204).end();
  });
  const update = (path, Model, schema) => router.patch(`${path}/:id`, validate(schema), async (req, res) =>
    res.json(found(await Model.findOneAndUpdate(mine(req), req.valid, { new: true }))));

  router.get('/accounts', async (req, res) => {
    const user = new Types.ObjectId(req.userId);
    const rows = await Transaction.aggregate([{ $match: { user } },
      { $group: { _id: '$account', total: { $sum: { $cond: [{ $eq: ['$type', 'income'] }, '$amount', { $multiply: ['$amount', -1] }] } } } }]);
    const totals = new Map(rows.map((r) => [String(r._id), r.total]));
    const accounts = await Account.find({ user }).lean();
    res.json(accounts.map((a) => ({ ...a, balance: totals.get(String(a._id)) || 0 })));
  });
  update('/accounts', Account, s.account.partial());
  update('/categories', Category, s.category.pick({ name: true }));
  const used = (field) => async (id) => await Transaction.exists({ [field]: id }) || await Rule.exists({ [field]: id });
  remove('/accounts', Account, used('account'));
  remove('/categories', Category, async (id) => await used('category')(id) || await Budget.exists({ category: id }));

  router.get('/transactions/export', validate(s.listQuery, 'query'), async (req, res) => {
    const rows = await Transaction.find(await searchFilter(req.userId, req.valid))
      .sort({ date: -1 }).populate('account category', 'name');
    const lines = rows.map((t) => [t.date.toISOString().slice(0, 10), t.type === 'income' ? 'Income' : 'Expense',
      t.category?.name, t.account?.name, t.amount / 100, t.note].map(cell).join(','));
    res.type('text/csv').attachment('transactions.csv').send(['Date,Type,Category,Account,Amount,Note', ...lines].join('\n'));
  });

  list('/recurring', Rule);
  router.post('/recurring', validate(s.rule), async (req, res) => {
    await checkRefs(req.userId, req.valid);
    const rule = await Rule.create({ ...req.valid, user: req.userId, nextRunAt: req.valid.startDate });
    await runDue(req.userId);
    res.status(201).json(rule);
  });
  remove('/recurring', Rule);

  list('/goals', Goal);
  router.post('/goals', validate(s.goal), async (req, res) =>
    res.status(201).json(await Goal.create({ ...req.valid, user: req.userId })));
  update('/goals', Goal, s.goal.partial());
  remove('/goals', Goal);

  router.put('/budgets', validate(s.budget), async (req, res) => {
    const { month, amount, category = null } = req.valid;
    if (category && !await Category.exists({ _id: category, user: req.userId, type: 'expense' })) {
      throw fail(400, 'Invalid category');
    }
    res.json(await Budget.findOneAndUpdate({ user: req.userId, month, category }, { amount }, { upsert: true, new: true }));
  });
  router.get('/budgets', validate(s.month, 'query'), async (req, res) => {
    const { month } = req.valid;
    const from = new Date(`${month}-01T00:00:00Z`);
    const to = new Date(from);
    to.setUTCMonth(to.getUTCMonth() + 1);
    const spent = await Transaction.aggregate([
      { $match: { user: new Types.ObjectId(req.userId), type: 'expense', date: { $gte: from, $lt: to } } },
      { $group: { _id: '$category', total: sum } }]);
    const budgets = await Budget.find({ user: req.userId, month }).lean();
    res.json(budgets.map((b) => {
      const used = spent.filter((r) => !b.category || String(r._id) === String(b.category))
        .reduce((n, r) => n + r.total, 0);
      const percent = Math.round((used / b.amount) * 100);
      return { ...b, spent: used, remaining: b.amount - used, percent, warning: [100, 90, 75, 50].find((l) => percent >= l) || null };
    }));
  });

  router.get('/analytics', validate(s.range, 'query'), async (req, res) => {
    const { from, to, unit } = req.valid;
    const match = { $match: { user: new Types.ObjectId(req.userId), date: { $gte: from, $lte: to } } };
    const period = { $dateToString: { date: '$date', format: unit === 'day' ? '%Y-%m-%d' : '%Y-%m' } };
    const [data] = await Transaction.aggregate([match, { $facet: {
      totals: [{ $group: { _id: '$type', total: sum } }],
      byCategory: [{ $match: { type: 'expense' } }, { $group: { _id: '$category', total: sum } },
        { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'c' } },
        { $project: { total: 1, name: { $first: '$c.name' } } }],
      trend: [{ $group: { _id: { period, type: '$type' }, total: sum } }, { $sort: { '_id.period': 1 } }],
    } }]);
    const total = (t) => data.totals.find((x) => x._id === t)?.total || 0;
    res.json({ income: total('income'), expense: total('expense'), net: total('income') - total('expense'),
      byCategory: data.byCategory, trend: data.trend });
  });
};
