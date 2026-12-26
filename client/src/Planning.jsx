import useData, { fields, paise } from './useData';
import { money, today } from './api';

export default function Planning() {
  const month = today().slice(0, 7);
  const { data, error, run } = useData(`/budgets?month=${month}`, '/categories', '/goals', '/recurring');
  if (!data) return <p className={error ? 'error' : ''}>{error || 'Loading…'}</p>;
  const [budgets, categories, goals, rules] = data;
  const name = (id) => categories.find((c) => c._id === id)?.name;
  const submit = (path, method, make) => (e) => { run(path, { method, body: make(fields(e)) }); e.target.reset(); };
  const del = (path) => confirm('Delete?') && run(path, { method: 'DELETE' });
  return (
    <>
      {error && <p className="error">{error}</p>}
      <section className="card"><h3>Category budgets ({month})</h3>
        {budgets.filter((b) => b.category).map((b) => (
          <div key={b._id}>
            <p className="row"><span>{name(b.category)}</span><span>{money(b.spent)} / {money(b.amount)} ({b.percent}%)</span></p>
            <progress value={Math.min(b.percent, 100)} max="100" />
            {b.warning && <p className="error">{b.remaining < 0 ? `Exceeded by ${money(-b.remaining)}` : `${b.percent}% used`}</p>}
          </div>
        ))}
        <form className="grid" onSubmit={submit('/budgets', 'PUT', (f) => ({ month, category: f.category, amount: paise(f.amount) }))}>
          <select name="category" aria-label="Category">{categories.filter((c) => c.type === 'expense').map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select>
          <input name="amount" type="number" min="1" step="0.01" placeholder="Limit" required /><button>Set budget</button>
        </form>
      </section>
      <section className="card"><h3>Savings goals</h3>
        {!goals.length && <p>No goals yet.</p>}
        {goals.map((g) => (
          <div key={g._id}>
            <p className="row"><span>{g.name} by {g.targetDate.slice(0, 10)}</span><span>{money(g.saved)} / {money(g.target)} ({Math.round((g.saved / g.target) * 100)}%)</span></p>
            <progress value={Math.min(g.saved, g.target)} max={g.target} />
            <button className="link" onClick={() => { const v = prompt('Saved amount', g.saved / 100); if (v !== null) run(`/goals/${g._id}`, { method: 'PATCH', body: { saved: paise(v) } }); }}>Update saved</button>
            <button className="link" onClick={() => del(`/goals/${g._id}`)}>Delete</button>
          </div>
        ))}
        <form className="grid" onSubmit={submit('/goals', 'POST', (f) => ({ name: f.name, target: paise(f.target), saved: paise(f.saved), targetDate: f.targetDate }))}>
          <input name="name" placeholder="Goal name" required /><input name="target" type="number" min="1" step="0.01" placeholder="Target" required />
          <input name="saved" type="number" min="0" step="0.01" placeholder="Saved so far" /><input name="targetDate" type="date" aria-label="Target date" required /><button>Add goal</button>
        </form>
      </section>
      <section className="card"><h3>Recurring</h3>
        {!rules.length && <p>None. Choose a repeat option when adding a transaction.</p>}
        {rules.map((r) => (
          <p className="row" key={r._id}><span>{name(r.category)} · {r.frequency} · next {r.nextRunAt.slice(0, 10)}</span><span>{money(r.amount)} <button className="link" onClick={() => del(`/recurring/${r._id}`)}>Stop</button></span></p>
        ))}
      </section>
      <section className="card"><h3>Categories</h3>
        {categories.map((c) => <button key={c._id} className="link" title="Delete" onClick={() => del(`/categories/${c._id}`)}>{c.name} ({c.type}) ×</button>)}
        <form className="grid" onSubmit={submit('/categories', 'POST', (f) => f)}>
          <input name="name" placeholder="New category" required />
          <select name="type" aria-label="Type"><option value="expense">Expense</option><option value="income">Income</option></select><button>Add category</button>
        </form>
      </section>
    </>
  );
}
