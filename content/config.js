'use strict';
// Central settings. Pass marks mirror the real EISA (written 70%, practical 80%).
module.exports = {
  theoryPass: 70,          // % needed to pass a module theory assessment
  practicalPass: 75,       // % needed to pass a module practical assessment
  finalWrittenPass: 70,    // EISA written: 63 / 90
  finalPracticalPass: 80,  // EISA practical: 80 / 100
  theory: { mcq: 20, short: 2, minutes: 30 },
  finalWritten: { minutes: 90 },
  finalPractical: { minutes: 120 },
  // Final written paper: how many MCQ/TF and short-answer questions come from each module.
  finalQuota: {
    km01: { q: 5, s: 1 }, km02: { q: 3, s: 0 }, km03: { q: 4, s: 1 }, km04: { q: 4, s: 0 },
    km05: { q: 5, s: 0 }, km06: { q: 8, s: 1 }, km07: { q: 6, s: 1 }, km08: { q: 7, s: 1 },
    km09: { q: 8, s: 2 }, km10: { q: 4, s: 1 }, km11: { q: 3, s: 1 }, km12: { q: 3, s: 1 },
  },
  startDate: null, // set to 'YYYY-MM-DD' to anchor the 14-day plan; defaults to each learner's first login
};
