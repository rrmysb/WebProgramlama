import {
  calculateTrialMetrics,
  createEmptyAssignment,
  createEmptyClassroom,
  createEmptyScheduleItem,
  createEmptyTrial,
  createEmptyTrialNote,
  generateInitialsFourDigitId,
  generateUniqueFourDigitNumber,
  validateRegistrationInput,
} from '../Interfaces/models';

const STORAGE_KEYS = {
  users: 'sw_data_users_v1',
  classrooms: 'sw_data_classrooms_v1',
  curriculum: 'sw_data_curriculum_v1',
  schedule: 'sw_data_schedule_v1',
  trials: 'sw_data_trials_v1',
  assignments: 'sw_data_assignments_v1',
  session: 'studywith_current_user_v1',
};

const API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '');
const HAS_REMOTE_DB = Boolean(API_BASE);

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Depolama kotası veya kısıtlamalarında sessizce geç
  }
}

async function fetchExternalJson(url, fallback) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return fallback;
    return await res.json();
  } catch {
    return fallback;
  }
}

async function tryApi(path, options = {}) {
  if (!HAS_REMOTE_DB) {
    throw new Error('NO_REMOTE_DB');
  }
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) {
    const err = new Error(data.message || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function initializeStudyStore(forceReload = false) {
  if (HAS_REMOTE_DB) {
    try {
      const remote = await tryApi('/api/bootstrap');
      if (remote.data) {
        const d = remote.data;
        if (Array.isArray(d.users)) writeJson(STORAGE_KEYS.users, d.users);
        if (Array.isArray(d.classrooms)) writeJson(STORAGE_KEYS.classrooms, d.classrooms);
        if (d.curriculum) writeJson(STORAGE_KEYS.curriculum, d.curriculum);
        if (Array.isArray(d.schedule)) writeJson(STORAGE_KEYS.schedule, d.schedule);
        if (Array.isArray(d.trials) || Array.isArray(d.trialNotes)) {
          writeJson(STORAGE_KEYS.trials, {
            trials: Array.isArray(d.trials) ? d.trials : [],
            notes: Array.isArray(d.trialNotes) ? d.trialNotes : [],
          });
        }
        if (Array.isArray(d.assignments)) writeJson(STORAGE_KEYS.assignments, d.assignments);
        return getAllStoreData();
      }
    } catch {
      // Uzak API erişilemezse yerel veriye düş
    }
  }

  const hasUsers = Boolean(localStorage.getItem(STORAGE_KEYS.users));
  const hasCurriculum = Boolean(localStorage.getItem(STORAGE_KEYS.curriculum));

  if (!forceReload && hasUsers && hasCurriculum) {
    return getAllStoreData();
  }

  const [usersDoc, currDoc, schedDoc, trialsDoc, assignDoc] = await Promise.all([
    fetchExternalJson('/data/users.json', { users: [], classrooms: [] }),
    fetchExternalJson('/data/curriculum.json', { exams: {}, studentProgress: {} }),
    fetchExternalJson('/data/schedule.json', { items: [] }),
    fetchExternalJson('/data/trials.json', { trials: [], notes: [] }),
    fetchExternalJson('/data/assignments.json', { assignments: [] }),
  ]);

  writeJson(STORAGE_KEYS.users, Array.isArray(usersDoc.users) ? usersDoc.users : []);
  writeJson(
    STORAGE_KEYS.classrooms,
    Array.isArray(usersDoc.classrooms)
      ? usersDoc.classrooms.map((c) => ({ ...c, pendingRequests: c.pendingRequests || [] }))
      : []
  );
  writeJson(STORAGE_KEYS.curriculum, {
    exams: currDoc.exams || {},
    studentProgress: currDoc.studentProgress || {},
  });
  writeJson(STORAGE_KEYS.schedule, Array.isArray(schedDoc.items) ? schedDoc.items : []);
  writeJson(STORAGE_KEYS.trials, {
    trials: Array.isArray(trialsDoc.trials) ? trialsDoc.trials : [],
    notes: Array.isArray(trialsDoc.notes) ? trialsDoc.notes : [],
  });
  writeJson(
    STORAGE_KEYS.assignments,
    Array.isArray(assignDoc.assignments) ? assignDoc.assignments : []
  );

  return getAllStoreData();
}

export function getAllStoreData() {
  const trialsState = readJson(STORAGE_KEYS.trials, { trials: [], notes: [] });
  return {
    users: readJson(STORAGE_KEYS.users, []),
    classrooms: readJson(STORAGE_KEYS.classrooms, []),
    curriculum: readJson(STORAGE_KEYS.curriculum, { exams: {}, studentProgress: {} }),
    schedule: readJson(STORAGE_KEYS.schedule, []),
    trials: Array.isArray(trialsState.trials) ? trialsState.trials : [],
    trialNotes: Array.isArray(trialsState.notes) ? trialsState.notes : [],
    assignments: readJson(STORAGE_KEYS.assignments, []),
  };
}

// --- Kullanıcı & Oturum ---
export async function loginAccount({ identifier, password }) {
  const cleanId = String(identifier || '').trim().toLowerCase();
  const cleanPass = String(password || '');

  try {
    const apiRes = await tryApi('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        identifier: cleanId,
        username: cleanId,
        email: cleanId,
        password: cleanPass,
      }),
    });
    if (apiRes.data) {
      writeJson(STORAGE_KEYS.session, apiRes.data);
      return { ok: true, user: apiRes.data };
    }
  } catch {
    // Yerel depoya düş
  }

  const users = readJson(STORAGE_KEYS.users, []);
  const found = users.find(
    (u) =>
      (String(u.username || '').toLowerCase() === cleanId ||
        String(u.email || '').toLowerCase() === cleanId) &&
      String(u.password || '') === cleanPass
  );

  if (!found) {
    return { ok: false, message: 'Kullanıcı adı/e-posta veya şifre hatalı.' };
  }

  writeJson(STORAGE_KEYS.session, found);
  return { ok: true, user: found };
}

export async function registerAccount(newUser) {
  const check = validateRegistrationInput(newUser);
  if (!check.valid) {
    return { ok: false, message: check.message };
  }

  const username = String(newUser.username || '').trim();
  const email = String(newUser.email || '').trim();
  const fullName = String(newUser.fullName || '').trim();

  const users = readJson(STORAGE_KEYS.users, []);
  const duplicate = users.find(
    (u) =>
      String(u.username || '').toLowerCase() === username.toLowerCase() ||
      String(u.email || '').toLowerCase() === email.toLowerCase()
  );
  if (duplicate) {
    return { ok: false, message: 'Bu kullanıcı adı veya e-posta adresi zaten kayıtlı.' };
  }

  const existingIds = new Set(users.map((u) => String(u.id || '')));
  const uniqueId = generateInitialsFourDigitId(fullName, existingIds);

  const created = {
    ...newUser,
    id: uniqueId,
    fullName,
    username,
    email,
    classroomIds: Array.isArray(newUser.classroomIds) ? newUser.classroomIds : [],
    createdAt: new Date().toISOString(),
  };

  try {
    const apiRes = await tryApi('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(created),
    });
    const finalUser = apiRes.data || created;
    writeJson(STORAGE_KEYS.users, [...users, finalUser]);
    writeJson(STORAGE_KEYS.session, finalUser);
    return { ok: true, user: finalUser };
  } catch {
    writeJson(STORAGE_KEYS.users, [...users, created]);
    writeJson(STORAGE_KEYS.session, created);
    return { ok: true, user: created };
  }
}

export function getActiveSession() {
  return readJson(STORAGE_KEYS.session, null);
}

export function clearActiveSession() {
  localStorage.removeItem(STORAGE_KEYS.session);
}

// --- Sınıflar & Katılım İstekleri (4 Haneli ID ve Sınıf Kodu, Çoklu Sınıf) ---
export function createClassroomByTeacher({ name, teacherUser }) {
  const cleanName = String(name || '').trim();
  if (!cleanName) {
    return { ok: false, message: 'Lütfen sınıf adını girin.' };
  }

  const classrooms = readJson(STORAGE_KEYS.classrooms, []);
  const users = readJson(STORAGE_KEYS.users, []);

  const usedIds = new Set(classrooms.map((c) => String(c.id || '')));
  const usedCodes = new Set(classrooms.map((c) => String(c.classCode || '')));

  const newClassroom = createEmptyClassroom({
    id: generateUniqueFourDigitNumber(usedIds),
    name: cleanName,
    classCode: generateUniqueFourDigitNumber(usedCodes),
    teacherUsername: teacherUser.username,
    teacherName: teacherUser.fullName || teacherUser.username,
    studentUsernames: [],
    pendingRequests: [],
  });

  const nextClassrooms = [...classrooms, newClassroom];
  const nextUsers = users.map((u) =>
    u.username === teacherUser.username
      ? {
          ...u,
          classroomIds: Array.from(new Set([...(u.classroomIds || []), newClassroom.id])),
        }
      : u
  );

  writeJson(STORAGE_KEYS.classrooms, nextClassrooms);
  writeJson(STORAGE_KEYS.users, nextUsers);
  tryApi('/api/classrooms', { method: 'POST', body: JSON.stringify(newClassroom) }).catch(() => {});

  return { ok: true, classroom: newClassroom, classrooms: nextClassrooms };
}

export function requestJoinClassroomByCode({ classCode, studentUser }) {
  const cleanCode = String(classCode || '').trim();
  if (!cleanCode) {
    return { ok: false, message: 'Lütfen 4 haneli sınıf kodunu girin.' };
  }

  const classrooms = readJson(STORAGE_KEYS.classrooms, []);
  const targetIdx = classrooms.findIndex((c) => String(c.classCode || '').trim() === cleanCode);
  if (targetIdx === -1) {
    return { ok: false, message: 'Bu sınıf koduna ait bir sınıf bulunamadı.' };
  }

  const cls = classrooms[targetIdx];
  if ((cls.studentUsernames || []).includes(studentUser.username)) {
    return { ok: false, message: 'Zaten bu sınıfa kayıtlısınız.' };
  }

  const pending = Array.isArray(cls.pendingRequests) ? cls.pendingRequests : [];
  if (pending.some((r) => r.studentUsername === studentUser.username)) {
    return { ok: false, message: 'Bu sınıf için bekleyen katılım isteğiniz zaten bulunuyor.' };
  }

  const updatedCls = {
    ...cls,
    pendingRequests: [
      ...pending,
      {
        id: generateUniqueFourDigitNumber(new Set(pending.map((p) => String(p.id)))),
        studentUsername: studentUser.username,
        studentFullName: studentUser.fullName || studentUser.username,
        studentExam: studentUser.exam || 'KPSS Lisans',
        createdAt: new Date().toISOString().slice(0, 10),
      },
    ],
  };

  const nextClassrooms = classrooms.map((c, idx) => (idx === targetIdx ? updatedCls : c));
  writeJson(STORAGE_KEYS.classrooms, nextClassrooms);

  return {
    ok: true,
    message: `"${cls.name}" sınıfı için katılım isteğiniz öğretmene iletildi.`,
    classrooms: nextClassrooms,
  };
}

export function respondToJoinRequest({ classroomId, requestId, approve }) {
  const classrooms = readJson(STORAGE_KEYS.classrooms, []);
  const users = readJson(STORAGE_KEYS.users, []);

  let acceptedStudentUsername = '';
  const nextClassrooms = classrooms.map((cls) => {
    if (String(cls.id) !== String(classroomId)) return cls;
    const reqList = Array.isArray(cls.pendingRequests) ? cls.pendingRequests : [];
    const reqObj = reqList.find((r) => String(r.id) === String(requestId));
    const remaining = reqList.filter((r) => String(r.id) !== String(requestId));

    let students = Array.isArray(cls.studentUsernames) ? [...cls.studentUsernames] : [];
    if (approve && reqObj) {
      acceptedStudentUsername = reqObj.studentUsername;
      if (!students.includes(reqObj.studentUsername)) {
        students.push(reqObj.studentUsername);
      }
    }

    return {
      ...cls,
      studentUsernames: students,
      pendingRequests: remaining,
    };
  });

  const nextUsers = acceptedStudentUsername
    ? users.map((u) =>
        u.username === acceptedStudentUsername
          ? {
              ...u,
              classroomIds: Array.from(new Set([...(u.classroomIds || []), String(classroomId)])),
            }
          : u
      )
    : users;

  writeJson(STORAGE_KEYS.classrooms, nextClassrooms);
  writeJson(STORAGE_KEYS.users, nextUsers);

  return { classrooms: nextClassrooms, users: nextUsers };
}

// --- Müfredat, Tamamlanma ve Konu Notları ---
export function getStudentProgress(username) {
  const curr = readJson(STORAGE_KEYS.curriculum, { exams: {}, studentProgress: {} });
  const bucket = curr.studentProgress?.[username] || {};
  return {
    completedSubtopics: Array.isArray(bucket.completedSubtopics) ? bucket.completedSubtopics : [],
    subtopicNotes:
      bucket.subtopicNotes && typeof bucket.subtopicNotes === 'object' ? bucket.subtopicNotes : {},
  };
}

function syncTopicHomeworkCompletions(username, completedSet) {
  const assignments = readJson(STORAGE_KEYS.assignments, []);
  let changed = false;
  const nextAssignments = assignments.map((asg) => {
    if (asg.type !== 'topic' || !asg.subtopicId) return asg;
    if (!(asg.targetUsernames || []).includes(username)) return asg;
    const isSubDone = completedSet.has(asg.subtopicId);
    const currentComp = Boolean(asg.completions?.[username]?.completed);
    if (isSubDone !== currentComp) {
      changed = true;
      return {
        ...asg,
        completions: {
          ...(asg.completions || {}),
          [username]: {
            completed: isSubDone,
            completedAt: isSubDone ? new Date().toISOString().slice(0, 10) : '',
          },
        },
      };
    }
    return asg;
  });

  if (changed) {
    writeJson(STORAGE_KEYS.assignments, nextAssignments);
  }
}

export function toggleSubtopicCompleted(username, subtopicId) {
  const curr = readJson(STORAGE_KEYS.curriculum, { exams: {}, studentProgress: {} });
  const progressMap = { ...(curr.studentProgress || {}) };
  const bucket = progressMap[username] || { completedSubtopics: [], subtopicNotes: {} };
  const set = new Set(bucket.completedSubtopics || []);

  if (set.has(subtopicId)) {
    set.delete(subtopicId);
  } else {
    set.add(subtopicId);
  }

  progressMap[username] = {
    ...bucket,
    completedSubtopics: Array.from(set),
  };

  writeJson(STORAGE_KEYS.curriculum, { ...curr, studentProgress: progressMap });
  syncTopicHomeworkCompletions(username, set);

  tryApi(
    `/api/curriculum/students/${encodeURIComponent(username)}/topics/${encodeURIComponent(subtopicId)}/status`,
    {
      method: 'POST',
      body: JSON.stringify({ status: set.has(subtopicId) ? 'completed' : 'in_progress' }),
    }
  ).catch(() => {});

  return getStudentProgress(username);
}

export function addSubtopicNote(username, subtopicId, text) {
  const cleanText = String(text || '').trim();
  if (!cleanText) return getStudentProgress(username);

  const curr = readJson(STORAGE_KEYS.curriculum, { exams: {}, studentProgress: {} });
  const progressMap = { ...(curr.studentProgress || {}) };
  const bucket = progressMap[username] || { completedSubtopics: [], subtopicNotes: {} };
  const notesMap = { ...(bucket.subtopicNotes || {}) };
  const existing = Array.isArray(notesMap[subtopicId]) ? notesMap[subtopicId] : [];

  notesMap[subtopicId] = [
    {
      id: generateUniqueFourDigitNumber(),
      text: cleanText,
      createdAt: new Date().toISOString().slice(0, 10),
    },
    ...existing,
  ];

  progressMap[username] = { ...bucket, subtopicNotes: notesMap };
  writeJson(STORAGE_KEYS.curriculum, { ...curr, studentProgress: progressMap });
  return getStudentProgress(username);
}

// --- Haftalık Program (Öğrenci & Öğretmen Kişisel Program) ---
export function addScheduleEntry(rawItem) {
  const item = createEmptyScheduleItem({
    ...rawItem,
    id: generateUniqueFourDigitNumber(),
    createdAt: new Date().toISOString(),
  });

  let linkedTrialId = item.trialId || '';
  if (item.type === 'trial' && String(item.trialName || '').trim()) {
    const trialsState = readJson(STORAGE_KEYS.trials, { trials: [], notes: [] });
    const draftTrial = createEmptyTrial({
      id: generateUniqueFourDigitNumber(),
      username: item.username,
      title: item.trialName.trim(),
      scope: item.trialScope || 'branch',
      course: item.course || 'Matematik',
      correct: 0,
      wrong: 0,
      blank: item.trialScope === 'general' ? 120 : 30,
      totalQuestions: item.trialScope === 'general' ? 120 : 30,
      net: 0,
      isDraft: true,
      date: new Date().toISOString().slice(0, 10),
    });
    linkedTrialId = draftTrial.id;
    writeJson(STORAGE_KEYS.trials, {
      ...trialsState,
      trials: [draftTrial, ...(trialsState.trials || [])],
    });
  }

  const finalItem = { ...item, trialId: linkedTrialId };
  const list = readJson(STORAGE_KEYS.schedule, []);
  const next = [finalItem, ...list];
  writeJson(STORAGE_KEYS.schedule, next);
  tryApi('/api/tasks', { method: 'POST', body: JSON.stringify(finalItem) }).catch(() => {});
  return next;
}

export function toggleScheduleEntryCompleted(id) {
  const list = readJson(STORAGE_KEYS.schedule, []);
  const target = list.find((it) => it.id === id);
  const nextCompleted = target ? !target.completed : true;
  const next = list.map((it) => (it.id === id ? { ...it, completed: nextCompleted } : it));
  writeJson(STORAGE_KEYS.schedule, next);

  if (target && target.assignmentId && target.username) {
    const assignments = readJson(STORAGE_KEYS.assignments, []);
    const updatedAssignments = assignments.map((a) =>
      a.id === target.assignmentId
        ? {
            ...a,
            completions: {
              ...(a.completions || {}),
              [target.username]: {
                completed: nextCompleted,
                completedAt: nextCompleted ? new Date().toISOString().slice(0, 10) : '',
              },
            },
          }
        : a
    );
    writeJson(STORAGE_KEYS.assignments, updatedAssignments);
  }

  return next;
}

export function updateScheduleEntry(id, updates) {
  const list = readJson(STORAGE_KEYS.schedule, []);
  const next = list.map((it) => (it.id === id ? { ...it, ...updates } : it));
  writeJson(STORAGE_KEYS.schedule, next);
  return next;
}

export function deleteScheduleEntry(id) {
  const list = readJson(STORAGE_KEYS.schedule, []);
  const next = list.filter((it) => it.id !== id);
  writeJson(STORAGE_KEYS.schedule, next);
  return next;
}

// --- Denemeler & Notlar ---
export function saveTrialEntry(rawTrial, noteText = '') {
  const metrics = calculateTrialMetrics({
    totalQuestions: rawTrial.totalQuestions,
    correct: rawTrial.correct,
    wrong: rawTrial.wrong,
  });

  const trialsState = readJson(STORAGE_KEYS.trials, { trials: [], notes: [] });
  const existingTrials = Array.isArray(trialsState.trials) ? trialsState.trials : [];
  const existingNotes = Array.isArray(trialsState.notes) ? trialsState.notes : [];

  const trialRecord = createEmptyTrial({
    ...rawTrial,
    ...metrics,
    id: rawTrial.id || generateUniqueFourDigitNumber(),
    isDraft: false,
  });

  const exists = existingTrials.some((t) => t.id === trialRecord.id);
  const nextTrials = exists
    ? existingTrials.map((t) => (t.id === trialRecord.id ? trialRecord : t))
    : [trialRecord, ...existingTrials];

  let nextNotes = existingNotes;
  if (String(noteText || '').trim()) {
    const noteObj = createEmptyTrialNote({
      id: generateUniqueFourDigitNumber(),
      username: trialRecord.username,
      trialId: trialRecord.id,
      trialTitle: trialRecord.title,
      course: trialRecord.course,
      text: String(noteText).trim(),
    });
    nextNotes = [noteObj, ...existingNotes];
  }

  writeJson(STORAGE_KEYS.trials, { trials: nextTrials, notes: nextNotes });

  // Haftalık programda bu denemeye bağlı kayıt varsa tamamlandı olarak işaretle
  const sched = readJson(STORAGE_KEYS.schedule, []);
  let matchedAssignmentId = trialRecord.assignmentId || '';
  const updatedSched = sched.map((s) => {
    const matchById = s.trialId && s.trialId === trialRecord.id;
    const matchByTitle =
      s.type === 'trial' &&
      s.username === trialRecord.username &&
      String(s.trialName || '').trim().toLowerCase() ===
        String(trialRecord.title || '').trim().toLowerCase();
    if (matchById || matchByTitle) {
      if (s.assignmentId) matchedAssignmentId = s.assignmentId;
      return { ...s, completed: true, trialId: trialRecord.id };
    }
    return s;
  });
  writeJson(STORAGE_KEYS.schedule, updatedSched);

  // Deneme ödevi ise öğretmen tarafında tamamlandı statüsüne düşür
  if (matchedAssignmentId && trialRecord.username) {
    const assignments = readJson(STORAGE_KEYS.assignments, []);
    const nextAssignments = assignments.map((a) =>
      a.id === matchedAssignmentId
        ? {
            ...a,
            completions: {
              ...(a.completions || {}),
              [trialRecord.username]: {
                completed: true,
                completedAt: new Date().toISOString().slice(0, 10),
              },
            },
          }
        : a
    );
    writeJson(STORAGE_KEYS.assignments, nextAssignments);
  }

  return { trials: nextTrials, trialNotes: nextNotes, schedule: updatedSched };
}

export function deleteTrialEntry(trialId) {
  const trialsState = readJson(STORAGE_KEYS.trials, { trials: [], notes: [] });
  const nextTrials = (trialsState.trials || []).filter((t) => t.id !== trialId);
  const nextNotes = (trialsState.notes || []).filter((n) => n.trialId !== trialId);
  writeJson(STORAGE_KEYS.trials, { trials: nextTrials, notes: nextNotes });
  return nextTrials;
}

export function deleteTrialNoteEntry(noteId) {
  const trialsState = readJson(STORAGE_KEYS.trials, { trials: [], notes: [] });
  const nextNotes = (trialsState.notes || []).filter((n) => n.id !== noteId);
  writeJson(STORAGE_KEYS.trials, { ...trialsState, notes: nextNotes });
  return nextNotes;
}

// --- Ödevler (Yalnızca Öğretmen Oluşturur / Günceller / Siler) ---
export function createTeacherAssignment(rawAssignment) {
  const targetUsernames =
    Array.isArray(rawAssignment.targetUsernames) && rawAssignment.targetUsernames.length > 0
      ? rawAssignment.targetUsernames
      : ['rumeysa_b', 'ayse_b'];

  const currData = readJson(STORAGE_KEYS.curriculum, { exams: {}, studentProgress: {} });

  const initialCompletions = {};
  targetUsernames.forEach((uname) => {
    const doneSet = new Set(currData.studentProgress?.[uname]?.completedSubtopics || []);
    const alreadyDone =
      rawAssignment.type === 'topic' && rawAssignment.subtopicId
        ? doneSet.has(rawAssignment.subtopicId)
        : false;
    initialCompletions[uname] = {
      completed: alreadyDone,
      completedAt: alreadyDone ? new Date().toISOString().slice(0, 10) : '',
    };
  });

  const assignment = createEmptyAssignment({
    ...rawAssignment,
    id: generateUniqueFourDigitNumber(),
    targetUsernames,
    completions: initialCompletions,
  });

  const assignmentsList = readJson(STORAGE_KEYS.assignments, []);
  const nextAssignments = [assignment, ...assignmentsList];
  writeJson(STORAGE_KEYS.assignments, nextAssignments);

  const schedList = readJson(STORAGE_KEYS.schedule, []);
  const trialsState = readJson(STORAGE_KEYS.trials, { trials: [], notes: [] });
  const nextTrials = [...(trialsState.trials || [])];

  const addedScheduleItems = targetUsernames.map((uname) => {
    let linkedTrialId = '';
    if (assignment.type === 'trial') {
      const draftId = generateUniqueFourDigitNumber(new Set(nextTrials.map((t) => String(t.id))));
      linkedTrialId = draftId;
      nextTrials.unshift(
        createEmptyTrial({
          id: draftId,
          username: uname,
          title: assignment.trialName || assignment.title,
          scope: assignment.trialScope || 'branch',
          course: assignment.course || 'Matematik',
          fromHomework: true,
          assignmentId: assignment.id,
          isDraft: true,
        })
      );
    }

    const doneSet = new Set(currData.studentProgress?.[uname]?.completedSubtopics || []);
    const isSubDone = Boolean(assignment.subtopicId && doneSet.has(assignment.subtopicId));

    return createEmptyScheduleItem({
      id: generateUniqueFourDigitNumber(new Set(schedList.map((s) => String(s.id)))),
      username: uname,
      day: 'Çarşamba',
      type: 'homework',
      course: assignment.course || 'Matematik',
      subtopicId: assignment.subtopicId || '',
      subtopicTitle: assignment.subtopicTitle || '',
      isTopicCompletedAtPlanTime: isSubDone,
      trialId: linkedTrialId,
      trialName: assignment.type === 'trial' ? assignment.trialName || assignment.title : '',
      assignmentId: assignment.id,
      homeworkNote:
        assignment.type === 'topic'
          ? `Öğretmen Ödevi (${assignment.teacherName || 'Öğretmen'}): "${
              assignment.subtopicTitle || assignment.title
            }" — ${assignment.note || 'Bu konu bu hafta bitsin.'}`
          : `Öğretmen Deneme Ödevi (${assignment.teacherName || 'Öğretmen'}): "${
              assignment.trialName || assignment.title
            }"`,
      completed: isSubDone,
    });
  });

  const nextSchedule = [...addedScheduleItems, ...schedList];
  writeJson(STORAGE_KEYS.schedule, nextSchedule);
  writeJson(STORAGE_KEYS.trials, { ...trialsState, trials: nextTrials });

  return {
    assignments: nextAssignments,
    schedule: nextSchedule,
    trials: nextTrials,
  };
}

export function updateTeacherAssignment(assignmentId, updates) {
  const assignmentsList = readJson(STORAGE_KEYS.assignments, []);
  const nextAssignments = assignmentsList.map((a) =>
    a.id === assignmentId ? { ...a, ...updates } : a
  );
  writeJson(STORAGE_KEYS.assignments, nextAssignments);

  // Haftalık programdaki bağlı ödev notunu da güncelle
  const schedList = readJson(STORAGE_KEYS.schedule, []);
  const nextSched = schedList.map((s) => {
    if (s.assignmentId !== assignmentId) return s;
    return {
      ...s,
      course: updates.course ?? s.course,
      subtopicTitle: updates.subtopicTitle ?? s.subtopicTitle,
      trialName: updates.trialName ?? s.trialName,
      homeworkNote:
        updates.note !== undefined
          ? `Öğretmen Ödevi: "${updates.subtopicTitle || updates.trialName || updates.title || s.subtopicTitle}" — ${updates.note}`
          : s.homeworkNote,
    };
  });
  writeJson(STORAGE_KEYS.schedule, nextSched);

  return { assignments: nextAssignments, schedule: nextSched };
}

export function deleteTeacherAssignment(assignmentId) {
  const assignmentsList = readJson(STORAGE_KEYS.assignments, []);
  const nextAssignments = assignmentsList.filter((a) => a.id !== assignmentId);
  writeJson(STORAGE_KEYS.assignments, nextAssignments);

  const schedList = readJson(STORAGE_KEYS.schedule, []);
  const nextSched = schedList.filter((s) => s.assignmentId !== assignmentId);
  writeJson(STORAGE_KEYS.schedule, nextSched);

  return { assignments: nextAssignments, schedule: nextSched };
}