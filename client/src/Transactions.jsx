import { useEffect, useState } from 'react';
import { api, money } from './api';
import useData from './useData';
import TransactionForm from './TransactionForm';

export default function Transactions() {
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null, 'new' or a transaction
  const [accounts, categories] = useData('/accounts', '/categories').data || [[], []];
  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v).map(([k, v]) => [k, k === 'min' || k === 'max' ? Math.round(v * 100) : v])).toString();

  const load = () => api(`/transactions?page=${page}&limit=10&${query}`)
    .then((d) => { setData(d); setError(''); })
    .catch((e) => setError(e.message));
  useEffect(() => { load(); }, [page, query]);

  const set = (e) => { setFilters({ ...filters, [e.target.name]: e.target.value }); setPage(1); };
  async function remove(id) {
    if (!confirm('Delete this transaction?')) return;
    try { await api(`/transactions/${id}`, { method: 'DELETE' }); load(); } catch (e) { setError(e.message); }
  }
  async function exportCsv() {
    try {
      const url = URL.createObjectURL(await api(`/transactions/export?${query}`, { blob: true }));
      Object.assign(document.createElement('a'), { href: url, download: 'transactions.csv' }).click();
      URL.revokeObjectURL(url);
    } catch (e) { setError(e.message); }
  }
  return (
    <>
      <button onClick={() => setEditing('new')}>+ Add</button> <button onClick={exportCsv}>Export CSV</button>
      {editing && <TransactionForm key={editing._id || 'new'} initial={editing === 'new' ? null : editing} onDone={() => { setEditing(null); load(); }} />}
      <div className="card grid">
        <input name="q" placeholder="Search note, category, amount" onChange={set} />
        <select aria-label="Filter type" name="type" onChange={set}>
          <option value="">All types</option><option value="income">Income</option><option value="expense">Expense</option>
        </select>
        {[['account', accounts, 'All accounts'], ['category', categories, 'All categories']].map(([key, list, label]) => (
          <select key={key} aria-label={label} name={key} onChange={set}>
            <option value="">{label}</option>{list.map((x) => <option key={x._id} value={x._id}>{x.name}</option>)}
          </select>
        ))}
        <input name="min" type="number" placeholder="Min amount" onChange={set} />
        <input name="max" type="number" placeholder="Max amount" onChange={set} />
        <input aria-label="From date" name="from" type="date" onChange={set} />
        <input aria-label="To date" name="to" type="date" onChange={set} />
      </div>
      {error && <p className="error">{error}</p>}
      {!data ? <p>Loading…</p> : data.items.length === 0 ? <p>No transactions found.</p> : (
        <>
          {data.items.map((t) => (
            <div className="card row" key={t._id}>
              <span>{t.category?.name} · {t.account?.name}<br /><small>{t.date.slice(0, 10)} {t.note}</small></span>
              <b className={t.type}>{t.type === 'income' ? '+' : '-'}{money(t.amount)}</b>
              <span><button className="link" onClick={() => setEditing(t)}>Edit</button><button className="link" onClick={() => remove(t._id)}>Delete</button></span>
            </div>
          ))}
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button> Page {page} of {data.pages}{' '}
          <button disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
        </>
      )}
    </>
  );
}
