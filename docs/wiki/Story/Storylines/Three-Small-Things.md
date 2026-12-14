[Home](../../Home.md) › [Story](../Story.md) › [Storylines](Storylines.md)

# Three Small Things

**Summary (spoiler-free):** The [Ghost Light](../Cast/Ghost-Light.md) (the lamp left burning on an empty stage) has seen every show. Put it on its mark and it has something to say.

| | |
| --- | --- |
| Whose | [Ghost Light](../Cast/Ghost-Light.md) |
| Also involves | The dimmer room, the stage, [What Kyle Did](What-Kyle-Did.md), [The Loop](../The-Loop.md) |
| Spans | Afternoon (it is put on its mark) → evening (good night) |
| Notebook title | *The Ghost Light* |
| Thank-you | Yes |
| Sources | `THREADS.ghost` and `GHOST_LIGHT` in `src/data/cast.js`; the ghost light's part of `src/game/threads.js`; `updateGhostLight()` in `src/main.js`; the `ghost` job in `src/game/rules.js` |

## How it starts

The afternoon job **Put the ghost light centre stage** (the lamp starts in the dimmer room). Like any job, it can be done before its act opens. Once it stands near centre stage, the job is done and the light starts talking: every 22 to 40 seconds while Dustin is on stage and nobody else is talking.

## Beats

<details>
<summary>Spoiler: the three asks</summary>

Its first line (on the first day): "There. Centre. Nobody has put me on my mark since the Tuesday."

Then it asks for three things, one at a time. Each is written in the notebook when asked, and each is worth +150 score.

| # | It says | Step | What to do | When done it says |
| --- | --- | --- | --- | --- |
| 1 | "Somebody left the work lights on in the dimmer room. It was not me this time. Turn them off." | Turn off the work lights (dimmer room) | Use the work-lights switch | "Better. Now I am the brightest thing in the building. As agreed." |
| 2 | "Stand here. With me. Fifteen seconds. They put me out and they run. Nobody stands." | Stand with the ghost light | Stand within about 3 m of it for 15 seconds, with nobody talking to or waiting on Dustin within 9 m. Moving away or being interrupted resets it ("You moved." / "Somebody had a question."). | "That is the longest anyone has stayed. The record was a moth." |
| 3 | "When you go tonight, say good night. Not to the house. To me." **Evening only.** | Say good night to the ghost light | Use the light: "Good night." | "Good night. I have seen every show. Yours is the only part I watch. Thank you. Go and call places." → **THANK YOU.** |

The first two can be asked and done in the afternoon. The third is not asked before the evening. If Dustin is slow, it repeats the current request every third time it speaks.

</details>

<details>
<summary>Spoiler: everything else it says</summary>

Between requests it picks from its stock lines (`GHOST_LIGHT`):

- "I have seen every show. They were all too long."
- "Someone left the work lights on in nineteen eighty-four. It was me."
- "Do not strike the set. The set remembers."
- "Tell Kyle I know what he did to the fog machine."
- "Places. Places. Places."

…plus lines that unlock by act: "Tech. I remember tech. Everything works until someone is looking." (afternoon), "They are letting people in. I can hear the seats." and "After the bows they will put me back in the dimmer room. Come and get me in the morning." (evening).

Half the time, if it has noticed something, it says that instead: see Kyle below.

</details>

<details>
<summary>Spoiler: the only one who knows</summary>

The ghost light is the only character who knows the day repeats. On a later day its first line depends on what has gone before, mostly on what yesterday was like (the first match wins). The first row is not about yesterday: once the *Seen* ending has been had it holds on every later day, so the rows under it do not come back.

| Condition | First line |
| --- | --- |
| The *Seen* ending has been had, yesterday or on any day before | "You can stop, you know. I will leave a light on." |
| Yesterday THE THEORY was presented ([The Cosmic Landfill](The-Cosmic-Landfill.md)) | By its ending: "You looked at someone who was not there. I do that too.", "You told Lou the world was ending. Then it was morning." or "You asked me what this was. I told you. Then it was morning." |
| This is the 4th day or later | "You have done this day {n} times. I have done it since nineteen eighty-four." |
| Dustin said good night yesterday | "You said good night. Then it was morning. The same one. I am sorry about that." |
| Yesterday the theatre went casino | "Last time it was a casino. I liked the carpet less." |
| Yesterday the fog machine was left | "Last time you left the fog machine. I could smell it from here." |
| Otherwise | "You again. Same day. I did not like to say anything." |

See [The Loop](../The-Loop.md).

</details>

## Branches and outcomes

<details>
<summary>Spoiler: outcome table</summary>

| Situation | Thank-you | Ending card |
| --- | --- | --- |
| All three done | yes | THANKS: "After the house emptied, the ghost light said thank you. Nobody heard it but Dustin, which is how it prefers things." |
| Put on its mark (job done), asks not finished | no | Priority-1 card: "The ghost light stayed on all night. It had notes." |
| Never put on its mark | no | Priority-3 card: "Nobody put the ghost light out. Something in the dark had the stage to itself." |

The priority-1 card needs only the job, so it can also be shown when all three are done.

</details>

## Effects on other storylines

<details>
<summary>Spoiler: what this storyline touches</summary>

- **[What Kyle Did](What-Kyle-Did.md)**: from the afternoon, while the fog machine is untouched and Kyle has not owned up, it may say "The fog machine is in prop storage. It is purring. Machines should not purr." This is a second way for the player to find the machine.
- **[The Loop](../The-Loop.md)**: its first line on a later day reads yesterday's fog, casino and good-night outcomes, and whether the *Seen* ending happened.
- **[Endings](../Endings.md)**: the ghost light cards; it counts towards *Seen* ("The lamp stayed on").

</details>

## Flags

`ghostFirst`, `ghostAsked` (0–3), `ghost` (0–3, how many done). See [Story Flags](../Story-Flags.md).

## Planned / ideas

*(Empty. Add unbuilt story for this thread here.)*

## Open questions

- ~~On a later day the lamp may still be centre stage from the day before.~~ Settled: a new day puts the lamp back in the dimmer room, dark, and its job waits to be done again (`newDay()` in `src/main.js`). See [Story Open Questions](../Story-Open-Questions.md).

<!-- backlinks:start -->
## Linked from

- [Cast](../Cast/Cast.md)
- [Endings](../Endings.md)
- [Errand Catalogue](Errand-Catalogue.md)
- [Ghost Light](../Cast/Ghost-Light.md)
- [Interactions](../Interactions.md)
- [Plot Map](../Plot-Map.md)
- [Story](../Story.md)
- [Story Open Questions](../Story-Open-Questions.md)
- [Storylines](Storylines.md)
- [The Loop](../The-Loop.md)
- [Timeline](../Timeline.md)
- [What Kyle Did](What-Kyle-Did.md)
<!-- backlinks:end -->
