import apiClient, { handleApiError } from './api';

export const studentExamAPI = {
  list: () => apiClient.get('/student/exams'),
  start: (id) => apiClient.post(`/student/exams/${id}/start`),
  submit: (id, answers) => apiClient.post(`/student/exams/${id}/submit`, { answers }),
  results: () => apiClient.get('/student/results'),
};

export const resultsAPI = {
  forExam: (id) => apiClient.get(`/results/exam/${id}`),
  submission: (id) => apiClient.get(`/results/submission/${id}`),
  grade: (id, grades) => apiClient.put(`/results/submission/${id}/grade`, { grades }),
};

export const pdfPaths = {
  submission: (id) => `/reports/submission/${id}/pdf`,
  exam: (id) => `/reports/exam/${id}/pdf`,
  student: (id) => `/reports/student/${id}/pdf`,
};

// PDF requests use responseType "blob", so an error body arrives as a Blob too
const errorMessage = async (err) => {
  const data = err.response?.data;
  if (data instanceof Blob) {
    try {
      return JSON.parse(await data.text()).message || 'Download failed';
    } catch {
      return 'Download failed';
    }
  }
  return handleApiError(err).message;
};

// The server needs the login token, so a plain link cannot be used: fetch, then save the file
export const downloadPdf = async (path, filename) => {
  try {
    const res = await apiClient.get(path, { responseType: 'blob', timeout: 120000 });
    const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    throw new Error(await errorMessage(err));
  }
};

export const fileSafe = (s) => String(s || 'report').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'report';
