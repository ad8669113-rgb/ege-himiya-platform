'use strict';
const App = (() => {
  const SECTION_COLORS = {
    'Общая химия':          '#3b82f6',
    'Неорганическая химия': '#10b981',
    'Органическая химия':   '#8b5cf6',
    'Физическая химия':     '#f59e0b',
    'Электрохимия':         '#ef4444',
    'Расчётные задачи':     '#06b6d4',
  };

  const state = {
    view: 'home',      // 'home' | 'train' | 'result' | 'student'
    lineNum: null,
    lineMeta: null,
    tasks: [],
    taskOrder: [],     // shuffled indices
    currentPos: 0,
    results: [],       // {task, type, correct}
    taskShuffled: null,// current task with shuffled choices
    taskType: null,    // detected type for current task
    submitted: false,  // whether current task has been submitted
    selfCheckDone: false,
  };

  function $app() { return document.getElementById('app'); }

  // ─── Home view ──────────────────────────────────────────────────────────

  function renderHome() {
    const lines = RegistryManager.getLines();
    const progress = StorageManager.getAllProgress();

    const cards = lines.map(entry => {
      const n = entry.egeTaskNumber;
      const color = SECTION_COLORS[entry.section] || '#64748b';
      const p = progress[n];
      const pct = p && p.total > 0 ? Math.round(p.correct / p.total * 100) : null;
      const bar = pct !== null
        ? `<div class="progress-bar"><div class="progress-fill" style="width:${pct}%;background:${color}"></div></div>
           <span class="progress-label">${p.correct}/${p.total} верно</span>`
        : '<span class="progress-label">не начато</span>';

      return `<div class="line-card" data-line="${n}" style="--accent:${color}">
        <div class="line-badge" style="background:${color}">№${n}</div>
        <div class="line-body">
          <p class="line-topic">${TaskRenderer.esc(entry.topic)}</p>
          <p class="line-section">${TaskRenderer.esc(entry.section)}</p>
          <p class="line-count">${entry.count} заданий · ${TaskRenderer.esc(entry.interactionType)}</p>
          ${bar}
        </div>
      </div>`;
    }).join('');

    return `<div class="view-home">
      <header class="home-header">
        <h1>ЕГЭ Химия</h1>
        <p class="home-sub">Тренажёр по всем 34 линиям</p>
        <div class="home-header-actions">
          <button class="btn-student-mode" id="btnStudent">Режим ученика</button>
          <button class="btn-reset btn-ghost" id="btnReset">Сбросить прогресс</button>
        </div>
      </header>
      <div class="line-grid">${cards}</div>
    </div>`;
  }

  // ─── Train view ─────────────────────────────────────────────────────────

  function renderTrain() {
    const pos = state.currentPos;
    const total = state.taskOrder.length;
    const task = state.taskShuffled;
    const type = state.taskType;
    const isOpen = (type === 'OPEN' || type === 'OPEN_REACT');

    const sectionColor = SECTION_COLORS[state.lineMeta.section] || '#64748b';
    const pct = Math.round((pos / total) * 100);
    const diffLabel = {'лёгкий':'Лёгкий','средний':'Средний','сложный':'Сложный','высокий':'Высокий'}[task.difficulty] || task.difficulty;

    const submitBtn = !isOpen
      ? `<button class="btn-submit btn-primary" id="btnSubmit">Проверить</button>`
      : '';

    return `<div class="view-train">
      <div class="train-topbar">
        <button class="btn-back btn-ghost" id="btnBack">← Назад</button>
        <div class="train-info">
          <span class="train-line" style="background:${sectionColor}">Задание ${state.lineNum}</span>
          <span class="train-progress">${pos + 1} / ${total}</span>
        </div>
        <span class="train-diff ${task.difficulty}">${diffLabel}</span>
      </div>
      <div class="progress-strip">
        <div class="progress-strip-fill" style="width:${pct}%;background:${sectionColor}"></div>
      </div>
      <div class="task-card">
        <p class="task-topic">${TaskRenderer.esc(task.topic)}</p>
        <p class="task-question">${TaskRenderer.esc(task.question)}</p>
        ${TaskRenderer.renderWidget(task, type)}
        ${submitBtn}
      </div>
    </div>`;
  }

  // ─── Result view ─────────────────────────────────────────────────────────

  function renderResult() {
    const total = state.results.length;
    const correct = state.results.filter(r => r.correct).length;
    const pct = total > 0 ? Math.round(correct / total * 100) : 0;
    const color = pct >= 80 ? '#10b981' : pct >= 50 ? '#f59e0b' : '#ef4444';

    const rows = state.results.map((r, i) => `
      <tr class="${r.correct ? 'row-correct' : 'row-wrong'}">
        <td>${i + 1}</td>
        <td>${TaskRenderer.esc(r.task.question.slice(0, 60))}${r.task.question.length > 60 ? '…' : ''}</td>
        <td>${r.type}</td>
        <td>${r.correct ? '✓' : '✗'}</td>
      </tr>`).join('');

    return `<div class="view-result">
      <div class="result-card">
        <div class="result-score" style="color:${color}">${correct}/${total}</div>
        <div class="result-pct">${pct}%</div>
        <p class="result-caption">${
          pct >= 80 ? 'Отлично!' : pct >= 50 ? 'Хороший результат' : 'Нужно больше практики'
        }</p>
        <div class="result-actions">
          <button class="btn-primary" id="btnRetry">Ещё раз</button>
          <button class="btn-secondary" id="btnHome">На главную</button>
        </div>
      </div>
      <table class="result-table">
        <thead><tr><th>#</th><th>Задание</th><th>Тип</th><th>Результат</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
  }

  // ─── Render dispatch ────────────────────────────────────────────────────

  function render() {
    const app = $app();
    if (!app) return;
    switch (state.view) {
      case 'home':    app.innerHTML = renderHome();   attachHome();   break;
      case 'train':   app.innerHTML = renderTrain();  attachTrain();  break;
      case 'result':  app.innerHTML = renderResult(); attachResult(); break;
      case 'student': StudentDashboard.render(app);                   break;
    }
  }

  // ─── Event attachment ────────────────────────────────────────────────────

  function attachHome() {
    document.querySelectorAll('.line-card').forEach(card => {
      card.addEventListener('click', () => startLine(Number(card.dataset.line)));
    });
    const btnStudent = document.getElementById('btnStudent');
    if (btnStudent) btnStudent.addEventListener('click', () => {
      state.view = 'student';
      render();
    });
    const btnReset = document.getElementById('btnReset');
    if (btnReset) btnReset.addEventListener('click', () => {
      if (confirm('Сбросить весь прогресс?')) {
        StorageManager.clearAll();
        render();
      }
    });
  }

  function attachTrain() {
    const btnBack = document.getElementById('btnBack');
    if (btnBack) btnBack.addEventListener('click', () => {
      state.view = 'home';
      render();
    });

    const btnSubmit = document.getElementById('btnSubmit');
    if (btnSubmit) btnSubmit.addEventListener('click', () => submitAnswer());

    const btnNext = document.getElementById('btnNext');
    if (btnNext) btnNext.addEventListener('click', () => nextTask());

    // Open/self-check flow
    const btnShowSol = document.querySelector('.btn-show-sol');
    if (btnShowSol) {
      btnShowSol.addEventListener('click', () => {
        const block = document.querySelector('.solution-block');
        if (block) block.classList.remove('hidden');
        btnShowSol.style.display = 'none';
      });
    }

    document.querySelectorAll('.btn-self').forEach(btn => {
      btn.addEventListener('click', () => {
        if (state.submitted) return;
        const correct = btn.dataset.val === 'true';
        const task = state.taskShuffled;
        state.lastCorrect = correct;
        state.selfCheckDone = true;
        state.submitted = true;
        state.results.push({ task, type: state.taskType, correct });
        StorageManager.saveResult(state.lineNum, correct);

        // Hide self-check buttons, show feedback + next
        document.querySelector('.self-check-row').style.display = 'none';

        const container = document.querySelector('.task-card');
        const fb = document.createElement('div');
        fb.className = `feedback-block ${correct ? 'feedback-correct' : 'feedback-wrong'}`;
        fb.innerHTML = `<span class="feedback-icon">${correct ? '✓' : '✗'}</span>
          <span class="feedback-text">${correct ? 'Отлично!' : 'Повторите этот тип задания.'}</span>`;
        container.appendChild(fb);

        // Note: typicalErrors already shown inline inside the solution-block for OPEN types

        const nextBtn = document.createElement('button');
        nextBtn.className = 'btn-next btn-primary';
        nextBtn.textContent = state.currentPos + 1 < state.taskOrder.length ? 'Следующее →' : 'Завершить';
        nextBtn.addEventListener('click', nextTask);
        container.appendChild(nextBtn);
      });
    });

    // Allow Enter key on number input
    const numInp = document.querySelector('.number-input');
    if (numInp) numInp.addEventListener('keydown', e => {
      if (e.key === 'Enter') submitAnswer();
    });
  }

  function attachResult() {
    const btnRetry = document.getElementById('btnRetry');
    if (btnRetry) btnRetry.addEventListener('click', () => {
      state.results = [];
      state.taskOrder = ShuffleEngine.shuffleArray(state.tasks.map((_, i) => i));
      state.currentPos = 0;
      advanceTo(0);
    });

    const btnHome = document.getElementById('btnHome');
    if (btnHome) btnHome.addEventListener('click', () => {
      state.view = 'home';
      render();
    });
  }

  // ─── Session logic ───────────────────────────────────────────────────────

  async function startLine(lineNum) {
    const entry = RegistryManager.getLineEntry(lineNum);
    if (!entry) return;

    document.getElementById('app').innerHTML = `<div class="loading">
      <div class="spinner"></div>
      <p>Загрузка заданий…</p>
    </div>`;

    try {
      const tasks = await TaskLoader.loadLine(lineNum);
      state.lineNum = lineNum;
      state.lineMeta = entry;
      state.tasks = tasks;
      state.taskOrder = ShuffleEngine.shuffleArray(tasks.map((_, i) => i));
      state.currentPos = 0;
      state.results = [];
      state.view = 'train';
      advanceTo(0);
    } catch (e) {
      console.error(e);
      $app().innerHTML = `<div class="error-block">
        <p>Ошибка загрузки: ${TaskRenderer.esc(e.message)}</p>
        <button class="btn-primary" onclick="App.goHome()">Назад</button>
      </div>`;
    }
  }

  function advanceTo(pos) {
    state.currentPos = pos;
    state.submitted = false;
    state.selfCheckDone = false;
    state.lastCorrect = null;
    const taskIdx = state.taskOrder[pos];
    const rawTask = state.tasks[taskIdx];
    state.taskShuffled = ShuffleEngine.shuffleTask(rawTask);
    state.taskType = AnswerChecker.detectType(rawTask);
    state.view = 'train';
    render();
  }

  function submitAnswer() {
    if (state.submitted) return;
    const type = state.taskType;
    const container = document.querySelector('.task-card');
    if (!container) return;

    const userAnswer = TaskRenderer.getAnswer(container, type);
    if (!userAnswer || userAnswer === '') { alert('Выберите ответ'); return; }

    const correct = AnswerChecker.check(state.taskShuffled, userAnswer, type);
    state.lastCorrect = correct;
    state.submitted = true;
    state.results.push({ task: state.taskShuffled, type, correct });
    StorageManager.saveResult(state.lineNum, correct);

    // DOM manipulation — preserve inputs, just add feedback below
    const submitBtn = document.getElementById('btnSubmit');
    if (submitBtn) submitBtn.remove();

    // Disable all interactive inputs
    container.querySelectorAll('select, input').forEach(el => el.disabled = true);

    // Feedback block
    const fb = document.createElement('div');
    fb.className = `feedback-block ${correct ? 'feedback-correct' : 'feedback-wrong'}`;
    fb.innerHTML = `<span class="feedback-icon">${correct ? '✓' : '✗'}</span>
      <span class="feedback-text">${correct ? 'Верно!' :
        `Неверно. Правильный ответ: <strong>${TaskRenderer.esc(String(state.taskShuffled.correctAnswer))}</strong>`}</span>`;
    container.appendChild(fb);

    // Solution details (collapsible)
    const task = state.taskShuffled;
    if (task.detailedSolution) {
      const det = document.createElement('details');
      det.className = 'solution-details';
      det.innerHTML = `<summary>Показать решение</summary>
        <pre class="solution-pre">${TaskRenderer.esc(task.detailedSolution)}</pre>`;
      container.appendChild(det);
    }

    // Typical errors (collapsible)
    if (task.typicalErrors) {
      const errDet = document.createElement('details');
      errDet.className = 'solution-details errors-details';
      errDet.innerHTML = `<summary>Типичные ошибки</summary>
        <p class="errors-text">${TaskRenderer.esc(task.typicalErrors)}</p>`;
      container.appendChild(errDet);
    }

    // Next button
    const nextBtn = document.createElement('button');
    nextBtn.className = 'btn-next btn-primary';
    nextBtn.textContent = state.currentPos + 1 < state.taskOrder.length ? 'Следующее →' : 'Завершить';
    nextBtn.addEventListener('click', nextTask);
    container.appendChild(nextBtn);
  }

  function nextTask() {
    const nextPos = state.currentPos + 1;
    if (nextPos >= state.taskOrder.length) {
      state.view = 'result';
      render();
    } else {
      advanceTo(nextPos);
    }
  }

  // ─── Public API ──────────────────────────────────────────────────────────

  return {
    async init() {
      try {
        await RegistryManager.load();
        // С-1: restore student session automatically on reload
        state.view = StudentProfile.getActive() ? 'student' : 'home';
        render();
      } catch (e) {
        $app().innerHTML = `<div class="error-block">
          <p>Ошибка инициализации: ${e.message}</p>
          <p>Запустите приложение через HTTP-сервер (python3 -m http.server 8080)</p>
        </div>`;
      }
    },
    goHome() { state.view = 'home'; render(); },
    goStudent() { state.view = 'student'; render(); }
  };
})();
