import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from '../components/ThemeToggle';
import { ClassSelect } from '../components/classroom/ui';

export default function RegisterPage() {
  const { register, loading, error, setError } = useAuth();
  const navigate = useNavigate();
  const [localError, setLocalError] = useState('');
  const [form, setForm] = useState({
    firstName: '', lastName: '', email: '', password: '', confirmPassword: '',
    rollNumber: '', classId: '', academicYear: '', dateOfBirth: '',
  });

  useEffect(() => () => setError(null), [setError]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    if (form.password.length < 8) return setLocalError('Password must be at least 8 characters.');
    if (form.password !== form.confirmPassword) return setLocalError('Passwords do not match.');
    if (!form.classId) return setLocalError('Please select your class.');

    const { confirmPassword, ...payload } = form;
    payload.email = payload.email.trim();
    const result = await register(payload);
    if (result.success) navigate('/login', { state: { registered: true } });
  };

  const field = (id, label, props = {}) => (
    <div>
      <label htmlFor={id} className='block text-sm mb-1'>{label}</label>
      <input id={id} required className='w-full' value={form[id]} onChange={set(id)} {...props} />
    </div>
  );

  return (
    <div className='min-h-screen flex items-center justify-center px-4 py-10 bg-dark-bg'>
      <div className='fixed top-4 right-4'>
        <ThemeToggle />
      </div>
      <div className='glass-card w-full max-w-xl p-8'>
        <h1 className='text-3xl font-bold gradient-text mb-1'>Student registration</h1>
        <p className='text-dark-text/70 mb-6'>Your account will be active once the school admin approves it.</p>

        {(localError || error) && (
          <div className='toast-error rounded-lg px-4 py-3 mb-4 text-sm'>{localError || error}</div>
        )}

        <form onSubmit={handleSubmit} className='space-y-4'>
          <div className='grid gap-4 sm:grid-cols-2'>
            {field('firstName', 'First name', { autoComplete: 'given-name' })}
            {field('lastName', 'Last name', { autoComplete: 'family-name' })}
          </div>
          {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
          <div className='grid gap-4 sm:grid-cols-2'>
            {field('password', 'Password', { type: 'password', autoComplete: 'new-password', minLength: 8 })}
            {field('confirmPassword', 'Confirm password', { type: 'password', autoComplete: 'new-password' })}
          </div>
          <div className='grid gap-4 sm:grid-cols-2'>
            {field('rollNumber', 'Roll number')}
            {field('dateOfBirth', 'Date of birth', { type: 'date', style: { colorScheme: 'dark' } })}
          </div>
          <ClassSelect
            id='classId'
            label='Class'
            value={form.classId}
            onChange={(e, cls) => setForm((f) => ({ ...f, classId: e.target.value, academicYear: cls?.academicYear || '' }))}
          />
          <button type='submit' className='btn-primary w-full' disabled={loading}>
            {loading ? 'Submitting...' : 'Submit registration'}
          </button>
        </form>

        <p className='text-sm text-dark-text/70 mt-6 text-center'>
          Already registered?{' '}
          <Link to='/login' className='text-neon-cyan hover:underline'>Sign in</Link>
        </p>
      </div>
    </div>
  );
}
