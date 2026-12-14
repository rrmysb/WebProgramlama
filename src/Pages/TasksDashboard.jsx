import { useEffect, useMemo, useState } from 'react';
import StudyWithLogo from '../Components/StudyWithLogo';
import {
  createEmptyTask,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from '../Interfaces/models';
import {
  createTaskItem,
  deleteTaskItem,
  listTasks,
  updateTaskItem,
} from '../services/taskService';

const STATUS_BADGE = {
  pending: 'bg-slate-100 text-slate-700 border-slate-200',
  'in-progress': 'bg-sky-100 text-sky-800 border-sky-200',
  completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};

const PRIORITY_BADGE = {
  low: 'bg-slate-50 text-slate-600 border-slate-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  high: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function TasksDashboard({ currentUser, onLogout }) {
  const defaultAssignee = currentUser?.fullName || currentUser?.username || '';
  const defaultCourse = currentUser?.role === 'teacher' ? currentUser?.branch || '' : '';

  const [tasks, setTasks] = useState([]);
  const [dataSource, setDataSource] = useState('localStorage');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [filters, setFilters] = useState({
    status: 'all',
    priority: 'all',
    course: '',
    assignee: '',
    search: '',
  });

  const [formState, setFormState] = useState(() =>
    createEmptyTask({ assignee: defaultAssignee, course: defaultCourse })
  );
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadTasks = async (activeFilters = filters) => {
    setLoading(true);
    const result = await listTasks(activeFilters);
    setTasks(result.tasks);
    setDataSource(result.source);
    setLoading(false);
  };

  useEffect(() => {
    loadTasks(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.status, filters.priority, filters.course, filters.assignee, filters.search]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'completed').length;
    const inProgress = tasks.filter((t) => t.status === 'in-progress').length;
    const pending = tasks.filter((t) => t.status === 'pending').length;
    return { total, completed, inProgress, pending };
  }, [tasks]);

  const showToast = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 3200);
  };

  const resetForm = () => {
    setEditingId(null);
    setFormState(createEmptyTask({ assignee: defaultAssignee, course: defaultCourse }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formState.title.trim()) {
      showToast('error', 'Görev başlığı (title) zorunludur.');
      return;
    }

    setSubmitting(true);
    if (editingId) {
      const res = await updateTaskItem(editingId, formState);
      if (res.task) {
        setTasks((prev) => prev.map((t) => (String(t.id) === String(editingId) ? res.task : t)));
        setDataSource(res.source);
        showToast('success', 'Görev güncellendi.');
        resetForm();
      } else {
        showToast('error', 'Güncellenecek görev bulunamadı.');
      }
    } else {
      const res = await createTaskItem(formState);
      setTasks((prev) => [res.task, ...prev]);
      setDataSource(res.source);
      showToast('success', 'Yeni görev eklendi.');
      resetForm();
    }
    setSubmitting(false);
  };

  const handleEdit = (task) => {
    setEditingId(task.id);
    setFormState({
      title: task.title || '',
      description: task.description || '',
      course: task.course || '',
      priority: task.priority || 'medium',
      status: task.status || 'pending',
      assignee: task.assignee || '',
      dueDate: task.dueDate || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickStatusChange = async (task, nextStatus) => {
    const res = await updateTaskItem(task.id, { status: nextStatus });
    if (res.task) {
      setTasks((prev) => prev.map((t) => (String(t.id) === String(task.id) ? res.task : t)));
      setDataSource(res.source);
      showToast('success', `Durum "${nextStatus}" olarak güncellendi.`);
    }
  };

  const handleDelete = async (id) => {
    const res = await deleteTaskItem(id);
    if (res.deleted) {
      setTasks((prev) => prev.filter((t) => String(t.id) !== String(id)));
      if (String(editingId) === String(id)) resetForm();
      setDataSource(res.source);
      showToast('success', 'Görev silindi.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FBFF] text-[#11243E]">
      {/* Üst Bar */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-sky-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <StudyWithLogo />
            <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-[11px] font-semibold text-sky-800">
              Kaynak: {dataSource === 'api' ? 'REST API (/api/tasks)' : 'Yerel Depo (localStorage)'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-[#11243E]">{currentUser?.fullName || currentUser?.username}</p>
              <p className="text-[11px] text-slate-500">
                {currentUser?.role === 'teacher'
                  ? `Öğretmen · ${currentUser?.branch || 'Branş Belirtilmemiş'}`
                  : `Öğrenci · ${currentUser?.exam || 'Sınav Belirtilmemiş'}`}
              </p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="px-4 py-2 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-xs font-bold text-[#11243E] transition cursor-pointer"
            >
              Çıkış Yap
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {feedback && (
          <div
            className={`rounded-2xl px-4 py-3 text-xs sm:text-sm font-semibold border ${
              feedback.type === 'error'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-sky-50 text-[#1E40AF] border-sky-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Özet Kartlar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white border border-sky-100 p-4 shadow-2xs">
            <span className="text-xs text-slate-500 font-medium">Toplam Görev</span>
            <p className="text-2xl font-extrabold text-[#11243E] mt-1">{stats.total}</p>
          </div>
          <div className="rounded-2xl bg-white border border-sky-100 p-4 shadow-2xs">
            <span className="text-xs text-slate-500 font-medium">Bekliyor</span>
            <p className="text-2xl font-extrabold text-slate-700 mt-1">{stats.pending}</p>
          </div>
          <div className="rounded-2xl bg-white border border-sky-100 p-4 shadow-2xs">
            <span className="text-xs text-slate-500 font-medium">Devam Ediyor</span>
            <p className="text-2xl font-extrabold text-[#2563EB] mt-1">{stats.inProgress}</p>
          </div>
          <div className="rounded-2xl bg-white border border-sky-100 p-4 shadow-2xs">
            <span className="text-xs text-slate-500 font-medium">Tamamlandı</span>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1">{stats.completed}</p>
          </div>
        </div>

        {/* Görev Oluşturma / Düzenleme Formu */}
        <section className="rounded-3xl bg-white border border-sky-200/80 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-lg sm:text-xl font-extrabold text-[#11243E]">
              {editingId ? 'Görevi Düzenle' : 'Yeni Görev Ekle'}
            </h1>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-bold text-slate-500 hover:text-[#11243E] cursor-pointer"
              >
                Düzenlemeyi İptal Et
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#11243E] mb-1">
                Görev Başlığı (title) *
              </label>
              <input
                type="text"
                value={formState.title}
                onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                placeholder="Örn: İntegral testlerini bitir"
                className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#11243E] mb-1">
                Ders / Konu (course)
              </label>
              <input
                type="text"
                value={formState.course}
                onChange={(e) => setFormState({ ...formState, course: e.target.value })}
                placeholder="Örn: Matematik"
                className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#11243E] mb-1">
                Sorumlu (assignee)
              </label>
              <input
                type="text"
                value={formState.assignee}
                onChange={(e) => setFormState({ ...formState, assignee: e.target.value })}
                placeholder="Örn: Ogrenci veya Rumeysa"
                className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#11243E] mb-1">
                Öncelik (priority)
              </label>
              <select
                value={formState.priority}
                onChange={(e) => setFormState({ ...formState, priority: e.target.value })}
                className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm focus:outline-none focus:border-[#2563EB] focus:bg-white"
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label} ({p.value})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#11243E] mb-1">
                Durum (status)
              </label>
              <select
                value={formState.status}
                onChange={(e) => setFormState({ ...formState, status: e.target.value })}
                className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm focus:outline-none focus:border-[#2563EB] focus:bg-white"
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label} ({s.value})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#11243E] mb-1">
                Açıklama (description)
              </label>
              <input
                type="text"
                value={formState.description}
                onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                placeholder="Çalışma notu veya hedef detayları..."
                className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2.5 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer"
              >
                {submitting ? 'Kaydediliyor...' : editingId ? 'Değişiklikleri Kaydet' : '+ Görev Ekle'}
              </button>
            </div>
          </form>
        </section>

        {/* Filtre Çubuğu ve Görev Listesi */}
        <section className="space-y-4">
          <div className="rounded-2xl bg-white border border-sky-100 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              placeholder="Başlık veya açıklamada ara..."
              className="rounded-xl bg-sky-50/40 border border-sky-200 px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#2563EB]"
            />

            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="rounded-xl bg-sky-50/40 border border-sky-200 px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#2563EB]"
            >
              <option value="all">Tüm Durumlar</option>
              {TASK_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label} ({s.value})
                </option>
              ))}
            </select>

            <select
              value={filters.priority}
              onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
              className="rounded-xl bg-sky-50/40 border border-sky-200 px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#2563EB]"
            >
              <option value="all">Tüm Öncelikler</option>
              {TASK_PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label} ({p.value})
                </option>
              ))}
            </select>

            <input
              type="text"
              value={filters.course}
              onChange={(e) => setFilters({ ...filters, course: e.target.value })}
              placeholder="Ders filtresi..."
              className="rounded-xl bg-sky-50/40 border border-sky-200 px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#2563EB]"
            />

            <input
              type="text"
              value={filters.assignee}
              onChange={(e) => setFilters({ ...filters, assignee: e.target.value })}
              placeholder="Sorumlu filtresi..."
              className="rounded-xl bg-sky-50/40 border border-sky-200 px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          {loading ? (
            <div className="rounded-2xl bg-white border border-sky-100 p-8 text-center text-sm text-slate-500">
              Görevler yükleniyor...
            </div>
          ) : tasks.length === 0 ? (
            <div className="rounded-2xl bg-white border border-sky-100 p-8 text-center text-sm text-slate-500">
              Filtrelere uygun görev bulunamadı. Yeni görev ekleyebilir veya filtreleri sıfırlayabilirsin.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {tasks.map((task) => (
                <article
                  key={task.id}
                  className="rounded-2xl bg-white border border-sky-200/70 p-5 shadow-2xs hover:shadow-md transition flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            STATUS_BADGE[task.status] || STATUS_BADGE.pending
                          }`}
                        >
                          {task.status}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            PRIORITY_BADGE[task.priority] || PRIORITY_BADGE.medium
                          }`}
                        >
                          Öncelik: {task.priority}
                        </span>
                      </div>
                      {task.course && (
                        <span className="text-xs font-bold text-[#2563EB]">{task.course}</span>
                      )}
                    </div>

                    <h2 className="text-base font-extrabold text-[#11243E]">{task.title}</h2>
                    {task.description && (
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{task.description}</p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-slate-500">
                      Sorumlu: <strong className="text-[#11243E]">{task.assignee || 'Atanmadı'}</strong>
                    </span>

                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label="Durum değiştir"
                        value={task.status}
                        onChange={(e) => handleQuickStatusChange(task, e.target.value)}
                        className="rounded-lg bg-sky-50 border border-sky-200 px-2 py-1 text-[11px] font-semibold text-[#11243E] cursor-pointer"
                      >
                        {TASK_STATUSES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => handleEdit(task)}
                        className="px-2.5 py-1 rounded-lg bg-white hover:bg-sky-50 border border-slate-200 text-[11px] font-bold text-[#11243E] cursor-pointer"
                      >
                        Düzenle
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(task.id)}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[11px] font-bold text-rose-700 cursor-pointer"
                      >
                        Sil
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}