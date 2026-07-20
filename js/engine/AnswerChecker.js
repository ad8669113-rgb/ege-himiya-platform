'use strict';
const AnswerChecker = (() => {
  // Extract the leading number from strings like "1) Be" or "3) Cl"
  function extractNum(str) {
    const m = String(str).match(/^(\d+)[).\s]/);
    return m ? m[1] : '';
  }

  function digitsOnly(str) { return String(str).replace(/\D/g, ''); }
  function sortedDigits(str) { return digitsOnly(str).split('').sort().join(''); }

  function parseNum(str) {
    return parseFloat(String(str).replace(',', '.').replace(/\s/g, ''));
  }

  function detectType(task) {
    const tt = (task.taskType || '').toLowerCase();
    if (tt.includes('упорядочив')) return 'ORDER';
    if (task.answerChoices && task.answerChoices.length > 0) return 'CHOICE';
    if (task.sourceSubstances && task.reactionProducts && task.reactionProducts.length > 0) return 'REACT';
    if (task.sourceSubstances && task.matchingOptions && task.matchingOptions.length > 0) return 'MATCH';
    if (task.reagentsList && task.reagentsList.length > 0) return 'OPEN_REACT';
    const ca = String(task.correctAnswer || '');
    if (/^[\d,.\s]+$/.test(ca)) return 'NUMBER';
    return 'OPEN';
  }

  function check(task, userAnswer, type) {
    type = type || detectType(task);
    const ca = String(task.correctAnswer || '').trim();

    switch (type) {
      case 'CHOICE': {
        // userAnswer: string of selected embedded numbers (any order)
        return sortedDigits(userAnswer) === sortedDigits(ca);
      }
      case 'ORDER': {
        // userAnswer: exact digit sequence e.g. "325"
        return digitsOnly(userAnswer) === digitsOnly(ca);
      }
      case 'MATCH':
      case 'REACT': {
        // userAnswer: concatenated option numbers, one per sourceSubstance
        return digitsOnly(userAnswer) === digitsOnly(ca);
      }
      case 'NUMBER': {
        const u = parseNum(userAnswer);
        const c = parseNum(ca);
        if (isNaN(u) || isNaN(c)) return false;
        const tol = Math.max(Math.abs(c) * 0.01, 0.5);
        return Math.abs(u - c) <= tol;
      }
      case 'OPEN':
      case 'OPEN_REACT':
        return userAnswer === true || userAnswer === 'true';
      default:
        return false;
    }
  }

  return { detectType, check, extractNum };
})();
