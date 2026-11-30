document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('loginForm');
  const errorMsg = document.getElementById('errorMsg');
  const submitBtn = document.getElementById('submitBtn');
  if (!form || !errorMsg || !submitBtn) return;

  const EMAIL_DOMAIN = 'matplus.ru';

  function explain(e) {
    const m = String((e && e.message) || e);
    if (m === 'Invalid login credentials') return 'Неверный логин или пароль.';
    if (/failed to fetch|networkerror|load failed/i.test(m)) {
      return 'Нет связи с Supabase. Возможно, проект «уснул» (supabase.com → проект → Restore project) или мешает сеть/VPN.';
    }
    if (/email not confirmed/i.test(m)) {
      return 'Почта этого аккаунта не подтверждена (Supabase → Authentication → Providers → Email).';
    }
    if (/rate limit|too many/i.test(m)) return 'Слишком много попыток входа. Подожди несколько минут.';
    return 'Не удалось войти: ' + m;
  }

  function setBusy(busy) {
    submitBtn.disabled = busy;
    submitBtn.textContent = busy ? 'Входим…' : 'Войти';
  }

  function showError(text) {
    errorMsg.textContent = text;
    errorMsg.style.display = text ? 'block' : 'none';
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    showError('');
    setBusy(true);

    const login = document.getElementById('login').value.trim().toLowerCase();
    const password = document.getElementById('password').value;
    const email = login.includes('@') ? login : `${login}@${EMAIL_DOMAIN}`;

    try {
      if (!window.supabase) throw new Error('Библиотека Supabase не загрузилась (проверь интернет).');
      if (!window.MatPlus) throw new Error('Файл auth.js не загрузился.');

      const sb = window.MatPlus.getClient();
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (!data.session) throw new Error('Supabase не создал сессию.');

      localStorage.removeItem('mat_username');

      let dest = 'dashboard.html';
      const { data: profile } = await sb
        .from('profiles')
        .select('role')
        .eq('id', data.session.user.id)
        .maybeSingle();
      if (profile && profile.role === 'admin') dest = 'admin.html';

      const next = new URLSearchParams(location.search).get('next');
      if (next && next.startsWith('/') && !next.startsWith('//')) dest = next;

      location.replace(dest);
    } catch (error) {
      console.error('Mat+ login error:', error);
      showError(explain(error));
      setBusy(false);
    }
  });
});