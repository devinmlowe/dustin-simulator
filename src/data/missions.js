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
//           want anything; IMPORTANT, the ones that want an answer; OUTBOX,
//           the ones he sends himself).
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

import { MEETING, MEETING_UNIVERSE } from './cast.js';
import { BUILD } from '../state.js';

// THE THEORY (src/game/evidence.js) has reached the office: it is open, not dropped today, and at stage 3 or more.
// `t` is save.story.theory (d.theory, wherever a `d` is handed to the functions in this file).
const theory3 = (t) => !!t && !!t.open && !t.dropped && (t.stage || 0) >= 3;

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
// Sitting through HR's presentation puts it up by `slide` on every slide instead.
export const INBOX = { start: 247, more: [20, 150], slide: 12 };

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

// Email that wants an answer, from somebody with a name. These are the only
// ones with a choice (src/game/office.js): the sender and subject come up, and
// Dustin replies, ignores it or replies all, before he has opened it. They
// arrive in the order written, each once its act has opened, after the story's
// email and ahead of the errands'. One he ignored comes back first, the next
// time he sits down.
//   id    anything, as long as no two are the same
//   who   the sender's id in CAST, for what they say about it in person
//   s     the read tax: what opening it costs, paid on Reply
//   back  the sender's answer to a reply
//   line  what they say the next time he meets them, after a reply
//   saw   what they say then after a reply all
//   all   Dustin's reply all
//   fuse  notches per step when ignored (1-3; 2 if not given). Never shown.
//   bump    the follow-up, when it has been ignored long enough (FUSE below)
//   visit   what they say when they come to find him about it
//   thanks  what they say after Other Dustin has answered it for him
//   needs   (d) => true once it can arrive, besides its act: d.theory is save.story.theory, d.act the act
//   body    shown under the subject when it comes up. Only the build server's has one.
//   evidence  a piece of THE THEORY (src/game/evidence.js), written when it comes up, whatever he then picks
//   sawBy   whose line `saw` is, when it is not the sender's (a sender nobody can meet)
//   consequence  (d) => what happens when its fuse runs out, in place of the usual rule (fuses.js)
export const IMPORTANT = [
  // THE THEORY at stage 3: the build server. Nobody sent it and nobody comes about it. Replied to, it closes;
  // replied all, Kyle has heard; left to its fuse, or forwarded to him (OUTBOX `od`), Other Dustin says YES.
  {
    id: 'build', act: 0, from: 'noreply@build-server', who: null, s: 4, fuse: 2, needs: (d) => theory3(d.theory), evidence: 'build', sawBy: 'kyle',
    get subj() { return `Build ${BUILD.version} deprecated: scheduled for archive`; },
    body: 'This version is no longer supported. It has been moved to /archive/discarded/. No action is required. No action is possible.',
    back: 'Dustin replied to the build server. The build server does not read replies.',
    saw: 'Dustin! Are we deprecated? Is that good?',
    all: 'To all: we have been deprecated. No action is required. Carry on.',
    bump: 'Automated reminder ↑. No action is required. No action has been taken.',
    consequence: (d) => archived(d),
  },
  {
    id: 'truck', act: 0, from: 'Steve (Rentals)', who: 'steve', subj: 'Can you sign for the truck. It is your truck.', s: 5,
    back: "Got it. That's the truck signed for. What's in the truck is a separate form.",
    line: "You answered the truck email. Nobody answers the truck email. I had to go and sit in the truck.",
    saw: "You replied all about the truck. Head office saw it. They've sent another truck about it.",
    all: 'It is my truck. I am signing for my own truck. Everyone may now stop asking.',
    bump: "Bumping this ↑. Truck's still out front. Meter's running. There's a form for the meter.",
    visit: "I'm here about the truck email. I drove over. In the truck. Sign for it, or I bill you for the drive.",
    thanks: "Your technical director signed for the truck. Nice fella. Short. Signed for two more while he was at it.",
  },
  {
    id: 'favour', act: 0, from: 'Bartholomew', who: 'director', subj: 'A quick favour (not quick) (not a favour)', s: 7,
    back: 'Marvellous. I knew you would say yes. I have not read what you said.',
    line: 'You answered my email. In words. I have had it framed, in my mind. Find me a frame.',
    saw: 'You replied to all of us. Bold. Public. I have decided it was a performance, and I have notes.',
    all: 'No. To all of you. In advance.',
    bump: "Just bumping this ↑ (a gentle bump) (it is not gentle)",
    visit: "I sent you an email. Then I sent the email an email. Now I have sent myself. About the favour.",
    thanks: "The technical director answered my email within the hour. A delightful man. He said yes before I had finished asking. Take notes.",
  },
  {
    id: 'avail', act: 0, from: 'Marge', who: 'marge', subj: 'Your availability today (please reply) (please)', s: 5, fuse: 3,
    back: "Received. Logged. Your availability is noted as 'technically'.",
    line: 'You replied. I have it in writing. Writing is the only thing I trust.',
    saw: 'You replied all. Forty-one recipients. I have logged each of them. Separately.',
    all: 'I am available. I have always been available. That is the problem.',
    bump: "Per my last email ↑ (this is now that email)",
    visit: "Your availability. I asked in writing. I am now asking in person, which I have logged as a failure of writing.",
    thanks: "The technical director confirmed your availability for you. He is available. I have updated the contact sheet.",
  },
  {
    id: 'lights', act: 1, from: 'Mrs. Pennington-Voss', who: 'board', subj: 'Please justify the lights. Each one.', s: 9, fuse: 1,
    back: 'Thank you. The board will consider the lights one at a time. Number four is on notice.',
    line: 'I received your reply about the lights. It was very long. I have initialled it. That is the highest thing I do.',
    saw: 'Your reply went to the whole board. And the donors. One of them has asked what a "plot" is and whether it is against us.',
    all: 'The lights are justified. All of them. Together. As a group. Like this email.',
    bump: "Bumping this ↑. The board does not bump. Consider what it took.",
    visit: "I wrote to you about the lights. One does not expect to have to walk. Justify them. Aloud. I shall count.",
    thanks: "Your technical director justified every light, by return. A charming man. He offered to switch most of them off.",
  },
  {
    id: 'mylight', act: 1, from: 'Chadwick', who: 'chadwick', subj: 'My light. Specifically, more of it.', s: 6,
    back: 'At last, someone who answers. I shall stand where you said. Roughly.',
    line: 'You wrote back about my light. I read it aloud to the cast. I did the voices.',
    saw: 'You replied all about MY light. Now everybody wants light. This was a private matter between me and the light.',
    all: 'Everyone has the same amount of light. It is called the stage. Stand on it.',
    bump: "Bumping ↑. As I shall be bumped, by furniture, in the dark, without more light.",
    visit: "You did not answer about my light. So I have brought my face, so that you can see what is at stake.",
    thanks: "The technical director wrote back about my light. He said I could have all of it. He understands the theatre.",
  },
  {
    id: 'ladder', act: 1, from: 'Kyle', who: 'kyle', subj: 'can i borrow the big ladder (asking first this time)', s: 4,
    back: 'ok!! thank you!! i will put it back where i found it. where did i find it',
    line: "You answered my email! About the ladder! I printed it out. It's in my locker. I don't have a locker. It's in a locker.",
    saw: "You replied all about the ladder! Now everybody knows I asked first. That's good, right? Chadwick says it's not good.",
    all: 'Kyle may borrow the big ladder. Nobody may borrow Kyle.',
    bump: "bumping this!! ↑ (marge showed me how to bump) (still asking first)",
    visit: "Hi! Did you get my email? About the ladder? I can wait. I am waiting right now. I asked first!",
    thanks: "The other you said yes about the ladder! He answered so fast! Is he the technical director? Everyone says he is.",
  },
  {
    id: 'house', act: 2, from: 'Marge', who: 'marge', subj: 'The house is open. Confirm you are aware the house is open.', s: 5, fuse: 3,
    back: 'Confirmed. Your awareness is logged. It was requested four minutes earlier. The four minutes are also logged.',
    line: "You confirmed the house was open. It is in the report under 'things that went as planned'. It is a short section.",
    saw: "You confirmed to everyone that the house is open. Two ushers have replied 'thanks'. I have to log those now.",
    all: 'I am aware the house is open. The house is aware. We are all aware.',
    bump: "Per my last email ↑. The house is still open. Your awareness is still unconfirmed.",
    visit: "The house is open. You have not confirmed that you are aware. I am standing in front of you. Are you aware.",
    thanks: "The technical director confirmed the house was open. Within the minute. It is in the report under his name. Which is your name.",
  },
  {
    id: 'change', act: 2, from: 'Bartholomew', who: 'director', subj: 'One small change before curtain', s: 8, fuse: 1,
    back: 'Wonderful. I have told the cast you love it. We can discuss what it is afterwards.',
    line: "You answered about my small change. You said no, I am told. I have chosen to hear 'not yet'.",
    saw: 'You told everyone about my small change before I had told everyone. I am not angry. I am directing my anger.',
    all: 'There will be no small changes before curtain. There will be a curtain.',
    bump: "Bumping ↑. The small change has grown while it waited.",
    visit: "My small change. You have not answered. Silence is consent, in the theatre. I checked. I am here so you can say yes aloud.",
    thanks: "The technical director has approved my small change. All of it. He wept. That is how one answers an email.",
  },
];

// Other Dustin answers the build server: left to its fuse, or forwarded to him. The theory remembers it today
// (theory.archived), and a day that ends 'landfill' has one more card (ENDING, cast.js).
export const ARCHIVED = ['Other Dustin answered the build server.', 'YES!! Love this. Archive away!'];
function archived(d) {
  d.theory.archived = 1;
  d.toast(...ARCHIVED, 'bad');
}

// The choice, and what it is worth. Reading taxes, replying relieves, and a
// reply all relieves a great deal, clears a batch of junk, and goes on the HR
// file as a mark that stays until the act changes (wanted.hold).
export const TRIAGE = {
  relief: 4, // patience back for answering one
  all: 20, // patience back for a reply all
  junk: [10, 30], // and how much junk goes with it
  mark: 1, // on the HR file
  role: 'wants an answer',
  opts: ['Reply. (Open it. Answer it.)', 'Ignore. (It will still be there.)', 'Reply All. (Without opening it.)'],
  opened: 'Dustin opens it. He reads it. He answers it.',
  ignored: ['Ignored.', 'It will be at the top next time.'],
  saw: 'Everyone saw it.',
};

// Pre-reads (src/game/prereads.js): email that helps with a set piece coming
// up, if it is read before the set piece starts. They come up after the
// story's email, with two choices. Reading one costs `rage`; skipping is free.
// Neither is a request: no fuse, no reply, never in the burning count.
export const PREREAD = {
  rage: 8, // to read one
  agendaAct: 1, // the agenda arrives when this act opens: the act of the `meeting` job
  hrAt: 3, // HR's arrives each time the file reaches this many marks: one short of HR coming to look
  star: ' ★', // on the right answer of each quiz, when he has read HR's. HR forgot to take it off the slide.
  role: 'optional',
  opts: ['Read it. (Now, while it is still early.)', 'Skip it. (It will not be here later.)'],
  read: 'Read. Somebody will be surprised.',
  skipped: ['Skipped.', 'Nobody will know. That is the point of a pre-read.'],
  list: [
    { id: 'agenda', flag: 'agenda', from: 'Marge', subj: 'PRE-READ: Agenda, production meeting (please read) (nobody reads it)' },
    { id: 'hr', flag: 'hrPre', from: 'HR', subj: 'PRE-READ: Professionalism: what to expect (mandatory) (optional)' },
  ],
};

// An ignored email that wants an answer burns (src/game/fuses.js). Leaving the
// office burns a notch on each; an act opening moves each a whole step on. The
// steps: a follow-up at the front of the queue, then the sender in person, then
// whatever happens. Nothing on screen says how far along one is.
export const FUSE = {
  notches: 2, // per step, for an email that does not set its own `fuse`
  answer: 10, // what answering in person costs
  all: [20, 40], // the junk when the sender replies all
  hr: ['marge', 'board'], // these two go to HR instead
  role: 'following up',
  bump: 'Just bumping this ↑',
  visit: 'I sent you an email. You know the one. I have come about it.',
  thanks: 'Your technical director answered my email. A lovely man. Very quick.',
  back: 'Good. Thank you. That is all I wanted. That, and for it not to have taken this.',
  opts: ['Answer it. (Here. Out loud.)', 'Brush them off. (Not now.)'],
  say: 'Yes. Fine. The answer is yes. It was always going to be yes.',
  brush: 'Not now. Put it in an email.',
  brushed: 'I did put it in an email.',
  od: (who, subj) => [`Other Dustin answered "${subj}".`, `${who} has thanked the technical director. That is him now.`],
  escalated: (who) => [`${who} has escalated.`, 'It is on your file.'],
  everyone: (who, n, left) => [`${who} replied all.`, `+${n} new emails. ${left} unread. One of them wants an answer.`],
  everyoneHeld: (who) => [`${who} replied all.`, 'It is waiting behind the sign. All of it.'],
  re: (subj) => `Re: ${subj} (adding everyone)`,
};

// Email Dustin can send. At the office computer E reads and F sends: F opens
// Compose, which lists the ones here whose `when` holds, in the order written
// (src/game/outbox.js). Sending one gives patience back (SEND.relief), does
// what it says (`send`), and plants a reply: a thread that wants an answer,
// which arrives the next time leaving the office brings email, and burns from
// then like any other (FUSE above). The reply is what sending costs.
//   id      anything, as long as no two are the same
//   to      who it goes to, as Compose and the reply show it
//   who     their id in CAST, for what they say about it in person: or (d) => that,
//           when it is about somebody different each time
//   subj    what Compose shows: a string, or (d) => string
//   when    (d) => true while it can be sent. None: always.
//   send    (d) => its effect, now
//   toast   [title, line] when it is sent, in Dustin's voice (or (d) => that). None: SEND.sent.
//   reply   the thread that comes back, or (d) => that, asked once `send` has run:
//             subj     its subject (none: "Re: " and the email's own)
//             fuse     (d) => what happens when its fuse runs out, from the day as
//                      it stands then. None: the usual rule (FUSE). d.thread is the
//                      thread, with anything else written here on it: note there
//                      what was decided at the time of sending, since `reply` as a
//                      function is asked again when the fuse runs out.
//             notches  per step (1-3; 2 if not given). Never shown.
//             from, s, back, all, line, saw, bump, visit, thanks: as IMPORTANT;
//                      SEND.reply for what is not given
//             pages    it is a thread to read, not one to answer: how many emails
//                      are in it, on the one fuse. At the computer each E reads the
//                      next, for `s`, and no choice comes up; the last closes it.
//             page     (d, i) => { from, subj, text } for the i-th of them (from 0)
//             read     (d) => what follows the last of them being read
//             answered (d) => what follows his answering it: at his desk, to
//                      everybody, or to their face (d.thread is the thread)
//   line    what the recipient says the next time he meets them, once for each
//           send: a string, or (d) => string. Scripted: it works with AI lines off.
//           Nothing (false) while there is nothing to say yet: it keeps.
//   brief   a sentence for BRIEF (cast.js), for the recipient, once it has been sent
//   exit    (d) => what it does each time he walks out of his office, once it
//           has been sent today (when email arrives: not when it is HR he is leaving)
//   cards   ENDING.lines entries (cast.js) of its own: they compete as the rest do
// d, for every function here: flag(id), job(id), done(errand), act, as an errand's
// `needs`; burning, the threads he can see burning, most urgent first; errand, the
// errand he is on (or null); sent(id), times that email has gone today; n, this
// send's number today (in `send`, `toast`, `reply`, `line`, and in `reply.fuse` the
// send that thread answers); on(errand), started and not finished;
// finish(errand, how), somebody finishes one for him (errands.finish); set(flag, value) and
// clear(flag), to make the story remember; inbox, how many are unread; tick(job, by),
// a job is done (`by` somebody else: no points for Dustin); mail(thread), another
// email that wants an answer arrives, burning (fuses.create); close(id, how), a burning
// thread is dealt with (fuses.close); step(id), one is a step further along (fuses.step);
// toast(title, sub, kind);
// G, the game.
// Everything a send remembers is a story flag, so a new day forgets it.

// A favour, from Kyle: he finishes the errand Dustin is on. It is done, for
// everything that asks, and Dustin gets `share` of its points. How it went
// follows from how many times he has asked today (`steps`, the last one for
// every ask after that), one step kinder once the fog machine is settled.
//   flags  kyleAsk  how many times he has asked today
//          kyleOut  how the latest went: fine | way | broke
// Each ask is answered by the thread in `reply` for how it went (`went`, on the
// thread). Left alone, `fine` and `way` end with Kyle coming to find him, and
// nothing after that; `broke` has no rule of its own, so it goes all the way
// (FUSE: he replies all, or Other Dustin answers it), which is its ending card.
const KYLE = {
  not: ['report', 'comp'], // somebody's thank-you: Kyle cannot earn that for him
  share: 0.5,
  steps: ['fine', 'way', 'broke'],
  settled: ['fixed', 'covered'], // the fog machine: Kyle has less on his mind
  by: 'Kyle did it.',
  toast: ['Sent: "Kyle. A favour."', 'Kyle replied before it had finished sending.'],
  line: "You ASKED me. Me! I'm going to frame the email. Is that weird? I already did it.",
  brief: 'Dustin asked you for a favour today. You did it. You will not stop bringing it up.',
  // the errand it would be about: the one he is on, or failing that the first one going
  errand(d) {
    const ok = (e) => !!e && !KYLE.not.includes(e.id) && d.on(e.id);
    return ok(d.errand) ? d.errand : ERRANDS.find(ok) || null;
  },
  // how the n-th ask of the day goes
  goes: (d, n) => KYLE.steps[Math.max(0, Math.min(n, KYLE.steps.length) - 1 - (KYLE.settled.includes(d.flag('fog')) ? 1 : 0))],
  // a `broke` thread that was never answered: its fuse ran out into the usual rule
  left: (d) => Array.from({ length: d.flag('kyleAsk') || 0 }, (_, i) => d.flag(`imp:re:kyle:${i + 1}`)).some((v) => ['everyone', 'od', 'hr'].includes(v)),
  reply: {
    fine: {
      went: 'fine', subj: 'did i do it right?? (i did it right)', s: 3, fuse: () => {},
      back: 'you said i did it right!! in WRITING. i am forwarding this to my mom',
      line: "You wrote back! You said I did it right! I knew I did it right. I asked anyway. I'll always ask.",
      saw: "You told EVERYBODY I did it right! Marge logged it. I'm in the report. For a good thing!",
      all: 'Kyle did it right. All of you may stop checking. He has checked.',
      bump: 'bumping this!! ↑ did i though. do it right. (i did) (did i)',
      visit: "Hi! Did you get my email? About the favour? I did it right. I just need you to say it. I can wait. I'm waiting!",
    },
    way: {
      went: 'way', subj: 'did i do it right?? (i did it my way)', s: 4, fuse: () => {},
      back: "ok!! so my way is A way. that's what i'm hearing. writing that down",
      line: 'You wrote back about the favour! You said "it is done". That means good, right? Marge says it means done.',
      saw: "You replied all about my way! Now everybody's asking what my way is. I don't know how to tell them. I just did it.",
      all: 'It is done. Nobody is to ask Kyle how. Kyle is not to say.',
      bump: 'bumping!! ↑ it is still done. my way. is that ok. you can say if it is not ok (please say it is ok)',
      visit: "Hi! The favour? It's done! My way. You didn't write back, so I came to ask if my way is okay. It's too late if it isn't.",
    },
    broke: {
      went: 'broke', subj: "quick question (it's about the other thing)", s: 6,
      back: 'ok good!! so it was like that when i got there. that is what we are saying. thank you',
      line: "You answered my quick question! So we're fine. About the other thing. We don't have to say what it was. Ever!",
      saw: "You replied all about the other thing! Now everybody wants to know what the other thing is. I didn't even tell YOU.",
      all: 'Whatever the other thing is, it was like that when Kyle got there. That is the answer. To all of you.',
      bump: 'bumping ↑ quick question is now a medium question. about the other thing',
      visit: "Hi! Quick question. Did you get my quick question? It's about the other thing. It's a little bit louder now.",
      thanks: 'The other you answered my quick question! He said "do not worry about it"! So I am not. Should I be? He said not to.',
    },
  },
};

// "Can this be an email?", to Marge. The production meeting only happens when
// he sits down to it, so there is nothing to postpone: he asks for it to be an
// email, Marge agrees, and it arrives in his inbox as a reply-all thread, one
// email for each line of MEETING (cast.js) from whoever says it, on one fuse.
// Read to the end, the `meeting` job is done. `metSat` is not set: Marge logs
// attendance by email in italics, so her report and her thank-you still want a
// meeting sat through, which he can still do.
//   flags  meetMail  sent (the thread is on its way, or unread) | read |
//                    other | snow | walk: how its fuse ran out (`fuse` below).
//                    Not set: he has not asked today.
//          meetSnow  reply-alls the snowball has sent so far
// Left to its fuse, the first of these that holds: by the evening Other Dustin
// reads it instead, and the job is done by him, for no points; with `snow.at`
// or more unread it snowballs (each walk out of the office brings a reply all
// from somebody at the table, a thread of its own, `snow.all` of them at most);
// otherwise it counts as walking out of the meeting. If he has sat through a
// real one in the meantime, nothing happens.
const MEET = {
  subj: 'Can this be an email?',
  toast: ['Sent: "Can this be an email?"', 'Marge: "It can. Tentatively."'],
  thread: 'Production meeting (by email)',
  re: (i, n) => `Re: Production meeting (by email) (${i} of ${n})`,
  s: 6, // to read one of them: less than half of sitting through the line
  from: { director: 'Bartholomew', marge: 'Marge', sven: 'Sven', fabrizio: 'Fabrizio', board: 'Mrs. Pennington-Voss' },
  line: 'Your attendance has been logged. In italics. Italics are not a status.',
  brief: "Dustin asked for today's production meeting to be an email. You agreed. You do not approve.",
  // how many emails it is: MEETING, and the universe, if he answered Marge about it (OUTBOX `universe`)
  lines: (d) => MEETING.length + (d.flag('universe') === 'answered' ? 1 : 0),
  count: (n) => ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n] || String(n),
  bump: (n) => `Per my last ${MEET.count(n)} emails ↑. The meeting is still in session. In your inbox.`,
  visit: (n) => `The meeting is in your inbox. All ${MEET.count(n)} of it. You asked for it to be there. I am here because it is still there.`,
  // the eighth: the three lines of the item, as one email from Marge. It gives back what the item does
  universe: () => ({ from: 'Marge', text: `${MEETING_UNIVERSE.item} "${MEETING_UNIVERSE.dustin}" ${MEETING_UNIVERSE.parking}`, s: -MEETING_UNIVERSE.back }),
  back: "Logged. As 'answered in a corridor'. That is not a status either.",
  other: 'Other Dustin',
  walked: ['You walked out. Of an email.', 'They did not notice. Marge did.'],
  snowing: ['The production meeting is still going. By email.', 'Somebody at the table has found Reply All.'],
  snow: {
    at: 300, // unread, when the fuse runs out
    // somebody at the table replies all, each time he walks out of his office: this many, and these
    all: [
      {
        from: 'Bartholomew', who: 'director', subj: 'Re: Re: Production meeting (by email) (a thought) (1 of 31)', s: 7,
        back: 'Marvellous. That is one thought answered. I have had the other thirty since.',
        all: 'To all of you: this was a meeting. I made it an email. Stop making it a meeting.',
      },
      {
        from: 'Sven', who: 'sven', subj: 'Re: Re: Re: Production meeting (by email) (no body) (attachment: an agenda, blank)', s: 5,
        back: 'Thank you. I have not started my reply, but it is almost done.',
        all: 'To all of you: Sven has attached nothing. Please do not open it.',
      },
      {
        from: 'Mrs. Pennington-Voss', who: 'board', subj: 'Re: Re: Re: Re: Production meeting (by email). Could the email be shorter? Or half?', s: 8,
        back: 'Thank you. The board notes that your reply was also an email. It will be discussed. At a meeting.',
        all: 'To all of you: the email cannot be half. It is already instead of something.',
      },
    ],
  },
};

// "Fwd:", to Other Dustin. He gets all of Dustin's email anyway, and he says
// yes to everything. Listed while something is burning: Dustin forwards the
// most urgent of it (the one furthest along its fuse; he does not pick), the
// thread closes (`imp:<id>` is `fwd`) and Other Dustin replies YES to the
// sender on his behalf. What he agreed to (`yes`, by who sent the thread, or
// the parade for anybody else) comes back: sent in the morning or afternoon,
// as a new burning thread from that sender when the next act opens; sent in
// the evening, straight to the ending as its card. Replying to that thread
// walks it back (no card). Left to its fuse it goes the usual way (FUSE: he
// replies all, HR, or Other Dustin answers it), and the YES happened: its card.
// The third forward of the day and every one after: he forwards it back, to
// everyone, and the thread is one step further along its fuse. No YES.
// The build server's email (IMPORTANT `build`) is the exception, on any forward:
// he says YES to the archive at once (archived()), and nothing comes back.
//   flags  odFwd        forwards today
//          odYes:<key>  thread (on its way, or burning) | card (it happened) | undone (walked back)
//          odYesQ       the YES threads waiting for the next act: [{ act, def }]
const ODFWD = {
  yesses: 2, // forwards a day that get a YES; after that, he forwards them back
  subj: (x) => `Fwd: ${x.subj}`,
  toast: (x) => [`Sent: "Fwd: ${x.subj}"`, 'Other Dustin replied YES before it arrived.'],
  back: (x) => [`Sent: "Fwd: ${x.subj}"`, 'Other Dustin forwarded it back. To everyone. "I said yes to you too!"'],
  line: 'Dustin! I said yes for us! Everybody was so happy. What did we agree to?',
  brief: 'Dustin forwarded you his email today and you said yes to it. You are proud of this.',
  s: 5, // to read a YES thread
  // what he agrees to, by who sent the thread: the thread it makes next act, and its ending card
  yes: {
    director: {
      subj: 'Re: the new design (your colleague LOVED it)',
      back: 'Not restarting the design. Understood. I shall restart it in my heart, where you cannot reach it.',
      card: 'The set was redesigned at 7:15 PM.\nBy Other Dustin. It is further away now.',
    },
    board: {
      subj: 'Re: the budget (halved, as agreed by you)',
      back: 'The board notes the budget is no longer halved. The board had already spent the other half. On a plaque.',
      card: 'The board halved the lighting budget, as agreed.\nHalf the lights came on. The board called it intimate.',
    },
    marge: {
      subj: 'Follow-up re: follow-up (accepted on your behalf)',
      back: "Declined. Logged. The follow-up meeting will now be held about why you declined it. You're tentative.",
      card: 'Other Dustin accepted a follow-up meeting for Dustin.\nMarge has him down as attending. In pen.',
    },
    steve: {
      subj: 'DELIVERY: hazers (9) (no returns) (per your YES)',
      back: "Cancelled. The hazers are on the truck. The truck is cancelled too. There's a form for that.",
      card: 'Nine hazers were delivered during the second act.\nThe audience found their seats by feel.',
    },
    parade: {
      subj: "Re: the parade (we're doing a parade!)",
      back: 'Oh. No parade. Okay. We had a float. Somebody made a float.',
      card: 'There was a parade. Nobody knows whose.\nOther Dustin led it, in a headset.',
    },
  },
  // whose YES a thread gets: its sender's, or the parade
  key: (x) => (x && ODFWD.yes[x.who] ? x.who : 'parade'),
};

// "A concern about {name}", to Human Resources. Listed only while HR is on
// her way to him (`wanted.seek`) and there is somebody to name: whoever last
// cost him patience today (`hrLast`, kept by rules.js; HR reps never, Lou
// cannot, a dog can). He does not pick. The first two of the day turn her
// round: the file drops to `file`, and she gives the presentation to them
// instead (wanted.divert). From the third, HR sees a pattern: the presentation
// happens anyway, in his office, with the person he named sat beside him
// (wanted.mediate), and nothing comes off the file for it. Either way the
// person he named writes to him. Answered (he owns up): `own` marks on the
// file, and a thank-you the complaint closed opens again. Left to its fuse:
// they tell everybody, and for the rest of the act nobody walks over to talk
// to him (`hrShun`), as at WANTED.quiet marks; the thank-you stays closed.
//   flags  hrLast        the id of the last one whose line cost him patience
//          hrComplain    complaints today
//          hrNamed:<key> stands | owned | told: `key` is the person's id, or
//                        `dogs` for any dog (whose thank-you is the pack's)
//          hrWho         the latest named: { id, key, name }
//          hrShun        the act in which nobody will talk to him
//          hrMediated    a mediation happened today
//          hrTold        the name of the latest one who told everybody: the ending card
const HRMAIL = {
  diverted: 2, // complaints a day that turn her round; after that, a mediation
  file: 3, // where the file is after one: under the line at which she gives up
  own: 1, // marks for owning up
  thanks: ['kyle', 'marge', 'dogs'], // whose thank-you a complaint closes
  subj: (name) => `A concern about ${name}`,
  toast: (name) => [`Sent: "A concern about ${name}."`, 'HR has changed direction.'],
  pattern: ['HR has noticed a pattern.', 'The pattern is you.'],
  s: 5, // to read their reply
  back: 'You told them. ... Okay. Thank you for telling me you told them.',
  told: ['They have told everybody.', 'Nobody is coming over to talk to you.'],
  owned: ['You owned up.', 'HR has added it to your file. Honesty is a mark.'],
  // what they write, and what they say to his face (in person: while HR is with them, and after), by who they are
  by: {
    kyle: {
      subj: "HR says I'm a hostile gesture?? is that bad",
      line: "HR says I'm a hostile gesture. Is that bad? It sounds bad.",
    },
    marge: {
      subj: 'Re: Incident report (filed against me) (by you?)',
      line: 'HR has given me a presentation on professionalism. I have taken notes. I have filed them. Against somebody.',
    },
    director: {
      subj: 'I have been to HR. It was a journey.',
      line: 'A woman with a clipboard has spoken to me about professionalism. I have never felt so seen. Or so small.',
    },
    dogs: {
      subj: 'who told the clipboard lady. please advise',
      line: 'The clipboard lady talked at us for a long time. We sat. We were good. Who told her?',
    },
    otherdustin: {
      subj: 'HR came to see me! I said yes to everything!',
      line: 'HR came to see ME! She had slides! I said yes to all of them!',
    },
    else: {
      subj: 'Did you send HR to me',
      line: 'HR came over and gave me a whole presentation. About me. Somebody complained. Was it you?',
    },
  },
  of: (key) => HRMAIL.by[key] || HRMAIL.by.else,
  brief: 'HR gave you a presentation on professionalism today. Somebody complained about you. You do not know who yet.',
  card: (name) => `Somebody complained to HR about ${name} today.\nEverybody knows who. Nobody has said.`,
  mediation: 'HR held a mediation in Dustin\'s office.\nIt was about the complaints. Dustin was the complaints.',
};

export const OUTBOX = [
  {
    id: 'kyle', to: 'Kyle', who: 'kyle',
    subj: (d) => `A favour (${(KYLE.errand(d) || {}).title || 'anything'})`,
    when: (d) => !!KYLE.errand(d),
    toast: KYLE.toast,
    send(d) {
      const e = KYLE.errand(d);
      d.set('kyleAsk', d.n);
      d.set('kyleOut', KYLE.goes(d, d.n));
      if (e) d.finish(e, { by: KYLE.by, share: KYLE.share });
    },
    // (asked again when a thread is put back together: how that one went is on it)
    reply: (d) => KYLE.reply[(d.thread && d.thread.went) || d.flag('kyleOut')],
    line: KYLE.line,
    brief: KYLE.brief,
    cards: [
      { t: "Kyle ran an errand for Dustin today.\nHe has printed the email. It is on his mom's fridge.", secs: 4.4, pri: 1, when: (d) => d.flag('kyleOut') === 'fine' },
      { t: 'Kyle ran an errand his way.\nIt is done. Nobody can say how.', secs: 4.2, pri: 2, when: (d) => d.flag('kyleOut') === 'way' },
      { t: 'Kyle broke something while running an errand for Dustin.\nHe has not said what. He will. On headset.', secs: 4.8, pri: 3, when: (d) => KYLE.left(d) },
    ],
  },
  {
    id: 'meet', to: 'Marge', who: 'marge',
    subj: MEET.subj,
    when: (d) => !d.job('meeting') && !d.flag('meetMail'),
    toast: MEET.toast,
    send: (d) => d.set('meetMail', 'sent'),
    // (asked again as it is read: an eighth email joins it if he answers Marge about the universe in the meantime)
    reply: (d) => ({
      subj: MEET.thread, s: MEET.s, bump: MEET.bump(MEET.lines(d)), visit: MEET.visit(MEET.lines(d)), back: MEET.back,
      pages: MEET.lines(d),
      page: (e, i) => ({ subj: MEET.re(i + 1, MEET.lines(e)), ...(i < MEETING.length ? { from: MEET.from[MEETING[i][0]], text: MEETING[i][1] } : MEET.universe()) }),
      // all of it read: the job is done, and the meeting has still not been sat through
      read(e) {
        e.set('meetMail', 'read');
        e.set('meetLen', MEET.lines(e));
        e.tick('meeting');
      },
      fuse(d) {
        if (d.job('meeting')) return; // he has sat through a real one since
        if (d.act >= 2) {
          d.set('meetLen', MEET.lines(d));
          d.set('meetMail', 'other');
          d.tick('meeting', MEET.other);
        } else if (d.inbox >= MEET.snow.at) {
          d.set('meetMail', 'snow');
          d.toast(...MEET.snowing, 'bad');
        } else {
          d.set('meetMail', 'walk');
          d.set('walkout');
          d.toast(...MEET.walked, 'bad');
        }
      },
    }),
    // the snowball: one more reply all from the table each time he walks out
    exit(d) {
      const n = d.flag('meetSnow') || 0;
      if (d.flag('meetMail') !== 'snow' || n >= MEET.snow.all.length) return;
      d.set('meetSnow', n + 1);
      d.mail({ id: `meet:all:${n + 1}`, ...MEET.snow.all[n] });
    },
    // she says it once his attendance is something she has had to log
    line: (d) => d.flag('meetMail') === 'read' && MEET.line,
    brief: MEET.brief,
    cards: [
      { t: (d) => `The production meeting happened by email.\nIt was ${MEET.count(d.flag('meetLen') || MEETING.length)} emails long. It could have been a meeting.`, secs: 4.4, pri: 1, when: (d) => d.flag('meetMail') === 'read' },
      { t: (d) => `Other Dustin attended the production meeting by email.\nHe replied YES to all ${MEET.count(d.flag('meetLen') || MEETING.length)}.`, secs: 4.4, pri: 3, when: (d) => d.flag('meetMail') === 'other' },
      { t: 'The production meeting is still going, by email.\nIt is on reply two hundred and eleven.', secs: 4.4, pri: 3, when: (d) => d.flag('meetMail') === 'snow' },
    ],
  },
  {
    id: 'od', to: 'Other Dustin', who: 'otherdustin',
    subj: (d) => ODFWD.subj(d.burning[0] || { subj: '' }),
    when: (d) => d.burning.length > 0,
    toast: (d) => d.burning[0] && (d.n > ODFWD.yesses && d.burning[0].id !== 'build' ? ODFWD.back : ODFWD.toast)(d.burning[0]),
    send(d) {
      const x = d.burning[0];
      d.set('odFwd', d.n);
      if (!x) return;
      // the build server: he says YES to it at once, however many he has had today
      if (x.id === 'build') { d.close(x.id, 'fwd'); return archived(d); }
      // the third and after: back to him, one step further along, and nobody agreed to anything
      if (d.n > ODFWD.yesses) return d.step(x.id);
      d.close(x.id, 'fwd');
      const key = ODFWD.key(x), Y = ODFWD.yes[key];
      if (d.act >= 2) return d.set('odYes:' + key, 'card'); // no next act: it goes straight to the ending
      d.set('odYes:' + key, 'thread');
      const def = { id: `odyes:${key}:${d.n}`, from: x.from, who: x.who, subj: Y.subj, s: ODFWD.s, back: Y.back, yes: key };
      d.set('odYesQ', [...(d.flag('odYesQ') || []), { act: d.act, def }]);
    },
    line: ODFWD.line,
    brief: ODFWD.brief,
    cards: Object.entries(ODFWD.yes).map(([key, Y]) => ({ t: Y.card, secs: 4.6, pri: 3, when: (d) => d.flag('odYes:' + key) === 'card' })),
  },
  // THE THEORY at stage 3: "Re: the universe", to Marge, once a day. Her reply wants an answer and burns as any
  // of hers does (FUSE: HR before the evening, Other Dustin in it). Answered, at his desk, to everybody or to her
  // face, the production meeting has an eighth item (MEETING_UNIVERSE, cast.js; src/game/dialogue.js), and so
  // does the meeting by email.
  //   flags  universe  answered: her reply has been
  {
    id: 'universe', to: 'Marge', who: 'marge',
    subj: 'Re: the universe',
    when: (d) => theory3(d.theory) && !d.sent('universe'),
    reply: {
      subj: 'Re: Re: the universe (Logged. Please bring it to the production meeting as an agenda item.)', s: 4,
      back: 'Logged. You are item eight. There has never been an item eight.',
      all: 'The universe is on the agenda. Item eight. Everyone may now stop asking what item eight is.',
      bump: 'Per my last email ↑. The universe is still not on the agenda. Only you can put it there.',
      visit: 'The universe. You wrote to me about it. Confirm it as an agenda item, or I log it as any other business.',
      answered: (d) => d.set('universe', 'answered'),
    },
  },
  {
    id: 'hr', to: 'Human Resources',
    // whoever it is about, for their line and BRIEF: the latest named
    who: (d) => (d.flag('hrWho') || {}).id,
    subj: (d) => HRMAIL.subj((d.G.wanted.victim() || {}).name || ''),
    when: (d) => !!d.G.wanted.seek && !!d.G.wanted.victim(),
    toast: (d) => (d.n > HRMAIL.diverted ? HRMAIL.pattern : HRMAIL.toast((d.G.wanted.victim() || {}).name || '')),
    send(d) {
      const v = d.G.wanted.victim();
      d.set('hrComplain', d.n);
      if (!v) return;
      d.set('hrWho', { id: v.id, key: v.key, name: v.name });
      d.set('hrNamed:' + v.key, 'stands');
      if (d.n > HRMAIL.diverted) {
        d.set('hrMediated');
        d.G.wanted.mediate(v);
      } else d.G.wanted.divert(v, HRMAIL.file);
    },
    // from the one he named, about it: what was decided at the time is on the thread (`about`)
    reply: (d) => {
      const w = (d.thread && d.thread.about) || d.flag('hrWho');
      if (!w) return null;
      return {
        from: w.name, who: w.id, about: { id: w.id, key: w.key, name: w.name },
        subj: HRMAIL.of(w.key).subj, s: HRMAIL.s, back: HRMAIL.back,
        // he owns up: honesty costs a mark, and their thank-you is open again
        answered(e) {
          const a = e.thread.about;
          if (e.flag('hrNamed:' + a.key) !== 'stands') return;
          e.set('hrNamed:' + a.key, 'owned');
          e.G.wanted.add(HRMAIL.own, 'owned up to a complaint');
          e.toast(...HRMAIL.owned, 'bad');
        },
        // they tell everybody
        fuse(e) {
          const a = e.thread.about;
          e.set('hrNamed:' + a.key, 'told');
          e.set('hrShun', e.act);
          e.set('hrTold', a.name);
          e.toast(...HRMAIL.told, 'bad');
        },
      };
    },
    line: (d) => { const w = d.flag('hrWho'); return !!w && HRMAIL.of(w.key).line; },
    brief: HRMAIL.brief,
    cards: [
      { t: (d) => HRMAIL.card(d.flag('hrTold')), secs: 4.6, pri: 3, when: (d) => !!d.flag('hrTold') },
      { t: HRMAIL.mediation, secs: 4.6, pri: 3, when: (d) => !!d.flag('hrMediated') },
    ],
  },
];

// What sending is worth, and what Compose says.
export const SEND = {
  relief: 10, // patience back for sending one: about a sip of coffee
  who: 'Compose',
  role: 'new email',
  text: 'To: somebody else. Subject: their problem now.',
  label: (to, subj) => `To: ${to}  ·  ${subj}`,
  close: 'Not now. (Close it.)',
  none: ['Nothing to send.', 'For once, nobody needs anything from you that you could ask for.'],
  sent: (to) => ['Sent.', `It is ${to}'s now.`],
  re: (subj) => `Re: ${subj}`,
  // the computer's prompt, while there is something to send
  prompt: (touch) => (touch ? 'Read email  ·  SHOVE: send one' : 'read  ·  <kbd>F</kbd>send'),
  // a reply, where its email does not say
  reply: {
    s: 3,
    back: 'Thank you for getting back to me about getting back to you.',
    all: 'Replying to all of you, about my own email. Please stop.',
  },
};

// Inbox zero, and the two things in his office that help him get there
// (src/game/office.js). Zero is no unread email and nothing waiting to come up
// or burning where he can see it. It lasts until he leaves the room.
export const ZERO = {
  score: 500, // with the calm (patience back to nothing), once an act
  says: ['Zero.', 'I am going to stand here.'],
  why: 'Inbox zero.',
  none: ['No new email.', 'He refreshes it. Still none. He refreshes it again.'],
};

// The big red key on his keyboard. All the junk goes at once: the number drops
// to the story's and the errands' email still waiting, which stay. Everything
// that wants an answer goes with it, offered or not, and goes dark: out of
// the queue and off the monitor's count, and still burning (fuses.js).
export const ARCHIVE = {
  label: 'Archive everything',
  done: (n) => [`Archived ${n} emails.`, 'Some of them were probably fine.'],
  none: ['Nothing to archive.', 'He presses it anyway. It is a good key.'],
};

// The sign on the outside of his office door. While it says OUT, which is
// until he takes it down or the act changes, leaving the office brings no
// email: it waits, and all of it arrives at once when the sign comes down.
// What he has ignored goes on burning. HR notices: `marks[i]` on the file for
// the day's first, second (and any later) hanging, held until the act changes.
export const OOO = {
  marks: [1, 2],
  hang: 'Hang the sign: OUT',
  take: 'Take the sign down',
  up: ['Out of Office.', 'HR has read the sign. HR reads every sign.'],
  left: ['Out of Office.', 'Nothing came in. It is all waiting behind the sign.'],
  down: (n, left) => ['The sign is down.', n ? `+${n} new emails. ${left} unread. They waited.` : 'Nothing was waiting. That is worse, somehow.'],
  face: { name: 'DUSTIN', role: 'TECHNICAL DIRECTOR', in: 'IN', out: 'OUT', sub: 'OF OFFICE' },
};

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
