[Home](../../Home.md) › [Story](../Story.md) › [Storylines](Storylines.md)

# The Quiet One

**Summary (spoiler-free):** [Lou](../Cast/Lou.md) runs The Dead Mic, the bar across town, and is the only reasonable person in it. Lou has never asked Dustin for anything.

| | |
| --- | --- |
| Whose | [Lou](../Cast/Lou.md) |
| Also involves | The box office (lobby) |
| Spans | Morning (a line) → afternoon (a line) → evening (an errand) |
| Notebook title | *The Quiet One* |
| Thank-you | Yes, given in the ending, after the show |
| Sources | `THREADS.lou` in `src/data/cast.js`; `comp` in `ERRANDS` (`src/data/missions.js`); Lou's part of `src/game/threads.js` |

None of Lou's lines cost Dustin any patience (their stupidity is 0), and Lou is a calming presence: being near Lou while Lou talks lowers rage.

## Beats

<details>
<summary>Spoiler: the beats, act by act</summary>

### Morning (act 0)

The first time Lou talks in the morning:

> "Load-in day. What is it this time."
- "A legend who thinks we are a casino." → "Could be worse. Could be a casino that thinks it is a theatre. I worked at one."
- "I do not know yet. Nobody will stop talking long enough to tell me." → "Then come back at two. I'll ask again."

Flag `louM`. Thread step: **Lou said to come back at two.** (no arrow).

### Afternoon (act 1)

From the afternoon on, the first time Lou talks (whether or not the morning line happened):

> "Two o'clock. You came back. So it's bad."
- "The lights are right. Nobody will ever know." → "I'd know. If I ever saw one. Nobody's ever walked in here with a ticket."
- "It is fine." → "You said that the way people say it. I wouldn't know. Never seen one of yours. Nobody brings a ticket in here."

Flag `louA`. Notebook: *"Lou has never seen a show. Nobody ever brought a ticket."* Thread step: **Lou has never seen a show…** (no arrow). If the morning line happened and the afternoon one has not, the step is **Look in on Lou again (The Dead Mic)**, with an arrow on Lou.

### Evening (act 2): the comp

With `louA` set, in the evening the step becomes **There is a drawer of comps in the box office (lobby)**, with an arrow on the box office. Walking into the box office end of the lobby gives Dustin the idea ("There is a drawer of comps in there that nobody uses."), and the errand `comp` (*One For Lou*) starts:

1. **Take a comp from the box office (lobby).** "One comp. Row K, on the aisle. The envelope says 'TD plus none'."
2. **Take the ticket to Lou (The Dead Mic).** "Row K. On the aisle. Tonight." → "I'd have to close the bar. ... I'll close the bar."

Errand done: *"Lou is coming. The Dead Mic will be shut for the first time in eleven years."* Lou's thank-you is recorded (quietly: no banner, because Lou says it after the show). Once, afterwards:

> "What do I wear. Do not say black."
- "Black." → "Figures."
- "Whatever you like. You will be sitting in the dark." → "Best seat I've been offered all year."

</details>

## Branches and outcomes

<details>
<summary>Spoiler: outcome table</summary>

| Situation | Thank-you | Ending card |
| --- | --- | --- |
| Comp delivered | yes | THANKS: "Lou closed The Dead Mic for the first time in eleven years and sat in row K. Afterwards Lou said: 'Good lights.' Then: 'Thank you.' Then nothing, which was the best part." |
| Never talked to Lou in the afternoon or evening | — | The comp errand never appears (it needs `louA`) |

There is no wrong answer in Lou's storyline. The only way to miss it is not to go back.

</details>

## Effects on other storylines

<details>
<summary>Spoiler: what this storyline touches</summary>

- **[The Casino](The-Casino.md)**: Lou's morning reply can mention the headliner. In a casino town Lou says "Heard you're a casino now. I won't be changing anything."
- **[The Loop](../The-Loop.md)**: on a later day Lou opens with "You look like you have had this day before."
- **[Endings](../Endings.md)**: Lou's THANKS card; Lou counts towards the *Seen* ending ("Lou sat through it").
- **Not part of the storyline**: "The usual" at the bar (−40 rage, once every 45 seconds, and the achievement *The Usual*) and Lou's Raulk board are separate. See [Games in the Game](../../How-to-Play/Games-in-the-Game.md).
- **AI lines**: an improvised Lou never asks for a ticket; once thanked, Lou is closing the bar tonight and not making a fuss.

</details>

## Flags

`louM`, `louA`, `louWear`. See [Story Flags](../Story-Flags.md).

## Planned / ideas

*(Empty. Add unbuilt story for this thread here.)*

## Open questions

- None noted yet. See also [Story Open Questions](../Story-Open-Questions.md).

<!-- backlinks:start -->
## Linked from

- [Cast](../Cast/Cast.md)
- [Errand Catalogue](Errand-Catalogue.md)
- [Interactions](../Interactions.md)
- [Lou](../Cast/Lou.md)
- [Plot Map](../Plot-Map.md)
- [Story](../Story.md)
- [Storylines](Storylines.md)
- [The Casino](The-Casino.md)
- [The Loop](../The-Loop.md)
- [Timeline](../Timeline.md)
<!-- backlinks:end -->
