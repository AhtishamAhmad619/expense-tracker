import { useEffect, useState } from 'react';
import { api } from './api';

// Loads several endpoints; run() performs a write and then reloads
export default function useData(...paths) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = () => Promise.all(paths.map((p) => api(p))).then(setData).catch((e) => setError(e.message));
  useEffect(() => { setData(null); setError(''); load(); }, paths);
  const run = async (path, options) => {
    try { setError(''); await api(path, options); await load(); } catch (e) { setError(e.message); }
  };
  return { data, error, run };
}
export const fields = (e) => { e.preventDefault(); return Object.fromEntries(new FormData(e.target)); };
export const paise = (v) => Math.round(Number(v) * 100);
