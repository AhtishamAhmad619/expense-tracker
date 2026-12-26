import { useContext, useState } from 'react';
import { api } from './api';
import { Auth } from './auth';

export default function Login() {
  const { login } = useContext(Auth);
  const [isNew, setNew] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const body = Object.fromEntries(new FormData(e.target));
      login((await api(`/auth/${isNew ? 'register' : 'login'}`, { method: 'POST', body })).token);
    } catch (err) { setError(err.message); setBusy(false); }
  }
  return (
    <main className="narrow">
      <h1>{isNew ? 'Create account' : 'Login'}</h1>
      <form onSubmit={submit} className="card stack">
        {isNew && <input name="name" placeholder="Name" required />}
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password (8+ characters)" minLength={8} required />
        {error && <p className="error">{error}</p>}
        <button disabled={busy}>{busy ? 'Please wait…' : isNew ? 'Register' : 'Login'}</button>
      </form>
      <button className="link" onClick={() => setNew(!isNew)}>{isNew ? 'I have an account' : 'Create an account'}</button>
    </main>
  );
}
