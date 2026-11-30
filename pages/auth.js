/* Единая авторизация и доступ Mat+: profiles, topics, user_access. */
(function () {
  'use strict';
  let client;
  function getClient() {
    if (!window.supabase) throw new Error('Библиотека Supabase не загружена.');
    if (!window.MATPLUS_SUPABASE_URL || !window.MATPLUS_SUPABASE_ANON_KEY) throw new Error('Не загружены настройки Supabase.');
    if (!client) client = window.supabase.createClient(window.MATPLUS_SUPABASE_URL, window.MATPLUS_SUPABASE_ANON_KEY);
    return client;
  }
  async function getContext() {
    const sb=getClient();
    const {data:{session},error:sessionError}=await sb.auth.getSession();
    if(sessionError) throw sessionError;
    if(!session) return {session:null,profile:null};
    const {data:profile,error}=await sb.from('profiles').select('id,role').eq('id',session.user.id).maybeSingle();
    if(error) throw error;
    return {session,profile};
  }
  async function getTopic(slug) {
    const aliases={t11:'algebra-task-11'};
    const actualSlug=aliases[slug]||slug;
    const {data,error}=await getClient().from('topics').select('id,parent_id,slug').eq('slug',actualSlug).maybeSingle();
    if(error) throw error;
    return data;
  }
  async function hasTopicAccess(userId, topic) {
    if(!topic) return false;
    const ids=[topic.id];
    if(topic.parent_id!==null && topic.parent_id!==undefined) ids.push(topic.parent_id);
    const {data,error}=await getClient().from('user_access').select('topic_id,is_allowed').eq('user_id',userId).in('topic_id',ids);
    if(error) throw error;
    const map=new Map((data||[]).map(r=>[Number(r.topic_id),r.is_allowed===true]));
    return ids.every(id=>map.get(Number(id))===true);
  }
  async function isAllowed(context,type,key) {
    if(context?.profile?.role==='admin') return true;
    if(!context?.session?.user?.id || !key) return false;
    const topic=await getTopic(key);
    if(!topic) return false;
    if(type==='section') return topic.parent_id===null && hasTopicAccess(context.session.user.id,topic);
    return hasTopicAccess(context.session.user.id,topic);
  }
  function showLockedPage(message) {
    document.body.innerHTML=`<main style="min-height:100vh;display:grid;place-items:center;padding:24px;background:#FFF9ED;color:#1C393F;font-family:Arial,sans-serif;text-align:center"><section style="max-width:460px;background:#fff;border:1px solid #E1D3B2;border-radius:20px;padding:36px"><div style="font-size:58px">🔒</div><h1>Пока закрыто</h1><p>${message}</p><a href="dashboard.html">Вернуться в личный кабинет</a></section></main>`;
    document.body.style.visibility='visible';
  }
  async function protectCurrentPage() {
    const {accessType:type,accessKey:key}=document.body.dataset;
    if(!type||!key) return;
    try {
      const context=await getContext();
      if(!context.session) { const next=encodeURIComponent(location.pathname+location.search); location.replace(`login.html?next=${next}`); return; }
      if(!context.profile) { showLockedPage('Для аккаунта ещё не создан профиль. Попроси преподавателя завершить настройку Mat+.'); return; }
      if(!(await isAllowed(context,type,key))) { showLockedPage('Преподаватель пока не открыл этот раздел или тему для твоего аккаунта.'); return; }
      document.body.style.visibility='visible';
    } catch(error) { console.error('Mat+ access error:',error); showLockedPage('Не удалось проверить доступ. Проверь подключение и настройки базы данных.'); }
  }
  window.MatPlus={getClient,getContext,isAllowed,getTopic,hasTopicAccess};
  document.addEventListener('DOMContentLoaded',protectCurrentPage);
})();
