const USERS_KEY = 'studywith_users_v1';
const SESSION_KEY = 'studywith_session_v1';

export function getRegisteredUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function registerUser(userData) {
  const users = getRegisteredUsers();
  const normalizedUsername = userData.username.trim().toLowerCase();
  const normalizedEmail = userData.email.trim().toLowerCase();

  const exists = users.some(
    (u) =>
      u.username.toLowerCase() === normalizedUsername ||
      u.email.toLowerCase() === normalizedEmail
  );

  if (exists) {
    return { ok: false, message: 'Bu kullanıcı adı veya e-posta adresi zaten kayıtlı.' };
  }

  const newUser = {
    ...userData,
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    username: userData.username.trim(),
    fullName: userData.fullName.trim(),
    email: normalizedEmail,
  };

  const updatedUsers = [...users, newUser];
  localStorage.setItem(USERS_KEY, JSON.stringify(updatedUsers));
  localStorage.setItem(SESSION_KEY, JSON.stringify(newUser));
  return { ok: true, user: newUser };
}

export function loginUser({ identifier, password }) {
  const users = getRegisteredUsers();
  const cleanId = identifier.trim().toLowerCase();

  const matched = users.find(
    (u) =>
      (u.username.toLowerCase() === cleanId || u.email.toLowerCase() === cleanId) &&
      u.password === password
  );

  if (!matched) {
    return {
      ok: false,
      message: 'Kullanıcı adı/e-posta veya şifre hatalı. Kayıtlı değilseniz Kaydol sekmesinden hesap oluşturabilirsiniz.',
    };
  }

  localStorage.setItem(SESSION_KEY, JSON.stringify(matched));
  return { ok: true, user: matched };
}

export function getCurrentSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function logoutSession() {
  localStorage.removeItem(SESSION_KEY);
}