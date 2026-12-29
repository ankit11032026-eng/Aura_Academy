import { scoreTone } from '../../utils/parent';

const TEXT = { green: 'text-neon-green', cyan: 'text-neon-cyan', orange: 'text-neon-orange', gray: 'text-dark-text/70' };
const BAR = { green: 'bg-neon-green', cyan: 'bg-neon-cyan', orange: 'bg-neon-orange' };

export function Loading({ children = 'Loading...' }) {
  return <p className='text-dark-text/70'>{children}</p>;
}

export function Empty({ children }) {
  return <div className='glass-card p-6 text-dark-text/70'>{children}</div>;
}

export function StatCard({ label, value, hint, tone = 'gray' }) {
  return (
    <div className='glass-card p-4'>
      <div className='text-xs uppercase tracking-wide text-dark-text/60'>{label}</div>
      <div className={`text-2xl font-bold mt-1 ${tone === 'gray' ? 'text-white' : TEXT[tone]}`}>{value}</div>
      {hint && <div className='text-xs text-dark-text/60 mt-1'>{hint}</div>}
    </div>
  );
}

export function Section({ title, action, children }) {
  return (
    <section className='glass-card p-5'>
      <div className='flex items-center justify-between gap-3 mb-3'>
        <h2 className='text-lg font-semibold text-white'>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

// value 0-100
export function ScoreBar({ value }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className='h-2 w-full rounded-full bg-dark-text/10 overflow-hidden' role='img' aria-label={`${pct}%`}>
      <div className={`h-full rounded-full ${BAR[scoreTone(pct)]}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Pills({ options, value, onChange }) {
  return (
    <div className='flex flex-wrap gap-2'>
      {options.map(([id, label]) => (
        <button
          key={id}
          type='button'
          onClick={() => onChange(id)}
          className={value === id ? 'btn-primary' : 'btn-secondary'}
          style={{ padding: '5px 14px', fontSize: 14 }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export const scoreText = (pct) => TEXT[scoreTone(pct)];
