document.addEventListener('DOMContentLoaded', async () => {
  const base=document.body.dataset.basePath||'';
  const menuButton=document.getElementById('accountMenuButton'), menu=document.getElementById('accountMenu');
  const menuLogin=document.getElementById('menuLogin'), menuDashboard=document.getElementById('menuDashboard'), menuLogout=document.getElementById('menuLogout');
  const sb=window.supabase.createClient(window.MATPLUS_SUPABASE_URL,window.MATPLUS_SUPABASE_ANON_KEY);
  menuButton?.addEventListener('click',()=>{const open=menu.hidden;menu.hidden=!open;menuButton.setAttribute('aria-expanded',String(open));});
  document.addEventListener('click',e=>{if(menu&&!menu.contains(e.target)&&!menuButton?.contains(e.target))menu.hidden=true;});
  const cards=[...document.querySelectorAll('[data-home-section],[data-home-topic]')];
  function lockCard(card){card.classList.add('home-locked');if(!card.querySelector('.home-lock'))card.insertAdjacentHTML('beforeend','<span class="home-lock">🔒 Доступ пока закрыт</span>');card.addEventListener('click',e=>{e.preventDefault();alert('Этот раздел или тема пока закрыты преподавателем.');});}
  try {
    const {data:{session},error:sessionError}=await sb.auth.getSession(); if(sessionError)throw sessionError;
    if(!session){menuLogin.hidden=false;menuDashboard.hidden=true;menuLogout.hidden=true;menuLogin.href=`${base}pages/login.html`;cards.forEach(c=>c.addEventListener('click',e=>{e.preventDefault();location.href=`${base}pages/login.html`;}));return;}
    menuLogin.hidden=true;menuDashboard.hidden=false;menuLogout.hidden=false;
    const {data:profile,error:profileError}=await sb.from('profiles').select('role').eq('id',session.user.id).maybeSingle();if(profileError)throw profileError;
    menuDashboard.textContent=`Личный кабинет · ${session.user.email?.split('@')[0]||'Пользователь'}`;menuDashboard.href=`${base}pages/dashboard.html`;
    if(profile?.role==='admin')return;
    const [{data:topics,error:topicsError},{data:access,error:accessError}]=await Promise.all([sb.from('topics').select('id,slug,parent_id'),sb.from('user_access').select('topic_id,is_allowed').eq('user_id',session.user.id)]);
    if(topicsError)throw topicsError;if(accessError)throw accessError;
    const bySlug=new Map((topics||[]).map(t=>[t.slug,t]));const allowed=new Map((access||[]).map(a=>[Number(a.topic_id),a.is_allowed===true]));
    cards.forEach(card=>{
      const topicSlug=card.dataset.homeTopic;const sectionSlug=card.dataset.homeSection;
      if(topicSlug){const topic=bySlug.get(topicSlug);if(!topic||allowed.get(Number(topic.id))!==true||(topic.parent_id!==null&&allowed.get(Number(topic.parent_id))!==true))lockCard(card);return;}
      if(sectionSlug){const topic=bySlug.get(sectionSlug);if(!topic||topic.parent_id!==null||allowed.get(Number(topic.id))!==true)lockCard(card);}
    });
  } catch(error){console.error('Mat+ home access error:',error);cards.forEach(lockCard);}
  menuLogout?.addEventListener('click',async()=>{await sb.auth.signOut();location.reload();});
});
