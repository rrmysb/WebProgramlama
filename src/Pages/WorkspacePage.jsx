import { useEffect, useMemo, useState } from 'react';
import StudyWithLogo from '../Components/StudyWithLogo';
import {
  calculateTrialMetrics,
  COURSES_BY_EXAM,
  createEmptyScheduleItem,
  createEmptyTrial,
} from '../Interfaces/models';
import {
  addScheduleEntry,
  addSubtopicNote,
  createClassroomByTeacher,
  createTeacherAssignment,
  deleteScheduleEntry,
  deleteTeacherAssignment,
  deleteTrialEntry,
  deleteTrialNoteEntry,
  getAllStoreData,
  getStudentProgress,
  initializeStudyStore,
  requestJoinClassroomByCode,
  respondToJoinRequest,
  saveTrialEntry,
  toggleScheduleEntryCompleted,
  toggleSubtopicCompleted,
  updateScheduleEntry,
  updateTeacherAssignment,
} from '../services/studyDataService';

const DAYS_OF_WEEK = [
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
  'Pazar',
];

const TURKISH_MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

const KPSS_LISANS_QUESTION_LIMITS = {
  Türkçe: 30,
  Matematik: 30,
  Tarih: 27,
  Coğrafya: 18,
  Vatandaşlık: 9,
  'Güncel Bilgiler': 6,
};

function startOfWeekMonday(dateInput) {
  const d = new Date(dateInput);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0: Pazar, 1: Pazartesi ...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function addDays(dateInput, days) {
  const d = new Date(dateInput);
  d.setDate(d.getDate() + days);
  return d;
}

function toIsoDateKey(dateInput) {
  const d = new Date(dateInput);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatWeekRangeLabel(mondayDate) {
  const start = startOfWeekMonday(mondayDate);
  const end = addDays(start, 6);

  const startDay = start.getDate();
  const endDay = end.getDate();
  const startMonth = TURKISH_MONTHS[start.getMonth()];
  const endMonth = TURKISH_MONTHS[end.getMonth()];
  const startYear = start.getFullYear();
  const endYear = end.getFullYear();

  if (startYear === endYear && start.getMonth() === end.getMonth()) {
    return `${startDay} - ${endDay} ${startMonth}`;
  }
  if (startYear === endYear) {
    return `${startDay} ${startMonth} - ${endDay} ${endMonth}`;
  }
  return `${startDay} ${startMonth} ${startYear} - ${endDay} ${endMonth} ${endYear}`;
}

function buildWeekOption(mondayDate) {
  const start = startOfWeekMonday(mondayDate);
  return {
    key: toIsoDateKey(start),
    label: formatWeekRangeLabel(start),
    startDate: start,
  };
}

function getCourseQuestionLimit(exam, course, fallback = 25) {
  if (exam === 'KPSS Lisans' && Object.prototype.hasOwnProperty.call(KPSS_LISANS_QUESTION_LIMITS, course)) {
    return KPSS_LISANS_QUESTION_LIMITS[course];
  }
  return fallback;
}

function buildGeneralSubjectsTemplate(courses = [], exam = 'KPSS Lisans', questionCountPerCourse = 25) {
  const baseCourses =
    exam === 'KPSS Lisans'
      ? Object.keys(KPSS_LISANS_QUESTION_LIMITS)
      : courses;

  return baseCourses.map((course) => {
    const maxQ = getCourseQuestionLimit(exam, course, questionCountPerCourse);
    return {
      course,
      maxQuestions: maxQ,
      totalQuestions: maxQ,
      correct: 0,
      wrong: 0,
    };
  });
}

export default function WorkspacePage({ currentUser, onLogout }) {
  const isTeacher = currentUser?.role === 'teacher';
  const [activeTab, setActiveTab] = useState('home');
  const [store, setStore] = useState(() => getAllStoreData());

  const studentsList = useMemo(
    () => (store.users || []).filter((u) => u.role === 'student'),
    [store.users]
  );

  const [selectedStudentUsername, setSelectedStudentUsername] = useState(() =>
    isTeacher ? studentsList[0]?.username || 'rumeysa_b' : currentUser?.username || 'rumeysa_b'
  );

  const activeStudent = useMemo(
    () => studentsList.find((s) => s.username === selectedStudentUsername) || studentsList[0] || currentUser,
    [studentsList, selectedStudentUsername, currentUser]
  );

  const targetOwnerUsername = isTeacher
    ? selectedStudentUsername
    : currentUser?.username || 'rumeysa_b';
  const targetExam = isTeacher
    ? activeStudent?.exam || 'KPSS Lisans'
    : currentUser?.exam || 'KPSS Lisans';

  const coursesForExam = useMemo(() => {
    const fromJson = store.curriculum?.exams?.[targetExam];
    if (fromJson && typeof fromJson === 'object') {
      const keys = Object.keys(fromJson);
      if (targetExam === 'KPSS Lisans') {
        const extra = Object.keys(KPSS_LISANS_QUESTION_LIMITS).filter((k) => !keys.includes(k));
        return [...keys, ...extra];
      }
      return keys;
    }
    return COURSES_BY_EXAM[targetExam] || ['Matematik'];
  }, [store.curriculum, targetExam]);

  const [selectedCourse, setSelectedCourse] = useState('Matematik');
  const [expandedTopicId, setExpandedTopicId] = useState(null);
  const [selectedSubtopicId, setSelectedSubtopicId] = useState(null);
  const [noteInput, setNoteInput] = useState('');
  const [progress, setProgress] = useState(() => getStudentProgress(targetOwnerUsername));

  // Sınıflar State
  const [newClassName, setNewClassName] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [classroomFeedback, setClassroomFeedback] = useState('');

  // Haftalık Program State (Pazartesi başlangıçlı hafta seçimi + açılır liste + ileri/geri okları)
  const [selectedWeekStart, setSelectedWeekStart] = useState(() => startOfWeekMonday(new Date()));
  const [isWeekDropdownOpen, setIsWeekDropdownOpen] = useState(false);
  const defaultWeekKey = useMemo(() => toIsoDateKey(startOfWeekMonday(new Date())), []);
  const currentWeekObj = useMemo(() => buildWeekOption(selectedWeekStart), [selectedWeekStart]);
  const weekRange = currentWeekObj.label;
  const currentWeekKey = currentWeekObj.key;

  const weekOptionsList = useMemo(() => {
    const map = new Map();
    for (let offset = -6; offset <= 8; offset += 1) {
      const opt = buildWeekOption(addDays(selectedWeekStart, offset * 7));
      map.set(opt.key, opt);
    }
    (store.schedule || []).forEach((item) => {
      if (item.weekKey && !map.has(item.weekKey)) {
        const [y, m, d] = String(item.weekKey).split('-').map(Number);
        if (y && m && d) {
          const opt = buildWeekOption(new Date(y, m - 1, d));
          map.set(opt.key, opt);
        }
      }
    });
    return Array.from(map.values()).sort((a, b) => a.startDate - b.startDate);
  }, [selectedWeekStart, store.schedule]);

  const [teacherProgramScope, setTeacherProgramScope] = useState('personal');
  const [isScheduleAddOpen, setIsScheduleAddOpen] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState(null);
  const [scheduleForm, setScheduleForm] = useState(() =>
    createEmptyScheduleItem({
      username: isTeacher ? currentUser?.username : targetOwnerUsername,
      day: 'Pazartesi',
      weekRange: formatWeekRangeLabel(new Date()),
      type: isTeacher ? 'personal' : 'study',
      course: 'Matematik',
    })
  );
  const [scheduleMessage, setScheduleMessage] = useState('');

  // Öğrenci Deneme & Geri Sayım State
  const [countdownMinutes, setCountdownMinutes] = useState(60);
  const [secondsLeft, setSecondsLeft] = useState(60 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  const [trialForm, setTrialForm] = useState(() =>
    createEmptyTrial({
      username: targetOwnerUsername,
      scope: 'branch',
      course: 'Matematik',
      totalQuestions: 30,
      durationMinutes: 60,
      subjects: buildGeneralSubjectsTemplate(
        COURSES_BY_EXAM['KPSS Lisans'] || ['Matematik'],
        'KPSS Lisans',
        25
      ),
    })
  );
  const [trialNoteDrawerId, setTrialNoteDrawerId] = useState(null);
  const [trialQuickNote, setTrialQuickNote] = useState('');
  const [trialFormNote, setTrialFormNote] = useState('');
  const [trialFilterCourse, setTrialFilterCourse] = useState('all');
  const [trialFilterQuery, setTrialFilterQuery] = useState('');
  const [trialFilterDate, setTrialFilterDate] = useState('');
  const [trialSortByNet, setTrialSortByNet] = useState('newest');
  const [teacherTrialMode, setTeacherTrialMode] = useState('student');
  const [trialMessage, setTrialMessage] = useState('');

  // Ödevler State
  const [editingAssignmentId, setEditingAssignmentId] = useState(null);
  const [assignmentForm, setAssignmentForm] = useState({
    classroomId: '',
    targetUsernames: [],
    type: 'topic',
    course: 'Matematik',
    subtopicId: '',
    title: '',
    trialName: '',
    trialScope: 'branch',
    dueDate: '',
    note: 'Bu konu bu hafta bitsin.',
  });
  const [assignmentSearch, setAssignmentSearch] = useState('');
  const [assignmentTypeFilter, setAssignmentTypeFilter] = useState('all');
  const [assignmentStudentFilter, setAssignmentStudentFilter] = useState('all');
  const [assignmentFeedback, setAssignmentFeedback] = useState('');

  useEffect(() => {
    initializeStudyStore().then((data) => {
      setStore(data);
      setProgress(getStudentProgress(targetOwnerUsername));
    });
  }, [targetOwnerUsername]);

  useEffect(() => {
    if (!coursesForExam.includes(selectedCourse)) {
      const defaultCourse = coursesForExam.includes('Matematik')
        ? 'Matematik'
        : coursesForExam[0] || '';
      setSelectedCourse(defaultCourse);
      setExpandedTopicId(null);
      setSelectedSubtopicId(null);
    }
  }, [coursesForExam, selectedCourse]);

  useEffect(() => {
    setProgress(getStudentProgress(targetOwnerUsername));
    setSelectedSubtopicId(null);
  }, [targetOwnerUsername]);

  useEffect(() => {
    setTrialForm((prev) => ({
      ...prev,
      subjects: buildGeneralSubjectsTemplate(coursesForExam, targetExam, 25),
    }));
  }, [coursesForExam, targetExam]);

  useEffect(() => {
    const activeProgUser =
      isTeacher && teacherProgramScope === 'personal'
        ? currentUser?.username
        : targetOwnerUsername;
    setScheduleForm((prev) => ({
      ...prev,
      username: activeProgUser,
      weekRange,
      type:
        isTeacher && teacherProgramScope === 'personal'
          ? 'personal'
          : prev.type === 'personal'
            ? 'study'
            : prev.type,
    }));
  }, [isTeacher, teacherProgramScope, currentUser?.username, targetOwnerUsername, weekRange]);

  useEffect(() => {
    if (isTeacher || !timerRunning) return undefined;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isTeacher, timerRunning]);

  const formattedCountdown = useMemo(() => {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, [secondsLeft]);

  const userClassrooms = useMemo(() => {
    const uname = currentUser?.username;
    return (store.classrooms || []).filter(
      (c) => c.teacherUsername === uname || (c.studentUsernames || []).includes(uname)
    );
  }, [store.classrooms, currentUser?.username]);

  const classStudentUsernames = useMemo(() => {
    const set = new Set();
    userClassrooms.forEach((c) => {
      (c.studentUsernames || []).forEach((u) => set.add(u));
    });
    return set;
  }, [userClassrooms]);

  const visibleStudents = useMemo(() => {
    if (!isTeacher) return studentsList;
    const filtered = studentsList.filter((s) => classStudentUsernames.has(s.username));
    return filtered.length > 0 ? filtered : studentsList;
  }, [isTeacher, studentsList, classStudentUsernames]);

  const topics = useMemo(() => {
    const list = store.curriculum?.exams?.[targetExam]?.[selectedCourse];
    return Array.isArray(list) ? list : [];
  }, [store.curriculum, targetExam, selectedCourse]);

  const completedSet = useMemo(
    () => new Set(progress.completedSubtopics || []),
    [progress.completedSubtopics]
  );

  const activeScheduleCourse = scheduleForm.course || selectedCourse || 'Matematik';
  const courseTopicsForSchedule = useMemo(() => {
    const list = store.curriculum?.exams?.[targetExam]?.[activeScheduleCourse];
    return Array.isArray(list) ? list : [];
  }, [store.curriculum, targetExam, activeScheduleCourse]);

  const { uncompletedSubtopics, completedSubtopicsList } = useMemo(() => {
    const uncomp = [];
    const comp = [];
    courseTopicsForSchedule.forEach((top) => {
      (top.subtopics || []).forEach((st) => {
        const item = { id: st.id, title: st.title, topicTitle: top.title };
        if (completedSet.has(st.id)) {
          comp.push(item);
        } else {
          uncomp.push(item);
        }
      });
    });
    return { uncompletedSubtopics: uncomp, completedSubtopicsList: comp };
  }, [courseTopicsForSchedule, completedSet]);

  const displayedScheduleOwner =
    isTeacher && teacherProgramScope === 'personal'
      ? currentUser?.username
      : targetOwnerUsername;

  const studentScheduleItems = useMemo(
    () =>
      (store.schedule || []).filter((item) => {
        if (item.username !== displayedScheduleOwner) return false;
        if (item.weekKey) {
          return item.weekKey === currentWeekKey;
        }
        return currentWeekKey === defaultWeekKey;
      }),
    [store.schedule, displayedScheduleOwner, currentWeekKey, defaultWeekKey]
  );

  const pendingSchedule = useMemo(
    () => studentScheduleItems.filter((i) => !i.completed),
    [studentScheduleItems]
  );

  const doneSchedule = useMemo(
    () => studentScheduleItems.filter((i) => i.completed),
    [studentScheduleItems]
  );

  const generalTotals = useMemo(() => {
    const rows = Array.isArray(trialForm.subjects) ? trialForm.subjects : [];
    let totalQ = 0;
    let totalC = 0;
    let totalW = 0;
    rows.forEach((r) => {
      totalQ += Number(r.totalQuestions) || 0;
      totalC += Number(r.correct) || 0;
      totalW += Number(r.wrong) || 0;
    });
    return calculateTrialMetrics({ totalQuestions: totalQ, correct: totalC, wrong: totalW });
  }, [trialForm.subjects]);

  const branchMaxQuestions = useMemo(
    () => getCourseQuestionLimit(targetExam, trialForm.course, 100),
    [targetExam, trialForm.course]
  );

  const branchPreviewMetrics = useMemo(() => {
    const cappedTotal = Math.min(branchMaxQuestions, Math.max(0, Number(trialForm.totalQuestions) || 0));
    const cappedCorrect = Math.min(cappedTotal, Math.max(0, Number(trialForm.correct) || 0));
    const cappedWrong = Math.min(
      Math.max(0, cappedTotal - cappedCorrect),
      Math.max(0, Number(trialForm.wrong) || 0)
    );
    return calculateTrialMetrics({
      totalQuestions: cappedTotal,
      correct: cappedCorrect,
      wrong: cappedWrong,
    });
  }, [branchMaxQuestions, trialForm.totalQuestions, trialForm.correct, trialForm.wrong]);

  const visibleTrials = useMemo(() => {
    const allTrials = store.trials || [];
    let list = [];

    if (isTeacher && teacherTrialMode === 'class') {
      list = allTrials.filter((t) => classStudentUsernames.has(t.username));
    } else {
      list = allTrials.filter((t) => t.username === targetOwnerUsername);
    }

    if (trialFilterCourse !== 'all') {
      list = list.filter(
        (t) =>
          t.course === trialFilterCourse ||
          (t.subjects || []).some((s) => s.course === trialFilterCourse)
      );
    }

    if (trialFilterDate) {
      list = list.filter((t) => String(t.date || '').slice(0, 10) === trialFilterDate);
    }

    if (trialFilterQuery.trim()) {
      const q = trialFilterQuery.trim().toLowerCase();
      list = list.filter(
        (t) =>
          String(t.title || '').toLowerCase().includes(q) ||
          String(t.course || '').toLowerCase().includes(q)
      );
    }

    if (trialSortByNet === 'net_desc') {
      return [...list].sort((a, b) => (Number(b.net) || 0) - (Number(a.net) || 0));
    }
    if (trialSortByNet === 'net_asc') {
      return [...list].sort((a, b) => (Number(a.net) || 0) - (Number(b.net) || 0));
    }
    return [...list].sort(
      (a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0)
    );
  }, [
    store.trials,
    isTeacher,
    teacherTrialMode,
    classStudentUsernames,
    targetOwnerUsername,
    trialFilterCourse,
    trialFilterDate,
    trialFilterQuery,
    trialSortByNet,
  ]);

  const userTrialNotes = useMemo(
    () => (store.trialNotes || []).filter((n) => n.username === targetOwnerUsername),
    [store.trialNotes, targetOwnerUsername]
  );

  const assignmentSubtopics = useMemo(() => {
    const list =
      store.curriculum?.exams?.['KPSS Lisans']?.[assignmentForm.course || 'Matematik'] || [];
    const items = [];
    list.forEach((top) => {
      (top.subtopics || []).forEach((st) => {
        items.push({ id: st.id, title: st.title, topicTitle: top.title });
      });
    });
    return items;
  }, [store.curriculum, assignmentForm.course]);

  const visibleAssignments = useMemo(() => {
    const all = store.assignments || [];
    return all.filter((a) => {
      if (!isTeacher) {
        const targets = a.targetUsernames || [];
        if (targets.length > 0 && !targets.includes(currentUser?.username)) {
          return false;
        }
      } else if (assignmentStudentFilter !== 'all') {
        if (!(a.targetUsernames || []).includes(assignmentStudentFilter)) {
          return false;
        }
      }

      if (assignmentTypeFilter !== 'all' && a.type !== assignmentTypeFilter) {
        return false;
      }

      if (assignmentSearch.trim()) {
        const q = assignmentSearch.trim().toLowerCase();
        const hay = `${a.title || ''} ${a.trialName || ''} ${a.subtopicTitle || ''} ${
          a.note || ''
        } ${a.course || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [
    store.assignments,
    isTeacher,
    currentUser?.username,
    assignmentStudentFilter,
    assignmentTypeFilter,
    assignmentSearch,
  ]);

  // --- Sınıflar İşleyicileri ---
  const handleCreateClass = (e) => {
    e.preventDefault();
    setClassroomFeedback('');
    const res = createClassroomByTeacher({ name: newClassName, teacherUser: currentUser });
    if (!res.ok) {
      setClassroomFeedback(res.message);
      return;
    }
    setStore(getAllStoreData());
    setNewClassName('');
    setClassroomFeedback(
      `"${res.classroom.name}" sınıfı oluşturuldu. Sınıf ID: ${res.classroom.id} · Sınıf Kodu: ${res.classroom.classCode}`
    );
  };

  const handleJoinClassByCode = (e) => {
    e.preventDefault();
    setClassroomFeedback('');
    const res = requestJoinClassroomByCode({ classCode: joinCodeInput, studentUser: currentUser });
    if (!res.ok) {
      setClassroomFeedback(res.message);
      return;
    }
    setStore(getAllStoreData());
    setJoinCodeInput('');
    setClassroomFeedback(res.message);
  };

  const handleRequestDecision = (classroomId, requestId, approve) => {
    respondToJoinRequest({ classroomId, requestId, approve });
    setStore(getAllStoreData());
    setClassroomFeedback(approve ? 'Katılım isteği onaylandı.' : 'Katılım isteği reddedildi.');
  };

  // --- Konu İşleyicileri ---
  const handleToggleSubtopic = (subtopicId) => {
    if (isTeacher) return;
    const nextProgress = toggleSubtopicCompleted(currentUser.username, subtopicId);
    setProgress(nextProgress);
    setStore(getAllStoreData());
  };

  const handleAddNote = (e) => {
    e.preventDefault();
    if (!selectedSubtopicId || !noteInput.trim()) return;
    const ownerForNote = isTeacher ? targetOwnerUsername : currentUser.username;
    const nextProgress = addSubtopicNote(ownerForNote, selectedSubtopicId, noteInput);
    setProgress(nextProgress);
    setNoteInput('');
  };

  const handleAddSubtopicToStudentSchedule = (subtopic) => {
    const isCompletedNow = completedSet.has(subtopic.id);
    addScheduleEntry({
      username: targetOwnerUsername,
      day: 'Pazartesi',
      weekKey: currentWeekKey,
      weekRange,
      type: isCompletedNow ? 'revision' : 'study',
      course: selectedCourse,
      subtopicId: subtopic.id,
      subtopicTitle: subtopic.title,
      isTopicCompletedAtPlanTime: isCompletedNow,
      questionCount: 20,
    });
    setStore(getAllStoreData());
    setScheduleMessage(
      `"${subtopic.title}" (${isCompletedNow ? 'Tekrar · Sarı' : 'Konu · Siyah'}) ${weekRange} haftalık programına eklendi.`
    );
  };

  // --- Haftalık Program İşleyicileri ---
  const resetScheduleForm = () => {
    setEditingScheduleId(null);
    setIsScheduleAddOpen(false);
    setScheduleForm(
      createEmptyScheduleItem({
        username: displayedScheduleOwner,
        day: 'Pazartesi',
        weekRange,
        type: isTeacher && teacherProgramScope === 'personal' ? 'personal' : 'study',
        course: activeScheduleCourse,
      })
    );
  };

  const handleScheduleSubmit = (e) => {
    e.preventDefault();
    setScheduleMessage('');

    const isPersonalTeacherTask = isTeacher && teacherProgramScope === 'personal';
    const pool = scheduleForm.type === 'revision' ? completedSubtopicsList : uncompletedSubtopics;
    const chosenSub = pool.find((s) => s.id === scheduleForm.subtopicId);
    const isCompletedTopic = chosenSub ? completedSet.has(chosenSub.id) : false;

    const payload = {
      ...scheduleForm,
      username: displayedScheduleOwner,
      weekKey: currentWeekKey,
      weekRange,
      subtopicTitle: isPersonalTeacherTask
        ? scheduleForm.homeworkNote || scheduleForm.subtopicTitle || 'Kişisel Görev'
        : chosenSub
          ? chosenSub.title
          : scheduleForm.subtopicTitle || '',
      isTopicCompletedAtPlanTime: isCompletedTopic,
      questionCount: Number(scheduleForm.questionCount) || 0,
    };

    if (scheduleForm.type === 'trial' && !String(payload.trialName || '').trim()) {
      setScheduleMessage('Deneme eklemek için lütfen bir deneme adı girin.');
      return;
    }

    if (editingScheduleId) {
      updateScheduleEntry(editingScheduleId, payload);
      setScheduleMessage('Program kaydı güncellendi.');
    } else {
      addScheduleEntry(payload);
      setScheduleMessage(
        scheduleForm.type === 'trial'
          ? `"${payload.trialName}" programa eklendi ve Denemeler ekranına gönderildi.`
          : 'Programa yeni madde eklendi.'
      );
    }

    setStore(getAllStoreData());
    resetScheduleForm();
  };

  const handleEditSchedule = (item) => {
    setEditingScheduleId(item.id);
    setIsScheduleAddOpen(true);
    setScheduleForm({
      ...createEmptyScheduleItem(),
      ...item,
    });
  };

  const handleToggleSchedule = (id) => {
    toggleScheduleEntryCompleted(id);
    setStore(getAllStoreData());
  };

  const handleDeleteSchedule = (id) => {
    deleteScheduleEntry(id);
    if (editingScheduleId === id) resetScheduleForm();
    setStore(getAllStoreData());
  };

  // --- Deneme İşleyicileri ---
  const handleGeneralSubjectChange = (index, field, value) => {
    setTrialForm((prev) => {
      const nextSubjects = (prev.subjects || []).map((row, idx) => {
        if (idx !== index) return row;
        const maxQ = getCourseQuestionLimit(targetExam, row.course, 100);
        const rawNum = Math.max(0, Number(value) || 0);

        if (field === 'totalQuestions') {
          const cappedTotal = Math.min(maxQ, rawNum);
          const cappedCorrect = Math.min(cappedTotal, Number(row.correct) || 0);
          const cappedWrong = Math.min(
            Math.max(0, cappedTotal - cappedCorrect),
            Number(row.wrong) || 0
          );
          return {
            ...row,
            maxQuestions: maxQ,
            totalQuestions: cappedTotal,
            correct: cappedCorrect,
            wrong: cappedWrong,
          };
        }

        const currentTotal = Math.min(maxQ, Number(row.totalQuestions) || maxQ);
        if (field === 'correct') {
          const cappedCorrect = Math.min(currentTotal, rawNum);
          const cappedWrong = Math.min(
            Math.max(0, currentTotal - cappedCorrect),
            Number(row.wrong) || 0
          );
          return {
            ...row,
            maxQuestions: maxQ,
            totalQuestions: currentTotal,
            correct: cappedCorrect,
            wrong: cappedWrong,
          };
        }

        if (field === 'wrong') {
          const currentCorrect = Math.min(currentTotal, Number(row.correct) || 0);
          const cappedWrong = Math.min(Math.max(0, currentTotal - currentCorrect), rawNum);
          return {
            ...row,
            maxQuestions: maxQ,
            totalQuestions: currentTotal,
            correct: currentCorrect,
            wrong: cappedWrong,
          };
        }

        return { ...row, [field]: rawNum };
      });
      return { ...prev, subjects: nextSubjects };
    });
  };

  const resetTrialForm = () => {
    setTrialForm(
      createEmptyTrial({
        username: currentUser.username,
        scope: 'branch',
        course: coursesForExam[0] || 'Matematik',
        totalQuestions: getCourseQuestionLimit(targetExam, coursesForExam[0] || 'Matematik', 30),
        durationMinutes: 60,
        subjects: buildGeneralSubjectsTemplate(coursesForExam, targetExam, 25),
      })
    );
    setTrialFormNote('');
  };

  const handleTrialSubmit = (e) => {
    e.preventDefault();
    if (isTeacher) return;
    setTrialMessage('');
    if (!String(trialForm.title || '').trim()) {
      setTrialMessage('Lütfen deneme adını girin.');
      return;
    }

    const rawToSave =
      trialForm.scope === 'general'
        ? {
            ...trialForm,
            username: currentUser.username,
            course: 'Genel Deneme',
            totalQuestions: generalTotals.totalQuestions,
            correct: generalTotals.correct,
            wrong: generalTotals.wrong,
            blank: generalTotals.blank,
            net: generalTotals.net,
          }
        : {
            ...trialForm,
            username: currentUser.username,
            ...branchPreviewMetrics,
          };

    saveTrialEntry(rawToSave, trialFormNote);
    setStore(getAllStoreData());
    resetTrialForm();
    setTrialMessage(
      'Deneme kaydedildi; haftalık programdaki deneme tamamlandı işaretlendi ve varsa öğretmen ödevi tamamlandı durumuna geçti.'
    );
  };

  const handleEditTrial = (tr) => {
    if (isTeacher) return;
    setTrialForm({
      ...createEmptyTrial({ username: currentUser.username }),
      ...tr,
      subjects:
        Array.isArray(tr.subjects) && tr.subjects.length > 0
          ? tr.subjects
          : buildGeneralSubjectsTemplate(coursesForExam, targetExam, 25),
    });
    setTrialFormNote('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteTrial = (id) => {
    if (isTeacher) return;
    deleteTrialEntry(id);
    setStore(getAllStoreData());
  };

  const handleToggleShareTrial = (tr) => {
    if (isTeacher) return;
    saveTrialEntry({ ...tr, sharedWithTeacher: !tr.sharedWithTeacher });
    setStore(getAllStoreData());
  };

  const handleSaveQuickTrialNote = (e, tr) => {
    e.preventDefault();
    if (!trialQuickNote.trim()) return;
    saveTrialEntry({ ...tr, username: targetOwnerUsername }, trialQuickNote);
    setStore(getAllStoreData());
    setTrialQuickNote('');
    setTrialNoteDrawerId(null);
  };

  const handleDeleteTrialNote = (noteId) => {
    deleteTrialNoteEntry(noteId);
    setStore(getAllStoreData());
  };

  // --- Ödev İşleyicileri ---
  const handleAssignmentSubmit = (e) => {
    e.preventDefault();
    if (!isTeacher) return;
    setAssignmentFeedback('');

    const chosenSub = assignmentSubtopics.find((s) => s.id === assignmentForm.subtopicId);
    const derivedTitle =
      assignmentForm.type === 'trial'
        ? assignmentForm.trialName.trim() || assignmentForm.title.trim()
        : assignmentForm.title.trim() || chosenSub?.title || '';

    if (!derivedTitle) {
      setAssignmentFeedback('Lütfen ödev başlığı girin veya bir konu/deneme seçin.');
      return;
    }

    const chosenClass =
      userClassrooms.find((c) => c.id === assignmentForm.classroomId) || userClassrooms[0];

    const targets =
      Array.isArray(assignmentForm.targetUsernames) && assignmentForm.targetUsernames.length > 0
        ? assignmentForm.targetUsernames
        : chosenClass?.studentUsernames || visibleStudents.map((s) => s.username);

    if (editingAssignmentId) {
      updateTeacherAssignment(editingAssignmentId, {
        ...assignmentForm,
        classroomId: chosenClass?.id || '',
        classroomName: chosenClass?.name || '',
        targetUsernames: targets,
        title: derivedTitle,
        subtopicTitle: chosenSub ? chosenSub.title : assignmentForm.subtopicTitle || '',
        trialName:
          assignmentForm.type === 'trial'
            ? assignmentForm.trialName.trim() || derivedTitle
            : '',
      });
      setEditingAssignmentId(null);
      setAssignmentFeedback('Ödev güncellendi.');
    } else {
      createTeacherAssignment({
        ...assignmentForm,
        classroomId: chosenClass?.id || '',
        classroomName: chosenClass?.name || '',
        teacherUsername: currentUser.username,
        teacherName: currentUser.fullName || currentUser.username,
        targetUsernames: targets,
        title: derivedTitle,
        subtopicTitle: chosenSub ? chosenSub.title : assignmentForm.subtopicTitle || '',
        trialName:
          assignmentForm.type === 'trial'
            ? assignmentForm.trialName.trim() || derivedTitle
            : '',
      });
      setAssignmentFeedback(
        'Ödev oluşturuldu; öğrencinin Haftalık Programına ve gerekiyorsa Denemeler ekranına yansıtıldı.'
      );
    }

    setStore(getAllStoreData());
    setAssignmentForm((prev) => ({
      ...prev,
      title: '',
      trialName: '',
      subtopicId: '',
    }));
  };

  const handleEditAssignmentClick = (asg) => {
    if (!isTeacher) return;
    setEditingAssignmentId(asg.id);
    setAssignmentForm({
      classroomId: asg.classroomId || '',
      targetUsernames: asg.targetUsernames || [],
      type: asg.type || 'topic',
      course: asg.course || 'Matematik',
      subtopicId: asg.subtopicId || '',
      title: asg.title || '',
      trialName: asg.trialName || '',
      trialScope: asg.trialScope || 'branch',
      dueDate: asg.dueDate || '',
      note: asg.note || '',
    });
  };

  const handleDeleteAssignmentClick = (asgId) => {
    if (!isTeacher) return;
    deleteTeacherAssignment(asgId);
    if (editingAssignmentId === asgId) setEditingAssignmentId(null);
    setStore(getAllStoreData());
    setAssignmentFeedback('Ödev silindi.');
  };

  const totalSubtopicsCount = useMemo(
    () => topics.reduce((acc, t) => acc + (t.subtopics?.length || 0), 0),
    [topics]
  );

  const completedInCourseCount = useMemo(() => {
    let count = 0;
    topics.forEach((t) => {
      (t.subtopics || []).forEach((st) => {
        if (completedSet.has(st.id)) count += 1;
      });
    });
    return count;
  }, [topics, completedSet]);

  const activeSubtopicObj = useMemo(() => {
    if (!selectedSubtopicId) return null;
    for (const topic of topics) {
      const found = (topic.subtopics || []).find((st) => st.id === selectedSubtopicId);
      if (found) return { ...found, topicTitle: topic.title };
    }
    return null;
  }, [selectedSubtopicId, topics]);

  const activeSubtopicNotes = useMemo(() => {
    if (!selectedSubtopicId) return [];
    const list = progress.subtopicNotes?.[selectedSubtopicId];
    return Array.isArray(list) ? list : [];
  }, [progress.subtopicNotes, selectedSubtopicId]);

  const chartTrials = useMemo(
    () =>
      [...visibleTrials]
        .filter((t) => !t.isDraft)
        .sort((a, b) => new Date(a.date || a.createdAt || 0) - new Date(b.date || b.createdAt || 0)),
    [visibleTrials]
  );

  const maxChartNet = useMemo(() => {
    const vals = chartTrials.map((t) => Math.max(0, Number(t.net) || 0));
    return Math.max(20, ...vals);
  }, [chartTrials]);

  const navItems = isTeacher
    ? [
        { id: 'home', label: 'Anasayfa' },
        { id: 'profile', label: 'Kullanıcı Profili' },
        { id: 'classrooms', label: 'Sınıflarım' },
        { id: 'curriculum', label: 'Konu Takibi' },
        { id: 'schedule', label: 'Haftalık Programlar' },
        { id: 'trials', label: 'Denemeler' },
        { id: 'assignments', label: 'Ödevler' },
      ]
    : [
        { id: 'home', label: 'Anasayfa (Profil)' },
        { id: 'classrooms', label: 'Sınıflarım' },
        { id: 'curriculum', label: 'Konular' },
        { id: 'schedule', label: 'Haftalık Program' },
        { id: 'trials', label: 'Denemeler' },
        { id: 'assignments', label: 'Ödevler' },
      ];

  const renderScheduleRowColors = (item) => {
    if (item.completed) {
      return 'bg-[#D9F99D]/45 border-emerald-200';
    }
    if (item.type === 'revision' || item.isTopicCompletedAtPlanTime) {
      return 'bg-amber-100/80 border-amber-300 text-amber-950';
    }
    return 'bg-sky-50/40 border-sky-100 text-black';
  };

  return (
    <div className="min-h-screen bg-[#F8FBFF] text-slate-900">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-sky-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-3">
          <StudyWithLogo />

          <nav className="flex items-center gap-1 overflow-x-auto py-1">
            {navItems.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'bg-sky-50/70 text-[#11243E] hover:bg-sky-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={onLogout}
            className="px-3.5 py-2 rounded-full bg-white hover:bg-sky-50 border border-sky-200 text-xs font-bold text-[#11243E] shrink-0 cursor-pointer"
          >
            Çıkış Yap
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* ÖĞRENCİ ANASAYFA / PROFİL */}
        {activeTab === 'home' && !isTeacher && (
          <section className="rounded-3xl bg-white border border-sky-200/80 p-6 sm:p-8 shadow-2xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-100 pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  Öğrenci Profili · ID: {currentUser?.id}
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#11243E] mt-1">
                  {currentUser?.fullName || currentUser?.username}
                </h1>
              </div>
              <span className="px-3.5 py-1.5 rounded-full bg-sky-100 text-xs font-bold text-[#1E40AF]">
                Öğrenci · {currentUser?.exam}
              </span>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
              <div className="rounded-2xl bg-sky-50/50 border border-sky-100 p-4">
                <dt className="text-xs text-slate-500">Kullanıcı Adı</dt>
                <dd className="font-bold text-[#11243E] mt-0.5">@{currentUser?.username}</dd>
              </div>
              <div className="rounded-2xl bg-sky-50/50 border border-sky-100 p-4">
                <dt className="text-xs text-slate-500">E-posta</dt>
                <dd className="font-bold text-[#11243E] mt-0.5">{currentUser?.email || '-'}</dd>
              </div>
              <div className="rounded-2xl bg-sky-50/50 border border-sky-100 p-4">
                <dt className="text-xs text-slate-500">Hedef Sınav</dt>
                <dd className="font-bold text-[#2563EB] mt-0.5">{currentUser?.exam}</dd>
              </div>
              <div className="rounded-2xl bg-sky-50/50 border border-sky-100 p-4">
                <dt className="text-xs text-slate-500">Sınıflarım</dt>
                <dd className="font-bold text-[#11243E] mt-0.5">
                  {userClassrooms.map((c) => `${c.name} (#${c.classCode})`).join(', ') || 'Sınıf yok'}
                </dd>
              </div>
            </dl>
          </section>
        )}

        {/* ÖĞRETMEN ANASAYFA */}
        {activeTab === 'home' && isTeacher && (
          <section className="space-y-6">
            <div className="rounded-3xl bg-white border border-sky-200/80 p-6 sm:p-8 shadow-2xs space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                Öğretmen Çalışma Alanı
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#11243E]">
                Hoş Geldiniz, {currentUser?.fullName}
              </h1>
              <p className="text-sm text-slate-600">
                Sınıflarınızı, öğrenci konu takiplerini, haftalık programları, deneme analizlerini ve ödevleri
                yönetebilirsiniz. Kişisel profil bilgileriniz için üst menüden{' '}
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className="font-bold text-[#2563EB] underline cursor-pointer"
                >
                  Kullanıcı Profili
                </button>{' '}
                sekmesine tıklayabilirsiniz.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { id: 'classrooms', title: 'Sınıflarım', desc: `${userClassrooms.length} aktif sınıf ve istekler` },
                { id: 'curriculum', title: 'Konu Takibi', desc: 'Öğrenci bazlı konu ilerlemeleri' },
                { id: 'schedule', title: 'Haftalık Programlar', desc: 'Kişisel program ve öğrenci planları' },
                { id: 'assignments', title: 'Ödevler', desc: 'Konu/deneme ödevi verme ve takip' },
              ].map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setActiveTab(card.id)}
                  className="rounded-2xl bg-white border border-sky-200/80 hover:border-[#2563EB] p-5 text-left shadow-2xs transition cursor-pointer space-y-1.5"
                >
                  <h2 className="text-lg font-extrabold text-[#11243E]">{card.title}</h2>
                  <p className="text-xs text-slate-600">{card.desc}</p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* KULLANICI PROFİLİ */}
        {activeTab === 'profile' && (
          <section className="rounded-3xl bg-white border border-sky-200/80 p-6 sm:p-8 shadow-2xs space-y-5">
            <div className="flex items-center justify-between border-b border-sky-100 pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  Kullanıcı Profili · ID: {currentUser?.id}
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#11243E] mt-1">
                  {currentUser?.fullName || currentUser?.username}
                </h1>
              </div>
              <span className="px-3.5 py-1.5 rounded-full bg-sky-100 text-xs font-bold text-[#1E40AF]">
                {isTeacher ? 'Öğretmen' : 'Öğrenci'}
              </span>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              <div className="rounded-2xl bg-sky-50/50 border border-sky-100 p-4">
                <dt className="text-xs text-slate-500">Kullanıcı Adı</dt>
                <dd className="font-bold text-[#11243E] mt-0.5">@{currentUser?.username}</dd>
              </div>
              <div className="rounded-2xl bg-sky-50/50 border border-sky-100 p-4">
                <dt className="text-xs text-slate-500">E-posta</dt>
                <dd className="font-bold text-[#11243E] mt-0.5">{currentUser?.email || '-'}</dd>
              </div>
              <div className="rounded-2xl bg-sky-50/50 border border-sky-100 p-4">
                <dt className="text-xs text-slate-500">{isTeacher ? 'Branş' : 'Sınav'}</dt>
                <dd className="font-bold text-[#2563EB] mt-0.5">
                  {isTeacher ? currentUser?.branch : currentUser?.exam}
                </dd>
              </div>
            </dl>
          </section>
        )}

        {/* SINIFLARIM */}
        {activeTab === 'classrooms' && (
          <section className="space-y-6">
            <div className="rounded-3xl bg-white border border-sky-200/80 p-6">
              <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                Sınıf Yönetimi
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#11243E] mt-0.5">
                Sınıflarım
              </h1>
            </div>

            {classroomFeedback && (
              <div className="rounded-2xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs sm:text-sm font-semibold text-[#1E40AF]">
                {classroomFeedback}
              </div>
            )}

            {isTeacher ? (
              <form
                onSubmit={handleCreateClass}
                className="rounded-3xl bg-white border border-sky-200/80 p-6 flex flex-col sm:flex-row gap-3 items-end"
              >
                <div className="flex-1 w-full">
                  <label className="block text-xs font-bold text-[#11243E] mb-1">
                    Yeni Sınıf Adı (4 Haneli Sınıf ID ve Sınıf Kodu Otomatik Üretilir)
                  </label>
                  <input
                    type="text"
                    value={newClassName}
                    onChange={(e) => setNewClassName(e.target.value)}
                    placeholder="Örn: KPSS Matematik Haftasonu Grubu"
                    className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-4 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold cursor-pointer shrink-0"
                >
                  + Sınıf Oluştur
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleJoinClassByCode}
                className="rounded-3xl bg-white border border-sky-200/80 p-6 flex flex-col sm:flex-row gap-3 items-end"
              >
                <div className="flex-1 w-full">
                  <label className="block text-xs font-bold text-[#11243E] mb-1">
                    Öğretmenden Aldığınız 4 Haneli Sınıf Kodu ile Katılım İsteği Gönder
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value)}
                    placeholder="Örn: 4812"
                    className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-4 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold cursor-pointer shrink-0"
                >
                  Katılım İsteği Gönder
                </button>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {userClassrooms.map((cls) => (
                <div
                  key={cls.id}
                  className="rounded-3xl bg-white border border-sky-200/80 p-6 shadow-2xs space-y-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-extrabold text-[#11243E]">{cls.name}</h2>
                      <p className="text-xs text-slate-500">Öğretmen: {cls.teacherName}</p>
                    </div>
                    <div className="text-right text-xs">
                      <span className="block font-bold text-[#2563EB]">Sınıf Kodu: {cls.classCode}</span>
                      <span className="text-slate-400">Sınıf ID: {cls.id}</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600">
                    Kayıtlı Öğrenciler ({(cls.studentUsernames || []).length}):{' '}
                    {(cls.studentUsernames || []).join(', ') || 'Henüz öğrenci yok'}
                  </p>

                  {isTeacher && Array.isArray(cls.pendingRequests) && cls.pendingRequests.length > 0 && (
                    <div className="pt-3 border-t border-sky-100 space-y-2">
                      <p className="text-xs font-extrabold text-[#11243E]">
                        Bekleyen Katılım İstekleri ({cls.pendingRequests.length})
                      </p>
                      {cls.pendingRequests.map((req) => (
                        <div
                          key={req.id}
                          className="rounded-xl bg-amber-50/70 border border-amber-200 px-3.5 py-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="text-xs">
                            <strong className="text-[#11243E]">{req.studentFullName}</strong> (@
                            {req.studentUsername}) · {req.studentExam}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleRequestDecision(cls.id, req.id, true)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Kabul Et
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRequestDecision(cls.id, req.id, false)}
                              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Reddet
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* KONULAR / KONU TAKİBİ */}
        {activeTab === 'curriculum' && (
          <section className="space-y-6">
            <div className="rounded-3xl bg-white border border-sky-200/80 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  {targetExam} Müfredatı
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#11243E] mt-0.5">
                  {isTeacher ? 'Öğrenci Konu Takibi' : 'Konu Takibim'}{' '}
                  {isTeacher && activeStudent ? `— ${activeStudent.fullName}` : ''}
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  {selectedCourse} dersinde {completedInCourseCount} / {totalSubtopicsCount} alt konu tamamlandı.
                </p>
              </div>

              {isTeacher && (
                <div className="flex items-center gap-2">
                  <label htmlFor="teacher-student-select" className="text-xs font-bold text-[#11243E]">
                    Öğrenci Seç:
                  </label>
                  <select
                    id="teacher-student-select"
                    value={selectedStudentUsername}
                    onChange={(e) => setSelectedStudentUsername(e.target.value)}
                    className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-xs sm:text-sm font-bold text-[#11243E]"
                  >
                    {visibleStudents.map((st) => (
                      <option key={st.username} value={st.username}>
                        {st.fullName} ({st.exam})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {scheduleMessage && (
              <div className="rounded-2xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs sm:text-sm font-semibold text-[#1E40AF]">
                {scheduleMessage}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {coursesForExam.map((courseName) => (
                <button
                  key={courseName}
                  type="button"
                  onClick={() => {
                    setSelectedCourse(courseName);
                    setExpandedTopicId(null);
                    setSelectedSubtopicId(null);
                  }}
                  className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition cursor-pointer ${
                    selectedCourse === courseName
                      ? 'bg-[#11243E] text-white shadow-xs'
                      : 'bg-white text-slate-700 border border-sky-200 hover:bg-sky-50'
                  }`}
                >
                  {courseName}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-3">
                {topics.map((topic, idx) => {
                  const isOpen = expandedTopicId === topic.id;
                  return (
                    <div
                      key={topic.id}
                      className="rounded-2xl bg-white border border-sky-200/80 overflow-hidden shadow-2xs"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedTopicId(isOpen ? null : topic.id)}
                        className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-sky-50/50 transition cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-7 h-7 rounded-lg bg-sky-100 text-xs font-extrabold text-[#1E40AF] flex items-center justify-center">
                            0{idx + 1}
                          </span>
                          <span className="text-sm sm:text-base font-bold text-[#11243E]">
                            {topic.title}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-slate-500">{isOpen ? '▲' : '▼'}</span>
                      </button>

                      {isOpen && (
                        <div className="px-5 pb-4 pt-1 border-t border-sky-100 space-y-2 bg-sky-50/20">
                          {(topic.subtopics || []).map((sub) => {
                            const isCompleted = completedSet.has(sub.id);
                            const isSelected = selectedSubtopicId === sub.id;
                            const noteCount = (progress.subtopicNotes?.[sub.id] || []).length;

                            return (
                              <div
                                key={sub.id}
                                className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 transition ${
                                  isCompleted
                                    ? 'bg-[#D9F99D]/55 border-emerald-300'
                                    : 'bg-white border-slate-200'
                                } ${isSelected ? 'ring-2 ring-[#2563EB]/40' : ''}`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={isCompleted}
                                    disabled={isTeacher}
                                    onChange={() => handleToggleSubtopic(sub.id)}
                                    aria-label={`${sub.title} tamamlandı`}
                                    className="w-4 h-4 accent-emerald-600 cursor-pointer shrink-0 disabled:cursor-default"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setSelectedSubtopicId(sub.id)}
                                    className={`text-left text-xs sm:text-sm truncate cursor-pointer ${
                                      isCompleted
                                        ? 'text-emerald-950 font-semibold'
                                        : 'text-black font-medium'
                                    }`}
                                  >
                                    {sub.title}
                                  </button>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleAddSubtopicToStudentSchedule(sub)}
                                    className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[11px] font-bold text-amber-950 cursor-pointer"
                                  >
                                    + Haftalık Programa Ekle
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedSubtopicId(sub.id)}
                                    className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[11px] font-bold text-[#11243E] cursor-pointer"
                                  >
                                    Not ({noteCount})
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="lg:col-span-5 rounded-3xl bg-white border border-sky-200/80 p-6 shadow-2xs space-y-4">
                <h2 className="text-lg font-extrabold text-[#11243E]">Alt Konu Notları</h2>

                {!activeSubtopicObj ? (
                  <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                    Not eklemek veya mevcut notları görmek için soldan bir alt konuya tıklayın.
                  </p>
                ) : (
                  <div className="space-y-4">
                    <div className="rounded-2xl bg-sky-50/70 border border-sky-100 p-3.5">
                      <p className="text-[11px] font-bold text-[#2563EB]">{activeSubtopicObj.topicTitle}</p>
                      <p className="text-sm font-extrabold text-[#11243E] mt-0.5">
                        {activeSubtopicObj.title}
                      </p>
                    </div>

                    <form onSubmit={handleAddNote} className="space-y-2.5">
                      <textarea
                        rows={3}
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="Bu alt konuyla ilgili not ekle..."
                        className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2.5 text-xs sm:text-sm text-black"
                      />
                      <button
                        type="submit"
                        className="w-full rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold py-2.5 cursor-pointer"
                      >
                        + Not Ekle
                      </button>
                    </form>

                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      {activeSubtopicNotes.length === 0 ? (
                        <p className="text-xs text-slate-400">Henüz bu alt konuya not eklenmemiş.</p>
                      ) : (
                        activeSubtopicNotes.map((n) => (
                          <div
                            key={n.id}
                            className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1"
                          >
                            <p className="text-xs sm:text-sm text-black leading-relaxed">{n.text}</p>
                            <span className="block text-[10px] text-slate-400">{n.createdAt}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* HAFTALIK PROGRAM / HAFTALIK PROGRAMLAR */}
        {activeTab === 'schedule' && (
          <section className="space-y-6">
            <div className="rounded-3xl bg-white border border-sky-200/80 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  Haftalık Çalışma Planı
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#11243E] mt-0.5">
                  {isTeacher
                    ? teacherProgramScope === 'personal'
                      ? 'Öğretmen Kişisel Programım'
                      : `Öğrenci Haftalık Programı — ${activeStudent?.fullName || ''}`
                    : 'Haftalık Program'}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {isTeacher && (
                  <>
                    <button
                      type="button"
                      onClick={() => setTeacherProgramScope('personal')}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                        teacherProgramScope === 'personal'
                          ? 'bg-[#11243E] text-white'
                          : 'bg-sky-50 text-[#11243E] border border-sky-200'
                      }`}
                    >
                      Kendi Programım
                    </button>
                    <button
                      type="button"
                      onClick={() => setTeacherProgramScope('student')}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                        teacherProgramScope === 'student'
                          ? 'bg-[#11243E] text-white'
                          : 'bg-sky-50 text-[#11243E] border border-sky-200'
                      }`}
                    >
                      Öğrenci Programları
                    </button>
                    {teacherProgramScope === 'student' && (
                      <select
                        value={selectedStudentUsername}
                        onChange={(e) => setSelectedStudentUsername(e.target.value)}
                        className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-1.5 text-xs font-bold"
                      >
                        {visibleStudents.map((st) => (
                          <option key={st.username} value={st.username}>
                            {st.fullName}
                          </option>
                        ))}
                      </select>
                    )}
                  </>
                )}

                {/* Pazartesi Başlangıçlı Hafta Seçici: < [ 14 - 20 Aralık ▼ ] > */}
                <div className="relative flex items-center gap-1.5">
                  <span className="text-xs font-bold text-[#11243E] mr-1">Hafta:</span>

                  <button
                    type="button"
                    onClick={() => setSelectedWeekStart((prev) => addDays(prev, -7))}
                    aria-label="Önceki Hafta"
                    title="Önceki Hafta"
                    className="w-8 h-8 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#11243E] font-extrabold text-sm flex items-center justify-center cursor-pointer"
                  >
                    ‹
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsWeekDropdownOpen((open) => !open)}
                    className="px-4 py-1.5 rounded-full bg-sky-50/90 hover:bg-sky-100 border border-sky-200 text-xs sm:text-sm font-extrabold text-[#11243E] flex items-center gap-2 cursor-pointer"
                  >
                    <span>{weekRange}</span>
                    <span className="text-[10px] text-[#2563EB]">{isWeekDropdownOpen ? '▲' : '▼'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedWeekStart((prev) => addDays(prev, 7))}
                    aria-label="Sonraki Hafta"
                    title="Sonraki Hafta"
                    className="w-8 h-8 rounded-full bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[#11243E] font-extrabold text-sm flex items-center justify-center cursor-pointer"
                  >
                    ›
                  </button>

                  {isWeekDropdownOpen && (
                    <div className="absolute right-0 top-11 z-30 w-60 rounded-2xl bg-white border border-sky-200 shadow-xl py-1.5 max-h-72 overflow-y-auto">
                      {weekOptionsList.map((wk) => {
                        const isSelected = wk.key === currentWeekKey;
                        return (
                          <button
                            key={wk.key}
                            type="button"
                            onClick={() => {
                              setSelectedWeekStart(wk.startDate);
                              setIsWeekDropdownOpen(false);
                            }}
                            className={`w-full px-4 py-2 text-left text-xs font-bold flex items-center justify-between cursor-pointer ${
                              isSelected
                                ? 'bg-[#2563EB] text-white'
                                : 'text-[#11243E] hover:bg-sky-50'
                            }`}
                          >
                            <span>{wk.label}</span>
                            {wk.key === defaultWeekKey && (
                              <span
                                className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                                  isSelected ? 'bg-white/20 text-white' : 'bg-sky-100 text-[#1E40AF]'
                                }`}
                              >
                                Bu Hafta
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {scheduleMessage && (
              <div className="rounded-2xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs sm:text-sm font-semibold text-[#1E40AF]">
                {scheduleMessage}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-3xl bg-white border border-sky-200/80 p-6 space-y-3">
                <h2 className="text-lg font-extrabold text-[#11243E]">
                  Yapılacaklar ({pendingSchedule.length})
                </h2>

                {pendingSchedule.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4">Bu hafta için bekleyen madde yok.</p>
                ) : (
                  pendingSchedule.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-4 flex items-start justify-between gap-3 ${renderScheduleRowColors(
                        item
                      )}`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={Boolean(item.completed)}
                          onChange={() => handleToggleSchedule(item.id)}
                          className="mt-1 w-4 h-4 accent-[#2563EB] cursor-pointer"
                        />
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                            <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[#11243E]">
                              {item.day}
                            </span>
                            {item.course && (
                              <span className="px-2 py-0.5 rounded-full bg-sky-100 text-[#1E40AF]">
                                {item.course}
                              </span>
                            )}
                            {(item.type === 'revision' || item.isTopicCompletedAtPlanTime) && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-950">
                                Tekrar
                              </span>
                            )}
                            {item.questionCount > 0 && (
                              <span className="text-slate-700">{item.questionCount} soru</span>
                            )}
                          </div>
                          <p className="text-sm font-bold">
                            {item.type === 'trial'
                              ? `Deneme: ${item.trialName} (${
                                  item.trialScope === 'general' ? 'Genel' : 'Branş'
                                })`
                              : item.subtopicTitle || item.homeworkNote || 'Plan Maddesi'}
                          </p>
                          {item.homeworkNote && item.subtopicTitle && (
                            <p className="text-xs font-medium text-[#1E40AF]">{item.homeworkNote}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEditSchedule(item)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-bold cursor-pointer"
                        >
                          Düzenle
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSchedule(item.id)}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold cursor-pointer"
                        >
                          Sil
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="rounded-3xl bg-white border border-emerald-200/80 p-6 space-y-3">
                <h2 className="text-lg font-extrabold text-emerald-950">
                  Yapılanlar ({doneSchedule.length})
                </h2>

                {doneSchedule.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4">Bu hafta tamamlanan madde yok.</p>
                ) : (
                  doneSchedule.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-[#D9F99D]/45 border border-emerald-200 p-4 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={Boolean(item.completed)}
                          onChange={() => handleToggleSchedule(item.id)}
                          className="mt-1 w-4 h-4 accent-emerald-600 cursor-pointer"
                        />
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-emerald-950 line-through">
                            {item.type === 'trial'
                              ? `Deneme: ${item.trialName}`
                              : item.subtopicTitle || item.homeworkNote || 'Plan Maddesi'}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteSchedule(item.id)}
                        className="px-2.5 py-1 rounded-lg bg-white/80 border border-emerald-200 text-emerald-900 text-[11px] font-bold cursor-pointer"
                      >
                        Sil
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* En Altta Yalnızca + Ekle Butonu; Basılınca Form Açılır */}
            <div className="pt-2">
              {!isScheduleAddOpen ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingScheduleId(null);
                    setIsScheduleAddOpen(true);
                  }}
                  className="px-6 py-3 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-extrabold shadow-xs cursor-pointer"
                >
                  + Ekle
                </button>
              ) : (
                <form
                  onSubmit={handleScheduleSubmit}
                  className="rounded-3xl bg-white border border-sky-200/80 p-6 shadow-2xs space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-extrabold text-[#11243E]">
                      {editingScheduleId
                        ? 'Program Maddesini Güncelle'
                        : `+ Programa Ekle (${weekRange})`}
                    </h2>
                    <button
                      type="button"
                      onClick={resetScheduleForm}
                      className="text-xs font-bold text-slate-500 hover:text-[#11243E] cursor-pointer"
                    >
                      Kapat
                    </button>
                  </div>

                  {isTeacher && teacherProgramScope === 'personal' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-[#11243E] mb-1">Gün</label>
                        <select
                          value={scheduleForm.day}
                          onChange={(e) => setScheduleForm({ ...scheduleForm, day: e.target.value })}
                          className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                        >
                          {DAYS_OF_WEEK.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-[#11243E] mb-1">
                          Kişisel Görev / Plan Notu
                        </label>
                        <input
                          type="text"
                          value={scheduleForm.homeworkNote}
                          onChange={(e) =>
                            setScheduleForm({ ...scheduleForm, homeworkNote: e.target.value })
                          }
                          placeholder="Örn: Haftalık deneme sorularını incele"
                          className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-[#11243E] mb-1">Gün</label>
                        <select
                          value={scheduleForm.day}
                          onChange={(e) => setScheduleForm({ ...scheduleForm, day: e.target.value })}
                          className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                        >
                          {DAYS_OF_WEEK.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#11243E] mb-1">
                          Çalışma Türü
                        </label>
                        <select
                          value={scheduleForm.type}
                          onChange={(e) =>
                            setScheduleForm({
                              ...scheduleForm,
                              type: e.target.value,
                              subtopicId: '',
                            })
                          }
                          className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                        >
                          <option value="study">Konu Ekle (Bitirilmemiş · Siyah)</option>
                          <option value="revision">Konu Tekrarı (Bitirilmiş · Sarı)</option>
                          <option value="trial">Deneme Ekle</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#11243E] mb-1">Ders</label>
                        <select
                          value={scheduleForm.course}
                          onChange={(e) =>
                            setScheduleForm({
                              ...scheduleForm,
                              course: e.target.value,
                              subtopicId: '',
                            })
                          }
                          className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                        >
                          {coursesForExam.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[#11243E] mb-1">
                          Çözülecek Soru Sayısı
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={scheduleForm.questionCount}
                          onChange={(e) =>
                            setScheduleForm({ ...scheduleForm, questionCount: e.target.value })
                          }
                          className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                        />
                      </div>

                      {scheduleForm.type !== 'trial' ? (
                        <div className="sm:col-span-2 lg:col-span-4">
                          <label className="block text-xs font-bold text-[#11243E] mb-1">
                            {scheduleForm.type === 'revision'
                              ? 'Tekrar Edilecek Alt Konu (Bitirilmiş · Sarı Yansır)'
                              : 'Çalışılacak Alt Konu (Bitirilmemiş · Siyah Yansır)'}
                          </label>
                          <select
                            value={scheduleForm.subtopicId}
                            onChange={(e) =>
                              setScheduleForm({ ...scheduleForm, subtopicId: e.target.value })
                            }
                            className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                          >
                            <option value="">Alt konu seçin (opsiyonel)</option>
                            {(scheduleForm.type === 'revision'
                              ? completedSubtopicsList
                              : uncompletedSubtopics
                            ).map((sub) => (
                              <option key={sub.id} value={sub.id}>
                                {sub.topicTitle} → {sub.title}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <>
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-bold text-[#11243E] mb-1">
                              Deneme Adı *
                            </label>
                            <input
                              type="text"
                              value={scheduleForm.trialName}
                              onChange={(e) =>
                                setScheduleForm({ ...scheduleForm, trialName: e.target.value })
                              }
                              placeholder="Örn: KPSS Matematik Branş Denemesi #1"
                              className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-bold text-[#11243E] mb-1">
                              Deneme Türü
                            </label>
                            <select
                              value={scheduleForm.trialScope}
                              onChange={(e) =>
                                setScheduleForm({ ...scheduleForm, trialScope: e.target.value })
                              }
                              className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                            >
                              <option value="branch">Branş Denemesi</option>
                              <option value="general">Genel Deneme</option>
                            </select>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={resetScheduleForm}
                      className="px-4 py-2.5 rounded-full bg-slate-100 text-slate-700 text-xs sm:text-sm font-bold cursor-pointer"
                    >
                      İptal
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold cursor-pointer"
                    >
                      {editingScheduleId ? 'Güncelle' : 'Kaydet'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>
        )}

        {/* DENEMELER */}
        {activeTab === 'trials' && (
          <section className="space-y-6">
            <div className="rounded-2xl bg-white border border-sky-200/80 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                value={trialFilterQuery}
                onChange={(e) => setTrialFilterQuery(e.target.value)}
                placeholder="Deneme adı veya ders ara..."
                className="rounded-xl bg-sky-50/40 border border-sky-200 px-3 py-2 text-xs sm:text-sm"
              />

              <select
                value={trialFilterCourse}
                onChange={(e) => setTrialFilterCourse(e.target.value)}
                className="rounded-xl bg-sky-50/40 border border-sky-200 px-3 py-2 text-xs sm:text-sm"
              >
                <option value="all">Tüm Dersler</option>
                {coursesForExam.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={trialFilterDate}
                onChange={(e) => setTrialFilterDate(e.target.value)}
                className="rounded-xl bg-sky-50/40 border border-sky-200 px-3 py-2 text-xs sm:text-sm"
              />

              <select
                value={trialSortByNet}
                onChange={(e) => setTrialSortByNet(e.target.value)}
                className="rounded-xl bg-sky-50/40 border border-sky-200 px-3 py-2 text-xs sm:text-sm font-bold"
              >
                <option value="newest">Sırala: En Yeni</option>
                <option value="net_desc">Nete Göre: Yüksek → Düşük</option>
                <option value="net_asc">Nete Göre: Düşük → Yüksek</option>
              </select>
            </div>

            <div className="rounded-3xl bg-white border border-sky-200/80 p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className={isTeacher ? 'lg:col-span-12 space-y-2' : 'lg:col-span-7 space-y-2'}>
                <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  Deneme Sınavları &amp; Analiz
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#11243E]">
                  {isTeacher ? 'Deneme Sonuçları Analizi' : 'Denemeler, Süre ve Geri Sayım'}
                </h1>

                {isTeacher && (
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setTeacherTrialMode('class')}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                        teacherTrialMode === 'class'
                          ? 'bg-[#11243E] text-white'
                          : 'bg-sky-50 text-[#11243E] border border-sky-200'
                      }`}
                    >
                      Sınıf Analizi
                    </button>
                    <button
                      type="button"
                      onClick={() => setTeacherTrialMode('student')}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                        teacherTrialMode === 'student'
                          ? 'bg-[#11243E] text-white'
                          : 'bg-sky-50 text-[#11243E] border border-sky-200'
                      }`}
                    >
                      Öğrenci Bazlı Analiz
                    </button>
                    {teacherTrialMode === 'student' && (
                      <select
                        value={selectedStudentUsername}
                        onChange={(e) => setSelectedStudentUsername(e.target.value)}
                        className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-1.5 text-xs font-bold"
                      >
                        {visibleStudents.map((st) => (
                          <option key={st.username} value={st.username}>
                            {st.fullName}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}
              </div>

              {!isTeacher && (
                <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-[#11243E] to-[#1E3A8A] p-5 text-white space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-sky-200">Deneme Geri Sayım</span>
                    <span className="text-2xl font-extrabold tracking-wider">{formattedCountdown}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      max="300"
                      value={countdownMinutes}
                      onChange={(e) => {
                        const m = Math.max(1, Number(e.target.value) || 1);
                        setCountdownMinutes(m);
                        setSecondsLeft(m * 60);
                      }}
                      className="w-20 rounded-xl bg-white/15 border border-white/25 px-2.5 py-1 text-xs font-bold text-white"
                    />
                    <span className="text-xs text-sky-100">dk</span>
                    <button
                      type="button"
                      onClick={() => setTimerRunning((r) => !r)}
                      className="px-3 py-1 rounded-xl bg-sky-400 text-[#11243E] text-xs font-extrabold cursor-pointer"
                    >
                      {timerRunning ? 'Duraklat' : 'Başlat'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setSecondsLeft(countdownMinutes * 60);
                      }}
                      className="px-3 py-1 rounded-xl bg-white/15 text-xs font-bold cursor-pointer"
                    >
                      Sıfırla
                    </button>
                  </div>
                </div>
              )}
            </div>

            {trialMessage && (
              <div className="rounded-2xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs sm:text-sm font-semibold text-[#1E40AF]">
                {trialMessage}
              </div>
            )}

            {!isTeacher && (
              <form
                onSubmit={handleTrialSubmit}
                className="rounded-3xl bg-white border border-sky-200/80 p-6 shadow-2xs space-y-4"
              >
                <h2 className="text-lg font-extrabold text-[#11243E]">
                  {trialForm.id ? 'Deneme Sonucunu Güncelle' : 'Deneme Sonucu Gir'}
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#11243E] mb-1">Deneme Adı *</label>
                    <input
                      type="text"
                      value={trialForm.title}
                      onChange={(e) => setTrialForm({ ...trialForm, title: e.target.value })}
                      placeholder="Örn: KPSS Lisans Genel Deneme #1"
                      className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#11243E] mb-1">Deneme Türü</label>
                    <select
                      value={trialForm.scope}
                      onChange={(e) => setTrialForm({ ...trialForm, scope: e.target.value })}
                      className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                    >
                      <option value="branch">Branş Denemesi</option>
                      <option value="general">Genel Deneme</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#11243E] mb-1">
                      Süre (Dakika) &amp; Tarih
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min="1"
                        value={trialForm.durationMinutes}
                        onChange={(e) =>
                          setTrialForm({
                            ...trialForm,
                            durationMinutes: Number(e.target.value) || 0,
                          })
                        }
                        className="w-24 rounded-2xl bg-sky-50/40 border border-sky-200 px-3 py-2 text-sm"
                      />
                      <input
                        type="date"
                        value={trialForm.date}
                        onChange={(e) => setTrialForm({ ...trialForm, date: e.target.value })}
                        className="flex-1 rounded-2xl bg-sky-50/40 border border-sky-200 px-2.5 py-2 text-xs"
                      />
                    </div>
                  </div>
                </div>

                {trialForm.scope === 'branch' ? (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-end bg-sky-50/40 border border-sky-100 rounded-2xl p-4">
                    <div>
                      <label className="block text-xs font-bold text-[#11243E] mb-1">Ders</label>
                      <select
                        value={trialForm.course}
                        onChange={(e) => {
                          const nextCourse = e.target.value;
                          const maxForCourse = getCourseQuestionLimit(targetExam, nextCourse, 30);
                          setTrialForm({
                            ...trialForm,
                            course: nextCourse,
                            totalQuestions: maxForCourse,
                            correct: 0,
                            wrong: 0,
                          });
                        }}
                        className="w-full rounded-xl bg-white border border-sky-200 px-3 py-2 text-xs sm:text-sm"
                      >
                        {coursesForExam.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#11243E] mb-1">
                        Soru (Max {branchMaxQuestions})
                      </label>
                      <input
                        type="number"
                        min="1"
                        max={branchMaxQuestions}
                        value={trialForm.totalQuestions}
                        onChange={(e) =>
                          setTrialForm({
                            ...trialForm,
                            totalQuestions: Math.min(
                              branchMaxQuestions,
                              Math.max(0, Number(e.target.value) || 0)
                            ),
                          })
                        }
                        className="w-full rounded-xl bg-white border border-sky-200 px-3 py-2 text-xs sm:text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#11243E] mb-1">Doğru</label>
                      <input
                        type="number"
                        min="0"
                        value={trialForm.correct}
                        onChange={(e) => setTrialForm({ ...trialForm, correct: e.target.value })}
                        className="w-full rounded-xl bg-white border border-sky-200 px-3 py-2 text-xs sm:text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#11243E] mb-1">Yanlış</label>
                      <input
                        type="number"
                        min="0"
                        value={trialForm.wrong}
                        onChange={(e) => setTrialForm({ ...trialForm, wrong: e.target.value })}
                        className="w-full rounded-xl bg-white border border-sky-200 px-3 py-2 text-xs sm:text-sm"
                      />
                    </div>

                    <div className="col-span-2 sm:col-span-1 rounded-xl bg-white border border-sky-200 px-3 py-2 text-xs">
                      <span className="text-slate-500 block">Boş: {branchPreviewMetrics.blank}</span>
                      <strong className="text-[#2563EB] text-sm">
                        Net: {branchPreviewMetrics.net}
                      </strong>
                    </div>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-sky-200">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead className="bg-sky-50 text-[#11243E]">
                        <tr>
                          <th className="py-2.5 px-3 font-bold">Ders</th>
                          <th className="py-2.5 px-3 font-bold">Soru (Kısıt)</th>
                          <th className="py-2.5 px-3 font-bold">Doğru</th>
                          <th className="py-2.5 px-3 font-bold">Yanlış</th>
                          <th className="py-2.5 px-3 font-bold">Boş (Oto)</th>
                          <th className="py-2.5 px-3 font-bold">Net</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sky-100">
                        {(trialForm.subjects || []).map((row, idx) => {
                          const maxQ = getCourseQuestionLimit(targetExam, row.course, 100);
                          const m = calculateTrialMetrics(row);
                          return (
                            <tr key={row.course}>
                              <td className="py-2 px-3 font-bold text-[#11243E]">{row.course}</td>
                              <td className="py-2 px-3">
                                <input
                                  type="number"
                                  min="0"
                                  max={maxQ}
                                  value={row.totalQuestions}
                                  onChange={(e) =>
                                    handleGeneralSubjectChange(idx, 'totalQuestions', e.target.value)
                                  }
                                  className="w-20 rounded-lg border border-sky-200 px-2 py-1"
                                />
                                <span className="ml-1.5 text-[11px] text-slate-500">
                                  / {maxQ}
                                </span>
                              </td>
                              <td className="py-2 px-3">
                                <input
                                  type="number"
                                  min="0"
                                  max={row.totalQuestions}
                                  value={row.correct}
                                  onChange={(e) =>
                                    handleGeneralSubjectChange(idx, 'correct', e.target.value)
                                  }
                                  className="w-20 rounded-lg border border-sky-200 px-2 py-1"
                                />
                              </td>
                              <td className="py-2 px-3">
                                <input
                                  type="number"
                                  min="0"
                                  max={row.totalQuestions}
                                  value={row.wrong}
                                  onChange={(e) =>
                                    handleGeneralSubjectChange(idx, 'wrong', e.target.value)
                                  }
                                  className="w-20 rounded-lg border border-sky-200 px-2 py-1"
                                />
                              </td>
                              <td className="py-2 px-3 text-slate-600">{m.blank}</td>
                              <td className="py-2 px-3 font-extrabold text-[#2563EB]">{m.net}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="bg-sky-50/70 font-extrabold text-[#11243E]">
                        <tr>
                          <td className="py-2.5 px-3">Toplam</td>
                          <td className="py-2.5 px-3">{generalTotals.totalQuestions}</td>
                          <td className="py-2.5 px-3">{generalTotals.correct}</td>
                          <td className="py-2.5 px-3">{generalTotals.wrong}</td>
                          <td className="py-2.5 px-3">{generalTotals.blank}</td>
                          <td className="py-2.5 px-3 text-[#2563EB]">{generalTotals.net}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-7">
                    <input
                      type="text"
                      value={trialFormNote}
                      onChange={(e) => setTrialFormNote(e.target.value)}
                      placeholder="İsteğe bağlı deneme çalışma notu..."
                      className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-xs sm:text-sm"
                    />
                  </div>
                  <div className="md:col-span-3 flex items-center gap-2">
                    <input
                      id="share-teacher-check"
                      type="checkbox"
                      checked={Boolean(trialForm.sharedWithTeacher)}
                      onChange={(e) =>
                        setTrialForm({ ...trialForm, sharedWithTeacher: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#2563EB] cursor-pointer"
                    />
                    <label htmlFor="share-teacher-check" className="text-xs font-bold text-[#11243E]">
                      Öğretmen erişimine aç
                    </label>
                  </div>
                  <div className="md:col-span-2 flex justify-end">
                    <button
                      type="submit"
                      className="w-full px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold cursor-pointer"
                    >
                      Kaydet
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="rounded-3xl bg-white border border-sky-200/80 p-6 space-y-4">
              <h2 className="text-lg font-extrabold text-[#11243E]">Zamanla Net İlerleme Grafiği</h2>

              {chartTrials.length === 0 ? (
                <p className="text-xs text-slate-400">Grafik için sonuçlandırılmış deneme bulunmuyor.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4 items-end h-44 pt-6 border-b border-sky-100 pb-3">
                  {chartTrials.map((tr) => {
                    const pct = Math.min(
                      100,
                      Math.max(8, Math.round(((Number(tr.net) || 0) / maxChartNet) * 100))
                    );
                    return (
                      <div key={tr.id} className="flex flex-col items-center gap-1.5 h-full justify-end">
                        <span className="text-[11px] font-extrabold text-[#2563EB]">{tr.net}</span>
                        <div
                          className="w-full max-w-10 rounded-t-xl bg-gradient-to-t from-[#2563EB] to-sky-400 transition-all"
                          style={{ height: `${pct}%` }}
                        />
                        <span className="text-[10px] font-semibold text-slate-600 truncate max-w-full">
                          {tr.title}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-3">
                {visibleTrials.length === 0 ? (
                  <div className="rounded-2xl bg-white border border-sky-100 p-6 text-sm text-slate-500">
                    Deneme kaydı bulunmuyor.
                  </div>
                ) : (
                  visibleTrials.map((tr) => (
                    <article
                      key={tr.id}
                      className="rounded-2xl bg-white border border-sky-200/80 p-5 shadow-2xs space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-extrabold text-[#11243E]">{tr.title}</h3>
                            <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-[11px] font-bold text-[#1E40AF]">
                              {tr.scope === 'general' ? 'Genel Deneme' : `Branş · ${tr.course}`}
                            </span>
                            {tr.isDraft && (
                              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-[11px] font-bold text-amber-800">
                                Sonuç Bekleniyor
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            Tarih: {tr.date || '-'} · Süre: {tr.durationMinutes || 0} dk · Öğrenci:{' '}
                            {tr.username}
                          </p>
                        </div>

                        <div className="text-right">
                          <span className="text-lg font-extrabold text-[#2563EB]">{tr.net} Net</span>
                          <p className="text-[11px] text-slate-500">
                            {tr.correct}D · {tr.wrong}Y · {tr.blank}B
                          </p>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setTrialNoteDrawerId(trialNoteDrawerId === tr.id ? null : tr.id);
                              setTrialQuickNote('');
                            }}
                            title="Denemeye not ekle"
                            className="w-7 h-7 rounded-full bg-sky-100 hover:bg-sky-200 text-[#1E40AF] font-extrabold text-sm flex items-center justify-center cursor-pointer"
                          >
                            +
                          </button>

                          {!isTeacher && (
                            <button
                              type="button"
                              onClick={() => handleToggleShareTrial(tr)}
                              className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[11px] font-bold text-[#11243E] cursor-pointer"
                            >
                              {tr.sharedWithTeacher ? 'Öğretmen Erişimini Kapat' : 'Öğretmene Aç'}
                            </button>
                          )}
                        </div>

                        {!isTeacher && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleEditTrial(tr)}
                              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-bold cursor-pointer"
                            >
                              Güncelle
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTrial(tr.id)}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold cursor-pointer"
                            >
                              Sil
                            </button>
                          </div>
                        )}
                      </div>

                      {trialNoteDrawerId === tr.id && (
                        <form
                          onSubmit={(e) => handleSaveQuickTrialNote(e, tr)}
                          className="flex gap-2 pt-2"
                        >
                          <input
                            type="text"
                            value={trialQuickNote}
                            onChange={(e) => setTrialQuickNote(e.target.value)}
                            placeholder="Örn: Bu konuda yanlış yaptım, şu konuya çalışmalıyım..."
                            className="flex-1 rounded-xl bg-sky-50 border border-sky-200 px-3 py-1.5 text-xs"
                          />
                          <button
                            type="submit"
                            className="px-3.5 py-1.5 rounded-xl bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
                          >
                            Notlara Ekle
                          </button>
                        </form>
                      )}
                    </article>
                  ))
                )}
              </div>

              <aside className="lg:col-span-4 rounded-3xl bg-white border border-sky-200/80 p-6 shadow-2xs space-y-4">
                <h2 className="text-lg font-extrabold text-[#11243E]">
                  Notlarım ({userTrialNotes.length})
                </h2>

                {userTrialNotes.length === 0 ? (
                  <p className="text-xs text-slate-400">Henüz deneme notu eklenmemiş.</p>
                ) : (
                  <div className="space-y-2.5">
                    {userTrialNotes.map((n) => (
                      <div
                        key={n.id}
                        className="rounded-2xl bg-sky-50/50 border border-sky-100 p-3.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-[11px] font-bold text-[#2563EB]">
                          <span>{n.trialTitle || n.course}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteTrialNote(n.id)}
                            className="text-rose-600 hover:underline cursor-pointer"
                          >
                            Sil
                          </button>
                        </div>
                        <p className="text-xs sm:text-sm text-black leading-relaxed">{n.text}</p>
                      </div>
                    ))}
                  </div>
                )}
              </aside>
            </div>
          </section>
        )}

        {/* ÖDEVLER */}
        {activeTab === 'assignments' && (
          <section className="space-y-6">
            <div className="rounded-2xl bg-white border border-sky-200/80 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={assignmentSearch}
                onChange={(e) => setAssignmentSearch(e.target.value)}
                placeholder="Ödev veya not ara..."
                className="rounded-xl bg-sky-50/40 border border-sky-200 px-3 py-2 text-xs sm:text-sm"
              />

              <select
                value={assignmentTypeFilter}
                onChange={(e) => setAssignmentTypeFilter(e.target.value)}
                className="rounded-xl bg-sky-50/40 border border-sky-200 px-3 py-2 text-xs sm:text-sm"
              >
                <option value="all">Tüm Ödev Türleri</option>
                <option value="topic">Konu Ödevi</option>
                <option value="trial">Deneme Ödevi</option>
              </select>

              {isTeacher && (
                <select
                  value={assignmentStudentFilter}
                  onChange={(e) => setAssignmentStudentFilter(e.target.value)}
                  className="rounded-xl bg-sky-50/40 border border-sky-200 px-3 py-2 text-xs sm:text-sm"
                >
                  <option value="all">Tüm Öğrenciler</option>
                  {visibleStudents.map((st) => (
                    <option key={st.username} value={st.username}>
                      {st.fullName}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="rounded-3xl bg-white border border-sky-200/80 p-6">
              <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                Sınıf &amp; Ödev Takibi
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#11243E] mt-0.5">
                {isTeacher ? 'Ödev Verme ve Öğrenci Ödev Takibi' : 'Ödevlerim'}
              </h1>
            </div>

            {assignmentFeedback && (
              <div className="rounded-2xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs sm:text-sm font-semibold text-[#1E40AF]">
                {assignmentFeedback}
              </div>
            )}

            {isTeacher && (
              <form
                onSubmit={handleAssignmentSubmit}
                className="rounded-3xl bg-white border border-sky-200/80 p-6 shadow-2xs space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-extrabold text-[#11243E]">
                    {editingAssignmentId ? 'Ödevi Güncelle' : 'Yeni Ödev Ver'}
                  </h2>
                  {editingAssignmentId && (
                    <button
                      type="button"
                      onClick={() => setEditingAssignmentId(null)}
                      className="text-xs font-bold text-slate-500 cursor-pointer"
                    >
                      İptal
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#11243E] mb-1">Ödev Türü</label>
                    <select
                      value={assignmentForm.type}
                      onChange={(e) =>
                        setAssignmentForm({
                          ...assignmentForm,
                          type: e.target.value,
                        })
                      }
                      className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                    >
                      <option value="topic">Konu Ödevi (Haftalık Programa Düşer)</option>
                      <option value="trial">Deneme Ödevi (Deneme + Programa Düşer)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#11243E] mb-1">Ders</label>
                    <select
                      value={assignmentForm.course}
                      onChange={(e) =>
                        setAssignmentForm({
                          ...assignmentForm,
                          course: e.target.value,
                          subtopicId: '',
                        })
                      }
                      className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                    >
                      {(COURSES_BY_EXAM['KPSS Lisans'] || ['Matematik']).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#11243E] mb-1">
                      Hedef Öğrenci
                    </label>
                    <select
                      value={
                        assignmentForm.targetUsernames.length > 1
                          ? 'all_students'
                          : assignmentForm.targetUsernames[0] || 'rumeysa_b'
                      }
                      onChange={(e) => {
                        const v = e.target.value;
                        setAssignmentForm({
                          ...assignmentForm,
                          targetUsernames:
                            v === 'all_students'
                              ? visibleStudents.map((s) => s.username)
                              : [v],
                        });
                      }}
                      className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                    >
                      <option value="all_students">Tüm Sınıf</option>
                      {visibleStudents.map((st) => (
                        <option key={st.username} value={st.username}>
                          {st.fullName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#11243E] mb-1">
                      Son Teslim Tarihi
                    </label>
                    <input
                      type="date"
                      value={assignmentForm.dueDate}
                      onChange={(e) =>
                        setAssignmentForm({ ...assignmentForm, dueDate: e.target.value })
                      }
                      className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                    />
                  </div>

                  {assignmentForm.type === 'topic' ? (
                    <>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-[#11243E] mb-1">
                          Alt Konu Seç
                        </label>
                        <select
                          value={assignmentForm.subtopicId}
                          onChange={(e) =>
                            setAssignmentForm({ ...assignmentForm, subtopicId: e.target.value })
                          }
                          className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                        >
                          <option value="">Alt konu seçin veya başlık yazın</option>
                          {assignmentSubtopics.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.topicTitle} → {st.title}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-[#11243E] mb-1">
                          Ödev Başlığı
                        </label>
                        <input
                          type="text"
                          value={assignmentForm.title}
                          onChange={(e) =>
                            setAssignmentForm({ ...assignmentForm, title: e.target.value })
                          }
                          className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-[#11243E] mb-1">
                          Deneme Ödevi Adı *
                        </label>
                        <input
                          type="text"
                          value={assignmentForm.trialName}
                          onChange={(e) =>
                            setAssignmentForm({ ...assignmentForm, trialName: e.target.value })
                          }
                          className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-[#11243E] mb-1">
                          Deneme Türü
                        </label>
                        <select
                          value={assignmentForm.trialScope}
                          onChange={(e) =>
                            setAssignmentForm({ ...assignmentForm, trialScope: e.target.value })
                          }
                          className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                        >
                          <option value="branch">Branş Denemesi</option>
                          <option value="general">Genel Deneme</option>
                        </select>
                      </div>
                    </>
                  )}

                  <div className="sm:col-span-2 lg:col-span-4">
                    <label className="block text-xs font-bold text-[#11243E] mb-1">
                      Ödev Notu
                    </label>
                    <input
                      type="text"
                      value={assignmentForm.note}
                      onChange={(e) =>
                        setAssignmentForm({ ...assignmentForm, note: e.target.value })
                      }
                      className="w-full rounded-2xl bg-sky-50/40 border border-sky-200 px-3.5 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    {editingAssignmentId ? 'Ödevi Güncelle' : '+ Ödevi Gönder'}
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleAssignments.length === 0 ? (
                <div className="md:col-span-2 rounded-2xl bg-white border border-sky-100 p-6 text-sm text-slate-500">
                  Henüz ödev kaydı bulunmuyor.
                </div>
              ) : (
                visibleAssignments.map((asg) => (
                  <article
                    key={asg.id}
                    className="rounded-2xl bg-white border border-sky-200/80 p-5 shadow-2xs space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-[11px] font-bold text-[#1E40AF]">
                        {asg.type === 'trial' ? 'Deneme Ödevi' : 'Konu Ödevi'} · {asg.course}
                      </span>
                      <span className="text-xs text-slate-500">
                        {asg.dueDate ? `Teslim: ${asg.dueDate}` : 'Haftalık'}
                      </span>
                    </div>

                    <h3 className="text-base font-extrabold text-[#11243E]">
                      {asg.trialName || asg.subtopicTitle || asg.title}
                    </h3>

                    {asg.note && <p className="text-xs sm:text-sm text-slate-600">{asg.note}</p>}

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(asg.targetUsernames || []).map((uname) => {
                        const isDone = Boolean(asg.completions?.[uname]?.completed);
                        return (
                          <span
                            key={uname}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              isDone
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {uname}: {isDone ? 'Tamamlandı' : 'Bekliyor'}
                          </span>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <span>Öğretmen: {asg.teacherName || 'Mehmet Yılmaz'}</span>
                      {isTeacher && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEditAssignmentClick(asg)}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-[#11243E] cursor-pointer"
                          >
                            Güncelle
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAssignmentClick(asg.id)}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold cursor-pointer"
                          >
                            Sil
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}