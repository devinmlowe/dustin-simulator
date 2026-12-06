[Home](../../Home.md) › [Mechanics](../Mechanics.md) › [Design Notes](Design-Notes.md) › [Email and HR](Email-and-HR.md)

# The inbox: triage, pre-reads, inbox zero

**In one paragraph.** At the computer, E takes the next email. Story mail,
errand mail and junk stay one press, as today. Two new kinds ask for a decision
on the subject line, before opening: **important** email (Reply, Ignore, Reply
All) and **pre-reads** (Read or Skip). Two things in the office change the
inbox itself: **the big red key** archives everything (and hides what is
burning), and **the sign on the door** stops email arriving (and HR notices).
Reaching zero unread is a summit with a reward, and it lasts until he steps out.

Issues: #60 (triage), #62 (pre-reads), #63 (inbox zero, Out of Office).
Status: triage (#60) and inbox zero, the big red key and the sign (#63) are built, see [The Inbox](../../Story/Storylines/The-Inbox.md); pre-reads (#62) are designed, not built.

## The queue

What E at the computer offers next, in order.

```mermaid
flowchart TD
  E(["E at the computer"]) --> A{"Ignored important email waiting?<br/>(first sit-down after coming back)"}
  A -- yes --> IGN["Oldest ignored first:<br/>triage again (#60)"]
  A -- no --> B{"Story mail due?"}
  B -- yes --> S["Read it, one press<br/>(as today: flags, notes)"]
  B -- no --> P{"Pre-read waiting?"}
  P -- yes --> PRE["Read / Skip (#62)"]
  P -- no --> C{"New important email<br/>for this act?"}
  C -- yes --> TRI["Triage (#60)"]
  C -- no --> D{"Errand mail?"}
  D -- yes --> ER["Read it, one press<br/>(starts the errand, as today)"]
  D -- no --> J["Junk, one press<br/>(as today)"]
```

Follow-ups from burning threads (#61) also arrive at the front of the queue,
and are triaged like the original.

## Triage (#60)

An important email shows its **sender and subject only**. The choice comes
before opening, so answering is what costs the read.

| Choice | Now | Later |
| --- | --- | --- |
| **1. Reply** | Open it (rage +3..+9, the email's own `s`), answer (rage −4). Net +1..+5. Closed. The sender's one-line answer as a toast. | Their in-person line next time they meet. Counts toward "answered everything" on the ending. |
| **2. Ignore** | Free. Unread does not go down. | Waits at the front of the queue. With #61, it **burns**. |
| **3. Reply All** | Without opening: rage −20, closed, and 10-30 junk archived with it. | **+1 HR mark that cannot decay until the act changes** (a floor). The sender's in-person line is about the reply-all. |

```mermaid
flowchart LR
  IMP["Important email<br/>(sender + subject)"] --> R["1 Reply"]
  IMP --> I["2 Ignore"]
  IMP --> RA["3 Reply All"]
  R --> R1["rage +s, then −4<br/>closed"]
  R1 --> R2["sender's toast now,<br/>their line later"]
  I --> I1["free now"]
  I1 --> I2["burns (#61)"]
  RA --> RA1["rage −20<br/>10-30 junk gone"]
  RA1 --> RA2["+1 mark, held<br/>until the act changes"]
```

**Why the choice is on the subject line.** Once replying relieves rage, Reply
would always win if the email were already open. Charging the read on Reply
makes answering cost a little now, against Ignore's unknown cost later.

**Why Reply All's mark is held.** The HR file starts to wear off 10 seconds
after the last trouble, at 1 mark per 75 seconds, three times faster in his
office, where every Reply All happens. A plain mark would be gone in about 35
seconds: the 10 before it starts, then 25. #60 builds the floor; #57 reuses it
for write-ups.

**Who sends important email.** About 2-3 per act from named colleagues: Marge,
Bartholomew, Mrs. Pennington-Voss, Steve (Rentals), Chadwick, Kyle. Each entry
carries its read cost (`s`), the sender's answer (`back`), their in-person line
(`line`), Dustin's reply-all (`all`), and its fuse length (`fuse`, for #61).
Forwarding to Other Dustin is not a triage choice: it is a send (#72).

## Pre-reads (#62)

Rage now, an easier scene later. A pre-read is tagged `PRE-READ:` and offers
**Read** (rage +8, the help) or **Skip** (free, gone). It has no fuse and wants
no reply. It expires when its scene starts.

| Pre-read | Arrives | Expires | Reading it |
| --- | --- | --- | --- |
| **The agenda** (Marge) | when act 1 opens | when a production meeting starts, or #71 makes it an email | Sven's line is struck: the meeting runs 6 lines, not 7 (about −13 rage). Marge: *"Nobody reads the agenda."* |
| **Professionalism: what to expect** (HR) | each time the file reaches 3 marks, one at a time | when the next presentation (or the review) starts | Every quiz in that presentation shows the right answer starred. |

```mermaid
stateDiagram-v2
  [*] --> Waiting: arrives
  Waiting --> Read: Read (rage +8)
  Waiting --> Gone: Skip
  Waiting --> Gone: its scene starts first
  Read --> Used: its scene starts
  Used --> [*]
  Gone --> [*]
```

Errand tips were considered and dropped: the notebook already tells him where
things are.

## The big red key (#63)

A second fixture at his desk: *Archive everything*.

- All junk goes at once. Story and errand mail stay. No rage: nothing was read.
- **The risk:** every burning thread, and every important email not yet
  offered, goes **dark**. It leaves the queue and the monitor's count, but keeps
  burning. A dark thread skips its follow-up; the next he hears of it is the
  visit. The monitor reads 0, and it is lying.

## The sign on the door: Out of Office (#63)

E on the sign outside his office door hangs it (*OUT*), and E again takes it
down. It comes down by itself when the act changes.

- While it is up, office exits add **no email**: no junk, no new important
  email, no reply threads. All of it arrives when the sign comes down.
- **Fuses keep burning.** It is an inbox, not a holiday.
- **HR notices:** +1 mark held until the act changes; the second use in a day,
  +2.
- With the sign up, sitting through an HR presentation adds no junk either
  (#58), but its fuse notch still burns.

## Inbox zero (#63)

**Zero** means no unread email and nothing offered in the queue. Dark threads
do not count; that is the point of them.

| | |
| --- | --- |
| **The moment** | The monitor flashes. Dustin: *"Zero." ... "I am going to stand here."* Once per act: rage to 0 and +500. Once ever: the achievement **Inbox Zero**. |
| **The record of it** | A day flag, `zero`: true, or how many threads were dark at that moment. |
| **The ending** | An honest card (*It lasted until he left the room.*), or one that counts the dark threads (*{n} of them were still burning.*). |

```mermaid
flowchart LR
  FULL["Unread: hundreds"] -->|"read, reply, or<br/>the big red key"| ZERO(["Zero"])
  ZERO -->|"leave the office<br/>+20..150"| FULL
  ZERO -->|"sign on the door"| HOLD["Zero holds<br/>until the act changes<br/>(+1 mark held)"]
  HOLD -->|"act changes:<br/>everything held arrives"| FULL
```

## Where to look in the code (today)

| Thing | Where |
| --- | --- |
| Reading the next email | `office.check` in `src/game/office.js` |
| Email arriving on an office exit | `office.update` (adds `INBOX.more`, 20-150) |
| Story mail, errand mail, junk | `STORY_MAIL`, `ERRANDS[].mail`, `EMAILS` in `src/data/missions.js` |
| The choice UI to reuse | `G.ui.dialog` with options (`src/game/dialogue.js`) |
| The production meeting | `startMeeting`, `MEET`, `MEETING` (`dialogue.js`, `cast.js`) |

<!-- backlinks:start -->
## Linked from

- [Design Notes](Design-Notes.md)
- [Email and HR: overview](Email-and-HR.md)
- [The Inbox](../../Story/Storylines/The-Inbox.md)
<!-- backlinks:end -->
