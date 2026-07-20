'use strict';
const JsonValidator = (() => {
  const REQUIRED = ['id', 'egeTaskNumber', 'topic', 'chemistrySection', 'taskType',
                    'difficulty', 'question', 'correctAnswer', 'detailedSolution', 'typicalErrors'];
  const seenIds = new Set();

  return {
    reset() { seenIds.clear(); },

    validate(task) {
      const errors = [];
      for (const field of REQUIRED) {
        if (task[field] === undefined || task[field] === null || task[field] === '') {
          errors.push(`missing: ${field}`);
        }
      }
      if (task.id) {
        if (seenIds.has(task.id)) errors.push(`duplicate id: ${task.id}`);
        else seenIds.add(task.id);
      }
      return { valid: errors.length === 0, errors, id: task.id };
    }
  };
})();
