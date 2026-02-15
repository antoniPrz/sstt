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
  if (!res.ok) {
    let message = `API error: ${res.status}`;
    try {
      const payload = await res.json();
      if (payload?.error) message = payload.error;
    } catch (_error) {
      // Ignore parse errors and keep default message.
    }
    throw new Error(message);
  }
  return res.json();
}

const jsonBody = (data = {}) => ({ body: JSON.stringify(data) });
const withQuery = (path, params = {}) => {
  const entries = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '');
  if (!entries.length) return path;
  const query = new URLSearchParams(entries).toString();
  return `${path}?${query}`;
};

export const api = {
  // Clients
  getClients: (search) => request(withQuery('/clients', { search })),
  getClient: (id) => request(`/clients/${id}`),
  createClient: (data) => request('/clients', { method: 'POST', ...jsonBody(data) }),
  updateClient: (id, data) => request(`/clients/${id}`, { method: 'PUT', ...jsonBody(data) }),
  deleteClient: (id) => request(`/clients/${id}`, { method: 'DELETE' }),

  // Equipment
  getEquipment: (params) => request(withQuery('/equipment', params)),
  getEquipmentById: (id) => request(`/equipment/${id}`),
  createEquipment: (data) => request('/equipment', { method: 'POST', ...jsonBody(data) }),
  updateEquipment: (id, data) => request(`/equipment/${id}`, { method: 'PUT', ...jsonBody(data) }),
  deleteEquipment: (id) => request(`/equipment/${id}`, { method: 'DELETE' }),

  // Repairs
  getRepairs: (status) => request(`/repairs${status ? `?status=${status}` : ''}`),
  getRepair: (id) => request(`/repairs/${id}`),
  createRepair: (data) => request('/repairs', { method: 'POST', ...jsonBody(data) }),
  updateRepair: (id, data) => request(`/repairs/${id}`, { method: 'PUT', ...jsonBody(data) }),
  deleteRepair: (id) => request(`/repairs/${id}`, { method: 'DELETE' }),

  // Diagnoses
  getDiagnoses: (repairId) => request(`/repairs/${repairId}/diagnoses`),
  createDiagnosis: (repairId, data) => request(`/repairs/${repairId}/diagnoses`, { method: 'POST', ...jsonBody(data) }),
  updateDiagnosis: (id, data) => request(`/diagnoses/${id}`, { method: 'PUT', ...jsonBody(data) }),
  deleteDiagnosis: (id) => request(`/diagnoses/${id}`, { method: 'DELETE' }),

  // Status History
  getStatusHistory: (repairId) => request(`/repairs/${repairId}/status-history`),
  logStatusChange: (repairId, data) => request(`/repairs/${repairId}/status-history`, { method: 'POST', ...jsonBody(data) }),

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
  getAIMessages: (repairId, options = {}) =>
    request(withQuery(`/repairs/${repairId}/ai/messages`, { limit: options.limit, before: options.before })),
  sendAIChat: (repairId, message, clientMessageId) =>
    request(`/repairs/${repairId}/ai/chat`, {
      method: 'POST',
      ...jsonBody({ message, client_message_id: clientMessageId }),
    }),

  // Measurement tasks
  getMeasurementTasks: (repairId, status = 'pending') =>
    request(withQuery(`/repairs/${repairId}/measurement-tasks`, { status })),
  updateMeasurementTask: (id, data) => request(`/measurement-tasks/${id}`, { method: 'PATCH', ...jsonBody(data) }),
  submitMeasurementTask: (id, data) => request(`/measurement-tasks/${id}/submit`, { method: 'POST', ...jsonBody(data) }),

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
