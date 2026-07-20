'use strict';
const HomeworkView = (() => {
  const esc = s => TaskRenderer.esc(s);

  // С-3: show section + short question preview instead of raw topic
  function taskPreview(t) {
    const label = t.section || t.topic || '';
    const q     = (t.question || '').replace(/\s+/g, ' ').trim();
    const short = q.length > 48 ? q.slice(0, 48) + '…' : q;
    return label ? `${esc(label)} — ${esc(short)}` : esc(short);
  }

  function open(hwId, studentId, container, onDone, onBack) {
    const hw = HomeworkEngine.get(hwId);
    if (!hw) { alert('ДЗ не найдено'); return; }
    const tasks = hw.tasks.map(t => TaskAdapter.normalizeTask(t));
    const back  = onBack || (() => StudentDashboard.render(container));
    renderView(hw, tasks, studentId, container, onDone, back);
  }

  function renderView(hw, tasks, studentId, container, onDone, onBack) {
    const isPen    = hw.type === 'penalty';
    const dLeft    = Math.ceil((hw.deadline - Date.now()) / 86400000);
    const urgent   = dLeft <= 1;
    const lines    = [...new Set(tasks.map(t => t.line))];
    // С-5: show previous result if already completed
    const done     = hw.results != null;
    const prevPct  = done ? hw.results.pct  : null;
    const prevCorr = done ? hw.results.correct : null;
    const prevTotal = done ? hw.results.total  : null;
    const pctColor = prevPct >= 70 ? 'var(--success)' : 'var(--error)';

    container.innerHTML = `<div class="hv-root">
      <div class="hv-topbar">
        <button class="btn-ghost" id="hvBack">← Назад</button>
        ${isPen ? '<span class="hv-pen-badge">Штрафное задание</span>' : ''}
      </div>

      <div class="hv-info">
        <h2 class="hv-title">${esc(hw.title)}</h2>
        <div class="hv-meta">
          <span>${tasks.length} заданий</span>
          <span class="${urgent ? 'sd-dl-urgent' : ''}">
            ${dLeft > 0 ? `Дедлайн: через ${dLeft} дн.` : 'Дедлайн: сегодня'}
          </span>
          ${hw.reason ? `<span class="hv-reason">${esc(hw.reason)}</span>` : ''}
        </div>
        <div class="hv-chips">
          ${lines.map(l => `<span class="hv-chip">Линия ${l}</span>`).join('')}
        </div>
        ${done ? `<div class="hv-prev-result">
          Предыдущий результат:
          <strong style="color:${pctColor}">${prevPct}%</strong>
          (${prevCorr}/${prevTotal} верно)
        </div>` : ''}
      </div>

      <div class="hv-task-list">
        ${tasks.map((t, i) => `
          <div class="hv-task-row">
            <span class="hv-task-num">${i + 1}</span>
            <span class="hv-task-preview">${taskPreview(t)}</span>
            <span class="hv-task-line">Линия ${t.line}</span>
            <span class="train-diff ${esc(t.difficulty)}">${esc(t.difficulty)}</span>
          </div>`).join('')}
      </div>

      ${done
        ? `<div class="hv-done-actions">
             <p class="hv-done-note">ДЗ уже выполнено. Можно пройти повторно.</p>
             <button class="btn-secondary hv-retry-btn" id="hvStart">Пройти ещё раз</button>
           </div>`
        : `<button class="btn-primary hv-start-btn" id="hvStart">Начать выполнение</button>`}
    </div>`;

    container.querySelector('#hvBack').addEventListener('click', onBack);
    container.querySelector('#hvStart').addEventListener('click', () => {
      TaskView.startSession(tasks, studentId, { hwId: hw.id }, container, results => {
        // К-1: batch-save all results here to prevent double-counting on re-open
        results.forEach(r => {
          StorageManager.saveStudentResult(studentId, r.task.line, r.correct);
          StorageManager.saveTaskResult({
            studentId,
            taskId:     r.task.id,
            line:       r.task.line,
            topic:      r.task.topic,
            section:    r.task.section,
            difficulty: r.task.difficulty,
            isCorrect:  r.correct,
          });
        });
        const correct = results.filter(r => r.correct).length;
        HomeworkEngine.complete(hw.id, { correct, total: results.length });
        onDone && onDone(results);
      });
    });
  }

  return { open };
})();
