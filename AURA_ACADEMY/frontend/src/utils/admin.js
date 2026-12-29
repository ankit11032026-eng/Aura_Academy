import apiClient from './api';

export const adminAPI = {
  classes: () => apiClient.get('/admin/classes'),
  createClass: (data) => apiClient.post('/admin/classes', data),
  deleteClass: (id) => apiClient.delete(`/admin/classes/${id}`),

  students: (status) => apiClient.get('/admin/students', { params: { status } }),
  approve: (id) => apiClient.put(`/admin/students/${id}/approve`),
  reject: (id) => apiClient.put(`/admin/students/${id}/reject`),

  teachers: () => apiClient.get('/admin/teachers'),
  createTeacher: (data) => apiClient.post('/admin/teachers', data),
  setTeacherActive: (id, isActive) => apiClient.put(`/admin/teachers/${id}/active`, { isActive }),
};
