'use strict';
const TaskAdapter = (() => {
  // Normalizes a raw task object from SessionGenerator/TaskLoader into the
  // UI contract shape. Maps internal field names to stable UI names so that
  // no consumer ever references egeTaskNumber or chemistrySection directly.
  //
  // Input (raw task):                Output (normalized task):
  //   egeTaskNumber   (number)    →   line    (number)
  //   chemistrySection (string)   →   section (string)
  //   all other fields            →   unchanged
  //
  // The normalized object is safe to pass directly to:
  //   StorageManager.saveStudentResult(studentId, task.line, isCorrect)
  //   StorageManager.saveTaskResult({ line: task.line, section: task.section, ... })
  //   AnswerChecker.check(task, answer)
  function normalizeTask(task) {
    if (!task) return null;
    const normalized = {
      id:            task.id,
      line:          task.egeTaskNumber,
      topic:         task.topic,
      section:       task.chemistrySection,
      difficulty:    task.difficulty,
      taskType:      task.taskType,
      question:      task.question,
      correctAnswer: task.correctAnswer,
      // Type-specific display fields — present on all tasks but may be null/empty
      answerChoices:    task.answerChoices    != null ? task.answerChoices    : null,
      sourceSubstances: task.sourceSubstances != null ? task.sourceSubstances : null,
      matchingOptions:  task.matchingOptions  != null ? task.matchingOptions  : null,
      // Present only on table-grid tasks
      tableGrid:        task.tableGrid        != null ? task.tableGrid        : null,
      // Reference material (optional display)
      detailedSolution: task.detailedSolution != null ? task.detailedSolution : null,
      typicalErrors:    task.typicalErrors    != null ? task.typicalErrors    : null,
      keyConcepts:      task.keyConcepts      != null ? task.keyConcepts      : null,
    };
    return normalized;
  }

  return { normalizeTask };
})();
