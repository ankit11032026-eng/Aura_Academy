import { useCallback, useEffect, useState } from 'react';
import apiClient, { handleApiError } from '../../utils/api';

export function Alert({ children, kind = 'error' }) {
  if (!children) return null;
  return (
    <div className={`${kind === 'error' ? 'toast-error' : 'toast-success'} rounded-lg px-4 py-3 text-sm`}>
      {children}
    </div>
  );
}

const TONES = {
  cyan: 'text-neon-cyan border-neon-cyan/40',
  orange: 'text-neon-orange border-neon-orange/40',
  gray: 'text-dark-text/60 border-dark-border',
};

export function Badge({ children, tone = 'gray' }) {
  return (
    <span className={`text-xs rounded px-2 py-0.5 border whitespace-nowrap ${TONES[tone]}`}>{children}</span>
  );
}

export function Field({ id, label, ...props }) {
  return (
    <div>
      <label htmlFor={id} className='block text-sm mb-1'>{label}</label>
      <input id={id} className='w-full' {...props} />
    </div>
  );
}

// Loads a list from the API. `fetcher` must be a stable function (defined outside components).
export function useLoad(fetcher) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      const res = await fetcher();
      setData(res.data.data || []);
      setError('');
    } catch (err) {
      setError(handleApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [fetcher]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, loading, error, setError, reload };
}

// Dropdown of classes the admin has created. onChange(event, classObject)
export function ClassSelect({ id, label = 'Class', value, onChange, required = true }) {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get('/public/classes')
      .then((res) => setClasses(res.data.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const placeholder = loading ? 'Loading classes...' : classes.length ? 'Select a class' : 'No classes yet';

  return (
    <div>
      <label htmlFor={id} className='block text-sm mb-1'>{label}</label>
      <select
        id={id}
        className='w-full'
        required={required}
        value={value}
        onChange={(e) => onChange(e, classes.find((c) => c._id === e.target.value))}
      >
        <option value=''>{placeholder}</option>
        {classes.map((c) => (
          <option key={c._id} value={c._id}>{c.className} ({c.academicYear})</option>
        ))}
      </select>
    </div>
  );
}
