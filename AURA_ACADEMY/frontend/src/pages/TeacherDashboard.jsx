import { useState } from 'react';
import DashboardShell from '../components/DashboardShell';
import MyExams from '../components/teacher/MyExams';
import GenerateExam from '../components/teacher/GenerateExam';
import LiveClasses from '../components/teacher/LiveClasses';
import TeacherNotes from '../components/teacher/TeacherNotes';
import TeacherAssignments from '../components/teacher/TeacherAssignments';
import ExamResults from '../components/teacher/ExamResults';

const NAV = [
  ['live', 'Live classes', 'live'],
  ['notes', 'Notes', 'notes'],
  ['assignments', 'Assignments', 'assignments'],
  ['exams', 'My exams', 'exams'],
  ['create', 'Create exam with AI', 'create'],
  ['results', 'Results', 'results'],
];

export default function TeacherDashboard() {
  const [tab, setTab] = useState('live');
  const [version, setVersion] = useState(0);

  return (
    <DashboardShell
      title='Teacher dashboard'
      subtitle='Run live classes with a whiteboard, share notes, set assignments and build exams.'
      nav={{ items: NAV, active: tab, onChange: setTab }}
    >
      {tab === 'live' && <LiveClasses />}
      {tab === 'notes' && <TeacherNotes />}
      {tab === 'assignments' && <TeacherAssignments />}
      {tab === 'exams' && <MyExams key={version} />}
      {tab === 'create' && (
        <GenerateExam
          onSaved={() => {
            setVersion((v) => v + 1);
            setTab('exams');
          }}
        />
      )}
      {tab === 'results' && <ExamResults />}
    </DashboardShell>
  );
}
