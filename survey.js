/* Ready-made lesson: a brief end-of-semester course survey for first-year writing.
 * To rename the core readings, change the four titles in READINGS below; every survey question picks them up.
 * (After a lesson is opened in the builder, its options can also be edited card by card.) */
(function () {
  var READINGS = [
    '“Sucker: My Year as a Degenerate Gambler” by McKay Coppins (The Atlantic, 2026)',
    '“What Was I Thinking?” by Elizabeth Kolbert (The New Yorker, 2008)',
    '“Smart Money” by John Cassidy (The New Yorker, 2003)',
    '“Robinhood’s Big Gamble” by Sheelah Kolhatkar (The New Yorker, 2021)'
  ];
  var AGREE = ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree'];
  window.SURVEY_READINGS = READINGS;
  window.SURVEY_LESSON = {
    v: 1, title: 'Course Survey: First-Year Writing', grade: '100-level', subject: 'ENG 101: First-Year Writing',
    objective: 'I can give honest, specific feedback on the pace of our writing assignments and on the four core readings.',
    passPct: 0, tries: 2, theme: { preset: 'neumann' },
    items: [
      { id: 'v0', type: 'slide', section: 'Introduction', title: 'Help shape this course', color: '#13294b', layout: 'right',
        body: 'This short survey asks about two things:\n- **Pacing:** how the writing assignments were spaced across the semester\n- **Readings:** the quality and content of our four core readings\n\nIt takes about 5 minutes. There are no right answers, and your responses do not affect your grade. Your instructor reads every one to plan the next semester.\n\n**The four core readings:**\n- ' + READINGS.join('\n- ') },

      { id: 'v1', type: 'poll', section: 'Pacing of Writing Assignments', prompt: 'Overall, the pace of writing assignments this semester was…',
        options: ['Much too slow', 'A little slow', 'About right', 'A little fast', 'Much too fast'] },
      { id: 'v2', type: 'poll', section: 'Pacing of Writing Assignments', prompt: 'I had enough time to revise between getting feedback and turning in the final draft.', options: AGREE },
      { id: 'v3', type: 'poll', section: 'Pacing of Writing Assignments', prompt: 'The steps before each major essay (brainstorming, drafting, peer review) were spaced well.', options: AGREE },
      { id: 'v4', type: 'open', section: 'Pacing of Writing Assignments', minWords: 0,
        prompt: 'Which point in the semester felt most rushed, or slowest? What change to the schedule would have helped?' },

      { id: 'v5', type: 'poll', section: 'The Core Readings', prompt: 'Overall, the four core readings helped me become a stronger writer.', options: AGREE },
      { id: 'v6', type: 'poll', section: 'The Core Readings', prompt: 'The difficulty of the core readings was…',
        options: ['Too easy', 'A little easy', 'About right', 'A little hard', 'Too hard'] },
      { id: 'v7', type: 'poll', section: 'The Core Readings', prompt: 'The topics of the readings were interesting and relevant to me.', options: AGREE },
      { id: 'v8', type: 'poll', section: 'The Core Readings', prompt: 'It was clear how each reading connected to our writing assignments.', options: AGREE },
      { id: 'v9', type: 'poll', section: 'The Core Readings', prompt: 'Which core reading was most useful for your own writing?', options: READINGS.slice() },
      { id: 'v10', type: 'poll', section: 'The Core Readings', prompt: 'Which core reading was least useful for your own writing?', options: READINGS.slice() },
      { id: 'v11', type: 'open', section: 'The Core Readings', minWords: 0,
        prompt: 'Name one reading you would keep next year and one you would replace or change. Why?' },

      { id: 'v12', type: 'slide', section: 'Thank You', title: 'Thank you', layout: 'right',
        body: 'Your answers are saved in this browser. To turn them in, use **Download my work as a PDF** on the finish screen and upload it to the survey assignment in Canvas.\n\nWant to say more? Bring it to office hours; your instructor would be glad to hear it.' }
    ]
  };
})();
