import { useState } from 'react';
import { geminiAPI, handleApiError } from '../../utils/api';
import { ClassSelect } from '../classroom/ui';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const OBJECT_ID = /^[a-f\d]{24}$/i;

const toLocalInput = (d) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

const savedClassId = () => {
  try {
    return localStorage.getItem('lastClassId') || '';
  } catch {
    return '';
  }
};

// Gemini returns options as an array and the answer as an index;
// the Exam model wants { A, B, C, D } and a letter.
const toPayloadQuestion = (q) => {
  if (q.questionType === 'MCQ') {
    const options = Object.fromEntries((q.options || []).slice(0, 5).map((o, i) => [LETTERS[i], o]));
    const correctAnswer = typeof q.correctAnswer === 'number' ? LETTERS[q.correctAnswer] : q.correctAnswer;
    return { question: q.question, questionType: 'MCQ', marks: q.marks || 1, options, correctAnswer, explanation: q.explanation };
  }
  return {
    question: q.question,
    questionType: 'SHORT_ANSWER',
    marks: q.marks || 2,
    expectedAnswer: q.expectedAnswer,
    keyPoints: q.keyPoints || [],
  };
};

export default function GenerateExam({ onSaved }) {
  const now = new Date();
  const [form, setForm] = useState({
    title: '', subject: '', grade: '', chapter: '', difficulty: 'medium', language: 'English',
    mcqCount: 5, shortAnswerCount: 2,
    classId: savedClassId(), examType: 'PRACTICE', duration: 30,
    start: toLocalInput(now), end: toLocalInput(new Date(now.getTime() + 24 * 3600 * 1000)),
  });
  const [questions, setQuestions] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const generate = async (e) => {
    e.preventDefault();
    setError('');
    setGenerating(true);
    try {
      const res = await geminiAPI.generateQuestions({
        subject: form.subject.trim(),
        class: form.grade.trim(),
        chapter: form.chapter.trim(),
        difficulty: form.difficulty,
        language: form.language,
        mcqCount: Number(form.mcqCount),
        shortAnswerCount: Number(form.shortAnswerCount),
      });
      const data = res.data.data;
      setQuestions([
        ...(data.mcqQuestions || []).map((q) => ({ ...q, questionType: 'MCQ' })),
        ...(data.shortAnswerQuestions || []).map((q) => ({ ...q, questionType: 'SHORT_ANSWER' })),
      ]);
    } catch (err) {
      setError(handleApiError(err).message);
    } finally {
      setGenerating(false);
    }
  };

  const save = async () => {
    setError('');
    if (!form.title.trim()) return setError('Please enter an exam title.');
    if (!OBJECT_ID.test(form.classId.trim())) return setError('Please select a class.');
    if (new Date(form.end) <= new Date(form.start)) return setError('End time must be after start time.');
    if (questions.length === 0) return setError('There are no questions to save.');

    setSaving(true);
    try {
      const payload = questions.map(toPayloadQuestion);
      await geminiAPI.saveExam({
        title: form.title.trim(),
        subject: form.subject.trim(),
        chapter: form.chapter.trim(),
        classId: form.classId.trim(),
        examType: form.examType,
        difficulty: form.difficulty,
        duration: Number(form.duration),
        scheduledStartTime: new Date(form.start).toISOString(),
        scheduledEndTime: new Date(form.end).toISOString(),
        totalMarks: payload.reduce((sum, q) => sum + (q.marks || 0), 0),
        questions: payload,
      });
      try {
        localStorage.setItem('lastClassId', form.classId.trim());
      } catch { /* ignore */ }
      onSaved();
    } catch (err) {
      setError(handleApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const input = (id, label, props = {}) => (
    <div>
      <label htmlFor={id} className='block text-sm mb-1'>{label}</label>
      <input id={id} className='w-full' value={form[id]} onChange={set(id)} {...props} />
    </div>
  );

  const select = (id, label, options) => (
    <div>
      <label htmlFor={id} className='block text-sm mb-1'>{label}</label>
      <select id={id} className='w-full' value={form[id]} onChange={set(id)}>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );

  return (
    <div className='space-y-6'>
      {error && <div className='toast-error rounded-lg px-4 py-3 text-sm'>{error}</div>}

      <form onSubmit={generate} className='glass-card p-6 space-y-4'>
        <h2 className='text-lg font-semibold text-white'>1. Describe the exam</h2>
        <div className='grid gap-4 sm:grid-cols-2'>
          {input('subject', 'Subject', { required: true, placeholder: 'Science' })}
          {input('grade', 'Class / grade', { required: true, placeholder: '10' })}
          {input('chapter', 'Chapter or topic', { placeholder: 'Light: reflection and refraction' })}
          {select('difficulty', 'Difficulty', ['easy', 'medium', 'hard'])}
          {input('mcqCount', 'Number of MCQs', { type: 'number', min: 1, max: 50 })}
          {input('shortAnswerCount', 'Number of short answers', { type: 'number', min: 1, max: 50 })}
          {select('language', 'Language', ['English', 'Hindi'])}
        </div>
        <button type='submit' className='btn-primary' disabled={generating}>
          {generating ? 'Generating... this can take up to a minute' : 'Generate questions'}
        </button>
      </form>

      {questions.length > 0 && (
        <div className='glass-card p-6 space-y-4'>
          <h2 className='text-lg font-semibold text-white'>2. Review questions ({questions.length})</h2>

          <ol className='space-y-4'>
            {questions.map((q, i) => (
              <li key={i} className='border border-dark-border rounded-lg p-4'>
                <div className='flex justify-between gap-3'>
                  <p className='text-white'>
                    {i + 1}. {q.question}{' '}
                    <span className='text-xs text-dark-text/50'>({q.marks} marks)</span>
                  </p>
                  <button
                    type='button'
                    className='text-xs text-neon-orange hover:underline whitespace-nowrap'
                    onClick={() => setQuestions((qs) => qs.filter((_, idx) => idx !== i))}
                  >
                    Remove
                  </button>
                </div>

                {q.questionType === 'MCQ' ? (
                  <ul className='mt-2 space-y-1 text-sm'>
                    {(q.options || []).map((o, idx) => {
                      const correct = (typeof q.correctAnswer === 'number' ? LETTERS[q.correctAnswer] : q.correctAnswer) === LETTERS[idx];
                      return (
                        <li key={idx} className={correct ? 'text-neon-cyan' : 'text-dark-text/70'}>
                          {LETTERS[idx]}. {o} {correct && '✓'}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className='mt-2 text-sm text-dark-text/70'>Expected: {q.expectedAnswer}</p>
                )}
              </li>
            ))}
          </ol>

          <h2 className='text-lg font-semibold text-white pt-2'>3. Save as draft</h2>
          <div className='grid gap-4 sm:grid-cols-2'>
            {input('title', 'Exam title', { required: true })}
            {select('examType', 'Exam type', ['PRACTICE', 'QUIZ', 'UNIT_TEST', 'HALF_YEARLY', 'ANNUAL', 'MOCK'])}
            <ClassSelect id='classId' value={form.classId} onChange={set('classId')} />
            {input('duration', 'Duration (minutes)', { type: 'number', min: 5, max: 480 })}
            {input('start', 'Opens at', { type: 'datetime-local', style: { colorScheme: 'dark' } })}
            {input('end', 'Closes at', { type: 'datetime-local', style: { colorScheme: 'dark' } })}
          </div>
          <button type='button' className='btn-primary' onClick={save} disabled={saving}>
            {saving ? 'Saving...' : 'Save exam'}
          </button>
          <p className='text-xs text-dark-text/50'>
            The exam is saved as a draft. Publish it from "My exams" when it is ready for students.
          </p>
        </div>
      )}
    </div>
  );
}
