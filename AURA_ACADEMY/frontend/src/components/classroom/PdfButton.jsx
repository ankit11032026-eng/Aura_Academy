import { useState } from 'react';
import { downloadPdf } from '../../utils/results';

export default function PdfButton({ path, filename, children = 'Download PDF', primary = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const click = async () => {
    setBusy(true);
    setError('');
    try {
      await downloadPdf(path, filename);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className='inline-flex flex-col items-start'>
      <button type='button' className={primary ? 'btn-primary' : 'btn-secondary'} style={{ padding: '6px 14px' }} onClick={click} disabled={busy}>
        {busy ? 'Preparing...' : children}
      </button>
      {error && <span className='text-xs text-neon-orange mt-1'>{error}</span>}
    </span>
  );
}
