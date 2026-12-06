[Home](../../Home.md) › [Mechanics](../Mechanics.md) › [Design Notes](Design-Notes.md) › [Email and HR](Email-and-HR.md)

# HR as a boss: the file and the record

**In one paragraph.** HR is the day's recurring boss. Trouble fills the **file**
(0-5 marks), which wears off and decides when HR comes; it also fills the
**record**, which never wears off and decides the ending. At 4 marks HR comes
looking, at 5 she has found him, and he is in his office for a presentation:
rage drips, quizzes interrupt, and a meltdown gets him written up. Sitting
through it earns the record back, less each visit; escaping keeps it as it is.
If the day's record is not good when places is called, there is one last
presentation: the performance review.

Issues: #57 (HR as a boss), #58 (HR and the inbox), #73 (complaints).
Status: #57 is built (the record, the drip, the quiz, the write-up, harder visits, the review); how it plays is on [The HR File](../../Story/Storylines/The-HR-File.md). #58 is built (escaping costs no email, sitting costs 12 a slide and a fuse notch): see [The Inbox](../../Story/Storylines/The-Inbox.md). #73 is designed, not built. As built, the drip starts at +1/s and adds 0.3/s a slide, waits while a quiz is up, and a write-up's floor stops at three marks so that it cannot by itself bring HR looking.

## Two numbers

The file has to decay: it is what makes keeping his head down worth something.
But a number that decays cannot be the day's verdict: two minutes at his desk
before calling places would always earn the good ending. So there are two.

| | **The file** (`save.wanted`) | **The record** (`save.hr.record`, new) |
| --- | --- | --- |
| What it is | heat, right now | what was written down today |
| Goes up | every positive `wanted.add`: trouble, Reply All (#60), Out of Office (#63), owning up (#73) | the same amounts, plus +2 for a write-up |
| Goes down | decays (1 mark / 75 s; 3x faster in his office); sitting through HR; #73's complaint | only: rescuing a stray, and sitting through HR |
| Held up by | floors: Reply All and Out of Office (to the act's end), write-ups (to the day's end) | never decays |
| Decides | when HR comes (4: looking, 5: found) | the ending tier, and whether there is a review |
| Seen | the HUD row of marks | in the fiction: the first slide, the review's title, Marge's page 94, the ending |

```mermaid
flowchart LR
  TR["Trouble<br/>shove, meltdown, Reply All,<br/>Out of Office, owning up"] --> FILE["The file<br/>0-5, decays"]
  TR --> REC["The record<br/>never decays"]
  WU["Write-up"] -->|"+2"| REC
  WU -->|"to 5, floor for the day"| FILE
  DOG["Rescue a stray"] -->|"down"| FILE
  DOG -->|"down"| REC
  SIT["Sit through HR"] -->|"−3 / −2 / −1"| FILE
  SIT -->|"−1.5 / −1 / −0.5"| REC
  CMP["Complaint (#73)"] -->|"to 3"| FILE
  FILE -->|"4: HR looks, 5: HR finds him"| HR(["HR presentation"])
  REC -->|"good < 2 ≤ neutral < 5 ≤ bad"| END(["Ending tier"])
  REC -->|"not good at places"| REV(["Performance review"])
```

## The presentation

```mermaid
stateDiagram-v2
  [*] --> Seated: the file reaches 5, or HR reaches him
  Seated --> Slide
  Slide --> Quiz: some slides
  Quiz --> Slide: right answer (the drip slows)
  Quiz --> ExtraSlide: wrong or too slow
  ExtraSlide --> Slide
  Slide --> WrittenUp: meltdown
  Slide --> Escaped: shove the presenter, make for the door
  Slide --> Sat: last slide
  Sat --> [*]: file and record down, one fuse notch, +12 unread per slide (#58)
  WrittenUp --> [*]: file to 5, floor for the day, a coffee sip gone, record +2
  Escaped --> [*]: record as it is, no email (#58), a renegade scenario
```

| | Detail |
| --- | --- |
| **The attack** | Rage rises while it plays, faster slide by slide (start: +1/s, +0.4/s more per slide). A slow burn, unlike the meeting's short burst. |
| **The quiz** | Three answers, keys 1-3, about 4 seconds. The right answer is always the most HR one (*Which of these is a hostile gesture? ... 3. Both, and also eye contact*). Right: the drip slows. Wrong or slow: one more slide. #62's pre-read stars the answers. |
| **Losing: written up** | A meltdown in front of HR: the file to 5, a floor of 1 mark per write-up for the day, one fewer production-meeting sip, record +2, the achievement **See Me After**. |
| **Escaping** | The renegade exits as today (conga, blackout, dogs, SWAT). No email (#58). The record stays as it is. |

### Each visit is harder

| Visit today | Off the file | Off the record | Slides | Drip |
| --- | --- | --- | --- | --- |
| 1st | −3 | −1.5 | 6 | base |
| 2nd | −2 | −1 | 7 | faster |
| 3rd and later | −1 | −0.5 | 8 | fastest |

Sitting is the better first answer; escaping becomes the better later one.
#73's mediation counts as a visit; a diverted visit does not.

## The performance review

When places is called, if the record is not in the good band (2 or more), HR
holds the review first: the presentation at its hardest (the fastest drip, the
most quizzes, no file reduction). It cannot be diverted.

```mermaid
flowchart TD
  P(["Places is called"]) --> G{"Record under 2?"}
  G -- yes --> GOOD["No review.<br/>The ending the record says: good"]
  G -- no --> RV["The performance review"]
  RV --> O{"How does it go?"}
  O -- "survives it" --> UP["One band better<br/>than the record says"]
  O -- "written up" --> BAD["Bad"]
  O -- "escapes" --> AS["The band the record says,<br/>plus a renegade epilogue card"]
```

## Everything that feeds HR

| From | What it does to HR | Issue |
| --- | --- | --- |
| Shoves, throws, meltdowns, the roof, dogs | the file and the record, by `TROUBLE` (as today) | built |
| Reply All | +1 mark held to the act's end | #60 |
| Out of Office | +1 held to the act's end, +2 on a second use | #63 |
| A thread from Marge or the board, run out | +1 mark | #61 |
| Complaint, 1st and 2nd | HR diverted, the file to 3 | #73 |
| Complaint, 3rd and later | mediation, counts as a visit | #73 |
| Owning up to a complaint | +1 mark | #73 |
| The HR pre-read, read | quiz answers starred next visit | #62 |
| Sitting through it | costs email and a fuse notch | #58 |

<!-- backlinks:start -->
## Linked from

- [Design Notes](Design-Notes.md)
- [Email and HR: overview](Email-and-HR.md)
- [HR File System](../HR-File-System.md)
- [The HR File](../../Story/Storylines/The-HR-File.md)
<!-- backlinks:end -->
