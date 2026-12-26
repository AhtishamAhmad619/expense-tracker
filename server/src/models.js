const { Schema, model } = require('mongoose');

const owner = { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true };
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true });
const type = { type: String, enum: ['income', 'expense'], required: true };
const money = { type: Number, required: true, min: 1 }; // integer paise/cents

exports.User = model('User', new Schema({
  name: String,
  email: { type: String, unique: true, required: true, lowercase: true },
  passwordHash: { type: String, required: true, select: false },
}));
exports.Account = model('Account', new Schema({
  user: owner, name: String,
  kind: { type: String, enum: ['Cash', 'Bank Account', 'Credit Card', 'Wallet', 'Savings'] },
}));
exports.Category = model('Category', new Schema({ user: owner, name: String, type }));
exports.Transaction = model('Transaction', new Schema({
  user: owner, type, amount: money,
  account: ref('Account'), category: ref('Category'),
  note: { type: String, default: '' },
  date: { type: Date, default: Date.now },
  recurring: Schema.Types.ObjectId,
}, { timestamps: true }).index({ user: 1, date: -1 })
  .index({ recurring: 1, date: 1 }, { unique: true, partialFilterExpression: { recurring: { $exists: true } } }));
exports.Rule = model('Rule', new Schema({
  user: owner, type, amount: money, account: ref('Account'), category: ref('Category'),
  note: String, frequency: String, startDate: Date, count: { type: Number, default: 0 }, nextRunAt: Date,
}));
exports.Budget = model('Budget', new Schema({
  user: owner, month: String, category: { type: Schema.Types.ObjectId, default: null }, amount: money,
}).index({ user: 1, month: 1, category: 1 }, { unique: true }));
exports.Goal = model('Goal', new Schema({
  user: owner, name: String, target: money, saved: { type: Number, default: 0 }, targetDate: Date,
}));
