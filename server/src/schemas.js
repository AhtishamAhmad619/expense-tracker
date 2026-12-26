const { z } = require('zod');

const id = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');
const type = z.enum(['income', 'expense']);
const name = z.string().trim().min(1).max(50);
const amount = z.number().int().positive();

exports.id = id;
exports.register = z.object({ name, email: z.string().email(), password: z.string().min(8).max(72) });
exports.login = z.object({ email: z.string().email(), password: z.string().max(72) });
exports.account = z.object({ name, kind: z.enum(['Cash', 'Bank Account', 'Credit Card', 'Wallet', 'Savings']) });
exports.category = z.object({ name, type });
exports.transaction = z.object({
  type, amount, account: id, category: id,
  note: z.string().max(200).optional(),
  date: z.coerce.date().optional(),
});
exports.listQuery = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  type: type.optional(), category: id.optional(), account: id.optional(),
  from: z.coerce.date().optional(), to: z.coerce.date().optional(),
  min: z.coerce.number().int().optional(), max: z.coerce.number().int().optional(),
  q: z.string().max(50).optional(),
});

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
exports.rule = exports.transaction.omit({ date: true }).extend({
  frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
  startDate: z.coerce.date().min(new Date('2020-01-01')),
});
exports.budget = z.object({ month, amount, category: id.nullable().optional() });
exports.month = z.object({ month });
exports.goal = z.object({ name, target: amount, saved: z.number().int().min(0).optional(), targetDate: z.coerce.date() });
exports.range = z.object({ from: z.coerce.date(), to: z.coerce.date(), unit: z.enum(['day', 'month']) });
