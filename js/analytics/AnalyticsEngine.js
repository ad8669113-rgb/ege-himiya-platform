'use strict';
const AnalyticsEngine = (() => {
  function pct(correct, total) {
    return total > 0 ? Math.round(correct / total * 100) : 0;
  }

  return {
    // Overall summary for a student.
    // Aggregates progress by line, difficulty, and section from stored stats.
    getSummary(studentId) {
      const progress  = StorageManager.getAllStudentProgress(studentId);
      const diffStats = StorageManager.getAllDifficultyStats(studentId);
      const sectStats = StorageManager.getAllSectionStats(studentId);
      const topics    = StorageManager.getAllTopicStats(studentId);

      let total = 0, correct = 0;
      const byLine = {};
      for (const [line, p] of Object.entries(progress)) {
        total   += p.total;
        correct += p.correct;
        byLine[Number(line)] = { total: p.total, correct: p.correct, pct: pct(p.correct, p.total) };
      }

      const byDifficulty = {};
      for (const d of diffStats) {
        byDifficulty[d.difficulty] = { total: d.total, correct: d.correct, pct: pct(d.correct, d.total) };
      }

      const bySection = {};
      for (const s of sectStats) {
        bySection[s.section] = { total: s.total, correct: s.correct, pct: pct(s.correct, s.total) };
      }

      return {
        studentId,
        overall:       { total, correct, pct: pct(correct, total) },
        byLine,
        byDifficulty,
        bySection,
        topicCount:    topics.length,
        generatedAt:   Date.now(),
      };
    },

    // Lines with the lowest correct percentage, worst first.
    getWeakLines(studentId, n = 5) {
      return Object.entries(StorageManager.getAllStudentProgress(studentId))
        .map(([line, p]) => ({
          line:    Number(line),
          total:   p.total,
          correct: p.correct,
          pct:     pct(p.correct, p.total),
        }))
        .filter(e => e.total > 0)
        .sort((a, b) => a.pct - b.pct)
        .slice(0, n);
    },

    // Topics with the lowest correct percentage, worst first.
    getWeakTopics(studentId, n = 10) {
      return StorageManager.getAllTopicStats(studentId)
        .map(t => ({ topic: t.topic, total: t.total, correct: t.correct, pct: pct(t.correct, t.total) }))
        .filter(e => e.total > 0)
        .sort((a, b) => a.pct - b.pct)
        .slice(0, n);
    },

    // Daily progress trend sorted by date ascending.
    getProgressTrend(studentId) {
      return StorageManager.getAllDailyStats(studentId)
        .map(d => ({ date: d.date, total: d.total, correct: d.correct, pct: pct(d.correct, d.total) }));
    },

    getStatsByDifficulty(studentId) {
      const result = {};
      for (const d of StorageManager.getAllDifficultyStats(studentId)) {
        result[d.difficulty] = { total: d.total, correct: d.correct, pct: pct(d.correct, d.total) };
      }
      return result;
    },

    getStatsBySection(studentId) {
      const result = {};
      for (const s of StorageManager.getAllSectionStats(studentId)) {
        result[s.section] = { total: s.total, correct: s.correct, pct: pct(s.correct, s.total) };
      }
      return result;
    },
  };
})();
