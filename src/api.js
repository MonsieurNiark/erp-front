import { loadConfig } from './config';

async function request(path, options = {}) {
  const config = await loadConfig();
  const response = await fetch(`${config.apiBaseUrl}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  if (response.status === 204) {
    return null;
  }

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Erreur API ${response.status}`);
  }

  return response.json();
}

export const api = {
  listMaterials: () => request('/materials'),
  saveMaterial: (material) => material.id
    ? request(`/materials/${material.id}`, { method: 'PUT', body: JSON.stringify(material) })
    : request('/materials', { method: 'POST', body: JSON.stringify(material) }),
  deleteMaterial: (id) => request(`/materials/${id}`, { method: 'DELETE' }),

  listServices: () => request('/services'),
  saveService: (service) => service.id
    ? request(`/services/${service.id}`, { method: 'PUT', body: JSON.stringify(service) })
    : request('/services', { method: 'POST', body: JSON.stringify(service) }),
  deleteService: (id) => request(`/services/${id}`, { method: 'DELETE' }),

  listProjects: () => request('/projects'),
  getProject: (id) => request(`/projects/${id}`),
  getQuotation: (id) => request(`/projects/${id}/quotation`),
  saveProject: (project) => project.id
    ? request(`/projects/${project.id}`, { method: 'PUT', body: JSON.stringify(project) })
    : request('/projects', { method: 'POST', body: JSON.stringify(project) }),
  deleteProject: (id) => request(`/projects/${id}`, { method: 'DELETE' }),

  addLine: (projectId, line) => request(`/projects/${projectId}/lines`, { method: 'POST', body: JSON.stringify(line) }),
  updateLine: (projectId, line) => request(`/projects/${projectId}/lines/${line.id}`, { method: 'PUT', body: JSON.stringify(line) }),
  deleteLine: (projectId, lineId) => request(`/projects/${projectId}/lines/${lineId}`, { method: 'DELETE' }),

  addSubLine: (projectId, lineId, subLine) => request(`/projects/${projectId}/lines/${lineId}/sub-lines`, { method: 'POST', body: JSON.stringify(subLine) }),
  updateSubLine: (projectId, lineId, subLine) => request(`/projects/${projectId}/lines/${lineId}/sub-lines/${subLine.id}`, { method: 'PUT', body: JSON.stringify(subLine) }),
  deleteSubLine: (projectId, lineId, subLineId) => request(`/projects/${projectId}/lines/${lineId}/sub-lines/${subLineId}`, { method: 'DELETE' })
};
