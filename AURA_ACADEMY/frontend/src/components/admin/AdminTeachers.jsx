import { useState } from 'react';
import { handleApiError } from '../../utils/api';
import { adminAPI } from '../../utils/admin';
import { Alert, Badge, Field, useLoad } from '../classroom/ui';

const EMPTY = { firstName: '', lastName: '', email: '', password: '', staffId: '', phone: '' };

export default function AdminTeachers() {
  const { data: teachers, loading, error, setError, reload } = useLoad(adminAPI.teachers);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [ok, setOk] = useState('');

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const create = async (e) => {
    e.preventDefault();
    setError('');
    setOk('');
    setSaving(true);
    try {
      const res = await adminAPI.createTeacher({ ...form, email: form.email.trim() });
      setOk(`Teacher created. Staff ID: ${res.data.data.staffId}. Share the email and password with them.`);
      setForm(EMPTY);
      await reload();
    } catch (err) {
      setError(handleApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (t) => {
    setError('');
    try {
      await adminAPI.setTeacherActive(t._id, !t.isActive);
      await reload();
    } catch (err) {
      setError(handleApiError(err).message);
    }
  };

  return (
    <div className='space-y-6'>
      <Alert>{error}</Alert>
      <Alert kind='success'>{ok}</Alert>

      <form onSubmit={create} className='glass-card p-6 space-y-4'>
        <h2 className='text-lg font-semibold text-white'>Add a teacher</h2>
        <div className='grid gap-4 sm:grid-cols-2'>
          <Field id='t-first' label='First name' required value={form.firstName} onChange={set('firstName')} />
          <Field id='t-last' label='Last name' required value={form.lastName} onChange={set('lastName')} />
          <Field id='t-email' label='Email' type='email' required value={form.email} onChange={set('email')} />
          <Field id='t-pass' label='Temporary password (min 8)' type='text' required minLength={8} value={form.password} onChange={set('password')} />
          <Field id='t-staff' label='Staff ID (optional)' value={form.staffId} onChange={set('staffId')} placeholder='Auto-generated if empty' />
          <Field id='t-phone' label='Phone (optional)' value={form.phone} onChange={set('phone')} />
        </div>
        <button type='submit' className='btn-primary' disabled={saving}>{saving ? 'Creating...' : 'Create teacher'}</button>
      </form>

      {loading ? (
        <p className='text-dark-text/70'>Loading teachers...</p>
      ) : teachers.length === 0 ? (
        <div className='glass-card p-6 text-dark-text/70'>No teachers yet.</div>
      ) : (
        teachers.map((t) => (
          <div key={t._id} className='glass-card p-5 flex flex-wrap items-center justify-between gap-3'>
            <div>
              <h3 className='text-white font-semibold'>{t.firstName} {t.lastName}</h3>
              <p className='text-sm text-dark-text/70 mt-1'>{t.email} · Staff ID {t.staffId || '-'}</p>
            </div>
            <div className='flex items-center gap-2'>
              <Badge tone={t.isActive ? 'cyan' : 'orange'}>{t.isActive ? 'Active' : 'Deactivated'}</Badge>
              <button className='btn-secondary' style={{ padding: '6px 14px' }} onClick={() => toggle(t)}>
                {t.isActive ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
