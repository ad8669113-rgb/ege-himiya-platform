'use strict';
const ProgressView = (() => {
  const esc = s => TaskRenderer.esc(s);

  function render(studentId, container, onBack) {
    const back       = onBack || (() => StudentDashboard.render(container));
    const summary    = AnalyticsEngine.getSummary(studentId);
    const weakLines  = AnalyticsEngine.getWeakLines(studentId, 10);
    const weakTopics = AnalyticsEngine.getWeakTopics(studentId, 10);
    const trend      = AnalyticsEngine.getProgressTrend(studentId);
    const byDiff     = AnalyticsEngine.getStatsByDifficulty(studentId);
    const pct        = summary.overall.pct;
    const color      = pct >= 80 ? 'var(--success)' : pct >= 50 ? 'var(--warn)' : 'var(--error)';

    container.innerHTML = `<div class="pv-root">
      <div class="pv-topbar">
        <button class="btn-ghost" id="pvBack">← Назад</button>
        <h2 class="pv-title">Прогресс</h2>
      </div>

      <div class="pv-stats-row">
        ${statBox(pct + '%',                      'Результат',  color)}
        ${statBox(String(summary.overall.correct), 'Верно',     'var(--success)')}
        ${statBox(String(summary.overall.total),   'Всего',     'var(--primary)')}
        ${statBox(String(summary.topicCount),      'Тем',       'var(--text-muted)')}
      </div>

      ${trend.length > 1 ? `
      <section class="sd-section">
        <h3 class="sd-section-title">Динамика</h3>
        ${renderSparkline(trend)}
      </section>` : ''}

      ${Object.keys(byDiff).length ? `
      <section class="sd-section">
        <h3 class="sd-section-title">По сложности</h3>
        ${Object.entries(byDiff).map(([d, v]) => `
          <div class="sd-weak-row">
            <span class="train-diff ${esc(d)}" style="min-width:80px;flex-shrink:0">${esc(d)}</span>
            <div class="sd-weak-bar-wrap">
              <div class="sd-weak-bar ${v.pct < 50 ? 'sd-weak-bad' : ''}" style="width:${Math.max(v.pct,2)}%"></div>
            </div>
            <span class="sd-weak-pct">${v.pct}% (${v.correct}/${v.total})</span>
          </div>`).join('')}
      </section>` : ''}

      <section class="sd-section">
        <h3 class="sd-section-title">Слабые линии</h3>
        ${weakLines.length
          ? weakLines.map(w => `<div class="sd-weak-row">
              <span class="sd-weak-line">Линия ${w.line}</span>
              <div class="sd-weak-bar-wrap">
                <div class="sd-weak-bar ${w.pct < 50 ? 'sd-weak-bad' : ''}" style="width:${Math.max(w.pct,2)}%"></div>
              </div>
              <span class="sd-weak-pct ${w.pct < 50 ? 'sd-pct-bad' : ''}">${w.pct}% (${w.correct}/${w.total})</span>
            </div>`).join('')
          : '<p class="sd-empty">Нет данных</p>'}
      </section>

      <section class="sd-section">
        <h3 class="sd-section-title">Слабые темы</h3>
        ${weakTopics.length
          ? weakTopics.map(t => `<div class="sd-weak-row">
              <span class="sd-weak-label">${esc(t.topic)}</span>
              <div class="sd-weak-bar-wrap">
                <div class="sd-weak-bar ${t.pct < 50 ? 'sd-weak-bad' : ''}" style="width:${Math.max(t.pct,2)}%"></div>
              </div>
              <span class="sd-weak-pct ${t.pct < 50 ? 'sd-pct-bad' : ''}">${t.pct}%</span>
            </div>`).join('')
          : '<p class="sd-empty">Нет данных</p>'}
      </section>
    </div>`;

    container.querySelector('#pvBack').addEventListener('click', back);
  }

  function statBox(val, label, color) {
    return `<div class="pv-stat-box">
      <span class="pv-stat-val" style="color:${color}">${esc(val)}</span>
      <span class="pv-stat-label">${esc(label)}</span>
    </div>`;
  }

  function renderSparkline(trend) {
    // В-5: pad left/right so edge labels aren't clipped
    const W = 560, H = 72, PAD = 24, n = trend.length;
    const inner = W - 2 * PAD;
    const xOf = i => n > 1 ? PAD + i * inner / (n - 1) : W / 2;
    const yOf = d => H - Math.max(d.pct / 100 * H, 3);

    const pts = trend.map((d, i) => `${xOf(i).toFixed(1)},${yOf(d).toFixed(1)}`).join(' ');
    const dots = trend.map((d, i) =>
      `<circle cx="${xOf(i).toFixed(1)}" cy="${yOf(d).toFixed(1)}" r="4" class="sp-dot"/>`
    ).join('');
    const labels = trend
      .filter((_, i) => i === 0 || i === n - 1 || n <= 6)
      .map((d, _, arr) => {
        const i = trend.indexOf(d);
        const anchor = i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle';
        return `<text x="${xOf(i).toFixed(1)}" y="${H + 17}" text-anchor="${anchor}" class="sp-label">${esc(d.date.slice(5))}</text>`;
      }).join('');

    return `<div class="sp-wrap">
      <svg viewBox="0 0 ${W} ${H + 22}" class="sp-svg">
        <polyline points="${pts}" class="sp-line"/>
        ${dots}
        ${labels}
      </svg>
    </div>`;
  }

  return { render };
})();
