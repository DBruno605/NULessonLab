/* Sample for "Open the sample": a full collegiate lesson with a gradual release of annotation and a coaching conference.
 * The passage is original text written for this sample. */
(function () {
  var P = [
    "The term scaffolding entered educational research in 1976, when Wood, Bruner, and Ross used it to describe how a tutor helps a child complete a task the child could not manage alone. The metaphor is deliberate. A scaffold is temporary: it supports a structure while it is being built, and it comes down once the structure can stand on its own. Support that never comes down is not scaffolding at all; it is a permanent crutch.",
    "Scaffolding is usually linked to Vygotsky's zone of proximal development, the space between what a learner can do independently and what the learner can do with guidance. Instruction aimed below that zone repeats what students already know, while instruction aimed far above it leaves them dependent on the teacher. Effective scaffolds therefore begin with a diagnosis: the teacher must know where a learner's independent performance currently ends.",
    "Pearson and Gallagher's gradual release of responsibility model turns this idea into a sequence. The teacher first models the thinking openly, then shares the work with students through guided practice, then lets students practice together, and finally steps back so that students apply the skill on their own. Responsibility moves from teacher to student, but the release is meant to be gradual and responsive, not a fixed schedule.",
    "In practice, many lessons stall in the middle of that sequence. Teachers model carefully and offer guided practice, but students rarely reach the independent stage within the lesson itself. When support is withdrawn suddenly at the end, often on a quiz or exit ticket, students are asked to perform alone for the first time under the highest stakes. The result can look like a failure of learning when it is really a failure of release.",
    "Annotation offers a useful case. A first-year student handed a dense research article and told to annotate it often highlights nearly everything, because no one has shown what a purposeful annotation looks like. Shared codes, worked examples, and sentence stems make an expert reader's moves visible. Yet if those supports stay in place all semester, students may learn to fill in stems rather than to read critically.",
    "The goal, then, is not to scaffold less but to plan the fade. Instructors can remove stems one at a time, ask students to annotate before they see a model, and then compare the two. That comparison is itself a form of coaching: it shows students where their reading already matches an expert's and where it does not yet, and it gives them a concrete target for the next text they read on their own."
  ];
  var codes = [
    { k: 'C', name: 'Claim', hint: 'The author’s central argument or a key assertion' },
    { k: 'E', name: 'Evidence', hint: 'Data, examples, or sources that support a claim' },
    { k: '?', name: 'Question', hint: 'Something unclear, debatable, or worth raising in seminar' },
    { k: '+', name: 'Connection', hint: 'A link to another reading, a course concept, or your field placement' },
    { k: '!', name: 'Critique', hint: 'An assumption, limitation, or counterargument' }
  ];
  window.SAMPLE_LESSON = {
    v: 1, title: 'Scaffolding and the Gradual Release of Responsibility', grade: '200-level', subject: 'EDUC 210: Foundations of Learning and Instruction',
    objective: 'I can explain why scaffolding is defined by its removal, and I can annotate an academic text on my own using our shared codes.',
    passPct: 0, tries: 2, points: 20, theme: { preset: 'neumann' },
    items: [
      { id: 's1', type: 'slide', section: 'Introduction', title: 'Scaffolding and the gradual release of responsibility', color: '#13294b', layout: 'right',
        body: 'In this session you will:\n- Explain why scaffolding is defined by its removal, not only its presence\n- Trace the gradual release of responsibility from modeling to independent practice\n- Annotate an academic text in three rounds, each with less support\n- Compare your reading with your instructor’s and set a coaching goal' },
      { id: 'p1', type: 'poll', section: 'Introduction', prompt: 'Before this course, how were you taught to annotate academic texts?', options: ['Highlight whatever seems important', 'Write margin notes in my own words', 'A specific code or system', 'I was never taught explicitly'] },
      { id: 's2', type: 'slide', section: 'Key Concepts', title: 'Three ideas to hold onto', layout: 'right',
        body: '| Idea | Source | In one line |\n| --- | --- | --- |\n| Zone of proximal development | Vygotsky | What a learner can do with guidance but not yet alone |\n| Scaffolding | Wood, Bruner and Ross (1976) | Temporary support, designed to be removed |\n| Gradual release of responsibility | Pearson and Gallagher (1983) | I do, we do, you do together, you do alone |\n\nToday you will experience the release yourself: three annotation rounds, each with less support than the last.' },
      { id: 's3', type: 'slide', section: 'Key Concepts', title: 'Our annotation codes', layout: 'right',
        body: '| Code | Use it for |\n| --- | --- |\n| **C** Claim | The author’s central argument or a key assertion |\n| **E** Evidence | Data, examples, or sources that support a claim |\n| **?** Question | Something unclear, debatable, or worth raising in seminar |\n| **+** Connection | A link to another reading, a course concept, or your field placement |\n| **!** Critique | An assumption, limitation, or counterargument |\n\nPrefer paper? Every annotation card prints with the same codes. Log your paper annotations back into the card so they count.' },
      { id: 'a1', type: 'annotate', section: 'Guided Annotation', level: 'guided', target: 3, codes: codes,
        prompt: 'Study the three model annotations, then add at least three of your own in this opening section.',
        lookfors: '- Where does the author define scaffolding by what happens to it later?\n- Which sentences are claims, and which are evidence for them?',
        passage: P.slice(0, 2).join('\n'),
        models: [
          { q: 'Support that never comes down is not scaffolding at all', code: 'C', note: 'The author’s key claim: scaffolding is defined by its removal, not just its presence.' },
          { q: 'Wood, Bruner, and Ross used it to describe how a tutor helps a child', code: 'E', note: 'The origin of the term, and a primary source worth citing in my paper.' },
          { q: 'the teacher must know where a learner\'s independent performance currently ends', code: '+', note: 'Connects to pre-assessment in our methods course: diagnose before you support.' }
        ] },
      { id: 'a2', type: 'annotate', section: 'Supported Annotation', level: 'supported', target: 3, codes: codes,
        prompt: 'Annotate the middle section with sentence stems for support. Your instructor’s annotations unlock once you reach three.',
        passage: P.slice(2, 4).join('\n'),
        models: [
          { q: 'not a fixed schedule', code: 'C', note: 'The release responds to evidence of learning, not to the calendar.' },
          { q: 'many lessons stall in the middle of that sequence', code: '?', note: 'Is this true in my placement? Check it against my observation notes.' },
          { q: 'a failure of release', code: '!', note: 'Strong reframe, but it assumes students would succeed if the release were better planned.' }
        ] },
      { id: 'a3', type: 'annotate', section: 'Independent Annotation', level: 'independent', target: 4, codes: codes,
        prompt: 'Annotate the final section on your own. When you submit, compare your reading with your instructor’s.',
        passage: P.slice(4).join('\n'),
        models: [
          { q: 'highlights nearly everything', code: 'E', note: 'A concrete example of what happens without modeled annotation.' },
          { q: 'students may learn to fill in stems rather than to read critically', code: '!', note: 'The risk of supports that never fade. Applies to our own stems.' },
          { q: 'not to scaffold less but to plan the fade', code: 'C', note: 'The thesis of the whole reading in one phrase.' },
          { q: 'That comparison is itself a form of coaching', code: '+', note: 'Exactly what we do next in the coaching conference.' }
        ] },
      { id: 'c1', type: 'check', section: 'Check for Understanding', prompt: 'According to the reading, what most clearly distinguishes scaffolding from ordinary help?',
        choices: ['It is planned to be removed as the learner becomes capable', 'It is given only by a teacher, never by a peer', 'It always involves written prompts or sentence stems', 'It is reserved for students who are struggling'], answer: 0,
        why: 'The author argues that support which never comes down is not scaffolding at all.' },
      { id: 'o1', type: 'sort', section: 'Check for Understanding', prompt: 'Sort each teaching move into its stage of the gradual release.',
        groups: [
          { name: 'Instructor models', items: ['Think aloud while annotating the first paragraph', 'Show a worked example annotation'] },
          { name: 'Guided and shared practice', items: ['Annotate a paragraph together using stems', 'Partners compare codes and resolve disagreements'] },
          { name: 'Independent practice', items: ['Annotate a new article without stems', 'Compare your annotations with the instructor’s after submitting'] }
        ] },
      { id: 'w1', type: 'open', section: 'Application', minWords: 80,
        prompt: 'Describe a moment, in your field placement or your own schooling, when support was removed too quickly or never removed at all. What would a planned fade have looked like?' },
      { id: 'g1', type: 'reflect', section: 'Growth Reflection', mode: 'auto', nq: 2, minWords: 20, feel: true, help: true, conf: true,
        prompt: 'Look back at this session. Honest answers help you, and your instructor, decide what comes next.' },
      { id: 'k1', type: 'coach', section: 'Coaching Conference', prompt: 'Prepare for your coaching conference on independent annotation.',
        criteria: [
          { name: 'Purpose', desc: 'Annotations mark ideas that matter to the argument, not everything on the page.' },
          { name: 'Accuracy of codes', desc: 'Codes match the move the author is making: claim, evidence, and so on.' },
          { name: 'Depth of commentary', desc: 'Notes explain why a passage matters, not only what it says.' },
          { name: 'Connection to practice', desc: 'At least one note links the reading to course concepts or your field placement.' }
        ],
        levels: ['Beginning', 'Developing', 'Proficient', 'Exemplary'],
        reflect: [
          'Where did your annotations match your instructor’s, and what did you notice that they did not?',
          'Which code was hardest to use accurately, and why?',
          'Which support (models, stems, or codes) will you need least on the next reading?'
        ],
        goal: true,
        feedforward: 'Bring this page to your conference. We will start with the passages you marked that I did not; those are often the best conversations.\n- **Next reading:** you start at the Supported level and move to Independent by the second section.\n- **If you annotated on paper:** bring the paper copy too, so we can look at your margin notes together.' }
    ]
  };
  window.SAMPLE_TEXT = P.join('\n\n');
})();
