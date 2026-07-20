'use strict';
const StudentDashboard = (() => {
  const esc = s => TaskRenderer.esc(s);

  function fmtDeadline(ms) {
    const days = Math.ceil((ms - Date.now()) / 86400000);
    if (days < 0)  return 'Просрочено';
    if (days === 0) return 'Сегодня';
    if (days === 1) return 'Завтра';
    return `Через ${days} дн.`;
  }

  // Auto-create penalties for expired HW that don't have one yet.
  function ensurePenalties(studentId) {
    const arch = HomeworkEngine.getArchive(studentId);
    const existingOrigIds = new Set(
      PenaltyEngine.getPenalties(studentId).map(p => p.originalHomeworkId).filter(Boolean)
    );
    const needed = arch.filter(hw =>
      hw.type !== 'penalty' &&
      PenaltyEngine.shouldPenalize(hw) &&
      !existingOrigIds.has(hw.id)
    );
    return Promise.all(needed.map(hw => PenaltyEngine.createFrom(hw)));
  }

  function render(container) {
    const student = StudentProfile.getActive();
    if (!student) {
      container.innerHTML = renderNoStudent();
      attachNoStudent(container);
      return;
    }
    ensurePenalties(student.id).then(() => {
      container.innerHTML = renderDashboard(student);
      attachDashboard(container, student);
    });
  }

  // ── No-student screen ──────────────────────────────────────────────────────

  function renderNoStudent() {
    const list = StudentProfile.list();
    // С-6: improved first screen layout
    return `<div class="sd-no-student">
      <div class="sd-welcome">
        <div class="sd-welcome-hero">
          <div class="sd-welcome-icon">📚</div>
          <h2>Режим ученика</h2>
          <p class="sd-welcome-sub">Выполняйте домашние задания и следите за прогрессом</p>
        </div>
        ${list.length ? `
        <div class="sd-welcome-section-label">Выберите профиль</div>
        <div class="sd-student-list">
          ${list.map(s => `
            <button class="sd-pick-btn" data-id="${esc(s.id)}">
              <span class="sd-pick-avatar">${esc(s.name[0].toUpperCase())}</span>
              <span class="sd-pick-name">${esc(s.name)}</span>
            </button>`).join('')}
        </div>` : ''}
        <div class="sd-welcome-section-label">${list.length ? 'Или создайте нового' : 'Создайте профиль'}</div>
        <div class="sd-create-row">
          <input class="sd-name-input" type="text" placeholder="Имя ученика" maxlength="50" autocomplete="off">
          <button class="btn-primary sd-create-btn">Создать</button>
        </div>
        <button class="btn-ghost sd-back-home">← На главную</button>
      </div>
    </div>`;
  }

  function attachNoStudent(container) {
    container.querySelectorAll('.sd-pick-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        StudentProfile.setActive(btn.dataset.id);
        render(container);
      });
    });
    const input     = container.querySelector('.sd-name-input');
    const createBtn = container.querySelector('.sd-create-btn');
    if (createBtn) createBtn.addEventListener('click', () => {
      const name = input ? input.value.trim() : '';
      if (!name) { if (input) input.focus(); return; }
      try {
        const s = StudentProfile.create(name);
        StudentProfile.setActive(s.id);
        render(container);
      } catch(e) { alert(e.message); }
    });
    if (input) input.addEventListener('keydown', e => { if (e.key === 'Enter') createBtn.click(); });
    const homeBtn = container.querySelector('.sd-back-home');
    if (homeBtn) homeBtn.addEventListener('click', () => App.goHome());
  }

  // ── Main dashboard ─────────────────────────────────────────────────────────

  function renderDashboard(student) {
    const activeHW   = HomeworkEngine.getActive(student.id);
    const penalties  = PenaltyEngine.getPenalties(student.id).filter(p => p.status === 'active');
    const summary    = AnalyticsEngine.getSummary(student.id);
    const weakLines  = AnalyticsEngine.getWeakLines(student.id, 3);
    const weakTopics = AnalyticsEngine.getWeakTopics(student.id, 3);
    const hasData    = summary.overall.total > 0;
    const pct        = summary.overall.pct;
    const color      = pct >= 80 ? 'var(--success)' : pct >= 50 ? 'var(--warn)' : 'var(--error)';

    // К-2: topbar split into two rows for mobile
    return `<div class="sd-root">
      <div class="sd-topbar">
        <div class="sd-topbar-row1">
          <button class="btn-ghost" id="sdHome">← Главная</button>
          <div class="sd-student-pill">
            <span class="sd-avatar-sm">${esc(student.name[0].toUpperCase())}</span>
            <span class="sd-pill-name">${esc(student.name)}</span>
          </div>
          <button class="btn-ghost sd-switch-btn" id="sdSwitch" title="Сменить ученика">↔ Сменить</button>
        </div>
        <div class="sd-topbar-row2">
          <button class="btn-secondary sd-nav-btn" id="sdProgress">Прогресс</button>
          <button class="btn-secondary sd-nav-btn ${penalties.length ? 'sd-pen-btn-active' : ''}" id="sdPenalties">
            Штрафы${penalties.length ? ` <span class="sd-pen-count">${penalties.length}</span>` : ''}
          </button>
        </div>
      </div>

      ${penalties.length ? `
      <div class="sd-pen-banner">
        <span class="sd-pen-icon">!</span>
        <span>Штрафные задания: <strong>${penalties.length}</strong> — выполните до дедлайна</span>
      </div>` : ''}

      <div class="sd-grid">
        <main class="sd-main">
          <section class="sd-section">
            <h3 class="sd-section-title">Домашние задания</h3>
            ${activeHW.length
              ? activeHW.map(hw => renderHWCard(hw)).join('')
              : '<p class="sd-empty">Нет активных домашних заданий</p>'}
          </section>
        </main>

        <aside class="sd-aside">
          <section class="sd-section">
            <h3 class="sd-section-title">Общий прогресс</h3>
            ${hasData
              ? `<div class="sd-overall">
                   <span class="sd-overall-pct" style="color:${color}">${pct}%</span>
                   <span class="sd-overall-sub">${summary.overall.correct} / ${summary.overall.total} верно</span>
                 </div>`
              : '<p class="sd-empty">Ещё нет решённых заданий</p>'}
          </section>
          ${hasData ? `
          <section class="sd-section">
            <h3 class="sd-section-title">Слабые линии</h3>
            ${weakLines.length
              ? weakLines.map(w => weakRow(`Линия ${w.line}`, w.pct, true)).join('')
              : '<p class="sd-empty">Нет данных</p>'}
          </section>
          <section class="sd-section">
            <h3 class="sd-section-title">Слабые темы</h3>
            ${weakTopics.length
              ? weakTopics.map(t => weakRow(t.topic, t.pct, false)).join('')
              : '<p class="sd-empty">Нет данных</p>'}
          </section>` : ''}
        </aside>
      </div>
    </div>`;
  }

  function renderHWCard(hw) {
    const dl     = fmtDeadline(hw.deadline);
    const urgent = hw.deadline - Date.now() < 86400000 * 2;
    const isPen  = hw.type === 'penalty';
    return `<div class="sd-hw-card ${urgent ? 'sd-hw-urgent' : ''} ${isPen ? 'sd-hw-pen' : ''}">
      <div class="sd-hw-top">
        ${isPen ? '<span class="sd-badge-pen">Штраф</span>' : ''}
        <span class="sd-hw-title">${esc(hw.title)}</span>
      </div>
      <div class="sd-hw-meta">
        <span>${hw.taskCount} заданий</span>
        <span class="${urgent ? 'sd-dl-urgent' : 'sd-dl'}">${esc(dl)}</span>
      </div>
      <button class="btn-primary sd-hw-btn" data-hw-id="${esc(hw.id)}">Начать</button>
    </div>`;
  }

  function weakRow(label, pct, isLine) {
    const bad = pct < 50;
    return `<div class="sd-weak-row">
      <span class="sd-weak-label ${isLine ? 'sd-weak-line' : ''}">${esc(String(label))}</span>
      <div class="sd-weak-bar-wrap">
        <div class="sd-weak-bar ${bad ? 'sd-weak-bad' : ''}" style="width:${Math.max(pct, 2)}%"></div>
      </div>
      <span class="sd-weak-pct ${bad ? 'sd-pct-bad' : ''}">${pct}%</span>
    </div>`;
  }

  function attachDashboard(container, student) {
    const on = (id, fn) => { const el = container.querySelector(id); if (el) el.addEventListener('click', fn); };
    on('#sdHome',      () => App.goHome());
    // С-4: confirm before switching student
    on('#sdSwitch',    () => {
      if (confirm('Сменить ученика?')) { StorageManager.clearActiveStudent(); render(container); }
    });
    on('#sdProgress',  () => ProgressView.render(student.id, container));
    // С-2: penalties always accessible
    on('#sdPenalties', () => PenaltyView.render(student.id, container));
    container.querySelectorAll('.sd-hw-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        HomeworkView.open(btn.dataset.hwId, student.id, container, () => render(container));
      });
    });
  }

  return { render };
})();
