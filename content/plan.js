'use strict';
// 7-day plan. `due` = topics that should be COMPLETE (lessons + theory + practical) by the end of that day.
// Topics unlock in order, so the plan follows the course order.
const day = (n, title, focus, topics, tasks) => ({ day: n, title, focus, modules: topics, due: topics, tasks });

const plan = [
  day(1, 'Foundations: machines, networks and maths', 'Hardware and operating systems, networks and office tools, then the maths developers use.', ['c01', 'c02', 'c03'],
    ['Topics 1 to 3: every lesson, then the theory test and the practical for each.', 'Play the games: they are the quickest way to memorise terms.', 'Before bed: one 10-question practice quiz on your weakest topic.']),
  day(2, 'Programming and the web', 'Programming fundamentals, object-oriented development, then HTML, CSS and JavaScript.', ['c04', 'c05', 'c06'],
    ['Topics 4 to 6. Type every lab yourself before opening a hint.', 'This is the biggest part of the exam (programming). Do not rush the labs.']),
  day(3, 'Advanced web, server side and SQL', 'Async data and HTML5 APIs, MVC applications, then databases.', ['c07', 'c08', 'c09'],
    ['Topics 7 to 9.', 'In SQL, watch the table preview after every query.', 'Redo any SQL lab you needed a hint for.']),
  day(4, 'Advanced data: SQL, spreadsheets and privacy', 'Window functions and transactions, spreadsheets and BI, then data quality and POPIA.', ['c10', 'c11', 'c12'],
    ['Topics 10 to 12.', 'Write out the POPIA conditions from memory.']),
  day(5, 'Python, algorithms and requirements', 'Python, data structures and algorithms, then requirements and the life cycle.', ['c13', 'c14', 'c15'],
    ['Topics 13 to 15.', 'Run the Python examples in a real Python interpreter or online editor.', 'Practise turning a short story into requirements: that is the first exam skill.']),
  day(6, 'Design, testing and intelligence', 'All the UML diagrams, testing, Git and security, then AI and 4IR.', ['c16', 'c17', 'c18'],
    ['Topics 16 to 18.', 'Sketch each UML diagram on paper once.']),
  day(7, 'People, professional practice and the finals', 'Design thinking, ethics and communication, then both final papers.', ['c19', 'c20', 'c21'],
    ['Topics 19 to 21 in the morning.', 'Final Written paper under exam conditions.', 'Final Practical paper.', 'Review every mark you lost; re-sit before the real exam on 7 December.']),
];

module.exports = plan;
