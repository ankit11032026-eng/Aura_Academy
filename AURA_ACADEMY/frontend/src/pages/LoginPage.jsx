import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from '../components/ThemeToggle';

export default function LoginPage() {
  const { login, loading, isAuthenticated, error, setError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (isAuthenticated) navigate('/', { replace: true });
  }, [isAuthenticated, navigate]);

  useEffect(() => () => setError(null), [setError]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await login(email.trim(), password);
  };

  return (
    <div className='min-h-screen flex items-center justify-center px-4 bg-dark-bg'>
      <div className='fixed top-4 right-4'>
        <ThemeToggle />
      </div>
      <div className='glass-card w-full max-w-md p-8'>
        <h1 className='text-3xl font-bold gradient-text mb-1'>AURA Academy</h1>
        <p className='text-dark-text/70 mb-6'>Sign in to your account</p>

        {location.state?.registered && (
          <div className='toast-success rounded-lg px-4 py-3 mb-4 text-sm'>
            Registration received. You can sign in once the admin approves your account.
          </div>
        )}
        {error && <div className='toast-error rounded-lg px-4 py-3 mb-4 text-sm'>{error}</div>}

        <form onSubmit={handleSubmit} className='space-y-4'>
          <div>
            <label htmlFor='email' className='block text-sm mb-1'>Email</label>
            <input id='email' type='email' required autoComplete='email' className='w-full'
              value={email} onChange={(e) => setEmail(e.target.value)} placeholder='you@school.edu' />
          </div>
          <div>
            <label htmlFor='password' className='block text-sm mb-1'>Password</label>
            <input id='password' type='password' required autoComplete='current-password' className='w-full'
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <button type='submit' className='btn-primary w-full' disabled={loading}>
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className='text-sm text-dark-text/70 mt-6 text-center'>
          New student?{' '}
          <Link to='/register' className='text-neon-cyan hover:underline'>Create an account</Link>
        </p>
      </div>
    </div>
  );
}
