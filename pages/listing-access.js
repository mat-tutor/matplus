/* Замочки в списках используют ту же систему, что и auth.js. */
document.addEventListener('DOMContentLoaded', async () => {
  const body=document.body, sectionSlug=body.dataset.accessKey;
  if(!sectionSlug || !window.MatPlus) return;
  try {
    const context=await window.MatPlus.getContext();
    if(!context.session || context.profile?.role==='admin') return;
    const sb=window.MatPlus.getClient();
    const {data:section,error:sectionError}=await sb.from('topics').select('id').eq('slug',sectionSlug).maybeSingle();
    if(sectionError) throw sectionError;
    if(!section) return;
    const [{data:access,error:accessError},{data:topics,error:topicsError}]=await Promise.all([sb.from('user_access').select('topic_id,is_allowed').eq('user_id',context.session.user.id),sb.from('topics').select('id,slug,parent_id')]);
    if(accessError) throw accessError; if(topicsError) throw topicsError;
    const allowed=new Map((access||[]).map(row=>[Number(row.topic_id),row.is_allowed===true]));
    const topicIds=new Map((topics||[]).map(row=>[row.slug,Number(row.id)]));
    document.querySelectorAll('a.topic[href]').forEach(link=>{
      const file=link.getAttribute('href').split('/').pop();
      const slug=file.replace(/\.html$/i,'');
      const topicIdBySlug=topicIds.get(slug);
      // Topic ids are fetched once by slug to avoid relying on legacy t6/g1 aliases.
      if(topicIdBySlug===undefined) return;
      if(allowed.get(Number(section.id))===true && allowed.get(Number(topicIdBySlug))===true) return;
      link.classList.add('topic-locked');
      link.insertAdjacentHTML('beforeend','<span class="topic-lock-label">🔒 Закрыто</span>');
      link.addEventListener('click',event=>{event.preventDefault();alert('Эта тема пока закрыта преподавателем.');});
    });
  } catch(error) { console.warn('Не удалось отобразить замочки тем:',error); }
});
