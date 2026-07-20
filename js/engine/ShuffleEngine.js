'use strict';
const ShuffleEngine = (() => {
  function fisherYates(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  return {
    // Returns a shallow copy of task with answerChoices and matchingOptions shuffled.
    // reactionProducts are NOT shuffled — they have no embedded numbers and are
    // referenced by array position in correctAnswer.
    shuffleTask(task) {
      const t = Object.assign({}, task);
      if (Array.isArray(t.answerChoices) && t.answerChoices.length > 1) {
        t.answerChoices = fisherYates(t.answerChoices);
      }
      if (Array.isArray(t.matchingOptions) && t.matchingOptions.length > 1) {
        t.matchingOptions = fisherYates(t.matchingOptions);
      }
      return t;
    },

    shuffleArray(arr) { return fisherYates(arr); }
  };
})();
