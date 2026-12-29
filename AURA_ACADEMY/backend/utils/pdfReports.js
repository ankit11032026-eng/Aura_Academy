const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

// Optional: put NotoSans-Regular.ttf (and NotoSans-Bold.ttf) in backend/fonts/
// to print Hindi and other non-English text. Without it, only English prints cleanly.
const FONT_DIR = path.join(__dirname, '..', 'fonts');
const REGULAR = path.join(FONT_DIR, 'NotoSans-Regular.ttf');
const BOLD = path.join(FONT_DIR, 'NotoSans-Bold.ttf');
const hasFont = fs.existsSync(REGULAR);
const hasBold = hasFont && fs.existsSync(BOLD);

const F = {
  body: hasFont ? 'Body' : 'Helvetica',
  bold: hasFont ? (hasBold ? 'Bold' : 'Body') : 'Helvetica-Bold',
};

const C = {
  ink: '#111827',
  muted: '#6b7280',
  line: '#d1d5db',
  accent: '#0e7490',
  band: '#f3f4f6',
  pass: '#15803d',
  fail: '#b91c1c',
  pending: '#b45309',
};

const safe = (t) => {
  const s = t === undefined || t === null ? '' : String(t);
  return hasFont ? s : s.replace(/[^\x00-\xFF]/g, '?');
};

const fmtDate = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-';

const fmtDuration = (secs) => {
  if (secs === undefined || secs === null) return '-';
  const m = Math.floor(secs / 60);
  return `${m} min ${secs % 60} sec`;
};

const resultLabel = (sub) => {
  if (sub.status !== 'graded' || sub.result === 'pending') return { text: 'PENDING REVIEW', color: C.pending };
  return sub.result === 'pass' ? { text: 'PASS', color: C.pass } : { text: 'FAIL', color: C.fail };
};

// ---------- layout helpers ----------
const newDoc = (title) => {
  const doc = new PDFDocument({
    size: 'A4',
    margin: 48,
    bufferPages: true,
    info: { Title: safe(title), Author: 'AURA Academy' },
  });
  if (hasFont) {
    doc.registerFont('Body', REGULAR);
    if (hasBold) doc.registerFont('Bold', BOLD);
  }
  return doc;
};

const left = (doc) => doc.page.margins.left;
const width = (doc) => doc.page.width - doc.page.margins.left - doc.page.margins.right;
const bottom = (doc) => doc.page.height - doc.page.margins.bottom;

const ensureSpace = (doc, h) => {
  if (doc.y + h > bottom(doc)) doc.addPage();
  doc.x = left(doc);
};

const header = (doc, title, subtitle) => {
  doc.x = left(doc);
  doc.font(F.bold).fontSize(20).fillColor(C.accent).text('AURA Academy');
  doc.font(F.body).fontSize(10).fillColor(C.muted).text('School Management System');
  doc.moveDown(0.6);
  doc.font(F.bold).fontSize(16).fillColor(C.ink).text(safe(title));
  if (subtitle) doc.font(F.body).fontSize(10).fillColor(C.muted).text(safe(subtitle));
  doc.moveDown(0.4);
  const y = doc.y;
  doc.moveTo(left(doc), y).lineTo(left(doc) + width(doc), y).lineWidth(1).strokeColor(C.line).stroke();
  doc.x = left(doc);
  doc.y = y + 12;
};

const sectionTitle = (doc, text) => {
  ensureSpace(doc, 40);
  doc.moveDown(0.4);
  doc.font(F.bold).fontSize(12).fillColor(C.ink).text(safe(text), left(doc), doc.y);
  doc.moveDown(0.3);
};

// pairs: [[label, value], ...] shown in two columns
const infoGrid = (doc, pairs) => {
  const colW = width(doc) / 2;
  let y = doc.y;
  for (let i = 0; i < pairs.length; i += 2) {
    if (y + 36 > bottom(doc)) {
      doc.addPage();
      y = doc.y;
    }
    const top = y;
    let rowH = 0;
    for (let c = 0; c < 2; c += 1) {
      const p = pairs[i + c];
      if (!p) continue;
      const x = left(doc) + c * colW;
      doc.font(F.body).fontSize(8).fillColor(C.muted).text(safe(p[0]).toUpperCase(), x, top, { width: colW - 10, lineBreak: false });
      doc.font(F.bold).fontSize(10).fillColor(C.ink).text(safe(p[1] === undefined || p[1] === '' ? '-' : p[1]), x, top + 11, { width: colW - 10 });
      rowH = Math.max(rowH, doc.y - top);
    }
    y = top + rowH + 6;
  }
  doc.x = left(doc);
  doc.y = y;
};

// items: [{ label, value, color }]
const statBand = (doc, items) => {
  const h = 56;
  ensureSpace(doc, h + 14);
  const y = doc.y;
  const colW = width(doc) / items.length;
  doc.roundedRect(left(doc), y, width(doc), h, 6).fill(C.band);
  items.forEach((it, i) => {
    const x = left(doc) + i * colW + 12;
    doc.font(F.body).fontSize(8).fillColor(C.muted).text(safe(it.label).toUpperCase(), x, y + 10, { width: colW - 16, lineBreak: false });
    doc.font(F.bold).fontSize(17).fillColor(it.color || C.ink).text(safe(it.value), x, y + 24, { width: colW - 16, lineBreak: false });
  });
  doc.x = left(doc);
  doc.y = y + h + 12;
};

// columns: [{ label, w (fraction of width), align }], rows: arrays of text or { text, color }
const table = (doc, columns, rows) => {
  const total = width(doc);
  const widths = columns.map((c) => c.w * total);
  const rowH = 20;

  const drawHeader = () => {
    const y = doc.y;
    doc.rect(left(doc), y, total, rowH).fill(C.accent);
    let x = left(doc);
    columns.forEach((c, i) => {
      doc.font(F.bold).fontSize(9).fillColor('#ffffff').text(safe(c.label), x + 6, y + 6, { width: widths[i] - 12, align: c.align || 'left', lineBreak: false });
      x += widths[i];
    });
    doc.x = left(doc);
    doc.y = y + rowH;
  };

  ensureSpace(doc, rowH * 2);
  drawHeader();

  rows.forEach((r, idx) => {
    if (doc.y + rowH > bottom(doc)) {
      doc.addPage();
      drawHeader();
    }
    const y = doc.y;
    if (idx % 2 === 0) doc.rect(left(doc), y, total, rowH).fill(C.band);
    let x = left(doc);
    columns.forEach((c, i) => {
      const cell = r[i];
      const isObj = cell !== null && typeof cell === 'object';
      doc.font(F.body).fontSize(9).fillColor(isObj && cell.color ? cell.color : C.ink)
        .text(safe(isObj ? cell.text : cell), x + 6, y + 6, { width: widths[i] - 12, align: c.align || 'left', lineBreak: false, ellipsis: true });
      x += widths[i];
    });
    doc.x = left(doc);
    doc.y = y + rowH;
  });

  doc.x = left(doc);
  doc.moveDown(0.6);
};

const labelled = (doc, label, value, color) => {
  doc.x = left(doc);
  doc.font(F.bold).fontSize(9).fillColor(C.muted).text(`${safe(label)} `, { continued: true, width: width(doc) });
  doc.font(F.body).fillColor(color || C.ink).text(safe(value));
};

const addFooters = (doc, label) => {
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i += 1) {
    doc.switchToPage(range.start + i);
    const saved = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.font(F.body).fontSize(8).fillColor(C.muted).text(
      `${safe(label)}  |  Generated ${fmtDate(new Date())}  |  Page ${i + 1} of ${range.count}`,
      left(doc), doc.page.height - 30, { width: width(doc), align: 'center', lineBreak: false }
    );
    doc.page.margins.bottom = saved;
  }
};

const optionText = (options, key) => {
  if (!key) return '';
  const t = options && options[key] ? ` - ${options[key]}` : '';
  return `${key}${t}`;
};

// ---------- 1. One student's result for one exam ----------
const buildSubmissionPdf = (doc, d) => {
  const { student, className, exam, sub, answers, showAnswers } = d;
  const res = resultLabel(sub);

  header(doc, 'Exam Result Report', `${exam.title} - ${exam.subject}`);

  infoGrid(doc, [
    ['Student', student.name],
    ['Roll number', student.rollNumber],
    ['Class', className],
    ['Exam type', String(exam.examType || '').replace(/_/g, ' ')],
    ['Submitted', fmtDate(sub.submittedAt)],
    ['Time taken', fmtDuration(sub.timeSpent)],
  ]);
  doc.moveDown(0.4);

  statBand(doc, [
    { label: 'Marks', value: `${sub.marksObtained} / ${sub.totalMarks}` },
    { label: 'Percentage', value: sub.status === 'graded' ? `${sub.percentage}%` : `${sub.percentage}% (so far)` },
    { label: 'Grade', value: sub.grade || '-' },
    { label: 'Result', value: res.text, color: res.color },
  ]);

  const counts = `Correct: ${sub.correctAnswers || 0}   Partly correct: ${sub.partiallyCorrect || 0}   Wrong: ${sub.wrongAnswers || 0}   Skipped: ${sub.skippedQuestions || 0}`;
  doc.font(F.body).fontSize(9).fillColor(C.muted).text(counts, left(doc), doc.y);
  if (sub.isLateSubmission) doc.fillColor(C.pending).text('This exam was submitted after the time limit.');
  if (sub.status !== 'graded') doc.fillColor(C.pending).text('Some written answers are waiting for the teacher. Marks and grade may change.');
  doc.moveDown(0.5);

  sectionTitle(doc, 'Question-wise review');
  if (!showAnswers) {
    doc.font(F.body).fontSize(9).fillColor(C.muted).text('Correct answers will be added to this report after the exam window closes.', left(doc), doc.y);
    doc.moveDown(0.4);
  }

  answers.forEach((a) => {
    ensureSpace(doc, 90);
    doc.x = left(doc);
    doc.font(F.bold).fontSize(10).fillColor(C.ink).text(`Q${a.questionNumber}. ${safe(a.question)}`, { width: width(doc) });

    const isMcq = a.questionType === 'MCQ';
    const got = a.marksObtained === undefined || a.marksObtained === null ? 'awaiting review' : a.marksObtained;
    doc.font(F.body).fontSize(8).fillColor(C.muted)
      .text(`${isMcq ? 'Multiple choice' : 'Written answer'}  |  Marks: ${got} / ${a.marks}`, { width: width(doc) });
    doc.moveDown(0.15);

    if (isMcq) {
      const mine = a.isSkipped ? 'Not answered' : optionText(a.options, a.selectedOption);
      let colour = C.ink;
      if (showAnswers && !a.isSkipped) colour = a.isCorrect ? C.pass : C.fail;
      labelled(doc, 'Your answer:', mine, colour);
      if (showAnswers) labelled(doc, 'Correct answer:', optionText(a.options, a.correctOption), C.pass);
    } else {
      labelled(doc, 'Your answer:', a.isSkipped ? 'Not answered' : a.studentAnswer);
      if (a.markerRemarks) labelled(doc, 'Teacher remarks:', a.markerRemarks, C.accent);
      if (showAnswers && a.expectedAnswer) labelled(doc, 'Model answer:', a.expectedAnswer, C.pass);
    }
    doc.moveDown(0.7);
  });
};

// ---------- 2. Class report for one exam ----------
const buildExamPdf = (doc, d) => {
  const { exam, className, teacherName, stats, rows } = d;

  header(doc, 'Exam Performance Report', `${exam.title} - ${exam.subject}`);

  infoGrid(doc, [
    ['Class', className],
    ['Teacher', teacherName],
    ['Exam date', fmtDate(exam.scheduledStartTime)],
    ['Total marks', exam.totalMarks],
  ]);
  doc.moveDown(0.4);

  statBand(doc, [
    { label: 'Attempted', value: `${stats.attempts} / ${stats.classStudents}` },
    { label: 'Average', value: `${stats.averagePercentage}%` },
    { label: 'Highest', value: `${stats.highestPercentage}%` },
    { label: 'Pass rate', value: `${stats.passRate}%` },
  ]);

  const g = stats.gradeDistribution;
  doc.font(F.body).fontSize(9).fillColor(C.muted).text(
    `Grades:  A ${g.A}   B ${g.B}   C ${g.C}   D ${g.D}   F ${g.F}      Not attempted: ${stats.notAttempted}      Waiting for review: ${stats.pendingReview}`,
    left(doc), doc.y
  );
  doc.moveDown(0.6);

  sectionTitle(doc, 'Student results');
  if (rows.length === 0) {
    doc.font(F.body).fontSize(10).fillColor(C.muted).text('No student has submitted this exam yet.', left(doc), doc.y);
    return;
  }

  table(
    doc,
    [
      { label: 'Rank', w: 0.08 },
      { label: 'Student', w: 0.3 },
      { label: 'Roll no.', w: 0.12 },
      { label: 'Marks', w: 0.14, align: 'right' },
      { label: '%', w: 0.1, align: 'right' },
      { label: 'Grade', w: 0.09, align: 'center' },
      { label: 'Result', w: 0.17 },
    ],
    rows.map((r, i) => {
      const res = resultLabel(r);
      return [String(i + 1), r.studentName, r.rollNumber || '-', `${r.marksObtained} / ${r.totalMarks}`, `${r.percentage}`, r.grade || '-', { text: res.text, color: res.color }];
    })
  );
};

// ---------- 3. One student's report card across all exams ----------
const buildStudentPdf = (doc, d) => {
  const { student, className, rows } = d;
  const graded = rows.filter((r) => r.status === 'graded');
  const avg = graded.length ? Math.round((graded.reduce((s, r) => s + (r.percentage || 0), 0) / graded.length) * 100) / 100 : 0;
  const passed = graded.filter((r) => r.result === 'pass').length;

  header(doc, 'Student Report Card', student.name);

  infoGrid(doc, [
    ['Student', student.name],
    ['Roll number', student.rollNumber],
    ['Class', className],
    ['Email', student.email],
  ]);
  doc.moveDown(0.4);

  statBand(doc, [
    { label: 'Exams taken', value: String(rows.length) },
    { label: 'Average', value: `${avg}%` },
    { label: 'Passed', value: `${passed} / ${graded.length}` },
    { label: 'Overall grade', value: graded.length ? gradeOf(avg) : '-' },
  ]);

  sectionTitle(doc, 'Exam history');
  if (rows.length === 0) {
    doc.font(F.body).fontSize(10).fillColor(C.muted).text('No exams have been completed yet.', left(doc), doc.y);
    return;
  }

  table(
    doc,
    [
      { label: 'Exam', w: 0.3 },
      { label: 'Subject', w: 0.16 },
      { label: 'Date', w: 0.16 },
      { label: 'Marks', w: 0.13, align: 'right' },
      { label: '%', w: 0.08, align: 'right' },
      { label: 'Grade', w: 0.07, align: 'center' },
      { label: 'Result', w: 0.1 },
    ],
    rows.map((r) => {
      const res = resultLabel(r);
      const short = res.text === 'PENDING REVIEW' ? 'PENDING' : res.text;
      return [r.examTitle, r.subject, r.submittedAt ? new Date(r.submittedAt).toLocaleDateString('en-IN') : '-', `${r.marksObtained}/${r.totalMarks}`, `${r.percentage}`, r.grade || '-', { text: short, color: res.color }];
    })
  );
};

const gradeOf = (pct) => (pct >= 90 ? 'A' : pct >= 75 ? 'B' : pct >= 60 ? 'C' : pct >= 40 ? 'D' : 'F');

module.exports = { newDoc, addFooters, buildSubmissionPdf, buildExamPdf, buildStudentPdf };
