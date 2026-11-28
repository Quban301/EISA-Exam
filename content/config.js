'use strict';
// Central settings. Pass marks mirror the real EISA (written 70%, practical 80%).
module.exports = {
  theoryPass: 70,          // % needed to pass a module theory assessment
  practicalPass: 75,       // % needed to pass a module practical assessment
  finalWrittenPass: 70,    // EISA written: 63 / 90
  finalPracticalPass: 80,  // EISA practical: 80 / 100
  theory: { mcq: 20, short: 2, minutes: 30 },
  finalWritten: { minutes: 105 },
  finalPractical: { minutes: 120 },
  // How many questions each topic adds to the final written paper is set in content/concepts.js (quota).
  startDate: null, // set to 'YYYY-MM-DD' to anchor the 7-day plan; defaults to each learner's first login
};
