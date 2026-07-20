'use strict';
const SessionGenerator = (() => {
  function genId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  // Load tasks from specified lines ([] = all enabled lines)
  async function loadFromLines(lineNums) {
    const allLines = RegistryManager.getLines();
    const targets = lineNums && lineNums.length > 0
      ? allLines.filter(e => lineNums.includes(e.egeTaskNumber))
      : allLines;
    const batches = await Promise.all(targets.map(e => TaskLoader.loadLine(e.egeTaskNumber)));
    return batches.flat();
  }

  // Pick up to n items at random; n=0 means all
  function pickRandom(arr, n) {
    const shuffled = ShuffleEngine.shuffleArray(arr);
    return (n > 0 && n < shuffled.length) ? shuffled.slice(0, n) : shuffled;
  }

  return {
    // ── Training mode ────────────────────────────────────────────────
    //
    // config:
    //   lines       number[]   EGE task numbers to include; [] = all
    //   count       number     tasks to pick; 0 = all matching
    //   difficulty  string[]   ['лёгкий','средний',...]; [] = all
    //   topics      string[]   exact topic strings; [] = all
    //   sections    string[]   chemistrySection values; [] = all
    //   excludeSeen boolean    skip already-completed tasks (default true)
    //   resetSeen   boolean    clear history before generating (default false)
    async generateTraining(config = {}) {
      const {
        lines      = [],
        count      = 0,
        difficulty = [],
        topics     = [],
        sections   = [],
        excludeSeen = true,
        resetSeen   = false,
      } = config;

      if (resetSeen) DeduplicationEngine.reset();

      let tasks = await loadFromLines(lines);
      tasks = FilterEngine.apply(tasks, { lines, difficulty, topics, sections });
      if (excludeSeen) tasks = DeduplicationEngine.filter(tasks);
      tasks = pickRandom(tasks, count);

      const session = {
        id:        genId(),
        mode:      'training',
        config,
        tasks,
        taskOrder: ShuffleEngine.shuffleArray(tasks.map((_, i) => i)),
        timestamp: Date.now(),
        lineNums:  [...new Set(tasks.map(t => t.egeTaskNumber))].sort((a, b) => a - b),
      };

      StorageManager.pushTraining({
        id:        session.id,
        timestamp: session.timestamp,
        taskCount: tasks.length,
        lineNums:  session.lineNums,
        config,
      });

      EventBus.emit('session:generated', { mode: 'training', id: session.id, count: tasks.length });
      return session;
    },

    // ── Exam mode ────────────────────────────────────────────────────
    //
    // config:
    //   lines       number[]   lines to include; [] = all 34
    //   excludeSeen boolean    prefer unseen tasks per line (default true)
    async generateExam(config = {}) {
      const {
        lines       = [],
        excludeSeen = true,
      } = config;

      const allLines = RegistryManager.getLines();
      const targets  = lines.length > 0
        ? allLines.filter(e => lines.includes(e.egeTaskNumber))
        : allLines;

      // Load all lines in parallel (TaskLoader caches; parallel = faster on cold start)
      const lineData = await Promise.all(
        targets.map(e => TaskLoader.loadLine(e.egeTaskNumber))
      );

      // Pick one task per line (synchronous after loading)
      const tasks = [];
      for (const pool of lineData) {
        let candidates = pool;
        if (excludeSeen) {
          const unseen = DeduplicationEngine.filter(candidates);
          if (unseen.length > 0) candidates = unseen;
          // else fall back to full pool so the line is always represented
        }
        const picked = ShuffleEngine.shuffleArray(candidates);
        if (picked.length > 0) tasks.push(picked[0]);
      }

      const session = {
        id:        genId(),
        mode:      'exam',
        config,
        tasks,
        taskOrder: tasks.map((_, i) => i), // lines keep their natural order in exam
        timestamp: Date.now(),
        lineNums:  tasks.map(t => t.egeTaskNumber),
      };

      StorageManager.pushExam({
        id:        session.id,
        timestamp: session.timestamp,
        taskCount: tasks.length,
        lineNums:  session.lineNums,
        config,
      });

      EventBus.emit('session:generated', { mode: 'exam', id: session.id, count: tasks.length });
      return session;
    },

    // ── Post-session ─────────────────────────────────────────────────

    // Call when the user has completed a session to mark its tasks as seen
    markCompleted(session) {
      if (!session || !Array.isArray(session.tasks)) return;
      DeduplicationEngine.markSeen(session.tasks.map(t => t.id));
      EventBus.emit('session:completed', { id: session.id, count: session.tasks.length });
    },

    // ── History ──────────────────────────────────────────────────────

    getLastTrainings(n = 5) { return StorageManager.getHistory().trainings.slice(0, n); },
    getLastExams(n = 5)     { return StorageManager.getHistory().exams.slice(0, n); },
    clearHistory()           { StorageManager.clearHistory(); },

    // ── Introspection ────────────────────────────────────────────────

    // Returns sets of unique values available across the given lines ([] = all)
    // Useful for building filter UIs
    async getFilterOptions(lines = []) {
      const tasks = await loadFromLines(lines);
      return {
        lines:      [...new Set(tasks.map(t => t.egeTaskNumber))].sort((a, b) => a - b),
        difficulty: DifficultyEngine.getAll().filter(d => tasks.some(t => t.difficulty === d)),
        topics:     [...new Set(tasks.map(t => t.topic))].sort(),
        sections:   [...new Set(tasks.map(t => t.chemistrySection))].sort(),
      };
    },
  };
})();
