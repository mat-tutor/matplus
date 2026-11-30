(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const ORDER = ['practical-tasks', 'algebra', 'geometry', 'second-part'];
  const NAMES = {
    'practical-tasks': 'Практические задания',
    algebra: 'Алгебра',
    geometry: 'Геометрия',
    'second-part': 'Вторая часть',
  };

  let sb;
  let topics = [];
  let students = [];
  let access = new Map(); // topic_id -> { rowId, allowed }
  let cur = null;         // выбранный ученик (id)

  const kids = (parent) =>
    topics
      .filter((t) => Number(t.parent_id) === Number(parent.id))
      .sort((a, b) => a.sort_order - b.sort_order);

  const isOpen = (topicId) => access.get(Number(topicId))?.allowed === true;

  function msg(text, isError) {
    const el = $('msg');
    el.textContent = text || '';
    el.className = isError ? 'err' : '';
    el.hidden = !text;
  }

  function deny(text) {
    $('app').hidden = true;
    msg(text, true);
  }

  async function init() {
    $('out').onclick = async () => {
      await MatPlus.getClient().auth.signOut();
      location.replace('login.html');
    };

    try {
      sb = MatPlus.getClient();
      const ctx = await MatPlus.getContext();
      if (!ctx.session) {
        location.replace('login.html?next=' + encodeURIComponent(location.pathname));
        return;
      }

      $('who').textContent = ctx.session.user.email || '';

      if (!ctx.profile) {
        return deny('Для этого аккаунта нет строки в таблице profiles.');
      }
      if (ctx.profile.role !== 'admin') {
        return deny(
          'У этого аккаунта роль «' +
            ctx.profile.role +
            '», а нужна «admin». Поменяй её в Supabase → Table Editor → profiles.'
        );
      }

      const { data, error } = await sb
        .from('topics')
        .select('id,slug,title,parent_id,sort_order')
        .order('sort_order');
      if (error) throw error;
      topics = data || [];

      await loadStudents();
      $('app').hidden = false;
    } catch (e) {
      console.error(e);
      deny('Ошибка: ' + e.message);
    }
  }

  async function loadStudents() {
    // Пытаемся получить display_name, но если колонки ещё нет — берём без неё
    let res = await sb.from('profiles').select('id,role,display_name').eq('role', 'student');
    if (res.error) {
      res = await sb.from('profiles').select('id,role').eq('role', 'student');
    }
    if (res.error) throw res.error;

    students = res.data || [];
    const box = $('students');
    box.innerHTML = '';

    if (!students.length) {
      box.innerHTML = '<p><small>Пока нет учеников.</small></p>';
      return;
    }

    students.forEach((s) => {
      const b = document.createElement('button');
      b.className = 'stu' + (cur === s.id ? ' on' : '');
      b.textContent = s.display_name || 'Ученик · ' + s.id.slice(0, 8);
      b.onclick = () => pick(s.id);
      box.appendChild(b);
    });
  }

  async function pick(id) {
    cur = id;
    msg('');

    const student = students.find((x) => x.id === id);
    $('nm').value = student?.display_name || '';

    const { data, error } = await sb
      .from('user_access')
      .select('id,topic_id,is_allowed')
      .eq('user_id', id);
    if (error) return msg('Не удалось загрузить доступы: ' + error.message, true);

    access = new Map(
      (data || []).map((x) => [
        Number(x.topic_id),
        { rowId: x.id, allowed: x.is_allowed === true },
      ])
    );

    $('empty').hidden = true;
    $('panel').hidden = false;
    await loadStudents();
    render();
  }

  async function write(topicId, allowed) {
    const row = access.get(Number(topicId));

    if (row) {
      const { error } = await sb
        .from('user_access')
        .update({ is_allowed: allowed })
        .eq('id', row.rowId);
      if (error) throw error;
      row.allowed = allowed;
    } else {
      const { data, error } = await sb
        .from('user_access')
        .insert({ user_id: cur, topic_id: topicId, is_allowed: allowed })
        .select('id')
        .single();
      if (error) throw error;
      access.set(Number(topicId), { rowId: data.id, allowed });
    }
  }

  async function apply(ids, allowed) {
    msg('Сохраняю…');
    try {
      for (const id of ids) await write(id, allowed);
      msg('Сохранено.');
    } catch (e) {
      console.error(e);
      msg('Не удалось сохранить: ' + e.message, true);
    }
    render();
  }

  function render() {
    const box = $('topics');
    box.innerHTML = '';

    const roots = topics
      .filter((t) => t.parent_id === null)
      .sort((a, b) => ORDER.indexOf(a.slug) - ORDER.indexOf(b.slug));

    roots.forEach((parent) => {
      const list = kids(parent);
      const openCount = list.filter((t) => isOpen(t.id)).length;

      const sec = document.createElement('div');
      sec.className = 'sec';

      const head = document.createElement('div');
      head.className = 'sec-head';

      const h = document.createElement('h3');
      h.textContent =
        (NAMES[parent.slug] || parent.title) + ' — открыто ' + openCount + ' из ' + list.length;

      const btns = document.createElement('span');

      const btnAll = document.createElement('button');
      btnAll.className = 'mini';
      btnAll.textContent = 'Открыть всё';
      btnAll.onclick = () => apply([parent.id, ...list.map((t) => t.id)], true);

      const btnNone = document.createElement('button');
      btnNone.className = 'mini';
      btnNone.textContent = 'Закрыть всё';
      btnNone.onclick = () => apply([parent.id, ...list.map((t) => t.id)], false);

      btns.append(btnAll, ' ', btnNone);
      head.append(h, btns);

      const grid = document.createElement('div');
      grid.className = 'grid';

      list.forEach((t) => {
        const lab = document.createElement('label');
        lab.className = 't' + (isOpen(t.id) ? ' on' : '');

        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = isOpen(t.id);
        // открыть тему = открыть и её раздел
        cb.onchange = () =>
          apply(cb.checked ? [t.id, parent.id] : [t.id], cb.checked);

        const sp = document.createElement('span');
        sp.textContent = t.title;

        lab.append(cb, sp);
        grid.appendChild(lab);
      });

      sec.append(head, grid);
      box.appendChild(sec);
    });
  }

  $('nmSave')?.addEventListener('click', async () => {
    if (!cur) return;
    const { error } = await sb
      .from('profiles')
      .update({ display_name: $('nm').value.trim() || null })
      .eq('id', cur);
    if (error) {
      return msg(
        'Не удалось сохранить имя: ' + error.message + ' (выполни admin-setup.sql)',
        true
      );
    }
    msg('Имя сохранено.');
    await loadStudents();
  });

  document.addEventListener('DOMContentLoaded', init);
})();