import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className='min-h-screen flex flex-col items-center justify-center gap-4 bg-dark-bg px-4 text-center'>
      <h1 className='text-6xl font-bold gradient-text'>404</h1>
      <p className='text-dark-text/70'>That page doesn't exist.</p>
      <Link to='/' className='btn-primary'>Back to home</Link>
    </div>
  );
}
