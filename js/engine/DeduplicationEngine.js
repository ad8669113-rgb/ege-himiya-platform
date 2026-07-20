'use strict';
const DeduplicationEngine = (() => {
  return {
    getSeen() {
      return StorageManager.getSeenIds();
    },

    markSeen(ids) {
      StorageManager.addSeenIds(ids);
    },

    filter(tasks) {
      const seen = this.getSeen();
      return tasks.filter(t => !seen.has(t.id));
    },

    reset() {
      StorageManager.clearSeenIds();
    }
  };
})();
