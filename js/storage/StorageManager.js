'use strict';
const StorageManager = (() => {
  const PREFIX = 'ege_chem::';
  let _seenCache = null; // in-memory cache for seen task IDs

  function key(name) { return PREFIX + name; }

  function get(name, def) {
    try {
      const raw = localStorage.getItem(key(name));
      return raw !== null ? JSON.parse(raw) : def;
    } catch { return def; }
  }

  function set(name, val) {
    try { localStorage.setItem(key(name), JSON.stringify(val)); }
    catch (e) { console.error('[Storage] write error', e); }
  }

  return {
    getProgress(lineNum) {
      return get(`progress::${lineNum}`, { total: 0, correct: 0, lastSeen: null });
    },

    saveResult(lineNum, isCorrect) {
      const p = this.getProgress(lineNum);
      p.total++;
      if (isCorrect) p.correct++;
      p.lastSeen = Date.now();
      set(`progress::${lineNum}`, p);
      EventBus.emit('progress:saved', { lineNum, isCorrect, progress: p });
    },

    getAllProgress() {
      const result = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX + 'progress::')) {
          const lineNum = Number(k.replace(PREFIX + 'progress::', ''));
          result[lineNum] = this.getProgress(lineNum);
        }
      }
      return result;
    },

    clearAll() {
      _seenCache = null; // invalidate cache before wiping storage
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX)) toRemove.push(k);
      }
      toRemove.forEach(k => localStorage.removeItem(k));
    },

    // ── Seen task IDs (for cross-session deduplication) ───────────────

    getSeenIds() {
      if (_seenCache === null) _seenCache = new Set(get('seen::ids', []));
      return _seenCache;
    },

    addSeenIds(ids) {
      const seen = this.getSeenIds(); // returns live cache reference
      ids.forEach(id => seen.add(id)); // mutates cache in-place
      set('seen::ids', Array.from(seen));
    },

    clearSeenIds() {
      _seenCache = new Set();
      set('seen::ids', []);
    },

    // ── Session history ───────────────────────────────────────────────

    getHistory() {
      return get('session::history', { trainings: [], exams: [] });
    },

    _pushToHistory(listKey, entry) {
      const h = this.getHistory();
      h[listKey].unshift(entry);
      if (h[listKey].length > 20) h[listKey].length = 20;
      set('session::history', h);
    },

    pushTraining(entry) { this._pushToHistory('trainings', entry); },
    pushExam(entry)     { this._pushToHistory('exams', entry); },

    clearHistory() {
      set('session::history', { trainings: [], exams: [] });
      this.clearSeenIds();
    },

    // ── Homework storage ──────────────────────────────────────────────
    //
    // Index: ege_chem::hw::ids  — array of lightweight metadata (no tasks)
    // Data:  ege_chem::hw::{id} — full homework object including tasks

    _getHwIndex() {
      return get('hw::ids', []);
    },

    _setHwIndex(index) {
      set('hw::ids', index);
    },

    // Returns {[id]: metadata} — lightweight, no task objects
    getAllHomeworks() {
      const result = {};
      this._getHwIndex().forEach(m => { result[m.id] = m; });
      return result;
    },

    // Returns full homework with tasks, or null
    getHomework(id) {
      return get(`hw::${id}`, null);
    },

    saveHomework(hw) {
      set(`hw::${hw.id}`, hw);
      const meta = {
        id:                 hw.id,
        title:              hw.title,
        createdAt:          hw.createdAt,
        deadline:           hw.deadline,
        status:             hw.status,
        completedAt:        hw.completedAt,
        taskCount:          hw.taskCount,
        taskIds:            hw.taskIds,
        lineNums:           hw.lineNums,
        mode:               hw.mode,
        results:            hw.results,
        studentId:          hw.studentId          || null,
        type:               hw.type               || 'homework',
        originalHomeworkId: hw.originalHomeworkId || null,
      };
      const index = this._getHwIndex();
      const pos = index.findIndex(e => e.id === hw.id);
      if (pos >= 0) index[pos] = meta; else index.push(meta);
      this._setHwIndex(index);
    },

    removeHomework(id) {
      try { localStorage.removeItem(key(`hw::${id}`)); } catch {}
      this._setHwIndex(this._getHwIndex().filter(e => e.id !== id));
    },

    // ── Student profiles ──────────────────────────────────────────────
    //
    // ege_chem::students::ids   — array of student IDs
    // ege_chem::student::{id}   — { id, name, createdAt, updatedAt }
    // ege_chem::active_student  — currently active studentId

    _getStudentIndex()     { return get('students::ids', []); },
    _setStudentIndex(ids)  { set('students::ids', ids); },

    getStudentProfile(id)  { return get(`student::${id}`, null); },

    saveStudentProfile(profile) {
      set(`student::${profile.id}`, profile);
      const ids = this._getStudentIndex();
      if (!ids.includes(profile.id)) { ids.push(profile.id); this._setStudentIndex(ids); }
    },

    removeStudentProfile(id) {
      try { localStorage.removeItem(key(`student::${id}`)); } catch {}
      this._setStudentIndex(this._getStudentIndex().filter(s => s !== id));
    },

    getActiveStudentId()   { return get('active_student', null); },
    setActiveStudentId(id) { set('active_student', id); },
    clearActiveStudent()   { try { localStorage.removeItem(key('active_student')); } catch {} },

    // ── Student-scoped progress ───────────────────────────────────────
    //
    // ege_chem::{studentId}::progress::{lineNum}

    getStudentProgress(studentId, lineNum) {
      return get(`${studentId}::progress::${lineNum}`, { total: 0, correct: 0, lastSeen: null });
    },

    saveStudentResult(studentId, lineNum, isCorrect) {
      const p = this.getStudentProgress(studentId, lineNum);
      p.total++; if (isCorrect) p.correct++; p.lastSeen = Date.now();
      set(`${studentId}::progress::${lineNum}`, p);
      EventBus.emit('student:result:saved', { studentId, lineNum, isCorrect });
    },

    getAllStudentProgress(studentId) {
      const prefix = PREFIX + studentId + '::progress::';
      const result = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(prefix)) {
          const lineNum = Number(k.slice(prefix.length));
          try { result[lineNum] = JSON.parse(localStorage.getItem(k)); }
          catch { result[lineNum] = { total: 0, correct: 0, lastSeen: null }; }
        }
      }
      return result;
    },

    // ── Per-task aggregated statistics ────────────────────────────────
    //
    // Incremental aggregates per topic/section/difficulty/day — no raw
    // records are stored so writes stay O(1) regardless of history size.
    //
    // ege_chem::{studentId}::stat::topic::{topic}       — {topic, total, correct}
    // ege_chem::{studentId}::stat::section::{section}   — {section, total, correct}
    // ege_chem::{studentId}::stat::diff::{difficulty}   — {difficulty, total, correct}
    // ege_chem::{studentId}::stat::daily::{YYYY-MM-DD}  — {date, total, correct}
    // ege_chem::{studentId}::wrong_tasks                — taskId[] (for PenaltyEngine)

    saveTaskResult({ studentId, taskId, line, topic, section, difficulty, isCorrect }) {
      const d   = new Date();
      const day = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

      function bump(name, extra) {
        const v = get(name, Object.assign({ total: 0, correct: 0 }, extra));
        v.total++; if (isCorrect) v.correct++;
        set(name, v);
      }
      bump(`${studentId}::stat::topic::${topic}`,     { topic });
      bump(`${studentId}::stat::section::${section}`, { section });
      bump(`${studentId}::stat::diff::${difficulty}`,  { difficulty });
      bump(`${studentId}::stat::daily::${day}`,        { date: day });

      if (!isCorrect && taskId) {
        const wt = new Set(get(`${studentId}::wrong_tasks`, []));
        wt.add(taskId);
        set(`${studentId}::wrong_tasks`, Array.from(wt));
      }
    },

    getWrongTasks(studentId) { return get(`${studentId}::wrong_tasks`, []); },

    _scanStats(studentId, cat) {
      const prefix = PREFIX + studentId + `::stat::${cat}::`;
      const out = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(prefix)) {
          try { out.push(JSON.parse(localStorage.getItem(k))); } catch {}
        }
      }
      return out;
    },

    getAllTopicStats(studentId)      { return this._scanStats(studentId, 'topic'); },
    getAllSectionStats(studentId)    { return this._scanStats(studentId, 'section'); },
    getAllDifficultyStats(studentId) { return this._scanStats(studentId, 'diff'); },
    getAllDailyStats(studentId) {
      return this._scanStats(studentId, 'daily').sort((a, b) => a.date.localeCompare(b.date));
    },

    // Remove all data keys scoped to a student (profiles and index handled separately)
    clearStudentData(studentId) {
      const prefix = PREFIX + studentId + '::';
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(prefix)) toRemove.push(k);
      }
      toRemove.forEach(k => localStorage.removeItem(k));
    },
  };
})();
