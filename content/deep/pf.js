'use strict';
// Design thinking workshop, workplace compliance, starting a job; plus the machine-learning practical task.
const { R, C, TF, FILL, WR, G, Q, T, S, tip, exam, warn, ul, ol, table, code, kt } = require('../helpers');

const WS = 'pf.workshop', CP = 'pf.compliance', WP = 'pf.workplace';

module.exports = {
  kts: [
    kt(WS, 'Running a design thinking workshop with a team', 15),
    kt(CP, 'Checking policy, code of conduct and IT procedures for compliance', 25),
    kt(WP, 'Presenting, researching, meetings, induction and working in a team', 25),
  ],
  lessons: [
    { id: 'pf-workshop', title: 'Run the workshop: from empathy to a tested prototype', kts: [WS], covers: ['PM13.PS01', 'PM13.PS02'], minutes: 25, steps: [
      R(`<h3>Your part in a multidisciplinary team</h3><p>Take part, listen, build on others' ideas, challenge assumptions politely, and do the activity the facilitator sets.</p>${table(['Phase', 'You produce', 'Technique'], [['<b>Empathise</b>', 'real insights, assumptions set aside', 'interviews, observation, empathy map'], ['<b>Define</b>', 'a <b>point-of-view</b> statement', 'affinity clustering'], ['<b>Ideate</b>', 'many ideas', 'brainstorming, "How might we…?", Crazy 8s'], ['<b>Prototype</b>', 'a cheap version', 'paper screens, role play'], ['<b>Test</b>', 'feedback, then iterate', 'watch users try it']])}`),
      R(`<h3>The point-of-view statement</h3>${code('[User] needs [need] because [insight].\n\n"A night-shift nurse needs a quick way to hand over patient notes\n because interruptions make her forget details."\n\nThen: How might we help her record a note in under 20 seconds?')}`),
      C('Which is a well-formed point-of-view statement?', ['We will build an app', 'A first-year student needs to find venues quickly because the campus map confuses them', 'The server needs more memory', 'Make it blue'], 1, 'User + need + insight.', WS),
      G.order('The five phases', ['Empathise', 'Define', 'Ideate', 'Prototype', 'Test']),
      WR('Write a point-of-view statement and a "How might we" question for students who miss assignment deadlines.', 3, [['student'], ['need[^.]*because'], ['how might we']], ['Names the user', 'Need with insight', 'How might we question'], 'A busy student needs a single view of due dates because deadlines are scattered across emails. How might we show every deadline in one place?', WS),
    ] },

    { id: 'pf-compliance', title: 'Compliance check: law, policy, code of conduct, procedures', kts: [CP], covers: ['PM14.PS03', 'WM03.WE01', 'WM03.WE02'], minutes: 30, steps: [
      R(`<h3>The chain, top to bottom</h3>${table(['Level', 'Example', 'Question when comparing'], [['<b>Legislation</b>', 'POPIA, Cybercrimes Act, Copyright Act, ECTA, BCEA', 'what MUST we do?'], ['<b>Industry norms and standards</b>', 'King IV, ISO 27001, IITPSA code of conduct', 'what is good practice?'], ['<b>Company policy</b>', 'information security policy', 'does it meet law and standards?'], ['<b>Code of conduct</b>', 'how people behave', 'does it support the policy?'], ['<b>IT procedures</b>', 'steps staff follow', 'do they actually do what policy says?']])}`),
      R(`<h3>Gap analysis</h3>${table(['Requirement', 'Current', 'Gap', 'Recommendation'], [['POPIA: report security compromises to the Regulator and affected people', 'No incident procedure', 'Shortfall', 'Write and train an incident procedure'], ['Leaver accounts disabled', 'Done monthly', 'Too slow', 'Disable on last working day'], ['Licensed software only', 'No inventory', 'Cannot prove compliance', 'Keep a licence register']])}<p>Report incidents of non-compliance honestly and through the right channel.</p>`),
      C('A policy requires encrypted laptops but the set-up checklist never mentions encryption. This is…', ['a gap between procedure and policy', 'perfect compliance', 'a copyright matter', 'not an IT concern'], 0, 'The procedure does not deliver the policy.', CP),
      G.order('Assess compliance', ['Identify the laws and standards that apply', 'Compare company policy with them', 'Compare the code of conduct with the policy', 'Compare IT procedures with both', 'Record gaps and risks', 'Recommend improvements']),
      WR('Your company emails customer lists to staff personal accounts to "work from home". Identify the problem and recommend improvements.', 4, [['popia|privacy|personal information'], ['security|breach|risk|leak'], ['policy|procedure|training'], ['vpn|company|encrypt|secure|access control']], ['Identifies POPIA', 'The security risk', 'Policy / training change', 'A secure alternative'], 'This risks a breach of personal information under POPIA. Update the policy, train staff and provide secure access such as a company device with VPN and encryption.', CP),
    ] },

    { id: 'pf-workplace', title: 'Present, research, meet, report: your first months', kts: [WP], covers: ['PM14.PS01', 'PM14.PS02', 'PM14.PS04', 'PM14.PS05', 'WM01.WE01'], minutes: 40, steps: [
      R(`<h3>Presenting</h3>${ol(['Analyse the audience', 'Choose the topic and objective', 'Research from reliable sources', 'Structure: introduction, body, conclusion', 'Visualise (charts, diagrams, demo)', 'Choose a method such as storytelling', 'Rehearse and check equipment', 'Read the room and adapt; speak from memory, notes or text'])}`),
      R(`<h3>Basic research on 4IR opportunities</h3><p>State the question → gather from several credible sources → check date, author and bias → compare → conclude with a recommendation and cite sources.</p>${table(['Provider building blocks', 'Cuts development time by'], [['Google, Amazon and Microsoft AI APIs', 'ready-made vision, speech, translation'], ['Online forms and workflow tools', 'no custom data capture'], ['BI services', 'dashboards without coding charts']])}<p><b>Data → information → knowledge → intelligence → wisdom.</b></p>`),
      R(`<h3>Meetings: agenda, minutes, actions</h3>${code('AGENDA                                 MINUTES record\n1. Welcome and apologies               - date, attendees, apologies\n2. Previous minutes: confirm           - decisions taken\n3. Matters arising                     - actions: WHO, WHAT, BY WHEN\n4. New items (owner, minutes)          - next meeting\n5. Any other business\n6. Date of next meeting')}<p><b>Roles:</b> chairperson (runs it), secretary (minutes), members (prepare and contribute). A <b>quorum</b> is the minimum attendance for decisions.</p>`),
      C('Which belongs in an action item?', ['Everyone’s opinions word for word', 'Who will do what by when', 'The snacks served', 'Jokes'], 1, 'Owner, task, date.', WP),
      R(`<h3>Starting at a company</h3>${ul(['Attend <b>induction</b>; learn the culture, protocols and etiquette.', 'Learn workplace law that applies to you; sign and follow the code of ethics and privacy rules.', 'Join stand-ups, toolbox talks and knowledge sessions.', '<b>Working from anywhere</b>: secure connection, locked screen, no public Wi-Fi without VPN, be reachable.', 'Watch how departments work and <b>model the processes</b> and how they affect each other.', 'Learn what management expects of software and what support business systems need.', 'Keep accurate <b>timesheets</b>; manage your time.'])}`),
      R(`<h3>Team tools and conflict</h3><p>Report progress on a board (To do / Doing / Done) and in a <b>stand-up</b>: yesterday, today, blockers. Resolve conflict early: listen, focus on the problem not the person, find a shared goal, agree actions, escalate if needed.</p>${table(['Conflict style', 'Meaning'], [['Collaborate', 'win-win'], ['Compromise', 'both give a little'], ['Accommodate', 'yield'], ['Compete', 'push your way'], ['Avoid', 'delay']])}`),
      C('You will miss a deadline. The professional action is to…', ['say nothing and hope', 'tell the team early with a revised plan', 'blame a colleague', 'delete the task'], 1, 'Report progress and risks early.', WP),
      G.order('Prepare a presentation', ['Analyse the audience', 'Define the objective', 'Research', 'Structure the content', 'Create visuals', 'Rehearse', 'Present and adapt']),
      WR('Write a short professional email to your team lead reporting that a feature will be two days late.', 3, [['delay|late|behind'], ['because|due to|reason'], ['plan|will|deliver|by|propose']], ['States the delay', 'Gives the reason', 'Offers a plan and date'], 'Hi Sam, the export feature will be two days late because the test data was incorrect. I will deliver it by Friday and send an update tomorrow.', WP),
    ] },
  ],

  bank: [
    Q(WS, 'Which phase produces a point-of-view statement?', ['Empathise', 'Define', 'Prototype', 'Test'], 1, 'Define.'),
    Q(WS, 'A good prototype early on is…', ['expensive and complete', 'quick and cheap', 'secret', 'final'], 1, 'Learn fast.'),
    T(WS, 'Design thinking is iterative.', true),
    Q(CP, 'Which has the highest authority?', ['Team habit', 'Legislation', 'Company procedure', 'A memo'], 1, 'Law.'),
    Q(CP, 'Comparing what is required with what is done is…', ['gap analysis', 'refactoring', 'load testing', 'pivoting'], 0, 'Gap analysis.'),
    Q(CP, 'Which law protects personal information in South Africa?', ['POPIA', 'BCEA', 'SDA', 'LRA'], 0, 'POPIA.'),
    T(CP, 'A company policy may override legislation.', false),
    S(CP, 'What is the difference between compliance and non-compliance, with one consequence?', 2, [['follow|meet|obey|adher|comply'], ['fine|penalt|legal|lawsuit|damage|dismiss|breach']], ['Compliance means meeting the rules', 'A consequence'], 'Compliance means following laws and policies; non-compliance can bring fines and damage to reputation.'),
    Q(WP, 'Who normally writes the minutes?', ['The secretary', 'The newest visitor', 'No one', 'The client always'], 0, 'Secretary.'),
    Q(WP, 'A quorum is…', ['the agenda', 'the minimum number needed to decide', 'a type of chart', 'the venue'], 1, 'Minimum attendance.'),
    Q(WP, 'The first step in preparing a presentation is to…', ['choose animations', 'analyse the audience', 'print handouts', 'book travel'], 1, 'Audience first.'),
    Q(WP, 'Which conflict style aims for win-win?', ['Avoid', 'Compete', 'Collaborate', 'Accommodate'], 2, 'Collaborate.'),
    T(WP, 'Public Wi-Fi without protection is fine for company data when working remotely.', false),
    S(WP, 'What do good meeting minutes contain?', 3, [['attend|present|apolog|date'], ['decision|agreed|resolv'], ['action|who|responsib|deadline']], ['Attendance and date', 'Decisions', 'Actions with owners'], 'Date and attendees, the decisions taken, and action items with who is responsible and the deadline.'),
  ],

  tasks: [
    { id: 'pf-t1', type: 'short', marks: 8, title: 'Agenda and minutes', q: '<p>Your team meets about a <b>failed release</b>. Write a short agenda and then minutes showing decisions and actions.</p>', pts: [['agenda'], ['apolog|attend|present'], ['minutes'], ['decid|decision|agreed|resolved'], ['action'], ['by (mon|tues|wednes|thurs|fri)|by \\d|deadline|due'], ['next meeting']], pt: ['Agenda', 'Attendance', 'Minutes', 'Decisions', 'Actions with owners', 'Deadlines', 'Next meeting'], model: 'Agenda: welcome, apologies, cause of failure. Minutes: attendees present: Ann, Sam. Decision: roll back and add tests. Action: Sam writes tests by Friday. Next meeting Monday.' },
    { id: 'ml-t1', type: 'short', marks: 8, title: 'Apply the ML workflow', q: '<p>A shop wants to <b>predict which customers will stop buying</b>. Name the type of model and learning, a feature and the label, and the workflow steps you would follow.</p>', pts: [['classif'], ['supervised'], ['feature'], ['label|target'], ['collect'], ['train'], ['evaluat|test|accuracy'], ['predict|deploy|tun']], pt: ['Classification', 'Supervised learning', 'A feature', 'The label', 'Collect and prepare data', 'Train', 'Evaluate', 'Tune and predict'], model: 'A binary classification model with supervised learning. Features: visits per month; label: left or stayed. Collect and prepare data, choose a model, train, evaluate accuracy, tune and predict.' },
  ],
};
