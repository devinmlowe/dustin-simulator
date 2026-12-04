// ============================================================================
//  DUSTIN SIMULATOR — ERRANDS, LEADS & EMAIL
//  The other half of the script (the people and the dogs are in cast.js).
//
//  ERRANDS are small jobs with a beginning and an end. They start one of
//  three ways, and most can start more than one way:
//
//    who    somebody asks. They get an arrow over their head, and say `ask`
//           when Dustin talks to them. `accept` is what he says to take it on,
//           `okay` is what they say back.
//    mail   it turns up in his inbox (EMAILS below are the ones that do not
//           want anything).
//    spot   he walks into a place and has an idea.
//
//  Then the `steps`, in order. Each is ONE of:
//
//    bring  a kind of prop (see PROP_TYPES in src/game/models.js) to carry to
//           `to`. These work from both ends: pick the thing up first and
//           Dustin makes a note that somebody must want it (`found`, `note`);
//           meet the person first and he keeps an eye out (`seek`). Whichever
//           happens second, `click` is what he says when it falls into place.
//    talk   go and say `say` to `to`; they say `answer`.
//    use    walk up to a fixture (by id: 'files', 'email', 'hvac', ...) and use it.
//    feat   something the game notices by itself (see errands.js).
//
//  `text` is the line under the title on screen while the step is the current
//  one. `reward` is points. `done` is the last word on the matter.
//
//  An errand can wait its turn. Until all of these hold it does not exist: no
//  arrow, no email, nothing to say about it.
//
//    after  the id of another errand, which has to be done first.
//    act    the earliest act it can turn up in (0 morning, 1 afternoon,
//           2 evening: ACTS in cast.js).
//    needs  (d) => true when the story has got far enough. d.flag(id) is
//           something the story noted, d.job(id) a job on the to-do list,
//           d.done(id) another errand, d.act the act.
// ============================================================================

export const ERRANDS = [
  {
    id: 'cupcake', title: 'Something Sweet', reward: 300, who: 'gravy',
    ask: 'Do you have a cupcake? Somebody in that building has cupcakes. I can smell that it is not you.',
    accept: 'I will see what I can do.', okay: 'I will wait here. I was going to anyway.',
    steps: [{
      bring: 'cupcake', to: 'gravy',
      seek: 'Find Gravy a cupcake', text: 'Take the cupcake to Gravy (parking lot)',
      found: 'A cupcake. Somebody out there wants this more than I do.',
      note: 'Cupcakes in the lighting booth. Somebody must want one.',
      click: 'Cupcakes. The booth is full of cupcakes.',
      say: 'Here. One cupcake.', answer: 'A cupcake! For me! I am standing up. Look. I am standing up for this.',
    }],
    done: 'Gravy has had a cupcake and can now be asked to move.',
  },
  {
    id: 'coffee', title: 'A Coffee For The Room', reward: 250, who: 'director',
    ask: 'I asked for a coffee an hour ago. I did not ask anyone in particular. I asked the room. The room has let me down.',
    accept: 'I will find you a coffee.', okay: 'Any coffee. I am not a snob. Not the green room coffee.',
    steps: [{
      bring: 'cup', to: 'director',
      seek: 'Find Bartholomew a coffee (any cup)', text: 'Take the coffee to Bartholomew',
      found: 'Half a coffee. Cold. Somebody is going to ask me for this.',
      note: 'An abandoned coffee. Cold. Somebody will want it anyway.',
      click: 'There are cold coffees all over this building.',
      say: 'Your coffee. It is cold and it is not yours.', answer: 'Cold. Abandoned. Yes. This is the second act. Leave it with me.',
    }],
    done: 'Bartholomew is directing the coffee.',
  },
  {
    id: 'sandwich', title: 'Property Of Props', reward: 350, who: 'marge',
    ask: 'My prop sandwich is missing. It has been in every show since nineteen ninety-eight. It is in the report as missing.',
    accept: 'I will keep an eye out.', okay: 'It is rye. It is very hard. Do not eat it. Somebody did, once.',
    steps: [{
      bring: 'sandwich', to: 'marge',
      seek: "Find Marge's prop sandwich (somebody eats lunch somewhere quiet)", text: 'Take the prop sandwich to Marge (stage left)',
      found: 'A sandwich. Hard as a brick. It has a props tag on it. Somebody is missing this.',
      note: 'A rock-hard sandwich with a props tag. Found on the roof.',
      click: 'The sandwich on the roof. Of course it is hers.',
      say: 'Is this your sandwich.', answer: 'It has a bite out of it. I am putting that in the report. Thank you, Dustin.',
    }],
    done: 'The sandwich is back in the report.',
  },
  {
    id: 'form', title: 'Sign Here', reward: 400, who: 'steve',
    mail: { from: 'Steve (Rentals)', subj: 'FORM 12-B: overdue since before you rented it' },
    ask: "Form twelve B. Somebody in charge signs it, then it gets filed. I don't do filing. I do dropping off.",
    accept: 'Give it here.', okay: "It's in triplicate. Two of them are blank. Don't lose those.",
    steps: [
      { talk: 'marge', text: 'Get Marge to sign form 12-B (stage left)', say: 'Sign this. It is for Steve.', answer: 'Signed. I did not read it. That is going in the report.' },
      { use: 'files', text: 'File form 12-B (the cabinet in your office)', label: 'File form 12-B', toast: ['Filed.', "Under S, for 'Steve's problem'."] },
    ],
    done: 'Form 12-B is filed. Steve will bring another.',
  },
  {
    id: 'form2', title: 'Sign Here (Again)', reward: 450, who: 'steve', after: 'form', act: 1,
    mail: { from: 'Steve (Rentals)', subj: 'FORM 12-C: to confirm receipt of FORM 12-B' },
    ask: "Twelve C. It says you filed twelve B. You sign it, then somebody who isn't you signs that you signed it. I don't make the forms. I make the trips.",
    accept: 'Give it here.', okay: "It's in triplicate again. All three are the same one this time. That's worse.",
    steps: [
      { use: 'files', text: 'Get form 12-B back out (the cabinet in your office)', label: 'Un-file form 12-B', toast: ['Un-filed.', "It was under S. It is now under 'Still Steve's problem'."] },
      { talk: 'board', text: 'Get somebody who is not you to sign form 12-C (Mrs. Pennington-Voss)', say: 'Sign this. It says I signed something.', answer: 'I never sign anything. I initial. There. Is the janitor allowed to hand me things?' },
      { talk: 'steve', text: 'Give both forms to Steve (loading dock)', say: 'Twelve B. Twelve C. We are done.', answer: "Great. That starts the clock on twelve D. That one's about the clock." },
    ],
    done: 'Forms 12-B and 12-C are with Steve. Form 12-D is about the clock.',
  },
  {
    // Marge's story (THREADS.marge in cast.js): the sandwich back, the form filed, and a meeting sat through
    id: 'report', title: 'To The End', reward: 500, who: 'marge', act: 2,
    needs: (d) => d.done('sandwich') && d.done('form') && d.flag('metSat'),
    mail: { from: 'Marge', subj: 'Rehearsal report #213 (FINAL) (final 2) (it is about you)' },
    ask: 'Rehearsal report two hundred and thirteen is final. It is on the lectern by my desk. It is about you. Nobody reads it.',
    accept: 'I will read it. All of it.', okay: 'To the end? ... Noted. Tentatively.',
    steps: [
      { use: 'report', text: "Read Marge's report. All of it. (the lectern by her desk, stage left)", label: 'Read the report' },
      { talk: 'marge', text: 'Tell Marge you read it', say: 'I read the report. To the end.', answer: 'Noted.' },
    ],
    done: 'Dustin has read the report. He is the first.',
  },
  {
    // Lou's story (THREADS.lou in cast.js): the idea comes when he walks into the lobby in the evening
    id: 'comp', title: 'One For Lou', reward: 400, act: 2, needs: (d) => d.flag('louA'),
    spot: { r: [12, 10, 20, 16.5], say: 'The box office. There is a drawer of comps in there that nobody uses.' },
    steps: [
      { use: 'comps', text: 'Take a comp from the box office (lobby)', label: 'Take a comp ticket', toast: ['One comp.', 'Row K, on the aisle. The envelope says "TD plus none".'] },
      { talk: 'lou', text: 'Take the ticket to Lou (The Dead Mic)', say: 'Row K. On the aisle. Tonight.', answer: "I'd have to close the bar. ... I'll close the bar." },
    ],
    done: 'Lou is coming. The Dead Mic will be shut for the first time in eleven years.',
  },
  {
    id: 'hvac', title: 'Climate Control', reward: 400, who: 'board',
    mail: { from: 'Mrs. Pennington-Voss', subj: 'The house is too cold. Also too warm.' },
    ask: 'The house is too cold. It is also too warm. The board would like it to be neither. There is a machine on the roof, I am told.',
    accept: 'I will go and look at it.', okay: 'Do not spend anything while you are up there.',
    steps: [
      { use: 'hvac', text: 'See to the air handler (roof: the ladder outside, east wall)', label: 'Fix the air handler (kick it)', toast: ['The air handler shudders, then hums.', 'It was not plugged in. It is still not plugged in.'] },
    ],
    done: 'The house is now neither. The board is pleased.',
  },
  {
    id: 'wrongdustin', title: 'Wrong Dustin', reward: 300,
    mail: { from: 'Other Dustin', subj: 'Re: Re: your dentist (I went again)' },
    steps: [
      { talk: 'otherdustin', text: 'Tell Other Dustin to stop answering your email (coffee shop)', say: 'Stop answering my email.', answer: "I can't! Everybody in there is so nice to me. They think I'm tall." },
      { use: 'email', text: 'See what he has done about it (your office)', toast: ['From: Other Dustin', 'Fixed it! Your email comes to me FIRST now. You are welcome!'] },
    ],
    done: 'He set up a rule. It is the wrong rule.',
  },
  {
    id: 'three', title: 'Three-Pointer', reward: 500,
    spot: { r: [-12, -30, 20, -20], yMin: 5.5, say: 'There is a dumpster down there. And nobody is looking.' },
    steps: [{ feat: 'dumpster', text: 'From the roof, throw something into the dumpster (loading dock side)' }],
    done: 'Nothing but dumpster.',
  },
];

// The dogs are not an errand so much as a situation. These are the lines that
// keep the player posted about it. {n} dogs in the office, {need} to start a
// meeting, {total} in town.
// `mail`: see office.js. The dogs have found the keyboard.
export const DOG_THREAD = {
  title: 'The Dog Situation',
  met: 'The dogs in this town talk. Nobody else has mentioned it.',
  first: 'Ask a dog to come with you',
  walk: 'Walk the dog to your office',
  more: 'Find more dogs ({n} in your office; {need} makes a meeting)',
  word: 'The dogs want a word (your office)',
  wait: 'Leave the dogs to it for a minute',
  hunt: 'Turn around and be the adult',
  done: 'The office has dogs now. They sit.',
  show: 'The dogs have a question (your office)',
  showMail: 'is the show a walk. please advise',
  nudge: ['Something is going on in your office.', 'It sounds like a meeting. With barking.'],
  // if he reads his email while they are waiting for him: one for each chapter
  mail: [
    'MEETING. (typed with a nose)',
    'the small one has opinions. please advise',
    'do not look now but there is a BEAST',
    'the office is two offices now. sorry',
    'the squeaky is broken. there are no rules',
    'we can see you reading this',
  ],
  mailFrom: 'The Dogs (behind you)',
};

// Things people say that are worth writing down. `has`: a piece of the line.
// `unless`: skip it once that job on the to-do list is done.
export const HEARD = [
  { who: 'lou', has: 'left a wrench here', note: 'Lou: a wrench with your name on it (in gaff tape) is at The Dead Mic.', unless: 'wrench' },
  { who: 'kyle', has: 'wrench at the bar', note: 'Kyle thinks he saw your wrench at the bar. Or a spoon.', unless: 'wrench' },
  { who: 'hank', has: 'back shelf', note: 'Hank: the gaff tape is on the back shelf of the hardware store, under the sign.', unless: 'gaff' },
  { who: 'lou', has: 'Machine in the corner', note: 'Lou: the LOAD-IN! machine in the corner of the bar is free.', unless: 'arcade' },
  { who: 'marge', has: 'production meeting in the green room', note: 'Marge: the production meeting is at the green room table.', unless: 'meeting' },
  { who: 'deb', has: 'cupcakes for the lighting booth', note: 'Deb left cupcakes in the lighting booth.' },
];

// ----------------------------------------------------------------- email ---
// The number on Dustin's monitor. Reading one takes it down by one. Leaving
// the office puts it up by somewhere between `more[0]` and `more[1]`.
export const INBOX = { start: 247, more: [20, 150] };

// Email that keeps up with the day. These arrive in the order written, each once
// its act has opened (and `needs`, as for an errand, if it has one), and are read
// ahead of the junk below. Emails that start errands come after them, in turn.
//   id    anything, as long as no two are the same
//   s     how much it hurts (5 if not given)
//   note  goes in the notebook
//   flag  something for the story to remember (src/game/story.js)
export const STORY_MAIL = [
  { id: 'five0', act: 0, from: 'Marge', subj: 'Places in five (sent 9:02 AM)' },
  { id: 'unsend', act: 0, from: 'Kyle', subj: 'how do i unsend the fog machine', s: 8, note: 'Kyle wants to "unsend" the fog machine.', flag: 'kyleHint' },
  { id: 'loadin', act: 0, from: 'Other Dustin', subj: 'Re: load-in (I told them YES)', s: 7 },
  { id: 'thought2', act: 0, from: 'Bartholomew', subj: 'a thought I had (2 of 31): what if the set were further away', s: 7 },
  { id: 'five1', act: 1, from: 'Marge', subj: 'Places in five (sent 2:02 PM) (supersedes all previous fives)' },
  { id: 'technotes', act: 1, from: 'Other Dustin', subj: 'Re: tech notes (I gave notes! they were compliments)', s: 7 },
  { id: 'tech', act: 1, from: 'Mrs. Pennington-Voss', subj: 'I am told there is a "tech". How much is it and can we return it', s: 7 },
  { id: 'halfhour', act: 1, from: 'Other Dustin', subj: 'Fwd: they want "the TD" at half hour. is that us', s: 8 },
  { id: 'five2', act: 2, from: 'Marge', subj: 'Places in five (this one is real) (see previous)' },
  { id: 'headset', act: 2, from: 'Other Dustin', subj: 'they gave me a HEADSET (no text. attached: a photo of his own ear)', s: 9 },
  { id: 'thought31', act: 2, from: 'Bartholomew', subj: 'a thought I had (31 of 31): never mind', s: 3 },
];

// What is in there, when it is not an errand. s: how much it hurts (negative: it helps).
export const EMAILS = [
  { from: 'Marge', subj: 'Per my last email (see attached email)', s: 5 },
  { from: 'Marge', subj: 'REMINDER: the reminder about the reminder', s: 5 },
  { from: 'Marge', subj: 'Rehearsal report #212 (it is about you)', s: 6 },
  { from: 'Bartholomew', subj: 'a thought I had (1 of 31)', s: 7 },
  { from: 'Bartholomew', subj: 'URGENT: no rush', s: 6 },
  { from: 'Mrs. Pennington-Voss', subj: 'Could the lights use less electricity? Or none?', s: 7 },
  { from: 'Sven', subj: '(no subject) (no body) (attachment: a feeling)', s: 5 },
  { from: 'Kyle', subj: 'is this your email??', s: 4 },
  { from: 'Kyle', subj: 'ok it is. hi!!', s: 4 },
  { from: 'Fabrizio', subj: 'The dress is done. Do not ask which dress.', s: 5 },
  { from: 'Deb', subj: 'FW: FW: FW: 45 cupcake recipes (I made 14)', s: 4 },
  { from: 'Other Dustin', subj: 'Re: your budget (approved it for you!)', s: 7 },
  { from: 'Other Dustin', subj: 'Re: your review (I thought it went well)', s: 7 },
  { from: 'Aunt Carol', subj: 'You were mentioned in a 2-star review', s: 6 },
  { from: 'Hank', subj: 'SALE: tape (all kinds) (it is one kind)', s: 4 },
  { from: 'Chadwick', subj: 'My headshot, for your office wall', s: 5 },
  { from: 'Brynleigh', subj: 'is there a mic that is waterproof. asking for a friend', s: 7 },
  { from: 'Gerald', subj: 'TESTING HOW DO I SEND AN EMAIL', s: 3 },
  { from: 'Officer Dunley', subj: 'Ladder registration: second notice', s: 5 },
  { from: 'Skye', subj: 'Your receipt, Justin', s: 3 },
  { from: 'Morty (Talent)', subj: 'Lyza LOVES the casino. Do not correct her.', s: 6 },
  { from: 'The Playhouse', subj: 'Mandatory fun: sign up by yesterday', s: 5 },
  { from: 'A Coupon', subj: '10% off one (1) cookie', s: -3 },
  { from: 'Lou', subj: 'Your tab. No rush. Really.', s: -4 },
];
