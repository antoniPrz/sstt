const API_BASE = '/api';

async function request(path, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...options.headers,
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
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

  // Schematics
  getSchematics: (repairId) => request(`/repairs/${repairId}/schematics`),
  uploadSchematic: (repairId, { file, model, notes }) => {
    const form = new FormData();
    form.append('file', file);
    if (model) form.append('model', model);
    if (notes) form.append('notes', notes);
    return request(`/repairs/${repairId}/schematics`, { method: 'POST', body: form });
  },
  deleteSchematic: (id) => request(`/schematics/${id}`, { method: 'DELETE' }),
};

export default api;
