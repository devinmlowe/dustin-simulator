import { PREREAD } from '../data/missions.js';
import { story } from './story.js';

// Pre-reads: email that helps with a set piece coming up, if Dustin reads it
// before the set piece starts. Each comes up in the queue after the story's
// email (office.check) with two choices: read it, which costs patience and
// buys the help, or skip it, which is free. It is not a request: it has no
// fuse, wants no reply and is never in the burning count. And it does not
// wait: when its scene starts, an unread one quietly leaves the queue.
//
//   the agenda (Marge)  arrives when act 1 opens. Read, the next production
//                       meeting is a line shorter (dialogue.js).
//   what to expect (HR) arrives each time the HR file reaches PREREAD.hrAt
//                       marks, one at a time. Read, the next presentation's
//                       quizzes have the right answer starred (wanted.js).
//
//   flags  agenda   read | skipped | gone (its meeting has started). Not set:
//                   it is waiting, once act 1 has opened.
//          hrPre    wait (in the queue) | read (until the presentation starts).
//                   Not set: there is none.

const defs = Object.fromEntries(PREREAD.list.map((x) => [x.id, x]));

export const prereads = {
  /** The ones in the queue now, in the order they come up. */
  waiting() {
    const out = [];
    if (story.act >= PREREAD.agendaAct && !story.get('agenda')) out.push(defs.agenda);
    if (story.get('hrPre') === 'wait') out.push(defs.hr);
    return out;
  },

  read(x) { story.set(x.flag, 'read'); },
  /** Skipped: the agenda is gone for the day; HR sends another the next time the file gets there. */
  skip(x) {
    if (x.id === 'hr') story.clear('hrPre');
    else story.set(x.flag, 'skipped');
  },

  /** The HR file has reached PREREAD.hrAt marks: HR sends one, unless one is waiting or has been read already. */
  fileReached() { if (!story.get('hrPre')) story.set('hrPre', 'wait'); },

  /** A production meeting is starting. True if he read the agenda for it. Either way the agenda is done with. */
  meeting() {
    const a = story.get('agenda');
    if (a === 'read' || (!a && story.act >= PREREAD.agendaAct)) story.set('agenda', 'gone');
    return a === 'read';
  },

  /** An HR presentation (or the review) is starting. True if he read up for it. Either way the pre-read is done with. */
  presentation() {
    const read = story.get('hrPre') === 'read';
    story.clear('hrPre');
    return read;
  },
};
