import { useEffect, useRef, useState } from 'react';
import { handleApiError } from '../../utils/api';
import { studentExamAPI, pdfPaths, fileSafe } from '../../utils/results';
import { Alert } from '../classroom/ui';
import PdfButton from '../classroom/PdfButton';

const storeKey = (id) => `aura-exam-v2-${id}`;
const loadSaved = (id) => {
  try {
    return JSON.parse(localStorage.getItem(storeKey(id))) || {};
  } catch {
    return {};
  }
};
const saveLocal = (id, value) => {
  try {
    localStorage.setItem(storeKey(id), JSON.stringify(value));
  } catch { /* ignore */ }
};
const clearLocal = (id) => {
  try {
    localStorage.removeItem(storeKey(id));
  } catch { /* ignore */ }
};

const clock = (secs) => {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};
const optionKeys = (options) => Object.keys(options || {}).filter((k) => options[k]);

export default function TakeExam({ examId, onExit }) {
  const [session, setSession] = useState(null);
  const [answers, setAnswers] = useState({});
  const [remaining, setRemaining] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  const submittedRef = useRef(false);
  const answersRef = useRef({});
  const offsetRef = useRef(0); // server clock minus this device's clock
  answersRef.current = answers;

  // Start (or resume) the exam
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await studentExamAPI.start(examId);
        if (cancelled) return;
        const d = res.data.data;
        offsetRef.current = new Date(d.serverNow).getTime() - Date.now();
        setAnswers(loadSaved(d.submissionId));
        setSession(d);
      } catch (err) {
        if (!cancelled) setError(handleApiError(err).message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [examId]);

  // Countdown based on the server's deadline
  useEffect(() => {
    if (!session) return undefined;
    const tick = () =>
      setRemaining(Math.max(0, Math.floor((new Date(session.deadline).getTime() - (Date.now() + offsetRef.current)) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [session]);

  // Warn before closing the tab in the middle of an exam
  useEffect(() => {
    if (!session || result) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [session, result]);

  const setAnswer = (qid, patch) =>
    setAnswers((prev) => {
      const next = { ...prev, [qid]: { ...prev[qid], ...patch } };
      if (session) saveLocal(session.submissionId, next);
      return next;
    });

  const answeredCount = session
    ? session.questions.filter((q) => {
        const a = answers[q.questionNumber];
        return q.questionType === 'MCQ' ? !!a?.selectedOption : !!a?.studentAnswer?.trim();
      }).length
    : 0;

  const submit = async (auto = false) => {
    if (submittedRef.current || !session) return;
    if (!auto && !window.confirm(`Submit now? You have answered ${answeredCount} of ${session.questions.length} questions.`)) return;

    submittedRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const payload = session.questions.map((q) => ({
        questionNumber: q.questionNumber,
        selectedOption: answersRef.current[q.questionNumber]?.selectedOption,
        studentAnswer: answersRef.current[q.questionNumber]?.studentAnswer,
      }));
      const res = await studentExamAPI.submit(examId, payload);
      clearLocal(session.submissionId);
      setResult(res.data.data);
    } catch (err) {
      submittedRef.current = false;
      setError(handleApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  // Time is up: submit automatically
  useEffect(() => {
    if (session && remaining === 0 && !submittedRef.current && !result) submit(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, session]);

  // ---------- screens ----------
  if (error && !session) {
    return (
      <div className='space-y-4'>
        <Alert>{error}</Alert>
        <button className='btn-secondary' onClick={onExit}>Back to exams</button>
      </div>
    );
  }
  if (!session) return <p className='text-dark-text/70'>Starting exam...</p>;

  if (result) {
    return (
      <div className='glass-card p-8 space-y-4 text-center'>
        <h2 className='text-2xl font-bold text-white'>Exam submitted</h2>
        <p className='text-4xl font-bold gradient-text'>{result.marksObtained} / {result.totalMarks}</p>
        {result.pendingReview > 0 ? (
          <p className='text-neon-orange text-sm'>
            Your multiple-choice answers are marked. {result.pendingReview} written answer(s) will be checked by your teacher, then your grade appears in Results.
          </p>
        ) : (
          <p className='text-dark-text/70'>{result.percentage}% · Grade {result.grade} · {result.result === 'pass' ? 'Pass' : 'Fail'}</p>
        )}
        {result.isLateSubmission && <p className='text-xs text-neon-orange'>Submitted after the time limit.</p>}
        <div className='flex justify-center gap-3'>
          <PdfButton path={pdfPaths.submission(result.submissionId)} filename={`result_${fileSafe(session.title)}.pdf`} primary>
            Download result PDF
          </PdfButton>
          <button className='btn-secondary' style={{ padding: '6px 14px' }} onClick={onExit}>Back to exams</button>
        </div>
      </div>
    );
  }

  const low = remaining !== null && remaining <= 300;

  return (
    <div className='space-y-4'>
      <div className='sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 bg-dark-bg/95 py-3 border-b border-dark-border'>
        <div>
          <h2 className='text-white font-semibold'>{session.title}</h2>
          <p className='text-xs text-dark-text/60'>{session.subject} · {answeredCount} / {session.questions.length} answered</p>
        </div>
        <div className='flex items-center gap-3'>
          <span className={`text-2xl font-bold tabular-nums ${low ? 'text-neon-orange' : 'text-neon-cyan'}`}>
            {remaining === null ? '--:--' : clock(remaining)}
          </span>
          <button className='btn-primary' style={{ padding: '8px 18px' }} onClick={() => submit(false)} disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit exam'}
          </button>
        </div>
      </div>

      <Alert>{error}</Alert>
      {error && <button className='btn-secondary' onClick={() => submit(true)}>Try submitting again</button>}

      {session.questions.map((q, i) => (
        <div key={q.questionNumber} className='glass-card p-5 space-y-3'>
          <div className='flex justify-between gap-3'>
            <p className='text-white'>{i + 1}. {q.question}</p>
            <span className='text-xs text-dark-text/60 whitespace-nowrap'>{q.marks} {q.marks === 1 ? 'mark' : 'marks'}</span>
          </div>

          {q.questionType === 'MCQ' ? (
            <div className='space-y-2'>
              {optionKeys(q.options).map((k) => {
                const selected = answers[q.questionNumber]?.selectedOption === k;
                return (
                  <button
                    key={k}
                    type='button'
                    onClick={() => setAnswer(q.questionNumber, { selectedOption: selected ? '' : k })}
                    className={`w-full text-left rounded-lg border px-4 py-3 text-sm ${selected ? 'border-neon-cyan text-white bg-dark-surface' : 'border-dark-border text-dark-text/80'}`}
                  >
                    <span className='font-semibold mr-2'>{k}.</span>{q.options[k]}
                  </button>
                );
              })}
            </div>
          ) : (
            <textarea
              rows={5}
              className='w-full'
              placeholder='Write your answer here'
              value={answers[q.questionNumber]?.studentAnswer || ''}
              onChange={(e) => setAnswer(q.questionNumber, { studentAnswer: e.target.value })}
            />
          )}
        </div>
      ))}

      <button className='btn-primary w-full' onClick={() => submit(false)} disabled={submitting}>
        {submitting ? 'Submitting...' : 'Submit exam'}
      </button>
    </div>
  );
}
