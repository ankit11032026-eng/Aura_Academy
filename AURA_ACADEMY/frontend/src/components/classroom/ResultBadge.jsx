import { Badge } from './ui';

export default function ResultBadge({ status, result }) {
  if (status !== 'graded' || result === 'pending') return <Badge tone='orange'>Pending review</Badge>;
  return result === 'pass' ? <Badge tone='cyan'>Pass</Badge> : <Badge tone='orange'>Fail</Badge>;
}
