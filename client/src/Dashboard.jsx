import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { api, money, today } from './api';
import TransactionForm from './TransactionForm';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const month = today().slice(0, 7);

  async function load() {
    try {
      const [all, recent, budgets] = await Promise.all([
        api('/analytics?from=2000-01-01&to=2100-01-01&unit=month'),
        api('/transactions?limit=5'),
        api(`/budgets?month=${month}`),
      ]);
      setData({ all, recent: recent.items, budget: budgets.find((b) => !b.category) });
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { load(); }, []);

  async function saveBudget(e) {
    e.preventDefault();
    const amount = Math.round(Number(e.target.amount.value) * 100);
    try { await api('/budgets', { method: 'PUT', body: { month, amount } }); load(); }
    catch (err) { setError(err.message); }
  }
  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Loading…</p>;
  const { all, recent, budget } = data;
  const chart = Object.values(all.trend.reduce((acc, { _id, total }) => {
    acc[_id.period] ||= { period: _id.period, income: 0, expense: 0 };
    acc[_id.period][_id.type] = total / 100;
    return acc;
  }, {}));
  return (
    <>
      <button onClick={() => setAdding(true)}>+ Add Transaction</button>
      {adding && <TransactionForm onDone={() => { setAdding(false); load(); }} />}
      <div className="grid">
        {[['Balance', all.net], ['Income', all.income], ['Expenses', all.expense]].map(([label, value]) => (
          <div className="card" key={label}><small>{label}</small><h2>{money(value)}</h2></div>
        ))}
      </div>
      <section className="card">
        <h3>Budget for {month}</h3>
        {budget ? (
          <>
            <progress value={Math.min(budget.percent, 100)} max="100" />
            <p>{money(budget.spent)} of {money(budget.amount)} ({budget.percent}%). Remaining: {money(budget.remaining)}</p>
            {budget.warning && <p className="error">{budget.remaining < 0 ? `Budget exceeded by ${money(-budget.remaining)}.` : `You have used ${budget.percent}% of your budget.`}</p>}
          </>
        ) : <p>No budget set.</p>}
        <form onSubmit={saveBudget}><input name="amount" type="number" min="1" step="0.01" placeholder="Monthly budget" required /> <button>Set</button></form>
      </section>
      <section className="card">
        <h3>Income vs expense</h3>
        {chart.length ? (
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={chart}><XAxis dataKey="period" /><YAxis /><Tooltip /><Bar dataKey="income" fill="#16a34a" /><Bar dataKey="expense" fill="#dc2626" /></BarChart>
          </ResponsiveContainer>
        ) : <p>No data yet.</p>}
      </section>
      <section className="card">
        <h3>Recent transactions</h3>
        {recent.length === 0 && <p>No transactions yet.</p>}
        {recent.map((t) => (
          <p className="row" key={t._id}><span>{t.category?.name} · {t.date.slice(0, 10)}</span><b>{t.type === 'income' ? '+' : '-'}{money(t.amount)}</b></p>
        ))}
      </section>
    </>
  );
}
