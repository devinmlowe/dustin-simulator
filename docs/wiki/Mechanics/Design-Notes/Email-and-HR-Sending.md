[Home](../../Home.md) › [Mechanics](../Mechanics.md) › [Design Notes](Design-Notes.md) › [Email and HR](Email-and-HR.md)

# Sending email

**In one paragraph.** At the office computer, E reads and F sends. Compose
lists only the emails that have something to act on right now. Hitting Send
feels good (rage −10) and does what it says, and it plants a **reply thread**
that arrives on the next office exit and burns like any other. That is the
whole cost of sending: no currency, no limit, no cooldown. Spamming defeats
itself, and where one email invites a specific exploit, a per-day count curdles
it. Four emails: ask Kyle (ask), make the meeting an email (delegate), forward
to Other Dustin (deflect), complain to HR (deflect).

Issues: #64 (the loop), #70 (Kyle), #71 (the meeting), #72 (Other Dustin),
#73 (HR). Status: the loop (#64) is built, in `src/game/outbox.js`, and so are Kyle (#70), the meeting (#71) and Other Dustin (#72): how they play is on [The Inbox](../../Story/Storylines/The-Inbox.md). HR (#73) is designed, not built.

## The loop (#64)

```mermaid
sequenceDiagram
  actor D as Dustin
  participant PC as Office computer
  participant Q as Inbox queue
  participant R as Recipient
  D->>PC: F (Compose)
  PC-->>D: the emails listed right now
  D->>PC: Send
  PC->>D: rage −10, a toast in his voice
  PC->>R: the email's own effect, now
  Note over D,Q: nothing arrives yet
  D->>Q: leaves the office
  Q-->>D: the reply thread arrives, burning (#61)
  R-->>D: their in-person line, next time they meet
  Note over Q: unanswered, the thread runs to<br/>the send's own consequence
```

| Rule | Detail |
| --- | --- |
| **E reads, F sends** | F at the computer opens Compose, even while holding something (it does not throw). With nothing to send: a toast. |
| **Listed only while relevant** | Each email has a `when`: Compose shows it only while it has a target. |
| **Sending feels good** | −10 rage (about one coffee sip), a sound, a toast. |
| **Sending begets email** | Each send queues a reply thread, delivered on the next office exit; its fuse starts then. |
| **State-driven** | What the reply thread does at the end of its fuse is the send's own rule, read from the day's state. |
| **Story** | One scripted in-person line from the recipient (works with AI lines off) and a `BRIEF` entry for improvised lines. Ending cards compete normally. |
| **First send** | The achievement **Per My Last Email**. |

## The four emails at a glance

| Email | To | Flavour | Listed while | Now | The bill | Count rule |
| --- | --- | --- | --- | --- | --- | --- |
| **A favour** (#70) | Kyle | ask | an errand is in progress (not `report` or `comp`) | the errand closes, half points | Kyle's "did i do it right??" thread | fine, his way, something broke |
| **Can this be an email?** (#71) | Marge | delegate | the meeting job is open | the meeting becomes 7 emails | the thread itself; unread, it runs to a state-driven end | none (once a day) |
| **Fwd: {most urgent thread}** (#72) | Other Dustin | deflect | a thread is burning | that thread closes; he says YES | what he agreed to, next act or on the ending | YES, YES, then forwarded back |
| **A concern about {name}** (#73) | HR | deflect | HR is coming for him (4+ marks) | HR presents to them instead; the file drops to 3 | the victim writes to him | diverted, diverted, then mediation |

## Ask Kyle for a favour (#70)

Asking is the hardest thing for Dustin, so he asks the one person who will be
thrilled. The errand counts as done everywhere (achievements, Marge's report,
the "every errand" card), at half points.

```mermaid
flowchart TD
  S(["Send: 'Kyle. A favour.'"]) --> E["Errand closes<br/>half points, 'Kyle did it.'"]
  E --> N{"Asks today, and is the<br/>fog machine settled?"}
  N -- "1st" --> F["fine"]
  N -- "2nd, fog not settled" --> W["done his way"]
  N -- "2nd, fog settled" --> F
  N -- "3rd+, fog not settled" --> B["done, and<br/>something else broke"]
  N -- "3rd+, fog settled" --> W
  F --> T1["thread: 'did i do it right??<br/>(i did it right)'"]
  W --> T2["thread: '(i did it my way)'"]
  B --> T3["thread: 'quick question<br/>(it's about the other thing)'<br/>full escalation, card if never answered"]
```

Never for `report` (Marge's) or `comp` (Lou's): Kyle cannot earn somebody
else's thank-you. "The fog machine is settled" means Kyle's own story went
well (`fog` is `fixed` or `covered`): help Kyle and Kyle helps you.

## Can this be an email? (#71)

The meeting is voluntary (it starts only at the green-room table), so
postponing it would do nothing. Instead Marge agrees to send it.

- The meeting arrives as **7 emails**, one per line, as one thread.
- Reading all 7 ticks the `meeting` job, but **not** `metSat`. Marge logs it
  "in italics", so her report, her thank-you and *Seen* still need a real meeting.

```mermaid
flowchart TD
  S(["Send: 'Can this be an email?'"]) --> T["7-email reply-all thread"]
  T --> R{"Read all 7<br/>before the fuse ends?"}
  R -- yes --> OK["'meeting' job ticks<br/>metSat NOT set"]
  R -- no --> A{"Act 2 or later?"}
  A -- yes --> OD["Other Dustin reads it:<br/>the job ticks for HIM"]
  A -- no --> I{"300 or more unread?"}
  I -- yes --> SN["Reply-all snowball:<br/>+1 thread per exit, at most 3"]
  I -- no --> WO["Counts as a walkout<br/>(Marge's gap line,<br/>the 'tentative' card)"]
```

## Forward to Other Dustin (#72)

He gets all of Dustin's email anyway, and he says yes to everything. The
player does not pick the thread: it is the most urgent one.

```mermaid
flowchart TD
  S(["Send: 'Fwd: {subject}'"]) --> N{"Forwards today?"}
  N -- "1st, 2nd" --> Y["The thread closes.<br/>He replies YES to the sender."]
  N -- "3rd+" --> BK["Forwarded back, CC'd to everyone:<br/>'I said yes to you too!'<br/>The thread returns one step further on"]
  Y --> A{"Act?"}
  A -- "0 or 1" --> NT["Next act: a thread from the sender<br/>about what he agreed to"]
  A -- "2" --> CARD["Straight to the ending as a card"]
  NT --> R{"Answered?"}
  R -- "reply: walk it back" --> UN["No card"]
  R -- "ignored to the end" --> HAP["The YES happened:<br/>its card, plus #61's consequence"]
```

| Sender | He agreed to | Ending card (draft) |
| --- | --- | --- |
| Bartholomew | restarting the design process | *The set was redesigned at 7:15 PM. By Other Dustin. It is further away now.* |
| Mrs. Pennington-Voss | all of it for half | *Half the lights came on. The board called it intimate.* |
| Marge | a follow-up meeting | *Marge has him down as attending. In pen.* |
| Steve (Rentals) | nine hazers, no returns | *The audience found their seats by feel.* |
| anyone else | a parade | *There was a parade. Nobody knows whose.* |

## Complain to HR about someone else (#73)

Pettiness, with a victim. Listed only while HR is walking toward him, so it is
a race to his desk.

```mermaid
flowchart TD
  H(["HR is looking for him<br/>(4+ marks)"]) --> D{"Does he reach his computer<br/>before she reaches him?"}
  D -- no --> P["The presentation (#57)"]
  D -- yes --> S(["Send: 'A concern about {name}'<br/>name = last person who cost him rage"])
  S --> N{"Complaints today?"}
  N -- "1st, 2nd" --> DV["HR turns round and presents to THEM.<br/>The file drops to 3."]
  N -- "3rd+" --> MED["Mediation: the presentation anyway,<br/>both of them seated,<br/>no file reduction after"]
  DV --> TY{"Kyle, Marge or the dogs?"}
  TY -- yes --> CL["Their thank-you closes for today"]
  TY -- no --> V
  CL --> V["The victim writes to him"]
  MED --> V
  V --> R{"Answered?"}
  R -- "reply: owns up" --> OWN["+1 mark;<br/>the thank-you reopens"]
  R -- "ignored to the end" --> TELL["They tell everyone:<br/>nobody talks to him this act.<br/>Ending card."]
```

Lou's lines never cost rage, so Lou can never be named. It can be a dog.
HR reps are skipped. For #57: a diverted visit does not count as a repeat
visit, mediation does, and the performance review cannot be diverted.

## How the sends stop being a menu that solves everything

| Exploit | Why it fails |
| --- | --- |
| Send everything you can | Every send plants a thread; the backlog it was meant to relieve grows. |
| Ask Kyle for every errand | Half points; by the 3rd ask he breaks something, and that thread escalates. |
| Forward everything in the evening (no next act) | From the 3rd forward he sends it back, a step further along. |
| Complain every time HR comes | From the 3rd, mediation: HR comes anyway, with the victim beside him. |
| Make every meeting an email | Once a day, and it never sets `metSat`, so Marge's story stays closed. |

<!-- backlinks:start -->
## Linked from

- [Design Notes](Design-Notes.md)
- [Email and HR: overview](Email-and-HR.md)
- [The Inbox](../../Story/Storylines/The-Inbox.md)
<!-- backlinks:end -->
