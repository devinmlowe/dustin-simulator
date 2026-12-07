[Home](../../Home.md) › [Story](../Story.md) › [Storylines](Storylines.md)

# The Casino

**Summary (spoiler-free):** Tonight's headliner, a legend, has been told by her agent that tonight is the grand opening of the Sapphire Sands Casino. It is a community theatre. The argument cannot be won. It can be lost.

| | |
| --- | --- |
| Whose | [The Headliner](../Cast/The-Headliner.md) (Lyza, surname from the marquee) |
| Also involves | Her entourage, the marquee, the lobby, most of the town |
| Spans | One conversation in each act: morning, afternoon, evening |
| Notebook title | none (it is the evening job **Deal with Ms. {last}**) |
| Thank-you | No |
| Sources | `DIVA` and `CASINO` in `src/data/cast.js`; the diva section of `src/game/dialogue.js`; `src/game/casino.js`; `src/data/marquee.js` |

## The rule

She is never convinced. What changes is what Dustin does about it. The day's flag `casino` is:

- unset: nothing settled yet;
- `house`: he **gave up**, at any point. It cannot be taken back that day;
- `theatre`: he **told her the truth all three times**, once in each act.

## Beats

<details>
<summary>Spoiler: the three conversations</summary>

She comes back to it once per act. Each conversation is available from its act onward, in order. Walking away is allowed ("She will still be here."), except at the morning's last question.

### Morning (act 0): the argument

Three rounds. Every answer is turned into proof that it is a casino, and the next round starts:

1. "Darling! Finally, someone in uniform. Where is the casino floor? I open the Sapphire Sands tonight."
2. "Now, where do I pick up my chips? My contract says five thousand in chips and a shrimp tower."
3. "And YOU must be the pit boss. So tall! You can see all the cheaters from up there."

Then the choice: **"So! The showroom. Which way do I go?"**

| Dustin says | Result |
| --- | --- |
| "...The casino floor is through those doors. Break a leg." | **Fold.** `casino = house`. "I KNEW it. You're a doll. Deal me in, maestro!" |
| "It is NOT a casino." / "Please. I am begging you. It is a theatre." | **Hold.** Costs 10 patience. |

### Afternoon (act 1)

"Darling! The pit boss. I have walked the whole floor. Every table is empty and every chair faces the same way. Is it a tournament?"

| Dustin says | Result |
| --- | --- |
| "They face the stage. It is a theatre." | Hold (costs 14) |
| "Nobody is playing because nothing here is a game." | Hold (costs 14) |
| "...Yes. It is a sitting tournament." | Fold |

### Evening (act 2)

"Darling, it is nearly eight. Tell me the truth. I can take it. Is the shrimp tower coming?"

| Dustin says | Result |
| --- | --- |
| "There is no shrimp. There is no tower. There is a show, and you are in it." | Hold (costs 18). Third hold: `casino = theatre` |
| "It is on its way. Table nine." | Fold |
| "I am too tired to have this conversation a third time." | Neither: she asks again |

On a fold or on the third hold, the evening job **Deal with Ms. {last}** is done and she goes to the stage to perform. After a fold she still brings it up in later acts, but nothing she or Dustin says changes the outcome that day. The cost of holding is the same on any day: it is not raised by the loop's growing stupidity.

</details>

<details>
<summary>Spoiler: when the town goes along with it</summary>

If Dustin folds, then **from the next act on**:

- the marquee reads **GRAND OPENING: SAPPHIRE SANDS**;
- the lobby is dressed, as Deb would do it: a hand-lettered CASHIER sign on the box office, two card tables with hot-glued felt, a bowl of buttons labelled CHIPS;
- each of these people has one casino line, said once ahead of their own and now and then after:

| Who | Line |
| --- | --- |
| Kyle | "Ms. {last} gave me a chip! It's a button. I'm not cashing it in. I'm keeping it forever." |
| Marge | "Places in five. Bets in four. Both are in the report." |
| Bartholomew | "A casino. Yes. I have always said the second act wanted a roulette wheel. I said it just now." |
| Mrs. Pennington-Voss | "I am told a casino makes money. Why were we not always a casino?" |
| Deb | "I made forty-five felt table covers! They are hot-glued to the tables. And to one usher." |
| Hank | "Poker chips? I've got washers. Same thing." |
| Officer Dunley | "I will need to see your gaming licence. I do not know what one looks like. Describe it to me." |
| Lou | "Heard you're a casino now. I won't be changing anything." |

- improvised (AI) lines from everyone except her are told that the whole town has decided the theatre is a casino tonight.

A fold in the **evening** still makes it a casino night in the ending, but there is no later act, so the marquee and lobby never change. See [Story Open Questions](../Story-Open-Questions.md).

</details>

## Branches and outcomes

<details>
<summary>Spoiler: outcome table</summary>

| Outcome | How | Achievement | Ending cards |
| --- | --- | --- | --- |
| **House** | Fold in any act | *The House Always Wins* | "The Plimpton Civic Playhouse was a casino for one night. It lost four hundred dollars, which the board has called 'our best opening in years'." (priority 4) · "Ms. {last} tipped the dealers. There were dealers. Deb had made them vests." (priority 2) · the ending's name gets " (House Rules)" |
| **Theatre** | Hold in all three acts | *Front Of House* | "Ms. {last} sang to a full house, in a theatre. She thanked the Sapphire Sands. Nobody corrected her. Dustin had done enough of that." (priority 4) |
| **Unsettled** | Never finished | — | "Ms. {last} spent the first act looking for the cashier's cage. She found the box office. She tipped it." (priority 3) |

Holding costs 10 + 14 + 18 = 42 patience over the day.

</details>

## Effects on other storylines

<details>
<summary>Spoiler: what this storyline touches</summary>

- **Town-wide**: the marquee, the lobby, and casino lines from Kyle, Marge, Bartholomew, the board, Deb, Hank, the cop and Lou.
- **[The Quiet One](The-Quiet-One.md)**: one of Dustin's answers to Lou's morning question is about the headliner.
- **[The Loop](../The-Loop.md)**: if yesterday was a casino night, the ghost light opens with "Last time it was a casino. I liked the carpet less."
- **[Endings](../Endings.md)**: the casino cards, and the " (House Rules)" suffix on the ending name.
- **[The Dog Situation](The-Dog-Situation.md)**: in the show scene, Dustin tells the dogs "Nobody barks at the tall lady."

</details>

## Other things about her

- Her name and the show are drawn fresh every time the game loads: see [The Headliner](../Cast/The-Headliner.md).
- Her entourage shoves back if Dustin shoves her ("Ms. {last} does not do shoving.").
- Junk email from *Morty (Talent)*: "Lyza LOVES the casino. Do not correct her."

## Flags

`casino` (`house` \| `theatre`), `foldAct`, `divaStage` (0–3), `cas-{id}` (each casino line said once). See [Story Flags](../Story-Flags.md).

## Planned / ideas

*(Empty. Add unbuilt story for this arc here.)*

## Open questions

- An evening fold changes nothing in town. See [Story Open Questions](../Story-Open-Questions.md).

<!-- backlinks:start -->
## Linked from

- [Achievements](../../How-to-Play/Achievements.md)
- [Cast](../Cast/Cast.md)
- [Endings](../Endings.md)
- [Games in the Game](../../How-to-Play/Games-in-the-Game.md)
- [Interactions](../Interactions.md)
- [Kyle](../Cast/Kyle.md)
- [Lou](../Cast/Lou.md)
- [Marge](../Cast/Marge.md)
- [NPCs and Dialogue](../../Mechanics/NPCs-and-Dialogue.md)
- [Patience and Meltdowns](../../How-to-Play/Patience-and-Meltdowns.md)
- [Plot Map](../Plot-Map.md)
- [Story](../Story.md)
- [Story Open Questions](../Story-Open-Questions.md)
- [Storylines](Storylines.md)
- [Talking to People](../../How-to-Play/Talking-to-People.md)
- [The Headliner](../Cast/The-Headliner.md)
- [The Quiet One](The-Quiet-One.md)
- [Timeline](../Timeline.md)
- [To The End](To-The-End.md)
- [What Kyle Did](What-Kyle-Did.md)
<!-- backlinks:end -->
