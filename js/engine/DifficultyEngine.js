'use strict';
const DifficultyEngine = (() => {
  const LEVELS = ['лёгкий', 'средний', 'сложный', 'высокий'];
  const RANK   = Object.fromEntries(LEVELS.map((d, i) => [d, i]));

  return {
    getAll()          { return LEVELS.slice(); },
    isValid(d)        { return LEVELS.includes(d); },
    rankOf(d)         { return RANK[d] !== undefined ? RANK[d] : -1; },
    compare(a, b)     { return (RANK[a] || 0) - (RANK[b] || 0); },

    atOrBelow(level) {
      const r = RANK[level];
      if (r === undefined) return LEVELS.slice();
      return LEVELS.filter((_, i) => i <= r);
    },

    distribution(tasks) {
      const dist = Object.fromEntries(LEVELS.map(d => [d, 0]));
      for (const t of tasks) {
        if (dist[t.difficulty] !== undefined) dist[t.difficulty]++;
      }
      return dist;
    }
  };
})();
