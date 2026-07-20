'use strict';
const TaskLoader = (() => {
  const cache = {};

  // Encode only the filename part so spaces become %20, preserving the path
  function encodeFilePath(path) {
    return path.split('/').map((seg, i) => i === 0 ? seg : encodeURIComponent(seg)).join('/');
  }

  async function fetchJson(path) {
    if (cache[path]) return cache[path];
    const url = encodeFilePath(path);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} при загрузке "${path}"`);
    const data = await res.json();
    cache[path] = data;
    return data;
  }

  function extractTasks(data) {
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.tasks)) return data.tasks;
    return Object.values(data).filter(v => typeof v === 'object' && v !== null && v.id);
  }

  return {
    async loadLine(lineNum, { force = false } = {}) {
      const entry = RegistryManager.getLineEntry(lineNum);
      if (!entry) throw new Error(`Линия ${lineNum} не найдена`);

      if (force) delete cache[entry.file];

      const data = await fetchJson(entry.file);
      const allTasks = extractTasks(data);

      JsonValidator.reset();
      const tasks = allTasks.filter(t => {
        const r = JsonValidator.validate(t);
        if (!r.valid) {
          console.warn(`[TaskLoader] Задание ${r.id} исключено:`, r.errors);
          return false;
        }
        return true;
      });

      if (tasks.length < allTasks.length) {
        console.warn(`[TaskLoader] Линия ${lineNum}: исключено ${allTasks.length - tasks.length} некорректных заданий`);
      }
      console.log(`[TaskLoader] Линия ${lineNum}: ${tasks.length} заданий`);
      EventBus.emit('tasks:loaded', { lineNum, count: tasks.length });
      return tasks;
    },

    clearCache() { Object.keys(cache).forEach(k => delete cache[k]); },

    forceReload(lineNum) {
      const entry = RegistryManager.getLineEntry(lineNum);
      if (entry) delete cache[entry.file];
    }
  };
})();
