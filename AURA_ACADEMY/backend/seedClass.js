require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('./config/db');
const User = require('./models/User');
const StudentProfile = require('./models/StudentProfile');
const Class = require('./models/Class');

(async () => {
  await connectDB();

  // remove students left behind by failed registrations (no profile)
  const students = await User.find({ role: 'student' });
  for (const s of students) {
    if (!(await StudentProfile.exists({ userId: s._id }))) {
      await User.deleteOne({ _id: s._id });
      console.log('Removed incomplete student:', s.email);
    }
  }

  let cls = await Class.findOne({ className: 'Class 10-A' });
  if (!cls) {
    cls = await Class.create({
      className: 'Class 10-A', classNumber: 10, section: 'A', academicYear: '2026-2027',
    });
  }
  console.log('Class ID:', cls._id.toString());
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });