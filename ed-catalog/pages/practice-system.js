/* Mat+ — единая запись результатов обычных практикумов.
   Задание 11 намеренно не подключается: у него отдельный рандомайзер.
   Требует: supabase-config.js, Supabase JS v2 и auth.js.
*/
(function () {
  'use strict';

  const PRACTICE_SLUGS = {
    'algebra-task-6-practice.html': 'algebra-task-6',
    'algebra-task-7-practice.html': 'algebra-task-7',
    'algebra-task-8-practice.html': 'algebra-task-8',
    'algebra-task-9-practice.html': 'algebra-task-9',
    'algebra-task-12-practice.html': 'algebra-task-12',
    'circle-practice.html': 'circle',
    'parallelogram-practice.html': 'parallelogram',
    'rectangle-practice.html': 'rectangle',
    'rhombus-practice.html': 'rhombus',
    'square-practice.html': 'square',
    'trapezoid-practice.html': 'trapezoid',
    'triangles-general-practice.html': 'triangles-general',
    'triangles-isosceles-practice.html': 'triangles-isosceles',
    'triangles-right-practice.html': 'triangles-right',
    'triangles-similar-practice.html': 'triangles-similar'
  };

  const filename = location.pathname.split('/').pop();
  const practiceSlug = PRACTICE_SLUGS[filename];
  if (!practiceSlug) return;

  function getSupabase() {
    if (!window.MatPlus || typeof window.MatPlus.getClient !== 'function') {
      throw new Error('Не загружен auth.js Mat+.');
    }
    return window.MatPlus.getClient();
  }

  async function getUserId() {
    const context = await window.MatPlus.getContext();
    return context && context.session && context.session.user
      ? context.session.user.id
      : null;
  }

  async function saveResult(variant, taskIndex, answer, isCorrect) {
    try {
      const userId = await getUserId();
      if (!userId) return;

      const client = getSupabase();
      const { error } = await client.from('practice_results').upsert({
        user_id: userId,
        practice_slug: practiceSlug,
        variant: Number(variant),
        task_index: Number(taskIndex) + 1,
        answer: String(answer),
        is_correct: Boolean(isCorrect),
        checked_at: new Date().toISOString()
      }, {
        onConflict: 'user_id,practice_slug,variant,task_index'
      });

      if (error) throw error;
    } catch (error) {
      console.error('Mat+ — не удалось сохранить результат практикума:', error);
      showSaveNotice('Не удалось сохранить результат. Проверь подключение к интернету.');
    }
  }

  function showSaveNotice(message) {
    let notice = document.getElementById('matplus-save-notice');
    if (!notice) {
      notice = document.createElement('div');
      notice.id = 'matplus-save-notice';
      notice.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9999;max-width:90%;padding:10px 14px;border-radius:10px;background:#1C393F;color:#FFF9ED;font:14px Segoe UI,Arial,sans-serif;box-shadow:0 4px 16px #0002';
      document.body.appendChild(notice);
    }
    notice.textContent = message;
  }

  async function restoreCheckedResults() {
    try {
      const userId = await getUserId();
      if (!userId) return;
      const client = getSupabase();
      const { data, error } = await client
        .from('practice_results')
        .select('variant,task_index,answer,is_correct')
        .eq('user_id', userId)
        .eq('practice_slug', practiceSlug);
      if (error) throw error;

      (data || []).forEach((item) => {
        const v = Number(item.variant);
        const t = Number(item.task_index) - 1;
        const input = document.getElementById(`input-${v}-${t}`);
        const icon = document.getElementById(`result-${v}-${t}`);
        if (!input || !icon) return;
        if (!input.value) input.value = item.answer || '';
        input.classList.remove('correct', 'incorrect');
        icon.className = 'result-icon';
        if (item.is_correct === true) {
          input.classList.add('correct');
          icon.textContent = '✓';
          icon.classList.add('correct');
        } else if (item.is_correct === false) {
          input.classList.add('incorrect');
          icon.textContent = '✗';
          icon.classList.add('incorrect');
        }
      });
    } catch (error) {
      console.error('Mat+ — не удалось загрузить сохранённые результаты:', error);
    }
  }

  function connectChecker() {
    if (typeof window.checkAnswer !== 'function' || window.checkAnswer.__matplusWrapped) return;
    const originalCheckAnswer = window.checkAnswer;

    function wrappedCheckAnswer(variant, taskIndex, correctAnswer) {
      const result = originalCheckAnswer.apply(this, arguments);
      const input = document.getElementById(`input-${variant}-${taskIndex}`);
      if (!input || !input.value.trim()) return result;

      const isCorrect = input.classList.contains('correct');
      const isIncorrect = input.classList.contains('incorrect');
      if (isCorrect || isIncorrect) {
        void saveResult(variant, taskIndex, input.value.trim(), isCorrect);
      }
      return result;
    }

    wrappedCheckAnswer.__matplusWrapped = true;
    window.checkAnswer = wrappedCheckAnswer;
  }

  connectChecker();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', restoreCheckedResults, { once: true });
  } else {
    void restoreCheckedResults();
  }
})();
