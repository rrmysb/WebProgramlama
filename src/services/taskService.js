const STORAGE_KEY = 'studywith_tasks_v1';
const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');
const TASKS_ENDPOINT = `${API_BASE_URL}/api/tasks`;

const SEED_TASKS = [
  {
    id: 'task-101',
    title: 'Türev Alma Kuralları Soru Çözümü',
    description: 'Farklı soru tiplerinden en az 25 soru çözülüp yanlışlar deftere işlenecek.',
    course: 'Matematik',
    priority: 'high',
    status: 'in-progress',
    assignee: 'Ogrenci',
    dueDate: '',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'task-102',
    title: 'Paragraf Günlük Rutini',
    description: 'Süre tutarak 20 paragraf sorusu çözümü ve analiz.',
    course: 'Turkce',
    priority: 'medium',
    status: 'pending',
    assignee: 'Ogrenci',
    dueDate: '',
    createdAt: new Date().toISOString(),
  },
];

function readLocalTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_TASKS));
      return [...SEED_TASKS];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [...SEED_TASKS];
  }
}

function writeLocalTasks(tasks) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // Depolama kotası veya kısıtlamalarında sessizce geç
  }
}

function applyFilters(tasks, filters = {}) {
  return tasks.filter((task) => {
    if (filters.status && filters.status !== 'all' && task.status !== filters.status) {
      return false;
    }
    if (filters.priority && filters.priority !== 'all' && task.priority !== filters.priority) {
      return false;
    }
    if (filters.course && filters.course.trim() !== '') {
      const q = filters.course.trim().toLowerCase();
      if (!String(task.course || '').toLowerCase().includes(q)) return false;
    }
    if (filters.assignee && filters.assignee.trim() !== '') {
      const q = filters.assignee.trim().toLowerCase();
      if (!String(task.assignee || '').toLowerCase().includes(q)) return false;
    }
    if (filters.search && filters.search.trim() !== '') {
      const q = filters.search.trim().toLowerCase();
      const hay = `${task.title || ''} ${task.description || ''} ${task.course || ''} ${task.assignee || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

async function safeFetch(url, options) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    const err = new Error(payload.message || `HTTP ${response.status}`);
    err.status = response.status;
    throw err;
  }
  return payload;
}

export async function listTasks(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, val]) => {
    if (val && val !== 'all' && String(val).trim() !== '') {
      params.set(key, String(val).trim());
    }
  });
  const queryString = params.toString();
  const url = queryString ? `${TASKS_ENDPOINT}?${queryString}` : TASKS_ENDPOINT;

  try {
    const payload = await safeFetch(url, { method: 'GET' });
    const list = Array.isArray(payload.data) ? payload.data : [];
    writeLocalTasks(list);
    return { tasks: list, source: 'api' };
  } catch {
    const localList = applyFilters(readLocalTasks(), filters);
    return { tasks: localList, source: 'localStorage' };
  }
}

export async function createTaskItem(taskPayload) {
  const cleanPayload = {
    title: String(taskPayload.title || '').trim(),
    description: String(taskPayload.description || '').trim(),
    course: String(taskPayload.course || '').trim(),
    priority: taskPayload.priority || 'medium',
    status: taskPayload.status || 'pending',
    assignee: String(taskPayload.assignee || '').trim(),
    dueDate: taskPayload.dueDate || '',
  };

  try {
    const payload = await safeFetch(TASKS_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify(cleanPayload),
    });
    const created = payload.data || { id: `task-${Date.now()}`, ...cleanPayload };
    const next = [created, ...readLocalTasks()];
    writeLocalTasks(next);
    return { task: created, source: 'api' };
  } catch {
    const created = {
      id: `task-${Date.now()}`,
      ...cleanPayload,
      createdAt: new Date().toISOString(),
    };
    const next = [created, ...readLocalTasks()];
    writeLocalTasks(next);
    return { task: created, source: 'localStorage' };
  }
}

export async function updateTaskItem(id, updates) {
  try {
    const payload = await safeFetch(`${TASKS_ENDPOINT}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    const updated = payload.data || { id, ...updates };
    const next = readLocalTasks().map((t) => (String(t.id) === String(id) ? { ...t, ...updated } : t));
    writeLocalTasks(next);
    return { task: updated, source: 'api' };
  } catch {
    const current = readLocalTasks();
    const existing = current.find((t) => String(t.id) === String(id));
    if (!existing) return { task: null, source: 'localStorage' };
    const updated = { ...existing, ...updates };
    const next = current.map((t) => (String(t.id) === String(id) ? updated : t));
    writeLocalTasks(next);
    return { task: updated, source: 'localStorage' };
  }
}

export async function deleteTaskItem(id) {
  try {
    await safeFetch(`${TASKS_ENDPOINT}/${id}`, { method: 'DELETE' });
    const next = readLocalTasks().filter((t) => String(t.id) !== String(id));
    writeLocalTasks(next);
    return { deleted: true, source: 'api' };
  } catch {
    const current = readLocalTasks();
    const next = current.filter((t) => String(t.id) !== String(id));
    writeLocalTasks(next);
    return { deleted: next.length !== current.length, source: 'localStorage' };
  }
}