// Run while the backend is running:  node seedTeacher.js
// Logs in as the admin and registers one teacher account.
const API = 'http://localhost:5000/api';
const admin = { email: 'admin@test.com', password: 'Admin12345' };
const teacher = {
  email: 'teacher@test.com',
  password: 'Teacher12345',
  firstName: 'Test',
  lastName: 'Teacher',
  staffId: 'T001',
};

const post = (path, body, token) =>
  fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  }).then((r) => r.json());

(async () => {
  const login = await post('/auth/login', admin);
  if (!login.success) throw new Error(`Admin login failed: ${login.message}`);

  const res = await post('/auth/teacher/register', teacher, login.data.token);
  if (res.success) console.log(`Teacher created: ${teacher.email} / ${teacher.password}`);
  else console.log('Could not create teacher:', JSON.stringify(res));
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
