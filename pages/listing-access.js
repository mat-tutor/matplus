/* Индивидуальные замочки в списках. Неизвестная тема закрывается по умолчанию. */
document.addEventListener('DOMContentLoaded', async () => {
  const body = document.body;
  const sectionSlug = body.dataset.accessKey;
  if (!sectionSlug) return;
  if (!window.MatPlus) {
    document.querySelectorAll('a.topic[href]').forEach((link) => {
      if (link.classList.contains('topic-locked')) return;
      link.classList.add('topic-locked');
      link.insertAdjacentHTML('beforeend', '<span class="topic-lock-label">🔒 Закрыто</span>');
      link.addEventListener('click', (event) => event.preventDefault());
    });
    console.error('MatPlus не загружен: список тем закрыт до проверки доступа.');
    return;
  }

  const lockLink = (link) => {
    if (link.classList.contains('topic-locked')) return;
    link.classList.add('topic-locked');
    link.insertAdjacentHTML('beforeend', '<span class="topic-lock-label">🔒 Закрыто</span>');
    link.addEventListener('click', (event) => {
      event.preventDefault();
      alert('Эта тема пока закрыта преподавателем.');
    });
  };

  try {
    const context = await window.MatPlus.getContext();
    if (!context.session || context.profile?.role === 'admin') return;

    const sb = window.MatPlus.getClient();
    const [{ data: topics, error: topicsError }, { data: access, error: accessError }] = await Promise.all([
      sb.from('topics').select('id,slug,title,parent_id'),
      sb.from('user_access').select('topic_id,is_allowed').eq('user_id', context.session.user.id),
    ]);
    if (topicsError) throw topicsError;
    if (accessError) throw accessError;

    const section = (topics || []).find((item) => item.slug === sectionSlug && item.parent_id === null);
    const allowed = new Map();
    for (const row of access || []) {
      const id = Number(row.topic_id);
      // При дублирующихся строках доступ считается открытым, только если открыты ВСЕ строки.
      allowed.set(id, (allowed.has(id) ? allowed.get(id) : true) && row.is_allowed === true);
    }

    const bySlug = new Map((topics || []).map((item) => [item.slug, item]));
    const normalize = (value) => String(value || '').toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();
    const byTitle = new Map((topics || []).map((item) => [normalize(item.title), item]));
    const sectionIsOpen = !!section && allowed.get(Number(section.id)) === true;

    document.querySelectorAll('a.topic[href]').forEach((link) => {
      const file = link.getAttribute('href').split('/').pop();
      const explicitKey = link.dataset.topicKey;
      const slug = explicitKey || file.replace(/\.html$/i, '');
      const title = normalize(link.querySelector('h2')?.textContent);
      // Для карточек с явным ключом требуется именно этот slug. Для остальных
      // допускается только точное совпадение slug или полного названия.
      // Нечёткий поиск мог открыть тему по разрешению другой карточки.
      const topic = explicitKey ? bySlug.get(explicitKey) : (bySlug.get(slug) || byTitle.get(title));
      // Не найденная в topics тема не должна оставаться доступной всем по умолчанию.
      if (!sectionIsOpen || !topic || topic.parent_id === null || Number(topic.parent_id) !== Number(section.id) || allowed.get(Number(topic.id)) !== true) {
        lockLink(link);
      }
    });
  } catch (error) {
    console.warn('Не удалось проверить доступы к темам:', error);
    // При сбое проверки не оставляем список тем открытым для учеников.
    if (document.body.dataset.accessKey) {
      document.querySelectorAll('a.topic[href]').forEach(lockLink);
    }
  }
});
