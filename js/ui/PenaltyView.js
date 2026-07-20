'use strict';
const PenaltyView = (() => {
  const esc = s => TaskRenderer.esc(s);

  function render(studentId, container, onBack) {
    const back     = onBack || (() => StudentDashboard.render(container));
    const active   = PenaltyEngine.getPenalties(studentId).filter(p => p.status === 'active');
    const archived = PenaltyEngine.getPenalties(studentId).filter(p => p.status !== 'active');

    container.innerHTML = `<div class="penv-root">
      <div class="pv-topbar">
        <button class="btn-ghost" id="penvBack">← Назад</button>
        <h2 class="pv-title">Штрафные задания</h2>
      </div>

      <section class="sd-section">
        <h3 class="sd-section-title">Активные штрафы</h3>
        ${active.length
          ? active.map(hw => renderCard(hw, true)).join('')
          : '<p class="sd-empty">Нет активных штрафных заданий</p>'}
      </section>

      ${archived.length ? `
      <section class="sd-section">
        <h3 class="sd-section-title">Выполненные / Просроченные</h3>
        ${archived.map(hw => renderCard(hw, false)).join('')}
      </section>` : ''}
    </div>`;

    container.querySelector('#penvBack').addEventListener('click', back);
    container.querySelectorAll('.penv-open-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        HomeworkView.open(btn.dataset.hwId, studentId, container, () => StudentDashboard.render(container));
      });
    });
    container.querySelectorAll('.penv-orig-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        HomeworkView.open(btn.dataset.origId, studentId, container, () => render(studentId, container, onBack));
      });
    });
  }

  function renderCard(hw, isActive) {
    const dLeft = Math.ceil((hw.deadline - Date.now()) / 86400000);
    const dl = dLeft > 0 ? `Дедлайн: через ${dLeft} дн.` : dLeft === 0 ? 'Дедлайн: сегодня' : 'Просрочено';
    const statusLabel = hw.status === 'completed' ? 'Выполнено' : hw.status === 'expired' ? 'Просрочено' : '';

    return `<div class="penv-card ${isActive ? 'penv-card-active' : 'penv-card-done'}">
      <div class="penv-card-top">
        <span class="sd-badge-pen">Штраф</span>
        <span class="penv-hw-title">${esc(hw.title)}</span>
        ${statusLabel ? `<span class="penv-status ${hw.status === 'completed' ? 'penv-done' : 'penv-expired'}">${statusLabel}</span>` : ''}
      </div>
      <div class="penv-meta">
        <span>${hw.taskCount} заданий</span>
        <span class="${dLeft <= 1 && isActive ? 'sd-dl-urgent' : ''}">${esc(dl)}</span>
        ${hw.results ? `<span class="${hw.results.pct >= 70 ? 'penv-pass' : 'penv-fail'}">${hw.results.pct}%</span>` : ''}
      </div>
      ${hw.reason ? `<div class="penv-reason">${esc(hw.reason)}</div>` : ''}
      <div class="penv-actions">
        ${isActive
          ? `<button class="btn-primary penv-open-btn" data-hw-id="${esc(hw.id)}">Выполнить</button>`
          : ''}
        ${hw.originalHomeworkId
          ? `<button class="btn-ghost penv-orig-btn" data-orig-id="${esc(hw.originalHomeworkId)}">Исходное ДЗ →</button>`
          : ''}
      </div>
    </div>`;
  }

  return { render };
})();
