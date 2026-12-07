[Home](../../Home.md) › [Mechanics](../Mechanics.md) › [Design Notes](Design-Notes.md) › [Email and HR](Email-and-HR.md)

# The inbox: triage, pre-reads, inbox zero

Issues: #60 (triage), #62 (pre-reads), #63 (inbox zero, the big red key, Out of Office). All three are built. How they work, with the numbers the code uses, is on [Email System](../Email-System.md); how they play is on [The Inbox](../../Story/Storylines/The-Inbox.md). The design's reasons (why the choice comes before opening, why a Reply All's mark is held) are with the guards on [Email System](../Email-System.md#the-guards).

## Still unbuilt

- **The agenda expiring when the meeting becomes an email.** #62 has the agenda pre-read expire when a production meeting starts *or when #71 makes the meeting an email*. Only the first is built: sending "Can this be an email?" leaves the agenda in the queue until a real production meeting starts (`prereads.meeting`, called only from `startMeeting` in `src/game/dialogue.js`).

## Considered and dropped

- Errand tips as a third pre-read: the notebook already tells him where things are.

<!-- backlinks:start -->
## Linked from

- [Design Notes](Design-Notes.md)
- [Email and HR: overview](Email-and-HR.md)
- [Sending email](Email-and-HR-Sending.md)
- [The Inbox](../../Story/Storylines/The-Inbox.md)
<!-- backlinks:end -->
