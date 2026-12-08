/* Ready-made lesson: from the research argument essay (Assignment #3) to the panel presentation (Assignment #4).
 * The sample essay excerpt and its sources (Alvarez & Chen, Morrison, Reyes) are invented for teaching; they are not real studies. */
(function () {
  var P = [
    "Every semester, college students drag themselves to class while struggling with anxiety or depression because they are afraid that one more absence will lower their grade. Colleges have responded in different ways: some keep strict attendance policies, some have dropped attendance requirements altogether, and a growing number offer a limited number of excused mental health days. In this essay, I argue that universities should allow students up to two excused mental health days each semester, without a doctor's note, because a limited policy protects student well-being while preserving the benefits of regular attendance.",
    "Supporters of strict attendance policies make a strong case. Research consistently links class attendance with higher grades, and faculty worry that students who miss class fall behind in ways that are difficult to recover from (Morrison, 2021). As Morrison (2021) puts it, \"the classroom is not a place students visit; it is the place where learning is built together\" (p. 88). Others argue for the opposite approach, removing attendance requirements entirely so that adult learners can manage their own time.",
    "However, both of these positions have significant limitations. According to a 2024 campus survey conducted by Alvarez and Chen, 61.4 percent of first-year students reported attending at least one class while experiencing what they described as significant emotional distress, and 38.7 percent said that they did not seek help because they believed their absence would not be excused (Alvarez & Chen, 2024, p. 12). These figures suggest that strict policies, which were largely designed around physical illness, do not adequately account for the full range of reasons a student may be unable to participate meaningfully in a classroom environment, while policies with no attendance expectations at all remove the structure that many first-year students rely on.",
    "A limited mental health day policy offers a middle path. When a student attends class while overwhelmed, that student is physically present but often unable to process new material, participate in discussion, or retain information for later assessments, which means that the class time is effectively lost anyway, while the student also loses the opportunity to rest and recover. Institutions that have adopted such policies report that most students use fewer days than they are allowed and that overall attendance does not decline (Reyes, 2023).",
    "This approach is not without weaknesses. Two days will not be enough for a student facing a serious mental health crisis, and some students may use the days for reasons unrelated to mental health. Even so, these limitations are manageable: a limited policy can connect students to counseling services for longer-term needs, and the cost of occasional misuse is small compared to the cost of students who suffer in silence.",
    "In conclusion, universities should adopt a policy allowing two excused mental health days per semester. This change would protect well-being, keep the benefits of attendance, and align campus policy with campus values. In the future, colleges could track how students use these days to learn more about when and why students struggle. It is a small step that tells students their struggles are real, and that asking for rest is not the same as giving up."
  ];
  var codes = [
    { k: 'X', name: 'Cut', hint: 'Fine on the page, but a listener does not need it: page numbers, extra detail, a second example' },
    { k: '>', name: 'Signpost', hint: 'A place where listeners need to hear where you are: a roadmap, a turn, a new section' },
    { k: 'S', name: 'Say it simpler', hint: 'A long sentence, exact statistic, or APA citation to rewrite for the ear' },
    { k: '/', name: 'Pause and stress', hint: 'A key line to slow down for, look up, and let land' },
    { k: '&', name: 'Bridge', hint: 'A link to your panelmates’ topics or a likely audience question' }
  ];
  window.PANEL_LESSON = {
    v: 1, title: 'From Paper to Panel: Presenting Your Argument Essay', grade: '100-level', subject: 'ENG 101: Panel Presentation (Assignment #4)',
    objective: 'I can turn my research argument essay into a 5 to 10 minute spoken talk that listeners can follow, connect it to my fellow panelists, and take part in the audience Q&A.',
    passPct: 0, tries: 2, points: 20, theme: { preset: 'neumann' },
    items: [
      { id: 'i1', type: 'slide', section: 'Introduction', title: 'From paper to panel', color: '#13294b', layout: 'right',
        body: 'Your research argument essay is finished. Now you will **say** it, seated at a table with two or three panelmates whose topics connect to yours.\n\nIn this lesson you will:\n- See why writing for readers and speaking to listeners are different jobs\n- Cut your 1,200 to 1,500 word essay to fit your time\n- Mark up a script with speaking codes, first with help and then on your own\n- Connect your topic to your panel and prepare for audience questions\n- Rehearse, then set a goal for your solo presentation in ENG 102' },
      { id: 'i2', type: 'slide', section: 'Introduction', title: 'How the panel works', layout: 'right',
        body: '| Part | What happens |\n| --- | --- |\n| Seating | You sit with your panel at a table at the front of the room. Panels are grouped by what your topics share. |\n| Your turn | 5 to 10 minutes to present your argument. The moderator (your professor) signals when time is almost up. |\n| Q&A | After everyone on the panel speaks, the audience asks questions or comments. |\n| Audience | When you are not on a panel, you are the audience, and **participation is expected**. |\n\nThis is graded for participation. Your professor will also be listening for advice to give you before your solo presentation in ENG 102.' },
      { id: 'p1', type: 'poll', section: 'Introduction', prompt: 'Be honest: how do you feel about presenting on a panel?', options: ['Ready, I like speaking', 'Fine, as long as I can read from my paper', 'Nervous, but sitting with a panel helps', 'Very nervous; I would rather write another paper'] },

      { id: 'r1', type: 'slide', section: 'Readers vs. Listeners', title: 'A reader can go back. A listener cannot.', layout: 'right',
        body: 'Your essay was written for a reader who can reread a sentence, glance at a citation, or flip back to your thesis. A listener hears each sentence **once**, at your speed.\n\nSo a talk needs things that would feel repetitive on the page:\n- **A roadmap** at the start, so listeners know what is coming\n- **Signposts** at every turn: “First…”, “Now the other side…”, “My last reason…”\n- **Short sentences**, one idea each\n- **Rounded numbers**: “about six in ten,” not “61.4 percent”\n- **Spoken citations**: “A 2024 campus survey by Alvarez and Chen found…” instead of “(Alvarez & Chen, 2024, p. 12)”\n- **Repetition** of your thesis at the start and the end\n\nThe assignment sheet for your essay already said it: read your paper out loud. Now that habit becomes the whole job.' },
      { id: 'r2', type: 'sort', section: 'Readers vs. Listeners', prompt: 'Sort each move: does it work best on the page, or out loud?',
        groups: [
          { name: 'Works on the page', items: ['(Alvarez & Chen, 2024, p. 12)', 'An exact statistic like 61.4 percent', 'A 60-word sentence with three clauses', 'Stating the thesis once and trusting the reader to remember it'] },
          { name: 'Works out loud', items: ['“A 2024 campus survey by Alvarez and Chen found…”', '“About six in ten first-year students”', 'Two short sentences, one idea each', 'Repeating the thesis in the opening and the closing'] }
        ] },
      { id: 'r3', type: 'match', section: 'Readers vs. Listeners', prompt: 'Match each APA citation to how you would say it out loud.',
        pairs: [
          ['(Morrison, 2021, p. 88)', '“As education researcher Morrison wrote in 2021…”'],
          ['(Alvarez & Chen, 2024)', '“A 2024 survey by Alvarez and Chen found…”'],
          ['(Reyes, 2023)', '“A 2023 study of colleges with this policy found…”'],
          ['(National Survey, n.d.)', '“According to a national survey…”']
        ] },

      { id: 't1', type: 'slide', section: 'Cutting to Time', title: 'Do the math before you cut', layout: 'right',
        body: 'Most people read a prepared script aloud at about **130 to 150 words per minute**, and a little faster when nervous.\n\n| Your slot | Script length at about 140 words per minute |\n| --- | --- |\n| 5 minutes | about 700 words |\n| 7 minutes | about 1,000 words |\n| 10 minutes | about 1,400 words |\n\nYour essay is 1,200 to 1,500 words, so reading it word for word lands right at the 10 minute limit, with no room for pauses, a hook, or a slow ending. Aim for **about 7 minutes (about 1,000 words)**. That leaves room for pauses and nerves and still lands well inside 5 to 10 minutes. For most of you it means cutting a quarter to a third of the paper.' },
      { id: 't2', type: 'check', section: 'Cutting to Time', prompt: 'Your essay is 1,400 words and you read at about 140 words per minute. What happens if you read it word for word?',
        choices: ['It takes about 10 minutes, the very top of the slot, with no room for pauses or a strong ending', 'It takes about 5 minutes, so you have time to add more', 'It takes about 15 minutes, so you must cut it in half', 'It does not matter; you can speed up if the moderator signals'], answer: 0,
        why: '1,400 ÷ 140 = 10 minutes. Pauses, a hook, and nerves add time, so trim to about 1,000 words. Speeding up makes you harder to follow.' },
      { id: 't3', type: 'slide', section: 'Cutting to Time', title: 'Your essay’s parts, spoken', layout: 'right',
        body: 'Your essay followed Johnson-Sheehan and Paine’s structure from *Writing Today*. Keep the same shape; just shrink each part.\n\n| In your paper | On the panel | About |\n| --- | --- | --- |\n| Introduction: the issue, the sides, your position | Hook, the sides in one sentence, your thesis, a roadmap | 1 min |\n| Objective summary of opposing views and their strengths | The strongest opposing view, stated fairly | 1 min |\n| Limitations of opposing views | Your top one or two, each with one piece of evidence | 90 sec |\n| Summary of your side | Your position, restated plainly | 30 sec |\n| Strengths and limitations of your side | Your two best strengths; name one limitation honestly | 2 min |\n| Conclusion that looks to the future | Recap, the future, a closing line | 1 min |\n\n**Keep:** your thesis, the fairest version of the other side, your single best piece of evidence for each point, one honest limitation.\n**Cut first:** page numbers, second and third examples, background that the audience does not need, long block quotes (paraphrase them).\n\nYour full paper and your annotated sources stay on the table. They are your backup for Q&A.' },
      { id: 't4', type: 'order', section: 'Cutting to Time', prompt: 'Put the parts of your panel talk in order.',
        steps: ['Thank the moderator, then give your name and topic in one line', 'Hook: a question, a short story, or a striking fact', 'Thesis and roadmap', 'The strongest opposing view, stated fairly', 'Limitations of that view, with your best evidence', 'Your side: its strengths and one honest limitation', 'Conclusion: recap and where this issue is heading', 'Closing line, “Thank you,” and hand back to the moderator'] },
      { id: 't5', type: 'open', section: 'Cutting to Time', minWords: 40,
        prompt: 'Run your own numbers. Time yourself reading the first full page of your essay out loud. Find your words per minute, your target script length for about 7 minutes, and how many words you need to cut. Then name two things you will cut first.',
        starter: 'My rate: ___ words per minute. My target: ___ words. My essay is ___ words, so I need to cut about ___. I will cut first: ' },

      { id: 'c1', type: 'slide', section: 'Speaking Codes', title: 'Mark up a script, not just a paper', layout: 'right',
        body: 'Speechwriters mark their scripts so the page tells them what to do. You will use five codes, the same on screen and on paper.\n\n| Code | Use it for |\n| --- | --- |\n| **X** Cut | Fine on the page, but a listener does not need it |\n| **>** Signpost | Listeners need to hear where you are: a roadmap, a turn, a new section |\n| **S** Say it simpler | A long sentence, exact statistic, or APA citation to rewrite for the ear |\n| **/** Pause and stress | A key line to slow down for, look up, and let land |\n| **&** Bridge | A link to your panelmates’ topics or a likely audience question |\n\nYou will practice on a sample essay excerpt in three rounds, each with less help. Then you will mark your own paper.\n\n**On paper:** print your essay double-spaced in a large font and mark it by hand with these codes. That marked copy becomes your speaking script.' },
      { id: 'a1', type: 'annotate', section: 'Guided Script Markup', level: 'guided', target: 3, codes: codes,
        prompt: 'This is the opening of a sample student essay (written for this lesson; its sources are invented). Study the model annotations, then add at least three of your own.',
        lookfors: '- Where would a listener get lost in a long sentence?\n- Which citations would sound awkward read aloud?\n- Where does the writer turn to a new side of the argument?',
        passage: P.slice(0, 2).join('\n'),
        models: [
          { q: "In this essay, I argue that universities should allow students up to two excused mental health days each semester, without a doctor's note, because a limited policy protects student well-being while preserving the benefits of regular attendance.", code: 'S', note: 'A 40-word thesis is hard to hear. Spoken: “My position is simple. Two excused mental health days a semester. No doctor’s note. Here’s why.”' },
          { q: 'some keep strict attendance policies, some have dropped attendance requirements altogether, and a growing number offer a limited number of excused mental health days', code: '>', note: 'This maps the three sides of the conversation. Out loud I will say “There are three positions on this,” and count them.' },
          { q: '(Morrison, 2021)', code: 'X', note: 'APA parentheses are for readers. Out loud: “Education researcher Morrison found…”' },
          { q: 'the classroom is not a place students visit', code: '/', note: 'The other side’s best line. Giving it real weight earns trust. Read it slowly, then pause.' }
        ] },
      { id: 'a2', type: 'annotate', section: 'Supported Script Markup', level: 'supported', target: 3, codes: codes,
        prompt: 'Mark up the middle of the sample essay with stems for support. The model annotations unlock once you reach three.',
        passage: P.slice(2, 4).join('\n'),
        models: [
          { q: 'However, both of these positions have significant limitations.', code: '>', note: 'The big turn of the argument. Pause before “However” so listeners hear the pivot.' },
          { q: '61.4 percent', code: 'S', note: 'Listeners cannot hold decimals. Say “about six in ten first-year students.”' },
          { q: '(Alvarez & Chen, 2024, p. 12)', code: 'X', note: 'Already introduced by name at the start of the sentence; the parenthetical can go.' },
          { q: 'which means that the class time is effectively lost anyway, while the student also loses the opportunity to rest and recover', code: 'S', note: 'The end of a 55-word sentence. Split it: “They are in the room, but they are not learning. The class is lost anyway.”' },
          { q: 'most students use fewer days than they are allowed', code: '&', note: 'This answers “Won’t students abuse it?”, the question the audience is most likely to ask. Keep it short here; save the detail for Q&A.' }
        ] },
      { id: 'a3', type: 'annotate', section: 'Independent Script Markup', level: 'independent', target: 4, codes: codes,
        prompt: 'Mark up the end of the sample essay on your own. When you submit, compare your markup with your instructor’s.',
        passage: P.slice(4).join('\n'),
        models: [
          { q: 'This approach is not without weaknesses.', code: '>', note: 'Signposts the honest-limitations section. Naming your own weakness out loud builds credibility.' },
          { q: 'connect students to counseling services', code: '&', note: 'A bridge: if a panelmate is writing about campus health or counseling, I can point to their talk here.' },
          { q: 'This change would protect well-being, keep the benefits of attendance, and align campus policy with campus values.', code: '>', note: 'On the page this recap feels repetitive. For listeners it is the payoff of the roadmap. Keep it.' },
          { q: 'In the future, colleges could track how students use these days', code: '&', note: 'Looking ahead invites audience questions. A good thread to pick up in Q&A.' },
          { q: 'asking for rest is not the same as giving up', code: '/', note: 'The closing line. Slow down, look up, then “Thank you” and hand back to the moderator.' }
        ] },
      { id: 'a4', type: 'open', section: 'Your Script', minWords: 60,
        prompt: 'Now your own essay. Rewrite your opening for the ear: a hook, the sides of the conversation in one sentence, your thesis in short sentences, and a roadmap. Read it aloud before you save it.',
        model: 'Raise your hand if you have ever gone to class when you really were not okay. [pause] Most of us have. Colleges handle this three ways: strict attendance, no attendance rules at all, or a few excused mental health days. I am arguing for the third. Two days a semester, no doctor’s note. First, I will give the strict-attendance side its due. Then I will show where both extremes fall short, and why a limited policy works better.' },
      { id: 'a5', type: 'open', section: 'Your Script', minWords: 40,
        prompt: 'Mark up your full essay with the five codes, on screen or on paper. Then report: how many of each code did you use, and which one did you use most? What does that tell you about how you write?',
        starter: 'Cut: ___  Signpost: ___  Say it simpler: ___  Pause and stress: ___  Bridge: ___\nI used ___ most, which tells me ' },

      { id: 'n1', type: 'slide', section: 'Connecting to Your Panel', title: 'You are one voice in a conversation', layout: 'right',
        body: 'Your essay argued that an issue is a conversation with more than two sides. A panel makes that visible: you were grouped with classmates whose topics share something, often your major.\n\nBefore panel day:\n- **Learn your panelmates’ topics.** Ask them for their thesis in one sentence.\n- **Find the thread.** What question, value, or group of people do your topics share?\n- **Write one bridge sentence** for your opening or closing: “Like Jordan’s talk on clinical hours, my topic asks how much we expect students to push through.”\n- **Agree on an order** and who hands off to whom. Thank the speaker before you.' },
      { id: 'n2', type: 'open', section: 'Connecting to Your Panel', minWords: 30,
        prompt: 'Name your panelmates’ topics (or what you expect them to be). What thread connects all of them to yours? Write the bridge sentence you will use.',
        starter: 'My panelmates are writing about… The thread that connects us is… My bridge sentence: ' },

      { id: 'q1', type: 'slide', section: 'Questions and Audience', title: 'Q&A: both sides of the table', layout: 'right',
        body: '**On the panel**\n- Predict the two questions you are most likely to get. Your opposing-views section is a good place to look.\n- Keep your annotated sources at the table; they are your backup.\n- Answer in three moves: repeat or rephrase the question, answer in two or three sentences, connect back to your thesis.\n- “I didn’t find research on that, but here’s what I’d expect…” is a strong answer, not a failure.\n- Invite a panelmate in when a question touches their topic.\n\n**In the audience (participation is expected)**\n- Jot one note per speaker while you listen.\n- Ask short questions. One question, not a speech.\n- Questions that connect two panelists’ talks are often the best ones of the day.' },
      { id: 'q2', type: 'match', section: 'Questions and Audience', prompt: 'Match each kind of audience question to an example you could ask.',
        pairs: [
          ['Clarifying', '“Could you say more about what counts as a mental health day?”'],
          ['Connecting', '“How does your argument relate to what the speaker before you said about clinical hours?”'],
          ['Extending', '“What would happen if every college in the state adopted this?”'],
          ['Challenging, respectfully', '“How would you respond to faculty who say any absence hurts learning?”']
        ] },
      { id: 'q3', type: 'open', section: 'Questions and Audience', minWords: 60,
        prompt: 'Prepare for Q&A. Write the two questions you are most likely to be asked about your argument, and a two or three sentence answer for each. Then write one question you could ask a classmate on another panel.' },

      { id: 'd1', type: 'slide', section: 'Rehearsal and Delivery', title: 'Rehearse in three passes', layout: 'right',
        body: 'Rehearsal fades support the same way the markup rounds did.\n\n| Pass | How | Listen for |\n| --- | --- | --- |\n| 1. Guided | Read your marked script aloud, alone, with a timer | Total time; sentences you trip over (mark them **S**) |\n| 2. Supported | Present to a friend, or record on your phone and play it back | Can they repeat your thesis and your roadmap? |\n| 3. Independent | Run it seated at a table, as on panel day | Look up at every **/** mark; finish under time |\n\n**Script tips for a seated panel:** 14 to 16 point font, double-spaced, page numbers, pages loose so they slide quietly. Sit up, both feet on the floor, and speak to the back row. Have water.\n\n**Mark a cut point:** bracket one section you can skip if the moderator signals time.' },
      { id: 'd2', type: 'check', section: 'Rehearsal and Delivery', prompt: 'The moderator signals that time is almost up. You are still on the strengths of your side. What should you do?',
        choices: ['Skip your bracketed section and go straight to your prepared conclusion', 'Speak faster so you can fit everything in', 'Stop mid-sentence and say “I guess that’s it”', 'Keep going; the moderator will wait'], answer: 0,
        why: 'A prepared cut point lets you finish strong. Listeners remember your ending, not the paragraph you skipped.' },
      { id: 'd3', type: 'open', section: 'Rehearsal and Delivery', minWords: 40,
        prompt: 'After your rehearsal passes, report back. What was your time on each pass? What did your listener (or your recording) tell you? Which section is your cut point?',
        starter: 'Pass 1: ___ min. Pass 2: ___ min. Pass 3: ___ min.\nMy listener said… My cut point is… ' },

      { id: 'g1', type: 'reflect', section: 'Growth Reflection', mode: 'auto', nq: 2, minWords: 20, feel: true, help: true, conf: true,
        prompt: 'Look back at how you turned your paper into a talk. Honest answers help you, and your instructor, see what to work on next.' },
      { id: 'k1', type: 'coach', section: 'Coaching Conference', prompt: 'Rate your panel presentation, before and after you give it. Your professor will use this to give advice for your solo presentation in ENG 102.',
        criteria: [
          { name: 'Written for listeners', desc: 'Sentences, numbers, and citations are rewritten to be heard, not read.' },
          { name: 'Timing', desc: 'The talk fits 5 to 10 minutes, with a prepared cut point.' },
          { name: 'Signposting', desc: 'Listeners always know where they are: a roadmap, clear turns, a clear close.' },
          { name: 'Fair to other views', desc: 'The opposing view is stated fairly, and one limitation of your own side is named honestly.' },
          { name: 'Delivery', desc: 'Pace, volume, pauses, and eye contact support the argument.' },
          { name: 'Panel and audience', desc: 'Connects to fellow panelists, answers questions thoughtfully, and asks at least one question as an audience member.' }
        ],
        levels: ['Beginning', 'Developing', 'Proficient', 'Exemplary'],
        reflect: [
          'Compare your markup of the sample essay with your instructor’s. Which code was hardest to use, and why?',
          'Which part of your talk felt strongest on panel day, and which part would you change?',
          'What question from the audience surprised you, and how would you answer it now?',
          'What one habit will you carry into your solo presentation in ENG 102?'
        ],
        goal: true,
        feedforward: 'Bring your marked script to our conference. We will look at where your codes landed and where you looked up from the page.\n- **For ENG 102:** you will present solo, so the roadmap and signposts carry even more weight.\n- **If you marked your script on paper:** bring it, so we can compare your plan with what happened on panel day.' }
    ]
  };
})();
