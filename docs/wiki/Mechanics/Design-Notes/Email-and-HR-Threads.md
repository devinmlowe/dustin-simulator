[Home](../../Home.md) › [Mechanics](../Mechanics.md) › [Design Notes](Design-Notes.md) › [Email and HR](Email-and-HR.md)

# Threads and fuses

**In one paragraph.** An important email left unanswered becomes a **thread**
with a **fuse**. Each time Dustin leaves his office the fuse burns a notch, and
each time the day moves on it jumps a whole step. Its steps are a follow-up
email (the one warning), a visit from the sender (answerable in person, at a
price), and a consequence decided by the day's state. Answering at any step
stops it. The monitor shows how many are burning, never how close any one is.

Issues: #61 (fuses), #58 (the HR presentation and the inbox).
Status: fuses (#61) are built, in `src/game/fuses.js`: how they play is on [The Inbox](../../Story/Storylines/The-Inbox.md). The HR presentation's part (#58) is built too, in `src/game/wanted.js` and `src/game/office.js`. Dark threads (#63) are built too, in `src/game/fuses.js` and `src/game/office.js`. The loop that sends email and makes reply threads (#64) is built, in `src/game/outbox.js`. Forwarding (#72) is designed, not built.

## A thread's life

```mermaid
stateDiagram-v2
  [*] --> Burning: ignored (#60), or created by a send (#64)
  Burning --> FollowUp: notches run out
  FollowUp --> Visit: notches run out
  Visit --> Consequence: brushed off, or notches run out
  Consequence --> Closed

  Burning --> Closed: reply, or forward (#72)
  FollowUp --> Closed: reply, or forward
  Visit --> Closed: answer in person (rage +10)

  Burning --> Dark: big red key (#63)
  FollowUp --> Dark: big red key
  Dark --> Visit: notches run out (no follow-up)

  Closed --> [*]
```

## What burns a fuse

There is no day clock, so a fuse counts **events**, not seconds.

| Event | Effect on every open thread | Where it happens |
| --- | --- | --- |
| Dustin leaves his office | one **notch** | `office.update` |
| The act changes | a whole **step** | `G.hooks.act` |
| He sits through an HR presentation | one **notch**, when it ends (#58) | the presentation scene |
| He escapes an HR presentation | **nothing**: the exit is exempt, and so is the first exit after the scene (#58) | the renegade exits |

```mermaid
flowchart LR
  EXIT["Leave the office"] --> N["+1 notch"]
  SIT["Sit through HR"] --> N
  ACT["Act changes"] --> S["+1 step"]
  ESC["Escape HR"] --> Z["nothing (#58)"]
  N --> F{"notches = this email's<br/>fuse length?"}
  F -- yes --> S
  F -- no --> W["keep burning"]
```

**How long.** Each important email sets its own notches per step (1-3, default
2). Marge's are short, Bartholomew's long. The number is shown nowhere: he learns
who is impatient by living with them.

## The steps

| Step | What happens | Answering it |
| --- | --- | --- |
| **1. Follow-up** | It comes back at the front of the queue: *"Just bumping this ↑"*, in the sender's voice. The one warning. | #60's triage, as for the original |
| **2. Visit** | Unannounced. The sender walks over and finds him (the way HR seeks him), and a one-beat dialogue opens. If they cannot reach him (in a scene, in the meeting, ragdolled), the visit waits. | **Answer it here:** closed, at rage +10. **Brush them off:** on to the consequence. |
| **3. Consequence** | Unannounced. The thread closes. | Too late. |

## The consequence

One shared rule, the first line that holds wins. Any thread can carry its own
consequence instead (every send in #70-#73 does).

```mermaid
flowchart TD
  C(["Fuse runs out"]) --> O{"Does the thread carry<br/>its own consequence?"}
  O -- yes --> OWN["Run it<br/>(#70, #71, #72, #73)"]
  O -- no --> A{"Act 2 or later?"}
  A -- yes --> OD["Other Dustin answers it.<br/>The sender thanks him.<br/>Ending card."]
  A -- no --> M{"From Marge or<br/>Mrs. Pennington-Voss?"}
  M -- yes --> HRC["An HR complaint:<br/>+1 mark"]
  M -- no --> RA["The sender replies all:<br/>+20..40 unread,<br/>and a new thread"]
```

Why Other Dustin comes first in the evening: by half hour he is in the house
with a headset, and everyone thinks he is the technical director (#54).

## That, not when

- The monitor shows a **red count of burning threads** beside the unread total.
- Nothing shows how far along a thread is or what it will do: not the
  monitor, not the email, not the follow-up.
- The follow-up is the one warning; the visit and the consequence come
  unannounced.
- Dark threads (#63) are not in the count.

## The thread interface (for #64 and the sends)

Another system can:

| Call | Does | Used by |
| --- | --- | --- |
| **create** | a thread with its own sender, subject(s), fuse length and consequence function | #64 (every send's reply thread), #71's snowball, #61's own reply-all |
| **close** | stop a thread's fuse | a reply, a visit answered, #72's forward |
| **step** | move a thread one step on | #72's 3rd-and-later forward ("returns one step further along") |
| **list** | the burning threads, most urgent first | #72 (which thread to forward), the monitor |

Day state is a story flag per thread, `fuse:<id>` = `{ step, notch }`, so it
resets with a new day.

## The HR presentation and the inbox (#58)

The presentation happens in his office, so today a renegade escape walks him out
of the room and triggers the email dump, while sitting costs nothing. #58 turns
that round, so each answer to HR has its own price.

| | Email | Fuses | The record (#57) |
| --- | --- | --- | --- |
| **Sit through it** | +12 unread per slide change (about 72-96), shown on a badge on the slide, because the monitor is behind his chair | one notch when it ends | goes down |
| **Escape it** | none: the exit, and the first exit after the scene, are exempt | none | stays as it is |
| **Out of Office up** | sitting adds no junk | the notch still burns | as above |

<!-- backlinks:start -->
## Linked from

- [Design Notes](Design-Notes.md)
- [Email and HR: overview](Email-and-HR.md)
- [The Inbox](../../Story/Storylines/The-Inbox.md)
<!-- backlinks:end -->
