// Creates a parent account (or reuses it) and links it to a student.
//
//   node seedParent.js <student-email> [parent-email] [parent-password] [First] [Last]
//
// Example:
//   node seedParent.js student@test.com parent@test.com Parent12345
//
// Run it again with the same parent email and another student to link a second child.
require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('./config/db');
const User = require('./models/User');
const StudentProfile = require('./models/StudentProfile');

const [studentEmail, parentEmail = 'parent@test.com', parentPassword = 'Parent12345', firstName = 'Test', lastName = 'Parent'] =
  process.argv.slice(2);

(async () => {
  if (!studentEmail) {
    console.log('Usage: node seedParent.js <student-email> [parent-email] [parent-password] [First] [Last]');
    process.exit(1);
  }
  await connectDB();

  const student = await User.findOne({ email: studentEmail.toLowerCase(), role: 'student' });
  if (!student) throw new Error(`No student found with email ${studentEmail}`);

  let parent = await User.findOne({ email: parentEmail.toLowerCase() });
  if (parent && parent.role !== 'parent') throw new Error(`${parentEmail} already exists with role "${parent.role}"`);

  if (!parent) {
    parent = await User.create({
      email: parentEmail,
      password: parentPassword,
      firstName,
      lastName,
      role: 'parent',
      linkedStudent: student._id,
      isVerified: true,
    });
    console.log(`Parent created: ${parent.email} / ${parentPassword}`);
  } else if (!parent.linkedStudent) {
    parent.linkedStudent = student._id;
    await parent.save();
  }

  // This also lets one parent have several children
  const linked = await StudentProfile.updateOne({ userId: student._id }, { $addToSet: { parentIds: parent._id } });
  if (!linked.matchedCount) console.log('Note: the student has no profile yet, linked through the parent account only.');

  console.log(`Linked ${parent.email} -> ${student.email}`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
