'use strict';
const TaskView = (() => {
  const esc = s => TaskRenderer.esc(s);

  function startSession(tasks, studentId, context, container, onComplete) {
    const state = { tasks, studentId, context, pos: 0, results: [] };
    renderTask(state, container, onComplete);
  }

  function renderTask(state, container, onComplete) {
    if (state.pos >= state.tasks.length) {
      renderDone(state, container, onComplete);
      return;
    }

    const task   = ShuffleEngine.shuffleTask(state.tasks[state.pos]);
    const type   = AnswerChecker.detectType(task);
    const isOpen = type === 'OPEN' || type === 'OPEN_REACT';
    const pct    = Math.round(state.pos / state.tasks.length * 100);
    let submitted = false;

    container.innerHTML = `<div class="tv-root">
      <div class="tv-topbar">
        <span class="tv-counter">${state.pos + 1} / ${state.tasks.length}</span>
        <div class="progress-strip tv-strip">
          <div class="progress-strip-fill" style="width:${pct}%"></div>
        </div>
        <span class="train-diff ${esc(task.difficulty)}">${esc(task.difficulty)}</span>
      </div>
      <div class="task-card" id="tvCard">
        <p class="task-topic">${esc(task.topic)}</p>
        <p class="task-question">${esc(task.question)}</p>
        ${TaskRenderer.renderWidget(task, type)}
        ${!isOpen ? '<button class="btn-primary btn-submit" id="tvSubmit">Проверить</button>' : ''}
      </div>
    </div>`;

    const card = container.querySelector('#tvCard');

    // Called once per task — collects result, shows feedback, adds Next button
    // К-1: storage saves moved to HomeworkView.onComplete to prevent double-counting on re-open
    function onAnswer(correct) {
      if (submitted) return;
      submitted = true;

      state.results.push({ task, type, correct });

      const fb = document.createElement('div');
      fb.className = 'feedback-block ' + (correct ? 'feedback-correct' : 'feedback-wrong');
      fb.innerHTML = `<span class="feedback-icon">${correct ? '✓' : '✗'}</span>
        <span class="feedback-text">${correct ? 'Верно!' :
          `Неверно. Правильный ответ: <strong>${esc(String(task.correctAnswer))}</strong>`}</span>`;
      card.appendChild(fb);

      if (task.detailedSolution) {
        const det = document.createElement('details');
        det.className = 'solution-details';
        det.innerHTML = `<summary>Показать решение</summary>
          <pre class="solution-pre">${esc(task.detailedSolution)}</pre>`;
        card.appendChild(det);
      }

      const nextBtn = document.createElement('button');
      nextBtn.className = 'btn-next btn-primary';
      nextBtn.textContent = state.pos + 1 < state.tasks.length ? 'Следующее →' : 'Завершить';
      nextBtn.addEventListener('click', () => {
        state.pos++;
        renderTask(state, container, onComplete);
      });
      card.appendChild(nextBtn);
    }

    // OPEN / OPEN_REACT: reveal solution then self-check
    const btnShow = card.querySelector('.btn-show-sol');
    if (btnShow) btnShow.addEventListener('click', () => {
      const block = card.querySelector('.solution-block');
      if (block) block.classList.remove('hidden');
      btnShow.style.display = 'none';
      // В-2: scroll self-check buttons into view after solution expands
      setTimeout(() => {
        const scr = card.querySelector('.self-check-row');
        if (scr) scr.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 150);
    });
    card.querySelectorAll('.btn-self').forEach(btn => {
      btn.addEventListener('click', () => {
        if (submitted) return;
        const selfCheckRow = card.querySelector('.self-check-row');
        if (selfCheckRow) selfCheckRow.style.display = 'none';
        onAnswer(btn.dataset.val === 'true');
      });
    });

    // CHOICE / ORDER / MATCH / NUMBER: submit button
    const submitBtn = card.querySelector('#tvSubmit');
    if (submitBtn) {
      const doSubmit = () => {
        if (submitted) return;
        const answer = TaskRenderer.getAnswer(card, type);
        if (!answer) { alert('Выберите ответ'); return; }
        const correct = AnswerChecker.check(task, answer, type);
        submitBtn.remove();
        card.querySelectorAll('select, input').forEach(el => el.disabled = true);
        onAnswer(correct);
      };
      submitBtn.addEventListener('click', doSubmit);
      const numInp = card.querySelector('.number-input');
      if (numInp) numInp.addEventListener('keydown', e => { if (e.key === 'Enter') doSubmit(); });
    }
  }

  function renderDone(state, container, onComplete) {
    const total   = state.results.length;
    const correct = state.results.filter(r => r.correct).length;
    const pct     = total > 0 ? Math.round(correct / total * 100) : 0;
    const color   = pct >= 80 ? 'var(--success)' : pct >= 50 ? 'var(--warn)' : 'var(--error)';

    container.innerHTML = `<div class="tv-done">
      <div class="result-card">
        <div class="result-score" style="color:${color}">${correct}/${total}</div>
        <div class="result-pct">${pct}%</div>
        <p class="result-caption">${
          pct >= 80 ? 'Отлично!' : pct >= 50 ? 'Хорошая работа!' : 'Нужно больше практики'
        }</p>
        <button class="btn-primary" id="tvDone">Завершить</button>
      </div>
      <table class="result-table">
        <thead><tr><th>#</th><th>Задание</th><th>Тип</th><th>Итог</th></tr></thead>
        <tbody>${state.results.map((r, i) => {
          const q = (r.task.question || '').slice(0, 55);
          return `<tr class="${r.correct ? 'row-correct' : 'row-wrong'}">
            <td>${i + 1}</td>
            <td>${esc(q)}${r.task.question.length > 55 ? '…' : ''}</td>
            <td>${r.type}</td>
            <td>${r.correct ? '✓' : '✗'}</td>
          </tr>`;
        }).join('')}</tbody>
      </table>
    </div>`;

    container.querySelector('#tvDone').addEventListener('click', () => onComplete && onComplete(state.results));
  }

  return { startSession };
})();
