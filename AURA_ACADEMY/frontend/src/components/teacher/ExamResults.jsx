import { useCallback, useEffect, useState } from 'react';
import { examAPI, handleApiError } from '../../utils/api';
import { resultsAPI, pdfPaths, fileSafe } from '../../utils/results';
import { Alert, Badge, useLoad } from '../classroom/ui';
import ResultBadge from '../classroom/ResultBadge';
import PdfButton from '../classroom/PdfButton';
import SubmissionDetail from '../classroom/SubmissionDetail';

const fetchExams = () => examAPI.getExams({ limit: 100 });

const Stat = ({ label, value }) => (
  <div className='glass-card p-4'>
    <p className='text-xs text-dark-text/60 uppercase'>{label}</p>
    <p className='text-xl font-bold text-white mt-1'>{value}</p>
  </div>
);

// Used by teachers (their own exams) and by the admin (all exams)
export default function ExamResults() {
  const { data: exams, loading, error } = useLoad(fetchExams);
  const [examId, setExamId] = useState('');
  const [report, setReport] = useState(null);
  const [reportError, setReportError] = useState('');
  const [openId, setOpenId] = useState(null);

  const loadReport = useCallback(async (id) => {
    setReportError('');
    try {
      const res = await resultsAPI.forExam(id);
      setReport(res.data.data);
    } catch (err) {
      setReport(null);
      setReportError(handleApiError(err).message);
    }
  }, []);

  useEffect(() => {
    setOpenId(null);
    if (examId) loadReport(examId);
    else setReport(null);
  }, [examId, loadReport]);

  const published = exams.filter((e) => e.isPublished);
  const stats = report?.stats;

  return (
    <div className='space-y-6'>
      <Alert>{error || reportError}</Alert>

      <div className='glass-card p-5'>
        <label htmlFor='res-exam' className='block text-sm mb-1'>Choose an exam</label>
        <select id='res-exam' className='w-full' value={examId} onChange={(e) => setExamId(e.target.value)}>
          <option value=''>{loading ? 'Loading exams...' : published.length ? 'Select an exam' : 'No published exams yet'}</option>
          {published.map((e) => (
            <option key={e._id} value={e._id}>
              {e.title} - {e.subject}{e.class?.className ? ` (${e.class.className})` : ''}
            </option>
          ))}
        </select>
      </div>

      {report && stats && (
        <>
          <div className='flex flex-wrap items-center justify-between gap-3'>
            <h2 className='text-lg font-semibold text-white'>{report.exam.title}</h2>
            <PdfButton path={pdfPaths.exam(report.exam._id)} filename={`class_report_${fileSafe(report.exam.title)}.pdf`} primary>
              Download class report
            </PdfButton>
          </div>

          <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-5'>
            <Stat label='Attempted' value={`${stats.attempts} / ${stats.classStudents}`} />
            <Stat label='Average' value={`${stats.averagePercentage}%`} />
            <Stat label='Highest' value={`${stats.highestPercentage}%`} />
            <Stat label='Pass rate' value={`${stats.passRate}%`} />
            <Stat label='Need review' value={stats.pendingReview} />
          </div>

          <p className='text-sm text-dark-text/70'>
            Grades: {Object.entries(stats.gradeDistribution).map(([g, n]) => `${g} ${n}`).join('   ')}
            {stats.notAttempted > 0 && `   ·   Not attempted: ${stats.notAttempted}`}
          </p>

          {report.submissions.length === 0 ? (
            <div className='glass-card p-6 text-dark-text/70'>No student has submitted this exam yet.</div>
          ) : (
            report.submissions.map((s, i) => (
              <div key={s._id} className='glass-card p-5'>
                <div className='flex flex-wrap items-center justify-between gap-3'>
                  <div>
                    <h3 className='text-white font-semibold'>{i + 1}. {s.studentName}</h3>
                    <p className='text-sm text-dark-text/70 mt-1'>
                      Roll {s.rollNumber || '-'} · {s.marksObtained} / {s.totalMarks} · {s.percentage}%
                      {s.grade && ` · Grade ${s.grade}`}
                    </p>
                  </div>
                  <div className='flex items-center gap-2'>
                    {s.isLateSubmission && <Badge tone='orange'>Late</Badge>}
                    <ResultBadge status={s.status} result={s.result} />
                  </div>
                </div>

                <div className='flex flex-wrap gap-2 mt-4'>
                  <button className='btn-primary' style={{ padding: '6px 14px' }} onClick={() => setOpenId(openId === s._id ? null : s._id)}>
                    {openId === s._id ? 'Hide' : s.status === 'graded' ? 'View answers' : 'Check answers'}
                  </button>
                  <PdfButton path={pdfPaths.submission(s._id)} filename={`result_${fileSafe(s.studentName)}.pdf`}>Result PDF</PdfButton>
                  <PdfButton path={pdfPaths.student(s.studentId)} filename={`report_card_${fileSafe(s.studentName)}.pdf`}>Report card</PdfButton>
                </div>

                {openId === s._id && (
                  <div className='mt-4'>
                    <SubmissionDetail submissionId={s._id} canGrade onSaved={() => loadReport(examId)} />
                  </div>
                )}
              </div>
            ))
          )}
        </>
      )}
    </div>
  );
}
