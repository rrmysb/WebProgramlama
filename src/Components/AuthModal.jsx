import { useEffect, useState } from 'react';
import { BRANCH_OPTIONS, createEmptyUser, EXAM_OPTIONS } from '../Interfaces/models';
import { loginAccount, registerAccount } from '../services/studyDataService';
import StudyWithLogo from './StudyWithLogo';

export default function AuthModal({ isOpen, initialMode = 'login', onClose, onSuccess }) {
  const [mode, setMode] = useState(initialMode);
  const [role, setRole] = useState('student');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [formData, setFormData] = useState(() => createEmptyUser('student'));
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError('');
      setIdentifier('');
      setPassword('');
      setFormData(createEmptyUser('student'));
      setRole('student');
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const handleRoleSwitch = (nextRole) => {
    setRole(nextRole);
    setError('');
    setFormData((prev) => ({
      ...createEmptyUser(nextRole),
      fullName: prev.fullName,
      username: prev.username,
      email: prev.email,
      password: prev.password,
    }));
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError('Lütfen kullanıcı adı/e-posta ve şifre alanlarını doldurun.');
      return;
    }
    const res = await loginAccount({ identifier, password });
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onSuccess(res.user);
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const res = await registerAccount({ ...formData, role });
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onSuccess(res.user);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-lg rounded-3xl bg-white border border-sky-200 shadow-2xl overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-sky-100">
          <StudyWithLogo />
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 flex items-center justify-center font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-2 border-b border-sky-100 text-sm font-bold">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-3 text-center border-b-2 transition cursor-pointer ${
              mode === 'login' ? 'border-[#11243E] text-[#11243E]' : 'border-transparent text-slate-400'
            }`}
          >
            Giriş Yap
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`py-3 text-center border-b-2 transition cursor-pointer ${
              mode === 'register' ? 'border-[#11243E] text-[#11243E]' : 'border-transparent text-slate-400'
            }`}
          >
            Kaydol
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#11243E]">Hesabınıza Giriş Yapın</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Kullanıcı adı veya e-posta adresiniz ve şifrenizle devam edin.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#11243E] mb-1">
                  Kullanıcı Adı veya E-posta Adresi
                </label>
                <input
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full rounded-2xl border border-slate-300 px-4 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#11243E] mb-1">Şifre</label>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-2xl border border-slate-300 px-4 py-2.5 text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-2xl bg-[#00A8E8] hover:bg-[#0090C8] text-[#11243E] font-extrabold py-3 text-sm border border-[#11243E] shadow-xs cursor-pointer"
              >
                Giriş Yap
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleRoleSwitch('student')}
                  className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    role === 'student'
                      ? 'bg-[#11243E] text-white border-[#11243E]'
                      : 'bg-sky-50 text-[#11243E] border-sky-200'
                  }`}
                >
                  Öğrenci Kaydı
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleSwitch('teacher')}
                  className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    role === 'teacher'
                      ? 'bg-[#11243E] text-white border-[#11243E]'
                      : 'bg-sky-50 text-[#11243E] border-sky-200'
                  }`}
                >
                  Öğretmen Kaydı
                </button>
              </div>

              <input
                type="text"
                placeholder="Ad Soyad"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Kullanıcı Adı (harf, rakam, ., _, -)"
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
              <input
                type="email"
                placeholder="E-posta (ör. ad@alanadi.com)"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
              <input
                type="password"
                placeholder="Şifre (en az 6 karakter)"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />

              {role === 'student' ? (
                <select
                  value={formData.exam}
                  onChange={(e) => setFormData({ ...formData, exam: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                >
                  {EXAM_OPTIONS.map((ex) => (
                    <option key={ex} value={ex}>
                      {ex}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={formData.branch}
                  onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                >
                  {BRANCH_OPTIONS.map((br) => (
                    <option key={br} value={br}>
                      {br}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="submit"
                className="w-full rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold py-2.5 text-sm cursor-pointer"
              >
                Hesap Oluştur
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}