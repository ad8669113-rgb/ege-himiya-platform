'use strict';
const FilterEngine = (() => {
  return {
    byLines(tasks, lines) {
      if (!lines || lines.length === 0) return tasks;
      const s = new Set(lines.map(Number));
      return tasks.filter(t => s.has(Number(t.egeTaskNumber)));
    },

    byDifficulty(tasks, levels) {
      if (!levels || levels.length === 0) return tasks;
      const s = new Set(levels);
      return tasks.filter(t => s.has(t.difficulty));
    },

    byTopics(tasks, topics) {
      if (!topics || topics.length === 0) return tasks;
      const s = new Set(topics);
      return tasks.filter(t => s.has(t.topic));
    },

    bySections(tasks, sections) {
      if (!sections || sections.length === 0) return tasks;
      const s = new Set(sections);
      return tasks.filter(t => s.has(t.chemistrySection));
    },

    apply(tasks, { lines = [], difficulty = [], topics = [], sections = [] } = {}) {
      let r = tasks;
      r = this.byLines(r, lines);
      r = this.byDifficulty(r, difficulty);
      r = this.byTopics(r, topics);
      r = this.bySections(r, sections);
      return r;
    }
  };
})();
