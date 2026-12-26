import useData, { fields } from './useData';
import { money } from './api';

export default function Accounts() {
  const { data, error, run } = useData('/accounts');
  if (!data) return <p className={error ? 'error' : ''}>{error || 'Loading…'}</p>;
  const [accounts] = data;
  return (
    <>
      <div className="card"><small>Combined total</small><h2>{money(accounts.reduce((n, a) => n + a.balance, 0))}</h2></div>
      {error && <p className="error">{error}</p>}
      {accounts.map((a) => (
        <div className="card row" key={a._id}>
          <span>{a.name} <small>({a.kind})</small></span><b>{money(a.balance)}</b>
          <span>
            <button className="link" onClick={() => { const name = prompt('New name', a.name); if (name) run(`/accounts/${a._id}`, { method: 'PATCH', body: { name } }); }}>Rename</button>
            <button className="link" onClick={() => confirm('Delete account?') && run(`/accounts/${a._id}`, { method: 'DELETE' })}>Delete</button>
          </span>
        </div>
      ))}
      <form className="card grid" onSubmit={(e) => { run('/accounts', { method: 'POST', body: fields(e) }); e.target.reset(); }}>
        <input name="name" placeholder="Account name" required />
        <select name="kind" aria-label="Account type">{['Cash', 'Bank Account', 'Credit Card', 'Wallet', 'Savings'].map((k) => <option key={k}>{k}</option>)}</select>
        <button>Add account</button>
      </form>
    </>
  );
}
