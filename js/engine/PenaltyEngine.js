'use strict';
const PenaltyEngine = (() => {
  const PENALTY_DEADLINE_DAYS = 3;
  const PASS_THRESHOLD_PCT    = 70;

  // In-memory lock: keys "{studentId}::{originalHwId}" currently being created.
  // Prevents duplicate creation when createFrom is called concurrently for the
  // same (student, originalHw) pair before either call has written to storage.
  const _creating = new Set();

  function shouldPenalize(hw) {
    if (hw.status !== 'expired') return false;
    if (!hw.results) return true;
    return hw.results.pct < PASS_THRESHOLD_PCT;
  }

  // Returns an existing active penalty for (studentId, originalHomeworkId), or null.
  function findActivePenalty(studentId, originalHwId) {
    return HomeworkEngine.getActive(studentId).find(
      hw => hw.type === 'penalty' && hw.originalHomeworkId === originalHwId
    ) || null;
  }

  return {
    shouldPenalize,

    // Creates a penalty homework from an expired homework object.
    // Returns the new (or already-existing) penalty HW, or null if no penalty needed.
    // Idempotent: concurrent calls for the same (studentId, originalHwId) are collapsed
    // into a single creation — the second caller gets the result of the first.
    async createFrom(expiredHw) {
      if (!shouldPenalize(expiredHw)) return null;
      if (!expiredHw.studentId) throw new Error('ДЗ не привязано к studentId');

      const lockKey = `${expiredHw.studentId}::${expiredHw.id}`;

      // Layer 1 — check storage: active penalty already exists?
      const existing = findActivePenalty(expiredHw.studentId, expiredHw.id);
      if (existing) return existing;

      // Layer 2 — in-memory lock: another async call is mid-flight for same key?
      if (_creating.has(lockKey)) {
        // Wait until the in-flight call finishes, then return whatever it wrote.
        await new Promise(resolve => {
          const interval = setInterval(() => {
            if (!_creating.has(lockKey)) { clearInterval(interval); resolve(); }
          }, 20);
        });
        return findActivePenalty(expiredHw.studentId, expiredHw.id);
      }

      _creating.add(lockKey);
      try {
        const config = {
          ...(expiredHw.config || {}),
          studentId:    expiredHw.studentId,
          title:        `Штраф: ${expiredHw.title}`,
          deadlineDays: PENALTY_DEADLINE_DAYS,
        };

        const base = await HomeworkEngine.create(config);

        const full = StorageManager.getHomework(base.id);
        full.type               = 'penalty';
        full.originalHomeworkId = expiredHw.id;
        full.reason             = expiredHw.results
          ? `Результат ${expiredHw.results.pct}% < порога ${PASS_THRESHOLD_PCT}%`
          : 'Задание не было выполнено';
        StorageManager.saveHomework(full);

        EventBus.emit('penalty:created', {
          id:                 full.id,
          studentId:          full.studentId,
          originalHomeworkId: expiredHw.id,
          reason:             full.reason,
        });

        return full;
      } finally {
        _creating.delete(lockKey);
      }
    },

    // Links an existing penalty HW to an original HW by id.
    linkToOriginal(penaltyId, originalId) {
      const penalty = StorageManager.getHomework(penaltyId);
      if (!penalty) throw new Error(`ДЗ не найдено: ${penaltyId}`);
      penalty.originalHomeworkId = originalId;
      StorageManager.saveHomework(penalty);
      EventBus.emit('penalty:linked', { penaltyId, originalId });
    },

    // All penalty HW for a student — active and archived, filtered by type.
    getPenalties(studentId) {
      return [
        ...HomeworkEngine.getActive(studentId),
        ...HomeworkEngine.getArchive(studentId),
      ].filter(hw => hw.type === 'penalty');
    },
  };
})();
