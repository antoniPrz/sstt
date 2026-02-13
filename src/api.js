const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

const jsonBody = (data = {}) => ({ body: JSON.stringify(data) });

export const api = {
  // Repairs
  getRepairs: (status) => request(`/repairs${status ? `?status=${status}` : ''}`),
  getRepair: (id) => request(`/repairs/${id}`),
  createRepair: (data) => request('/repairs', { method: 'POST', ...jsonBody(data) }),
  updateRepair: (id, data) => request(`/repairs/${id}`, { method: 'PUT', ...jsonBody(data) }),
  deleteRepair: (id) => request(`/repairs/${id}`, { method: 'DELETE' }),

  // Steps
  addStep: (repairId, data) => request(`/repairs/${repairId}/steps`, { method: 'POST', ...jsonBody(data) }),
  deleteStep: (id) => request(`/steps/${id}`, { method: 'DELETE' }),

  // Measurements
  addMeasurement: (repairId, data) => request(`/repairs/${repairId}/measurements`, { method: 'POST', ...jsonBody(data) }),
  deleteMeasurement: (id) => request(`/measurements/${id}`, { method: 'DELETE' }),

  // Components
  addComponent: (repairId, data) => request(`/repairs/${repairId}/components`, { method: 'POST', ...jsonBody(data) }),
  updateComponent: (id, data) => request(`/components/${id}`, { method: 'PUT', ...jsonBody(data) }),
  deleteComponent: (id) => request(`/components/${id}`, { method: 'DELETE' }),

  // AI Assistant
  setAIKey: (apiKey) => request('/ai/set-key', { method: 'POST', ...jsonBody({ apiKey }) }),
  getAIStatus: () => request('/ai/status'),
  askAI: (repairId, message) => request('/ai/diagnose', { method: 'POST', ...jsonBody({ repairId, message }) }),
};

export default api;
