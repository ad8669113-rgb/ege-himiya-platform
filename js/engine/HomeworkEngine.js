'use strict';
const HomeworkEngine = (() => {
  const MAX_HW            = 50;
  const DEFAULT_DEADLINE  = 7; // days

  function genId() {
    return 'hw_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  }

  function makeTitle({ title, lines }) {
    if (title) return title;
    if (lines && lines.length === 1) return `ДЗ: Задание ${lines[0]}`;
    if (lines && lines.length > 1) {
      const shown = lines.slice(0, 3).join(', ');
      return `ДЗ: Линии ${shown}${lines.length > 3 ? '…' : ''}`;
    }
    return 'Домашнее задание по химии';
  }

  // Status is recomputed at read time so deadlines expire automatically
  function effectiveStatus(hw) {
    if (hw.status === 'completed') return 'completed';
    if (hw.deadline && Date.now() > hw.deadline) return 'expired';
    return 'active';
  }

  // Remove oldest homeworks to keep total count under MAX_HW.
  // Prefers archived (completed/expired) over active; falls back to oldest
  // active when there are not enough archived entries to satisfy removeCount.
  function pruneIfNeeded() {
    const map = StorageManager.getAllHomeworks(); // lightweight metadata
    const all = Object.values(map);
    if (all.length < MAX_HW) return;
    const removeCount = all.length - MAX_HW + 1;
    const archived = all
      .filter(h => effectiveStatus(h) !== 'active')
      .sort((a, b) => (a.completedAt || a.deadline) - (b.completedAt || b.deadline));
    const candidates = archived.length >= removeCount
      ? archived
      : [
          ...archived,
          ...all
            .filter(h => effectiveStatus(h) === 'active')
            .sort((a, b) => a.createdAt - b.createdAt),
        ];
    candidates.slice(0, removeCount).forEach(h => StorageManager.removeHomework(h.id));
  }

  return {
    // ── Create ────────────────────────────────────────────────────────
    //
    // config:
    //   title        string      optional display name
    //   lines        number[]    EGE task numbers; [] = all
    //   topics       string[]    [] = all
    //   sections     string[]    [] = all
    //   difficulty   string[]    [] = all
    //   count        number      tasks to pick; default 10
    //   mode         'training'|'exam'   default 'training'
    //   deadlineDays number      days until deadline; default 7
    //   excludeSeen  boolean     default false
    async create(config = {}) {
      const {
        studentId    = null,
        title,
        lines        = [],
        topics       = [],
        sections     = [],
        difficulty   = [],
        count        = 10,
        mode         = 'training',
        deadlineDays = DEFAULT_DEADLINE,
        excludeSeen  = false,
      } = config;

      const session = mode === 'exam'
        ? await SessionGenerator.generateExam({ lines, excludeSeen })
        : await SessionGenerator.generateTraining({ lines, topics, sections, difficulty, count, excludeSeen });

      if (session.tasks.length === 0) {
        throw new Error('Нет заданий, удовлетворяющих выбранным фильтрам');
      }

      const now = Date.now();
      const hw = {
        id:          genId(),
        studentId,
        title:       makeTitle({ title, lines }),
        createdAt:   now,
        deadline:    now + deadlineDays * 86400000,
        mode,
        config:      { lines, topics, sections, difficulty, count, deadlineDays, excludeSeen },
        tasks:       session.tasks,
        taskIds:     session.tasks.map(t => t.id),
        taskCount:   session.tasks.length,
        lineNums:    session.lineNums,
        status:      'active',
        completedAt: null,
        results:     null,
      };

      pruneIfNeeded();
      StorageManager.saveHomework(hw);
      EventBus.emit('homework:created', { id: hw.id, title: hw.title, taskCount: hw.taskCount, deadline: hw.deadline });
      return hw;
    },

    // ── Read ──────────────────────────────────────────────────────────

    // Returns full homework with tasks (status recomputed)
    get(id) {
      const hw = StorageManager.getHomework(id);
      if (hw) hw.status = effectiveStatus(hw);
      return hw;
    },

    // Active: deadline not passed, not completed; nearest deadline first.
    // studentId — optional filter; omit to return all students' active HW.
    getActive(studentId) {
      const all = Object.values(StorageManager.getAllHomeworks())
        .filter(hw => effectiveStatus(hw) === 'active');
      const rows = studentId != null
        ? all.filter(hw => hw.studentId === studentId)
        : all;
      return rows
        .map(hw => ({ ...hw, status: 'active' }))
        .sort((a, b) => a.deadline - b.deadline);
    },

    // Archive: completed or expired; newest first.
    // studentId — optional filter; omit to return all students' archived HW.
    getArchive(studentId) {
      const all = Object.values(StorageManager.getAllHomeworks())
        .filter(hw => effectiveStatus(hw) !== 'active');
      const rows = studentId != null
        ? all.filter(hw => hw.studentId === studentId)
        : all;
      return rows
        .map(hw => ({ ...hw, status: effectiveStatus(hw) }))
        .sort((a, b) => b.createdAt - a.createdAt);
    },

    isComplete(id) {
      const hw = this.get(id);
      return hw !== null && hw.status === 'completed';
    },

    // ── Complete ──────────────────────────────────────────────────────
    //
    // results: { correct: number, total: number }  (optional)
    // Returns true if state changed, false if already completed / not found
    complete(id, results = null) {
      const hw = StorageManager.getHomework(id);
      if (!hw || hw.status === 'completed') return false;
      hw.status      = 'completed';
      hw.completedAt = Date.now();
      hw.results     = results
        ? { correct: results.correct, total: results.total,
            pct: results.total > 0 ? Math.round(results.correct / results.total * 100) : 0 }
        : null;
      StorageManager.saveHomework(hw);
      EventBus.emit('homework:completed', { id, results: hw.results });
      return true;
    },

    // ── Delete ────────────────────────────────────────────────────────

    remove(id) {
      StorageManager.removeHomework(id);
      EventBus.emit('homework:removed', { id });
    },
  };
})();
