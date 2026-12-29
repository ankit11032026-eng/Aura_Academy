import { useEffect, useState } from 'react';
import apiClient, { handleApiError } from './api';

export const parentAPI = {
  children: () => apiClient.get('/parent/children'),
  summary: (id) => apiClient.get(`/parent/children/${id}/summary`),
  results: (id) => apiClient.get(`/parent/children/${id}/results`),
  exams: (id) => apiClient.get(`/parent/children/${id}/exams`),
  assignments: (id) => apiClient.get(`/parent/children/${id}/assignments`),
  live: (id) => apiClient.get(`/parent/children/${id}/live-classes`),
};

export const reportCardPath = (childId) => `/parent/children/${childId}/report-card`;

// Loads data once per `load` function. Wrap `load` in useCallback so it only changes with the child.
export function useParentData(load) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });

  useEffect(() => {
    let alive = true;
    setState({ data: null, loading: true, error: '' });
    load()
      .then((res) => alive && setState({ data: res.data.data, loading: false, error: '' }))
      .catch((err) => alive && setState({ data: null, loading: false, error: handleApiError(err).message }));
    return () => {
      alive = false;
    };
  }, [load]);

  return state;
}

// ---------- small display helpers ----------
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString([], { dateStyle: 'medium' }) : '');
export const fmtDateTime = (d) =>
  d ? new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '';

// "in 3 days", "tomorrow", "2 days ago"
export const relativeDay = (d) => {
  if (!d) return '';
  const start = (x) => new Date(new Date(x).setHours(0, 0, 0, 0)).getTime();
  const diff = Math.round((start(d) - start(Date.now())) / 86400000);
  if (diff === 0) return 'today';
  if (diff === 1) return 'tomorrow';
  if (diff === -1) return 'yesterday';
  return diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
};

// colour of a score: green 75+, cyan 40-74, orange below 40
export const scoreTone = (pct) => (pct >= 75 ? 'green' : pct >= 40 ? 'cyan' : 'orange');
