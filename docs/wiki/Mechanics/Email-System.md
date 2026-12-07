[Home](../Home.md) › [Mechanics](Mechanics.md)

# Email System

How Dustin's email works in code: the unread count, the queue at his computer, triage, fuses, pre-reads, inbox zero, the big red key, the Out of Office sign, and sending. How it plays, with every line and subject: [The Inbox](../Story/Storylines/The-Inbox.md). How it was designed, issue by issue: [Email and HR](Design-Notes/Email-and-HR.md) in the design notes (tracking issue #67).

Sources: `src/game/office.js` (the monitor, the queue, triage, zero, the key, the sign), `src/game/fuses.js` (threads and their fuses), `src/game/prereads.js`, `src/game/outbox.js` (sending), `src/game/wanted.js` (HR's part), and the tables `INBOX`, `IMPORTANT`, `TRIAGE`, `PREREAD`, `FUSE`, `OUTBOX`, `SEND`, `ZERO`, `ARCHIVE` and `OOO` in `src/data/missions.js`.

## The map

Solid arrows are the main flow; dotted arrows are what comes back later.

```mermaid
flowchart LR
  subgraph Office["Dustin's office"]
    Q["Inbox queue"]
    T["Triage<br/>Reply / Ignore / Reply All"]
    PR["Pre-reads<br/>Read / Skip"]
    C["Compose (F)"]
    KEY["Big red key<br/>archive everything"]
    SIGN["Door sign<br/>Out of Office"]
  end

  TH["Burning threads"]
  V["Visit<br/>answer or brush off"]
  CQ["Consequence"]
  FILE["HR file<br/>decays"]
  REC["HR record<br/>never decays"]
  HR["HR presentation"]
  END["Ending<br/>tier + cards"]
  RAGE["Rage meter"]

  Q --> T
  Q --> PR
  T -- "Ignore" --> TH
  T -- "Reply" --> RAGE
  T -- "Reply All" --> FILE
  C -. "every send" .-> TH
  KEY -- "threads go dark" --> TH
  SIGN --> FILE
  TH --> V --> CQ
  CQ --> FILE
  CQ --> END
  FILE --> REC
  FILE -- "4 marks: HR looks<br/>5: HR finds him" --> HR
  HR --> REC
  HR -- "sitting burns a notch" --> TH
  REC -- "tier, review" --> END
  PR -.-> HR
```

## The unread count

`save.inbox`, drawn on the monitor by `office.draw`. It starts at 247 (`INBOX.start`). Each email read takes it down by 1 (`office.count`). Each walk out of his office (`office.update`) adds 20 to 150 (`INBOX.more`), burns a notch on every thread (`fuses.burn`) and delivers the replies to what he sent (`outbox.deliver`). With the Out of Office sign up the email and replies wait behind it, and the notch still burns; a walk out of HR's training does none of it (`office.training`, below). Under the number, in red, is how many threads are burning where he can see them (`fuses.burning()`), never how far along any is.

## The queue

E at the computer runs `office.check`, which takes the first of these that applies (the very first email ever read is always Marge's junk, `EMAILS[0]`):

1. an errand step that ends at the computer, then the dogs' email;
2. a burning thread not yet offered since he last sat down (`office.passed`, cleared on each walk out), furthest along first: triaged again, or, for a thread to read, its next page;
3. the next `STORY_MAIL` whose act has opened (one press);
4. a waiting pre-read;
5. the next `IMPORTANT` email not yet offered;
6. errand mail for an available errand (one press, starts it);
7. junk from `EMAILS`, shuffled, costing its `s` in rage. With 0 unread: "No new email."

## Triage

The eight `IMPORTANT` emails (three a morning and afternoon, two in the evening) come up as sender and subject with three choices (`office.triage`). Offering one sets `imp:<id>` to `open`, so it burns from then. A ninth, from `noreply@build-server`, arrives only while [THE THEORY](../Story/Storylines/The-Cosmic-Landfill.md) is at stage 3 or more and not dropped (its `needs`): it is first in line, it is the one that shows a body under its subject, its coming up is a piece of the theory's evidence, nobody comes to find him about it, and when its fuse runs out (or it is forwarded) Other Dustin says YES to it (its `consequence`).

| Choice | Effect | Numbers |
| --- | --- | --- |
| Reply | `imp:<id>` = `replied`. Rage +`s`, then −`TRIAGE.relief`; unread −1; the sender's `back` as a toast, their `line` in person later. | `s` is 4 to 9; relief 4 |
| Ignore | Nothing. It is first in line the next time he sits down. | free |
| Reply All | `imp:<id>` = `all`. Rage −20; unread −1 and 10 to 30 junk more; `wanted.hold(1)`: a mark on the HR file and record that cannot wear off until the act changes (`allFloor`). Achievement *Reply All* (`triage`). | `TRIAGE.all`, `junk`, `mark` |

## Fuses

An offered, unanswered email is a **thread** (`fuses.js`). Its state is `fuse:<id>` = `{ step, notch }`; its notches per step are its `fuse` (1 to 3, default `FUSE.notches` 2). Nothing on screen shows either.

| Event | Every open thread |
| --- | --- |
| A walk out of his office (not HR's training) | +1 notch; enough notches make a step |
| An act opening (`G.hooks.act`) | +1 step |
| The end of an HR presentation sat through or written up (`wanted.learned`) | +1 notch |

| Step | What happens |
| --- | --- |
| 1. Follow-up | Back at the front of the queue with its `bump` line over the subject, triaged as before. |
| 2. Visit | The sender walks over when they are free and he can be reached (`fuses.reachable`). **Answer it**: closed (`met`), rage +10 (`FUSE.answer`). **Brush them off** or walk away: the consequence at once. |
| 3. Consequence | The thread's own `consequence`, or the first of: act 2 or later, Other Dustin answers it (`odAnswered`, an ending card); the sender is Marge or the board (`FUSE.hr`), +1 HR mark; anyone else replies all, +20 to 40 unread and a new thread `Re: {subject} (adding everyone)`. |

A Reply or Reply All at the computer closes a thread at any step. A thread archived by the big red key is **dark** (`dark:<id>`): out of the queue and the count, still burning, and its next step is the visit, never the follow-up.

Other systems use `fuses.create(def)`, `close(id, how)`, `step(id)`, `burning()` and `dark()`, and can listen on `fuses.closed`. A thread's consequence is a function, which a save cannot keep, so a system whose threads have one sets `fuses.owner` to supply it again after a reload (`outbox.owned`).

## HR's presentation and the inbox

The presentation is in his office, so it costs email by the slide rather than by the exit: `INBOX.slide` (12) unread on every slide change, shown on a badge on the slide (none with the sign up), and one notch on every thread when it ends sat through or written up. A walk out while HR has him, and the first walk out after (flag `hrPass`), brings no email and burns nothing. See [HR File System](HR-File-System.md).

## Pre-reads

`prereads.js`, numbers in `PREREAD`. Offered after story mail with **Read** (rage +8, unread −1, the help) or **Skip** (free, unread −1, gone). No fuse, no reply, never in the burning count.

| Pre-read | Arrives | Read, it | Gone when |
| --- | --- | --- | --- |
| The agenda (Marge), flag `agenda` | act 1 opening, once a day | strikes Sven's line (the third, `MEETING_STRIKE`) from the next production meeting | a production meeting starts (`prereads.meeting`) |
| What to expect (HR), flag `hrPre` | each time the file rises to 3 marks (`PREREAD.hrAt`), if none is waiting or read | stars the right answer on every quiz of the next presentation or review | the next presentation or review starts (`prereads.presentation`) |

## Inbox zero, the big red key, the sign

| | What it does | Numbers |
| --- | --- | --- |
| **Inbox zero** (`office.isZero`) | No unread, no story, errand or pre-read mail waiting, nothing burning that he can see, no important email not yet offered. The monitor flashes and Dustin says so each time he gets there. Sets `zero`: `true`, or the number of dark threads. | Once an act (`zeroAct`): rage to 0 and +500 (`ZERO.score`). Achievement *Inbox Zero* (`zero`). |
| **The big red key** (`office.archive`) | Unread drops to the story, errand and pre-read mail still waiting. Every burning thread and every important email not yet offered goes dark (`fuses.darken`). | no rage either way |
| **The sign** (`office.sign`) | E on the outside of his door hangs it (`ooo`) or takes it down; an act opening takes it down. While up, exits bring no email: the junk and any new thread wait in `oooHeld` and arrive when it comes down. Fuses still burn. | `wanted.hold` of 1 mark, 2 from the second use in a day (`OOO.marks`, `oooUses`) |

## Sending

F at the computer (SHOVE on phones) opens **Compose** (`outbox.compose`), whatever he is holding; F is still a shove while HR has him. It lists the `OUTBOX` emails whose `when` holds. Sending one (`outbox.send`): rage −10 (`SEND.relief`), its toast, its `send`, and its reply is queued (`outQ`) as thread `re:<id>:<n>`, delivered burning on the next walk out that brings email. Unanswered, the reply runs to its own `reply.fuse`, or to the usual consequence. No limit and no cooldown: the reply is the cost. First send: achievement *Per My Last Email* (`sent`).

| Email (`id`) | Listed while | Now | Count rule (per day) |
| --- | --- | --- | --- |
| A favour, to Kyle (`kyle`) | an errand is started and unfinished, not `report` or `comp` | Kyle finishes it (`errands.finish`) for half its points | 1st `fine`, 2nd `way`, 3rd+ `broke`, one step kinder when `fog` is `fixed` or `covered` (`kyleAsk`, `kyleOut`). A `fine` or `way` reply ends at Kyle's visit; a `broke` one runs the usual rule and has a card. |
| Can this be an email?, to Marge (`meet`) | the `meeting` job is open and he has not asked today (`meetMail`) | the reply is a thread to read: the seven `MEETING` lines, 6 rage each, read with E, no choice (an eighth, which gives 10 back, once `universe` is `answered`) | Read to the end: `meeting` ticks, `metSat` does not. Run out: nothing if he has since sat a real meeting; else act 2, Other Dustin ticks it; else 300+ unread, a snowball of up to 3 reply-all threads, one per walk out; else a walkout. |
| Fwd:, to Other Dustin (`od`) | anything is burning where he can see it | the most urgent thread closes (`fwd`), and he says YES to its sender (`odYes:<key>`) | 1st and 2nd YES; 3rd+ forwarded back, the thread one step further on (`odFwd`). A YES comes back next act as a thread (reply to undo it) or, in the evening, goes straight to an ending card. |
| Re: the universe, to Marge (`universe`) | THE THEORY at stage 3 or more, not dropped, and not sent today | nothing; her reply is an ordinary thread from Marge | Answered (any way): `universe` = `answered`, and the production meeting has an eighth item. Run out: the usual rule (HR before the evening, Other Dustin in it). |
| A concern about {name}, to HR (`hr`) | HR is looking for him (`wanted.seek`) and somebody cost him rage today (`hrLast`) | 1st and 2nd: HR presents to them instead and the file drops to 3 (`wanted.divert`). 3rd+: a mediation in his office (`wanted.mediate`) | The one named writes to him: answered, +1 mark and their thank-you reopens; run out, nobody talks to him for the rest of the act (`hrShun`) and a card. |

## The guards

What the design named as degenerate play, and what stops it in the code.

| Strategy | The guard |
| --- | --- |
| Reply to everything | The choice comes before opening: a Reply pays the read tax first. |
| Reply All everything and wait the mark out | The mark is held until the act changes (an HR mark at his desk would otherwise last about 35 s: 10 s before it starts to wear off, then 25). Held marks and write-ups stop at 3 (`WANTED.floorMax`), so they never bring HR alone. |
| Send everything | Every send plants a reply thread. |
| Ask Kyle, forward, or complain every time | The per-day counts above. |
| Make the meeting an email to skip Marge's story | It never sets `metSat`. |
| Archive, reach zero, repeat | The calm and +500 come once an act. |
| Archive the burning threads away | They go dark, not away. |
| Hang the sign every trip | A held mark each time, 2 from the second; fuses still burn. |
| Ignore everything | Threads run to consequences. |

## Story hooks

- **In person:** `office.lineFor` (a reply's `line`, a reply all's `saw`, Other Dustin's `thanks`) and `outbox.lineFor` (each send's `line`), through `G.hooks.storyLine` (`src/main.js`). Scripted, so they work with AI lines off.
- **Improv:** each sent email's `brief` goes into `story.brief` for its recipient (`src/game/story.js`).
- **Ending:** `office.tally` (every important email answered; any Reply All) and the cards in `ENDING.lines` (`src/data/cast.js`: answered every one, replied all, Other Dustin answered, inbox zero honest or with dark threads, the unread count), plus each `OUTBOX` email's `cards` (`outbox.cards`), all competing for the optional slots.
- **Flags**, all reset with the day: `imp:<id>`, `fuse:<id>`, `said:<id>`, `dark:<id>`, `allFloor`, `odAnswered`, `zero`, `zeroAct`, `ooo`, `oooHeld`, `oooUses`, `agenda`, `hrPre`, `hrPass`, `sent:<id>`, `told:<id>`, `outQ`, `page:<id>`, and each send's own (`kyleAsk`, `kyleOut`, `meetMail`, `meetSnow`, `odFwd`, `odYes:<key>`, `odYesQ`, `hrLast`, `hrComplain`, `hrNamed:<key>`, `hrWho`, `hrShun`, `hrMediated`, `hrTold`). See [Story Flags](../Story/Story-Flags.md).

## See also

- [The Inbox](../Story/Storylines/The-Inbox.md): the same, as the player meets it
- [HR File System](HR-File-System.md)
- [Errand System](Errand-System.md)

<!-- backlinks:start -->
## Linked from

- [Design Notes](Design-Notes/Design-Notes.md)
- [Email and HR: overview](Design-Notes/Email-and-HR.md)
- [HR File System](HR-File-System.md)
- [Mechanics](Mechanics.md)
- [Sending email](Design-Notes/Email-and-HR-Sending.md)
- [Story Engine](Story-Engine.md)
- [Story: lines, flags and ending cards](Design-Notes/Email-and-HR-Story.md)
- [The economy: rage, the file, the record](Design-Notes/Email-and-HR-Economy.md)
- [The HR File](../Story/Storylines/The-HR-File.md)
- [The inbox: triage, pre-reads, inbox zero](Design-Notes/Email-and-HR-Inbox.md)
- [Threads and fuses](Design-Notes/Email-and-HR-Threads.md)
<!-- backlinks:end -->
