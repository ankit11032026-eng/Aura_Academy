import { useState } from 'react';
import { handleApiError } from '../../utils/api';
import { adminAPI } from '../../utils/admin';
import { Alert, Badge, Field, useLoad } from '../classroom/ui';

const year = new Date().getFullYear();

export default function AdminClasses() {
  const { data: classes, loading, error, setError, reload } = useLoad(adminAPI.classes);
  const [form, setForm] = useState({ classNumber: '10', section: 'A', academicYear: `${year}-${year + 1}` });
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(null);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const create = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await adminAPI.createClass({ ...form, academicYear: form.academicYear.trim() });
      await reload();
    } catch (err) {
      setError(handleApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete ${c.className} (${c.academicYear})?`)) return;
    setError('');
    try {
      await adminAPI.deleteClass(c._id);
      await reload();
    } catch (err) {
      setError(handleApiError(err).message);
    }
  };

  const copy = async (id) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(id);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      window.prompt('Copy the class ID:', id);
    }
  };

  return (
    <div className='space-y-6'>
      <Alert>{error}</Alert>

      <form onSubmit={create} className='glass-card p-6 space-y-4'>
        <h2 className='text-lg font-semibold text-white'>Create a class</h2>
        <div className='grid gap-4 sm:grid-cols-3'>
          <div>
            <label htmlFor='c-num' className='block text-sm mb-1'>Class</label>
            <select id='c-num' className='w-full' value={form.classNumber} onChange={set('classNumber')}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor='c-sec' className='block text-sm mb-1'>Section</label>
            <select id='c-sec' className='w-full' value={form.section} onChange={set('section')}>
              {['A', 'B', 'C', 'D', 'E', 'F'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <Field id='c-year' label='Academic year' required value={form.academicYear} onChange={set('academicYear')} placeholder='2026-2027' />
        </div>
        <button type='submit' className='btn-primary' disabled={saving}>{saving ? 'Creating...' : 'Create class'}</button>
        <p className='text-xs text-dark-text/50'>Students and teachers pick the class from a list, so you do not need to share the ID.</p>
      </form>

      {loading ? (
        <p className='text-dark-text/70'>Loading classes...</p>
      ) : classes.length === 0 ? (
        <div className='glass-card p-6 text-dark-text/70'>No classes yet. Create one above.</div>
      ) : (
        classes.map((c) => (
          <div key={c._id} className='glass-card p-5 flex flex-wrap items-center justify-between gap-3'>
            <div>
              <h3 className='text-white font-semibold'>{c.className}</h3>
              <p className='text-sm text-dark-text/70 mt-1'>{c.academicYear} · {c.studentCount} students</p>
              <p className='text-xs text-dark-text/50 mt-1 break-all'>ID: {c._id}</p>
            </div>
            <div className='flex items-center gap-2'>
              {copied === c._id && <Badge tone='cyan'>Copied</Badge>}
              <button className='btn-secondary' style={{ padding: '6px 14px' }} onClick={() => copy(c._id)}>Copy ID</button>
              <button className='btn-secondary' style={{ padding: '6px 14px' }} onClick={() => remove(c)}>Delete</button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
