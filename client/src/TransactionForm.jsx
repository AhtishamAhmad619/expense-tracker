import { useEffect, useState } from 'react';
import { api, today } from './api';

export default function TransactionForm({ initial, onDone }) {
  const [type, setType] = useState(initial?.type || 'expense');
  const [lists, setLists] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    Promise.all([api('/accounts'), api('/categories')])
      .then(([accounts, categories]) => setLists({ accounts, categories }))
      .catch((e) => setError(e.message));
  }, []);
  async function submit(e) {
    e.preventDefault();
    const { repeat, amount, date, ...rest } = Object.fromEntries(new FormData(e.target));
    const body = { ...rest, type, amount: Math.round(Number(amount) * 100) };
    setBusy(true);
    try {
      if (repeat) await api('/recurring', { method: 'POST', body: { ...body, frequency: repeat, startDate: date } });
      else await api(`/transactions${initial ? `/${initial._id}` : ''}`, { method: initial ? 'PATCH' : 'POST', body: { ...body, date } });
      onDone();
    } catch (err) { setError(err.message); setBusy(false); }
  }
  if (!lists) return <p className={error ? 'error' : ''}>{error || 'Loading…'}</p>;
  return (
    <form onSubmit={submit} className="card grid">
      <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
        <option value="expense">Expense</option><option value="income">Income</option>
      </select>
      <input aria-label="Amount" name="amount" type="number" step="0.01" min="0.01" placeholder="Amount" defaultValue={initial && initial.amount / 100} required />
      <select key={type} aria-label="Category" name="category" defaultValue={initial?.category?._id}>
        {lists.categories.filter((c) => c.type === type).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
      </select>
      <select aria-label="Account" name="account" defaultValue={initial?.account?._id}>
        {lists.accounts.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}
      </select>
      <input aria-label="Date" name="date" type="date" defaultValue={initial?.date.slice(0, 10) || today()} required />
      <input aria-label="Note" name="note" placeholder="Note" maxLength={200} defaultValue={initial?.note} />
      {!initial && (
        <select aria-label="Repeat" name="repeat">
          <option value="">Does not repeat</option>
          {['daily', 'weekly', 'monthly', 'yearly'].map((f) => <option key={f}>{f}</option>)}
        </select>
      )}
      <button disabled={busy}>Save</button>
      <button type="button" className="link" onClick={onDone}>Cancel</button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
