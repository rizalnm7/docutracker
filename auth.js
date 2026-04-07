const Auth = (() => {

  async function login(email, password) {
    const { data, error } = await db.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  }

  async function logout() {
    await db.auth.signOut();
    window.location.href = 'index.html';
  }

  async function getSession() {
    const { data } = await db.auth.getSession();
    return data.session;
  }

  async function getUser() {
    const { data } = await db.auth.getUser();
    return data.user;
  }

  async function getUserProfile() {
    const user = await getUser();
    if (!user) return null;
    const { data } = await db
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single();
    return data;
  }

  async function requireAuth() {
    const session = await getSession();
    if (!session) {
      window.location.href = 'index.html';
      return null;
    }
    return session;
  }

  async function redirectIfLoggedIn() {
    const session = await getSession();
    if (session) window.location.href = 'documents.html';
  }

  return { login, logout, getSession, getUser, getUserProfile, requireAuth, redirectIfLoggedIn };
})();
