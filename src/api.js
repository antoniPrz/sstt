const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

export const api = {
  // Repairs
  getRepairs: (status) => request(`/repairs${status ? `?status=${status}` : ''}`),
  getRepair: (id) => request(`/repairs/${id}`),
  createRepair: (data) => request('/repairs', { method: 'POST', body: JSON.stringify(data) }),
  updateRepair: (id, data) => request(`/repairs/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteRepair: (id) => request(`/repairs/${id}`, { method: 'DELETE' }),

  // Steps
  addStep: (repairId, data) => request(`/repairs/${repairId}/steps`, { method: 'POST', body: JSON.stringify(data) }),
  deleteStep: (id) => request(`/steps/${id}`, { method: 'DELETE' }),

  // Measurements
  addMeasurement: (repairId, data) => request(`/repairs/${repairId}/measurements`, { method: 'POST', body: JSON.stringify(data) }),
  deleteMeasurement: (id) => request(`/measurements/${id}`, { method: 'DELETE' }),

  // Components
  addComponent: (repairId, data) => request(`/repairs/${repairId}/components`, { method: 'POST', body: JSON.stringify(data) }),
  updateComponent: (id, data) => request(`/components/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteComponent: (id) => request(`/components/${id}`, { method: 'DELETE' }),
};


// AI Assistant
async function setAIKey(apiKey) {
  const res = await fetch(`${API_BASE}/ai/set-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey })
  });
  return res.json();
}

async function getAIStatus() {
  const res = await fetch(`${API_BASE}/ai/status`);
  return res.json();
}

async function askAI(repairId, message) {
  const res = await fetch(`${API_BASE}/ai/diagnose`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repairId, message })
  });
  return res.json();
}

// Y agrégalos al export:
export default {
  // ... exports existentes ...
  setAIKey,
  getAIStatus,
  askAI
};