'use strict';
const TaskRenderer = (() => {
  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function extractNum(str) { return AnswerChecker.extractNum(str); }

  // ─── Widget renderers ────────────────────────────────────────────────────

  function widgetChoice(task) {
    const choices = task.answerChoices || [];
    return `<div class="widget-choice">
      ${choices.map(c => `
        <label class="choice-label">
          <input type="checkbox" class="choice-cb" value="${esc(extractNum(c))}">
          <span>${esc(c)}</span>
        </label>`).join('')}
    </div>`;
  }

  function widgetOrder(task) {
    const choices = task.answerChoices || [];
    const ca = String(task.correctAnswer || '').replace(/\D/g, '');
    const slots = ca.length || 3;
    const opts = choices.map(c => `<option value="${esc(extractNum(c))}">${esc(c)}</option>`).join('');
    let rows = '';
    for (let i = 0; i < slots; i++) {
      rows += `<div class="order-row">
        <span class="order-pos">${i + 1}.</span>
        <select class="order-select">
          <option value="">— выберите —</option>
          ${opts}
        </select>
      </div>`;
    }
    return `<div class="widget-order">
      <p class="widget-hint">Выберите элементы в правильном порядке:</p>
      <div class="order-choices">
        ${choices.map(c => `<span class="order-ref">${esc(c)}</span>`).join('')}
      </div>
      <div class="order-inputs">${rows}</div>
    </div>`;
  }

  function widgetMatch(task) {
    const sources = task.sourceSubstances || [];
    const options = task.matchingOptions || [];
    const opts = options.map(o => `<option value="${esc(extractNum(o))}">${esc(o)}</option>`).join('');
    return `<div class="widget-match">
      <div class="match-legend">
        <span>Вещество</span><span>Реагенты</span>
      </div>
      ${sources.map((src, i) => `
        <div class="match-row">
          <span class="match-left">${esc(src)}</span>
          <select class="match-select" data-pos="${i}">
            <option value="">—</option>
            ${opts}
          </select>
        </div>`).join('')}
    </div>`;
  }

  function widgetReact(task) {
    const sources = task.sourceSubstances || [];
    const products = task.reactionProducts || [];
    const opts = products.map((p, j) => `<option value="${j + 1}">${j + 1}. ${esc(p)}</option>`).join('');
    return `<div class="widget-match">
      <div class="match-legend">
        <span>Реагенты</span><span>Продукты реакции</span>
      </div>
      ${sources.map((src, i) => `
        <div class="match-row">
          <span class="match-left">${esc(src)}</span>
          <select class="match-select" data-pos="${i}">
            <option value="">—</option>
            ${opts}
          </select>
        </div>`).join('')}
    </div>`;
  }

  function widgetNumber(task) {
    return `<div class="widget-number">
      <label class="number-label">Ответ:</label>
      <input type="text" class="number-input" placeholder="Введите число" autocomplete="off">
    </div>`;
  }

  function widgetOpen(task) {
    const sol = esc(task.detailedSolution || '');
    const errors = esc(task.typicalErrors || '');
    return `<div class="widget-open">
      <p class="open-hint">Решите задание самостоятельно, затем сравните с эталоном.</p>
      <button class="btn-show-sol btn-secondary">Показать эталонное решение</button>
      <div class="solution-block hidden">
        <h4>Решение:</h4>
        <pre class="solution-pre">${sol}</pre>
        ${errors ? `<h4>Типичные ошибки:</h4><p class="errors-text">${errors}</p>` : ''}
        <div class="self-check-row">
          <span>Вы ответили верно?</span>
          <button class="btn-self" data-val="true">Да</button>
          <button class="btn-self" data-val="false">Нет</button>
        </div>
      </div>
    </div>`;
  }

  // ─── Answer extraction from DOM ─────────────────────────────────────────

  function getAnswer(container, type) {
    switch (type) {
      case 'CHOICE': {
        const checked = container.querySelectorAll('.choice-cb:checked');
        return Array.from(checked).map(cb => cb.value).sort().join('');
      }
      case 'ORDER': {
        const selects = container.querySelectorAll('.order-select');
        return Array.from(selects).map(s => s.value).join('');
      }
      case 'MATCH':
      case 'REACT': {
        const selects = container.querySelectorAll('.match-select');
        return Array.from(selects).map(s => s.value).join('');
      }
      case 'NUMBER': {
        const inp = container.querySelector('.number-input');
        return inp ? inp.value.trim() : '';
      }
      default:
        return '';
    }
  }

  // ─── Main render ─────────────────────────────────────────────────────────

  function renderWidget(task, type) {
    switch (type) {
      case 'CHOICE':    return widgetChoice(task);
      case 'ORDER':     return widgetOrder(task);
      case 'MATCH':     return widgetMatch(task);
      case 'REACT':     return widgetReact(task);
      case 'NUMBER':    return widgetNumber(task);
      case 'OPEN':
      case 'OPEN_REACT': return widgetOpen(task);
      default:          return widgetOpen(task);
    }
  }

  return { renderWidget, getAnswer, esc };
})();
