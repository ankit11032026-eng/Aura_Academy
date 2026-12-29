import apiClient from './api';

export const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const multipart = { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000 };

export const notesAPI = {
  list: () => apiClient.get('/notes'),
  upload: (formData) => apiClient.post('/notes', formData, multipart),
  remove: (id) => apiClient.delete(`/notes/${id}`),
};

export const assignmentsAPI = {
  list: () => apiClient.get('/assignments'),
  create: (formData) => apiClient.post('/assignments', formData, multipart),
  remove: (id) => apiClient.delete(`/assignments/${id}`),
  submissions: (id) => apiClient.get(`/assignments/${id}/submissions`),
  submit: (id, formData) => apiClient.post(`/assignments/${id}/submit`, formData, multipart),
  grade: (submissionId, data) => apiClient.put(`/assignments/submissions/${submissionId}/grade`, data),
};

export const liveAPI = {
  list: () => apiClient.get('/live-classes'),
  create: (data) => apiClient.post('/live-classes', data),
  start: (id) => apiClient.post(`/live-classes/${id}/start`),
  end: (id) => apiClient.post(`/live-classes/${id}/end`),
  remove: (id) => apiClient.delete(`/live-classes/${id}`),
};

// ---------- small helpers ----------
export const fileHref = (url) => (url ? `${API_BASE}${url}` : '#');

export const fmt = (d) =>
  d ? new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '';

export const fmtSize = (bytes) => {
  if (!bytes) return '';
  return bytes > 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

// value for <input type="datetime-local">
export const toLocalInput = (d) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export const getSavedClassId = () => {
  try {
    return localStorage.getItem('lastClassId') || '';
  } catch {
    return '';
  }
};

export const saveClassId = (id) => {
  try {
    localStorage.setItem('lastClassId', id);
  } catch {
    /* ignore */
  }
};

// Opens the Jitsi video room with the person's name filled in
export const jitsiUrl = (liveClass, name) => {
  const base = liveClass.jitsiRoom || `https://meet.jit.si/${liveClass.jitsiRoomId}`;
  return `${base}#userInfo.displayName=%22${encodeURIComponent(name || 'Guest')}%22`;
};
