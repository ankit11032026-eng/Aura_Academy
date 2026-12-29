import { useState } from 'react';
import { studentExamAPI, pdfPaths, fileSafe } from '../../utils/results';
import { fmt } from '../../utils/classroom';
import { Alert, Badge, useLoad } from '../classroom/ui';
import ResultBadge from '../classroom/ResultBadge';
import PdfButton from '../classroom/PdfButton';
import SubmissionDetail from '../classroom/SubmissionDetail';

export default function StudentResults() {
  const { data: results, loading, error } = useLoad(studentExamAPI.results);
  const [openId, setOpenId] = useState(null);

  const graded = results.filter((r) => r.status === 'graded');
  const average = graded.length ? Math.round((graded.reduce((s, r) => s + r.percentage, 0) / graded.length) * 100) / 100 : 0;

  return (
    <div className='space-y-4'>
      <Alert>{error}</Alert>

      {loading ? (
        <p className='text-dark-text/70'>Loading results...</p>
      ) : results.length === 0 ? (
        <div className='glass-card p-6 text-dark-text/70'>You have not completed any exams yet.</div>
      ) : (
        <>
          <div className='glass-card p-5 flex flex-wrap items-center justify-between gap-3'>
            <div className='text-sm text-dark-text/70'>
              <span className='text-white text-lg font-semibold mr-3'>{results.length} exams</span>
              Average {average}% · {graded.filter((r) => r.result === 'pass').length} of {graded.length} passed
            </div>
            <PdfButton path={pdfPaths.student('me')} filename='my_report_card.pdf' primary>
              Download my report card
            </PdfButton>
          </div>

          {results.map((r) => (
            <div key={r.submissionId} className='glass-card p-5'>
              <div className='flex flex-wrap items-start justify-between gap-3'>
                <div>
                  <h3 className='text-lg font-semibold text-white'>{r.examTitle}</h3>
                  <p className='text-sm text-dark-text/70 mt-1'>
                    {r.subject} · {r.marksObtained} / {r.totalMarks} marks
                    {r.status === 'graded' && ` · ${r.percentage}% · Grade ${r.grade}`}
                  </p>
                  <p className='text-xs text-dark-text/50 mt-1'>Submitted {fmt(r.submittedAt)}</p>
                </div>
                <div className='flex items-center gap-2'>
                  {r.status === 'graded' && <Badge tone='gray'>Grade {r.grade}</Badge>}
                  <ResultBadge status={r.status} result={r.result} />
                </div>
              </div>

              <div className='flex flex-wrap gap-2 mt-4'>
                <button className='btn-primary' style={{ padding: '6px 14px' }} onClick={() => setOpenId(openId === r.submissionId ? null : r.submissionId)}>
                  {openId === r.submissionId ? 'Hide details' : 'View details'}
                </button>
                <PdfButton path={pdfPaths.submission(r.submissionId)} filename={`result_${fileSafe(r.examTitle)}.pdf`}>
                  Download PDF
                </PdfButton>
              </div>

              {openId === r.submissionId && (
                <div className='mt-4'>
                  <SubmissionDetail submissionId={r.submissionId} />
                </div>
              )}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
