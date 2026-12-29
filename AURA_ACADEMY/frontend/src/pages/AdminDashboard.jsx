import { useState } from 'react';
import DashboardShell from '../components/DashboardShell';
import AdminApprovals from '../components/admin/AdminApprovals';
import AdminClasses from '../components/admin/AdminClasses';
import AdminTeachers from '../components/admin/AdminTeachers';
import ExamResults from '../components/teacher/ExamResults';

const NAV = [
  ['approvals', 'Student approvals', 'approvals'],
  ['classes', 'Classes', 'classes'],
  ['teachers', 'Teachers', 'teachers'],
  ['results', 'Exam results', 'results'],
];

export default function AdminDashboard() {
  const [tab, setTab] = useState('approvals');

  return (
    <DashboardShell
      title='Admin dashboard'
      subtitle='Approve new students, create classes, add teachers and see every exam result.'
      nav={{ items: NAV, active: tab, onChange: setTab }}
    >
      {tab === 'approvals' && <AdminApprovals />}
      {tab === 'classes' && <AdminClasses />}
      {tab === 'teachers' && <AdminTeachers />}
      {tab === 'results' && <ExamResults />}
    </DashboardShell>
  );
}
