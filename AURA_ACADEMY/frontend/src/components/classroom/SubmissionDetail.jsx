import { useCallback, useEffect, useState } from 'react';
import { handleApiError } from '../../utils/api';
import { resultsAPI } from '../../utils/results';
import { Alert } from './ui';
import ResultBadge from './ResultBadge';

const GREEN = 'rgb(var(--c-ok))';
const keys = (options) => Object.keys(options || {}).filter((k) => options[k]);

export default function SubmissionDetail({ submissionId, canGrade = false, onSaved }) {
  const [data, setData] = useState(null);
  const [grades, setGrades] = useState({});
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await resultsAPI.submission(submissionId);
      const d = res.data.data;
      setData(d);
      const g = {};
      d.answers.forEach((a) => {
        if (a.questionType !== 'MCQ' && !a.isSkipped) {
          g[a.questionNumber] = { marks: a.marksObtained ?? '', remarks: a.markerRemarks || '' };
        }
      });
      setGrades(g);
    } catch (err) {
      setError(handleApiError(err).message);
    }
  }, [submissionId]);

  useEffect(() => {
    load();
  }, [load]);

  const setGrade = (id, field, value) =>
    setGrades((g) => ({ ...g, [id]: { ...g[id], [field]: value } }));

  const save = async () => {
    setSaving(true);
    setError('');
    setOk('');
    try {
      const payload = Object.entries(grades).map(([questionNumber, g]) => ({
        questionNumber,
        marksObtained: g.marks,
        remarks: g.remarks,
      }));
      const res = await resultsAPI.grade(submissionId, payload);
      setOk(res.data.message);
      await load();
      onSaved?.();
    } catch (err) {
      setError(handleApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  if (error && !data) return <Alert>{error}</Alert>;
  if (!data) return <p className='text-dark-text/70 text-sm'>Loading result...</p>;

  const { submission: s, answers, showAnswers } = data;
  const hasWritten = answers.some((a) => a.questionType !== 'MCQ' && !a.isSkipped);

  return (
    <div className='space-y-4'>
      <Alert>{error}</Alert>
      <Alert kind='success'>{ok}</Alert>

      <div className='flex flex-wrap items-center gap-4 text-sm'>
        <span className='text-white text-lg font-semibold'>{s.marksObtained} / {s.totalMarks}</span>
        <span className='text-dark-text/70'>{s.percentage}%</span>
        <span className='text-dark-text/70'>Grade: {s.grade || '-'}</span>
        <ResultBadge status={s.status} result={s.result} />
        {s.isLateSubmission && <span className='text-neon-orange'>Submitted after the time limit</span>}
      </div>

      {s.status !== 'graded' && !canGrade && (
        <p className='text-sm text-neon-orange'>Some written answers are waiting for your teacher. Your marks and grade will update.</p>
      )}
      {!showAnswers && (
        <p className='text-xs text-dark-text/60'>Correct answers appear here after the exam window closes.</p>
      )}

      {answers.map((a) => {
        const isMcq = a.questionType === 'MCQ';
        return (
          <div key={a.questionNumber} className='border border-dark-border rounded-lg p-4 space-y-2'>
            <div className='flex justify-between gap-3'>
              <p className='text-white'>{a.questionNumber}. {a.question}</p>
              <span className='text-xs text-dark-text/60 whitespace-nowrap'>
                {a.marksObtained ?? '?'} / {a.marks}
              </span>
            </div>

            {isMcq ? (
              <ul className='space-y-1 text-sm'>
                {keys(a.options).map((k) => {
                  const mine = a.selectedOption === k;
                  const right = showAnswers && a.correctOption === k;
                  const style = right ? { color: GREEN } : mine && showAnswers ? { color: 'rgb(var(--c-warn))' } : undefined;
                  return (
                    <li key={k} style={style} className={!style && mine ? 'text-neon-cyan' : !style ? 'text-dark-text/70' : ''}>
                      {k}. {a.options[k]}
                      {mine && ' (your answer)'}
                      {right && ' ✓'}
                    </li>
                  );
                })}
                {a.isSkipped && <li className='text-dark-text/50'>Not answered</li>}
              </ul>
            ) : (
              <>
                <div className='text-sm bg-dark-surface rounded-lg p-3 whitespace-pre-wrap'>
                  {a.isSkipped ? <span className='text-dark-text/50'>Not answered</span> : a.studentAnswer}
                </div>
                {showAnswers && a.expectedAnswer && (
                  <p className='text-xs' style={{ color: GREEN }}>
                    Model answer: {a.expectedAnswer}
                    {a.keyPoints?.length > 0 && ` | Key points: ${a.keyPoints.join('; ')}`}
                  </p>
                )}
                {canGrade && !a.isSkipped ? (
                  <div className='grid gap-3 sm:grid-cols-[120px_1fr] items-end'>
                    <div>
                      <label className='block text-xs mb-1'>Marks / {a.marks}</label>
                      <input type='number' min={0} max={a.marks} step='0.5' className='w-full' value={grades[a.questionNumber]?.marks ?? ''} onChange={(e) => setGrade(a.questionNumber, 'marks', e.target.value)} />
                    </div>
                    <div>
                      <label className='block text-xs mb-1'>Remarks (optional)</label>
                      <input className='w-full' value={grades[a.questionNumber]?.remarks ?? ''} onChange={(e) => setGrade(a.questionNumber, 'remarks', e.target.value)} />
                    </div>
                  </div>
                ) : (
                  a.markerRemarks && <p className='text-xs text-neon-cyan'>Teacher: {a.markerRemarks}</p>
                )}
              </>
            )}
          </div>
        );
      })}

      {canGrade && hasWritten && (
        <button className='btn-primary' onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save marks'}</button>
      )}
    </div>
  );
}
