const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export async function api(path, { method = 'GET', body, blob } = {}) {
  const token = localStorage.getItem('token');
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  if (res.status === 401 && token) { localStorage.clear(); location.reload(); }
  if (!res.ok) {
    const { error } = await res.json().catch(() => ({}));
    throw new Error(Array.isArray(error) ? error.map((e) => `${e.path.join('.')}: ${e.message}`).join(', ') : error || 'Request failed');
  }
  if (res.status === 204) return null;
  return blob ? res.blob() : res.json();
}
export const money = (n) => (n / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
export const today = () => new Date().toLocaleDateString('en-CA'); // local YYYY-MM-DD
