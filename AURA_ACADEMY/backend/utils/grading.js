// Pure grading helpers (no database access)

const round2 = (n) => Math.round(n * 100) / 100;

const gradeFor = (pct) => (pct >= 90 ? 'A' : pct >= 75 ? 'B' : pct >= 60 ? 'C' : pct >= 40 ? 'D' : 'F');

const PASS_FRACTION = 0.4; // 40% to pass, same as the rest of the project
const MCQ_KEYS = ['A', 'B', 'C', 'D', 'E'];

/**
 * Turns what the student sent into stored answers, graded where possible.
 * MCQ answers are marked immediately. Written answers wait for the teacher
 * (marksObtained stays undefined) unless they were left blank.
 */
const buildAnswers = (exam, incoming, now) =>
  exam.questions.map((q, i) => {
    const qo = typeof q.toObject === 'function' ? q.toObject() : q;
    const inc = incoming.get(String(i + 1)) || {}; // questions are identified by their number
    const isMcq = qo.questionType === 'MCQ';

    let selected = '';
    if (isMcq) {
      const pick = String(inc.selectedOption || '').trim().toUpperCase();
      if (MCQ_KEYS.includes(pick) && qo.options && qo.options[pick]) selected = pick;
    }
    const text = isMcq ? '' : String(inc.studentAnswer || '').trim().slice(0, 5000);
    const skipped = isMcq ? !selected : !text;

    const answer = {
      questionNumber: i + 1,
      question: qo.question,
      questionType: qo.questionType,
      marks: qo.marks || 0,
      isSkipped: skipped,
      answeredAt: now,
    };

    if (isMcq) {
      answer.selectedOption = selected || undefined;
      answer.correctOption = qo.correctAnswer;
      answer.isCorrect = !!selected && selected === qo.correctAnswer;
      answer.marksObtained = answer.isCorrect ? answer.marks : 0;
    } else {
      answer.studentAnswer = text || undefined;
      if (skipped) answer.marksObtained = 0; // nothing to check
    }
    return answer;
  });

/**
 * Adds everything up. If any written answer is still waiting for the
 * teacher the result stays "pending" and no grade is given yet.
 */
const computeScore = (answers, totalMarks) => {
  let marks = 0;
  let correct = 0;
  let partial = 0;
  let wrong = 0;
  let skipped = 0;
  let pending = 0;

  for (const a of answers) {
    if (a.isSkipped) {
      skipped += 1;
      continue;
    }
    const isText = a.questionType !== 'MCQ';
    if (isText && (a.marksObtained === undefined || a.marksObtained === null)) {
      pending += 1;
      continue;
    }
    const got = Number(a.marksObtained) || 0;
    marks += got;
    if (got > 0 && got >= (a.marks || 0)) correct += 1;
    else if (got > 0) partial += 1;
    else wrong += 1;
  }

  const percentage = totalMarks > 0 ? round2((marks / totalMarks) * 100) : 0;
  const finished = pending === 0;

  return {
    marksObtained: round2(marks),
    percentage,
    grade: finished ? gradeFor(percentage) : '',
    result: finished ? (marks >= totalMarks * PASS_FRACTION ? 'pass' : 'fail') : 'pending',
    correctAnswers: correct,
    partiallyCorrect: partial,
    wrongAnswers: wrong,
    skippedQuestions: skipped,
    status: finished ? 'graded' : 'submitted',
    pendingReview: pending,
  };
};

const examStats = (submissions, classStudents) => {
  const graded = submissions.filter((s) => s.status === 'graded');
  const pcts = graded.map((s) => s.percentage || 0);
  const gradeDistribution = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  graded.forEach((s) => {
    if (gradeDistribution[s.grade] !== undefined) gradeDistribution[s.grade] += 1;
  });

  return {
    attempts: submissions.length,
    classStudents,
    notAttempted: Math.max(0, classStudents - submissions.length),
    graded: graded.length,
    pendingReview: submissions.length - graded.length,
    averagePercentage: pcts.length ? round2(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0,
    highestPercentage: pcts.length ? Math.max(...pcts) : 0,
    lowestPercentage: pcts.length ? Math.min(...pcts) : 0,
    passRate: graded.length ? round2((graded.filter((s) => s.result === 'pass').length / graded.length) * 100) : 0,
    gradeDistribution,
  };
};

module.exports = { round2, gradeFor, buildAnswers, computeScore, examStats, PASS_FRACTION };
