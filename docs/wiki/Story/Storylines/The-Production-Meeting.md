[Home](../../Home.md) › [Story](../Story.md) › [Storylines](Storylines.md)

# The Production Meeting

**Summary (spoiler-free):** The afternoon job **Survive the production meeting**, at the green room table. Seven lines, nowhere to go, and three sips of coffee.

| | |
| --- | --- |
| Who is there | Bartholomew (director), Marge, Sven (lighting), Fabrizio (costumes), Mrs. Pennington-Voss (board) |
| Spans | Afternoon (it is an act-1 job), but it can be done early |
| Thank-you | No |
| Sources | `MEETING` and `MEETING_CALLOUT` in `src/data/cast.js`; `startMeeting()` and `updateMeeting()` in `src/game/dialogue.js` |

## Beats

<details>
<summary>Spoiler: the meeting</summary>

Everyone at the table is simply there when it starts ("Meetings do that."). Dustin has to stay in the green room until it ends.

1. Bartholomew: "Before we start, I'd like to restart the design process."
2. Marge: "Item one: why are we behind. Item two: more meetings about item one."
3. Sven: "I haven't started, but I'm almost done."
4. Fabrizio: "The costumes are finished. They're for the wrong show, but they're finished."
5. Mrs. Pennington-Voss: "Can we do all this for half? And by 'this' I mean twice as much."
6. Bartholomew: "Dustin, you've been quiet. I'm going to take that as enthusiasm."
7. Marge: "Great meeting. Let's schedule a follow-up to discuss what we decided. Which was nothing."

If Dustin read the agenda first (a pre-read in his email: [The Inbox](The-Inbox.md)), Sven's item is struck from the next meeting. In its place Marge says: "Sven's item has been struck. By Dustin, who read the agenda. Nobody reads the agenda." That line costs no patience, so the meeting is six lines, not seven. It applies to one meeting.

**Item eight.** If [THE THEORY](The-Cosmic-Landfill.md) has reached stage 3 and Dustin sent "Re: the universe" to Marge and answered her reply before the meeting (flag `universe`), the meeting has an eighth item, last: Marge: "Item eight. Dustin: the universe." Dustin: "The building is a discarded simulation falling into a black hole." Marge: "Thank you. Parking." It is the one item that costs him no patience, and it gives 10 back (`MEETING_UNIVERSE` in `src/data/cast.js`, `universeItem()` in `src/game/dialogue.js`). Had by email, it is an eighth email, from Marge, which gives the 10 back as it is read.

Coffee (E): three sips, or two on a day HR has written him up ([The HR File](The-HR-File.md)). A sip in the quiet between lines takes the edge off. A sip while somebody is talking gets him called out ("Dustin. We can all hear you slurping."), which costs patience and adds a line. The meeting hurts the same on every day: the loop's growing stupidity does not apply.

</details>

## Branches and outcomes

<details>
<summary>Spoiler: outcome table</summary>

| Outcome | Flags | Effects |
| --- | --- | --- |
| **Sat through** | `metSat` set, `walkout` cleared | Job done. Required for Marge's report: see [To The End](To-The-End.md). |
| **Walked out** | `walkout` | Achievement *This Could Have Been An Email*. "You walked out. They did not notice." Marge's "gap" line until a meeting is sat through. Priority-3 ending card: "A follow-up meeting has been scheduled about the meeting Dustin left. He is marked as tentative." |
| **Melted down** | — | The meeting ends without counting. |
| **Had by email** | `meetMail` | Dustin asks Marge "Can this be an email?" from Compose, and the seven lines arrive as seven emails (eight with the universe: see **Item eight**). Read to the end, the job is done and `metSat` is not set. Left unread, it ends one of three ways, one of them a walkout. See [The Inbox](The-Inbox.md). |

The meeting can be started again after a walkout, and sitting through it then clears `walkout`.

</details>

## Effects on other storylines

- [To The End](To-The-End.md): sitting through a meeting is one of the three prerequisites.
- [Endings](../Endings.md): the walkout card.

## Flags

`metSat`, `walkout`, `meetMail`. See [Story Flags](../Story-Flags.md).

## Planned / ideas

*(Empty. Add unbuilt story for this set piece here.)*

## Open questions

- None noted yet. See also [Story Open Questions](../Story-Open-Questions.md).

<!-- backlinks:start -->
## Linked from

- [Cast](../Cast/Cast.md)
- [Endings](../Endings.md)
- [Interactions](../Interactions.md)
- [Marge](../Cast/Marge.md)
- [NPCs and Dialogue](../../Mechanics/NPCs-and-Dialogue.md)
- [Plot Map](../Plot-Map.md)
- [Story](../Story.md)
- [Storylines](Storylines.md)
- [Talking to People](../../How-to-Play/Talking-to-People.md)
- [The Cosmic Landfill](The-Cosmic-Landfill.md)
- [The HR File](The-HR-File.md)
- [The Inbox](The-Inbox.md)
- [Timeline](../Timeline.md)
- [To The End](To-The-End.md)
<!-- backlinks:end -->
