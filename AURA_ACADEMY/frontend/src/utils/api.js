import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const API_PREFIX = '/api';

const apiClient = axios.create({
  baseURL: `${API_BASE_URL}${API_PREFIX}`,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle token refresh on 401
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem('refreshToken');
        const response = await axios.post(`${API_BASE_URL}${API_PREFIX}/auth/refresh-token`, {
          refreshToken,
        });

        const { token } = response.data.data;
        localStorage.setItem('token', token);

        originalRequest.headers.Authorization = `Bearer ${token}`;
        return apiClient(originalRequest);
      } catch (err) {
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        window.location.href = '/login';
        return Promise.reject(err);
      }
    }

    return Promise.reject(error);
  }
);

// ==================== AUTH ENDPOINTS ====================
export const authAPI = {
  registerAdmin: (data) => apiClient.post('/auth/admin/register', data),
  registerTeacher: (data) => apiClient.post('/auth/teacher/register', data),
  registerStudent: (data) => apiClient.post('/auth/student/register', data),
  login: (email, password) => apiClient.post('/auth/login', { email, password }),
  refreshToken: (refreshToken) => apiClient.post('/auth/refresh-token', { refreshToken }),
  logout: () => apiClient.post('/auth/logout'),
  getCurrentUser: () => apiClient.get('/auth/me'),
  updateProfile: (data) => apiClient.put('/auth/profile', data),
  changePassword: (data) => apiClient.post('/auth/change-password', data),
};

// ==================== EXAM ENDPOINTS ====================
export const examAPI = {
  createExam: (data) => apiClient.post('/exams', data),
  getExams: (params) => apiClient.get('/exams', { params }),
  getExamDetails: (id) => apiClient.get(`/exams/${id}`),
  updateExam: (id, data) => apiClient.put(`/exams/${id}`, data),
  publishExam: (id) => apiClient.post(`/exams/${id}/publish`),
  submitExam: (id, answers) => apiClient.post(`/exams/${id}/submit`, { answers }),
  getResults: (id) => apiClient.get(`/exams/${id}/results`),
  deleteExam: (id) => apiClient.delete(`/exams/${id}`),
  getStatistics: (id) => apiClient.get(`/exams/${id}/statistics`),
};

// ==================== GEMINI ENDPOINTS ====================
export const geminiAPI = {
  generateQuestions: (data) => apiClient.post('/gemini/generate-questions', data, { timeout: 90000 }),
  generateAndPreview: (data) => apiClient.post('/gemini/generate-and-preview',data),
  saveExam: (data) => apiClient.post('/gemini/save-exam', data),
  regenerateQuestions: (examId) => apiClient.post(`/gemini/regenerate/${examId}`),
  exportPDF: (examId) => apiClient.post(`/gemini/export-pdf/${examId}`),
  getStats: () => apiClient.get('/gemini/stats'),
};

// ==================== ERROR HANDLING ====================
export const handleApiError = (error) => {
  const response = error.response;

  if (!response) {
    return {
      success: false,
      message: 'Network error. Please check your connection.',
      code: 'NETWORK_ERROR',
    };
  }

  return {
    success: false,
      message: response.data?.message || response.data?.errors?.[0]?.msg || 'An error occurred',
    code: response.data?.code || 'ERROR',
    status: response.status,
  };
};

export default apiClient;
