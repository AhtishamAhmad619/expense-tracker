import { useState } from 'react';
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import useData from './useData';
import { money, today } from './api';

const ranges = { Week: [0, 6, 'day'], Month: [0, 0, 'day'], '3 Months': [2, 0, 'month'], Year: [11, 0, 'month'] };
const colors = ['#2563eb', '#dc2626', '#16a34a', '#d97706', '#7c3aed', '#0891b2', '#db2777', '#65a30d'];

function startOf(range) {
  const [months, days] = ranges[range];
  const d = new Date(`${today()}T00:00:00Z`);
  if (range === 'Week') d.setUTCDate(d.getUTCDate() - days);
  else { d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - months); }
  return d.toISOString().slice(0, 10);
}

export default function Analytics() {
  const [range, setRange] = useState('Month');
  const { data, error } = useData(`/analytics?from=${startOf(range)}&to=${today()}&unit=${ranges[range][2]}`);
  const stats = data?.[0];
  const trend = Object.values((stats?.trend || []).reduce((acc, { _id, total }) => {
    acc[_id.period] ||= { period: _id.period, income: 0, expense: 0 };
    acc[_id.period][_id.type] = total / 100;
    return acc;
  }, {}));
  const pie = (stats?.byCategory || []).map((c) => ({ name: c.name, value: c.total / 100 }));
  return (
    <>
      {Object.keys(ranges).map((r) => <button key={r} className={r === range ? '' : 'link'} onClick={() => setRange(r)}>{r}</button>)}
      {error && <p className="error">{error}</p>}
      {!stats ? !error && <p>Loading…</p> : (
        <>
          <div className="grid">
            {[['Income', stats.income], ['Expenses', stats.expense], ['Net savings', stats.net]].map(([l, v]) => (
              <div className="card" key={l}><small>{l}</small><h2>{money(v)}</h2></div>
            ))}
          </div>
          {!trend.length ? <p>No data for this period.</p> : (
            <>
              <section className="card"><h3>Spending trend</h3>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={trend}><XAxis dataKey="period" /><YAxis /><Tooltip /><Legend /><Bar dataKey="income" fill="#16a34a" /><Bar dataKey="expense" fill="#dc2626" /></BarChart>
                </ResponsiveContainer>
              </section>
              <section className="card"><h3>Expenses by category</h3>
                {!pie.length ? <p>No expenses.</p> : (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart><Pie data={pie} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95}>{pie.map((p, i) => <Cell key={p.name} fill={colors[i % colors.length]} />)}</Pie><Tooltip /><Legend /></PieChart>
                  </ResponsiveContainer>
                )}
              </section>
            </>
          )}
        </>
      )}
    </>
  );
}
