export const EXAM_OPTIONS = [
  'AYT',
  'TYT',
  'YDT',
  'KPSS Lisans',
  'KPSS Önlisans',
  'KPSS Ortaöğretim',
];

export const BRANCH_OPTIONS = [
  'KPSS Matematik',
  'Matematik',
  'Türkçe',
  'Tarih',
  'Coğrafya',
  'Vatandaşlık',
  'Fizik',
  'Kimya',
  'Biyoloji',
  'Yabancı Dil',
];

export const COURSES_BY_EXAM = {
  'KPSS Lisans': ['Matematik', 'Türkçe', 'Tarih', 'Coğrafya', 'Vatandaşlık'],
  'KPSS Önlisans': ['Matematik', 'Türkçe', 'Tarih', 'Coğrafya', 'Vatandaşlık'],
  'KPSS Ortaöğretim': ['Matematik', 'Türkçe', 'Tarih', 'Coğrafya', 'Vatandaşlık'],
  TYT: ['Matematik', 'Türkçe', 'Fizik', 'Kimya', 'Biyoloji', 'Tarih', 'Coğrafya'],
  AYT: ['Matematik', 'Fizik', 'Kimya', 'Biyoloji', 'Edebiyat', 'Tarih', 'Coğrafya'],
  YDT: ['Yabancı Dil', 'Matematik', 'Türkçe'],
};

const USERNAME_REGEX = /^[A-Za-z0-9._-]+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateRegistrationInput({ fullName, username, email, password }) {
  const cleanName = String(fullName || '').trim();
  const cleanUser = String(username || '').trim();
  const cleanEmail = String(email || '').trim();
  const cleanPass = String(password || '');

  if (!cleanName) {
    return { valid: false, message: 'Ad Soyad alanı zorunludur.' };
  }
  if (!cleanUser) {
    return { valid: false, message: 'Kullanıcı adı zorunludur.' };
  }
  if (!USERNAME_REGEX.test(cleanUser)) {
    return {
      valid: false,
      message: 'Kullanıcı adında yalnızca harf, rakam ve temel özel karakterler (., _, -) kullanılabilir.',
    };
  }
  if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
    return { valid: false, message: 'Lütfen geçerli bir e-posta adresi girin (ör. ad@alanadi.com).' };
  }
  if (cleanPass.length < 6) {
    return { valid: false, message: 'Şifre en az 6 karakter uzunluğunda olmalıdır.' };
  }
  return { valid: true, message: '' };
}

export function generateInitialsFourDigitId(fullName = '', existingIds = new Set()) {
  const parts = String(fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const firstInitial = (parts[0]?.[0] || 'U').toLocaleUpperCase('tr-TR');
  const lastInitial = (
    parts.length > 1 ? parts[parts.length - 1][0] : parts[0]?.[1] || 'X'
  ).toLocaleUpperCase('tr-TR');
  const prefix = `${firstInitial}${lastInitial}`;

  for (let i = 0; i < 200; i += 1) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const candidate = `${prefix}${num}`;
    if (!existingIds.has(candidate)) {
      return candidate;
    }
  }
  return `${prefix}${Date.now().toString().slice(-4)}`;
}

export function generateUniqueFourDigitNumber(existingSet = new Set()) {
  for (let i = 0; i < 200; i += 1) {
    const num = String(Math.floor(1000 + Math.random() * 9000));
    if (!existingSet.has(num)) {
      return num;
    }
  }
  return String(Date.now()).slice(-4);
}

export function calculateTrialMetrics({ totalQuestions = 0, correct = 0, wrong = 0 }) {
  const safeTotal = Math.max(0, Number(totalQuestions) || 0);
  const safeCorrect = Math.max(0, Number(correct) || 0);
  const safeWrong = Math.max(0, Number(wrong) || 0);
  const blank = Math.max(0, safeTotal - safeCorrect - safeWrong);
  const net = Number((safeCorrect - safeWrong * 0.25).toFixed(2));
  return { totalQuestions: safeTotal, correct: safeCorrect, wrong: safeWrong, blank, net };
}

export const createEmptyUser = (role = 'student') => ({
  id: '',
  role, // 'student' | 'teacher'
  username: '',
  fullName: '',
  email: '',
  password: '',
  exam: role === 'student' ? 'KPSS Lisans' : '',
  branch: role === 'teacher' ? 'KPSS Matematik' : '',
  classroomIds: [],
  createdAt: new Date().toISOString(),
});

export const createEmptyClassroom = (defaults = {}) => ({
  id: '',
  name: '',
  classCode: '',
  teacherUsername: '',
  teacherName: '',
  studentUsernames: [],
  pendingRequests: [], // [{ id, studentUsername, studentFullName, studentExam, createdAt }]
  createdAt: new Date().toISOString(),
  ...defaults,
});

export const createEmptyScheduleItem = (defaults = {}) => ({
  id: '',
  username: '',
  day: 'Pazartesi',
  weekRange: '',
  type: 'study', // 'study' | 'revision' | 'trial' | 'homework' | 'personal'
  course: 'Matematik',
  subtopicId: '',
  subtopicTitle: '',
  isTopicCompletedAtPlanTime: false, // programlanırken tamamlanmış mıydı (sarı/siyah ayrımı için)
  questionCount: 0,
  trialId: '',
  trialName: '',
  trialScope: 'branch',
  assignmentId: '',
  homeworkNote: '',
  completed: false,
  createdAt: new Date().toISOString(),
  ...defaults,
});

export const createEmptyTrial = (defaults = {}) => ({
  id: '',
  username: '',
  title: '',
  scope: 'branch',
  course: 'Matematik',
  durationMinutes: 60,
  totalQuestions: 30,
  correct: 0,
  wrong: 0,
  blank: 30,
  net: 0,
  subjects: [],
  sharedWithTeacher: false,
  isDraft: false,
  fromHomework: false,
  assignmentId: '',
  date: new Date().toISOString().slice(0, 10),
  createdAt: new Date().toISOString(),
  ...defaults,
});

export const createEmptyTrialNote = (defaults = {}) => ({
  id: '',
  username: '',
  trialId: '',
  trialTitle: '',
  course: 'Matematik',
  text: '',
  createdAt: new Date().toISOString(),
  ...defaults,
});

export const createEmptyAssignment = (defaults = {}) => ({
  id: '',
  classroomId: '',
  classroomName: 'KPSS Matematik',
  teacherUsername: '',
  teacherName: '',
  targetUsernames: [],
  type: 'topic', // 'topic' | 'trial'
  title: '',
  course: 'Matematik',
  subtopicId: '',
  subtopicTitle: '',
  trialName: '',
  trialScope: 'branch',
  dueDate: '',
  note: '',
  completions: {}, // { [username]: { completed: boolean, completedAt: string } }
  createdAt: new Date().toISOString(),
  ...defaults,
});