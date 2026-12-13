const API_BASE = '/api';

async function request(url, options = {}) {
  const res = await fetch(`${API_BASE}${url}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data;
}

export const api = {
  getOverview: () => request('/overview'),
  getChapters: () => request('/chapters'),
  getKnowledge: () => request('/knowledge'),
  getSettings: () => request('/settings'),
  updateSettings: (payload) => request('/settings', { method: 'PUT', body: JSON.stringify(payload) }),

  getQuestions: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== false) {
        qs.set(k, String(v));
      }
    });
    return request(`/questions?${qs.toString()}`);
  },
  createQuestion: (payload) => request('/questions', { method: 'POST', body: JSON.stringify(payload) }),
  updateQuestion: (id, payload) => request(`/questions/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteQuestion: (id) => request(`/questions/${id}`, { method: 'DELETE' }),
  importQuestions: (questions) => request('/questions/import', { method: 'POST', body: JSON.stringify({ questions }) }),

  submitPracticeAnswer: (questionId, userAnswer) =>
    request('/practice/answer', { method: 'POST', body: JSON.stringify({ questionId, userAnswer }) }),
  toggleStar: (questionId) => request(`/questions/${questionId}/star`, { method: 'POST' }),
  removeWrongQuestion: (questionId) => request(`/wrong-book/${questionId}/remove`, { method: 'POST' }),

  getPapers: () => request('/papers'),
  getPaperDetail: (id) => request(`/papers/${id}`),
  generateExam: (mode) => request('/exams/generate', { method: 'POST', body: JSON.stringify({ mode }) }),
  submitExam: (payload) => request('/exams/submit', { method: 'POST', body: JSON.stringify(payload) }),
  getExamHistory: () => request('/exams/history'),
  getExamDetail: (id) => request(`/exams/${id}`),
};
