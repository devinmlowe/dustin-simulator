[Home](../../Home.md) › [Story](../Story.md) › [Storylines](Storylines.md)

# Errand Catalogue

Every errand in the game: who gives it, how it starts, what it waits for, and what it feeds into. Errands reset each day; the notebook does not. How errands work for a player: [Errands and the Notebook](../../How-to-Play/Errands-and-the-Notebook.md). How they work in code: [Errand System](../../Mechanics/Errand-System.md).

Source: `ERRANDS` and `HEARD` in `src/data/missions.js`.

**How an errand starts:** *ask* (somebody with a pink arrow), *mail* (it arrives in the inbox), *spot* (Dustin walks somewhere and has an idea). **Bring** steps work from both ends: pick the thing up first and Dustin notes that somebody must want it.

## Errands

<details>
<summary>Spoiler: the full list</summary>

| Errand | Id | Starts | Waits for | Steps | Reward | Feeds into |
| --- | --- | --- | --- | --- | --- | --- |
| Something Sweet | `cupcake` | Gravy asks (parking lot) | — | Bring a cupcake (Deb's, in the lighting booth) to Gravy | 300 | Gravy will now come with Dustin: [The Dog Situation](The-Dog-Situation.md) |
| A Coffee For The Room | `coffee` | Bartholomew asks | — | Bring any cup (there are cold coffees all over the building) | 250 | — |
| Property Of Props | `sandwich` | Marge asks | — | Bring the prop sandwich (on the roof) to Marge, stage left | 350 | [To The End](To-The-End.md) |
| Sign Here | `form` | Steve asks, or email *"FORM 12-B: overdue since before you rented it"* | — | Get Marge to sign 12-B → file it in the office cabinet | 400 | [To The End](To-The-End.md); unlocks `form2` |
| Sign Here (Again) | `form2` | Steve asks, or email *"FORM 12-C: to confirm receipt of FORM 12-B"* | `form` done; afternoon | Un-file 12-B → Mrs. Pennington-Voss initials 12-C → give both to Steve (loading dock) | 450 | "That starts the clock on twelve D. That one's about the clock." |
| To The End | `report` | Marge asks, or email *"Rehearsal report #213 (FINAL) (final 2) (it is about you)"* | evening; `sandwich` and `form` done; a meeting sat through | Read the report (lectern, stage left) → tell Marge | 500 | [To The End](To-The-End.md) |
| One For Lou | `comp` | Spot: the box office, lobby | evening; Lou's afternoon line heard | Take a comp from the box office → take it to Lou (The Dead Mic) | 400 | [The Quiet One](The-Quiet-One.md) |
| Climate Control | `hvac` | Mrs. Pennington-Voss asks, or email *"The house is too cold. Also too warm."* | — | Kick the air handler on the roof (ladder, east wall) | 400 | "It was not plugged in. It is still not plugged in." |
| Wrong Dustin | `wrongdustin` | Email only: *"Re: Re: your dentist (I went again)"* | — | Tell Other Dustin to stop (coffee shop) → check email in the office | 300 | [Gets The Credit](Gets-The-Credit.md); the flowers ending card |
| Three-Pointer | `three` | Spot: on the roof, over the loading dock side | — | From the roof, throw something into the dumpster | 500 | Achievement *Nothing But Dumpster* |

Seeing one errand through earns *Handled*; all of them, *Other Duties As Assigned*, and the ending card "Every errand was handled. Three more arrived during the bows."

</details>

## Things overheard

<details>
<summary>Spoiler: notebook entries from conversation</summary>

When somebody says something useful, it goes in the notebook (`HEARD`):

| Who | Note | Skipped once |
| --- | --- | --- |
| Lou | "a wrench with your name on it (in gaff tape) is at The Dead Mic." | the wrench job is done |
| Kyle | "thinks he saw your wrench at the bar. Or a spoon." | the wrench job is done |
| Hank | "the gaff tape is on the back shelf of the hardware store, under the sign." | the gaff job is done |
| Lou | "the LOAD-IN! machine in the corner of the bar is free." | the arcade job is done |
| Marge | "the production meeting is at the green room table." | the meeting job is done |
| Deb | "Deb left cupcakes in the lighting booth." | — |

Storylines also write to the notebook: see [What Kyle Did](What-Kyle-Did.md), [The Quiet One](The-Quiet-One.md), [Three Small Things](Three-Small-Things.md), [The Dog Situation](The-Dog-Situation.md).

</details>

## Planned / ideas

*(Empty. Add unbuilt errands here.)*

<!-- backlinks:start -->
## Linked from

- [Endings](../Endings.md)
- [Errand System](../../Mechanics/Errand-System.md)
- [Errands and the Notebook](../../How-to-Play/Errands-and-the-Notebook.md)
- [Interactions](../Interactions.md)
- [Marge](../Cast/Marge.md)
- [Storylines](Storylines.md)
- [The Day](../The-Day.md)
- [The Dog Situation](The-Dog-Situation.md)
- [The Inbox](The-Inbox.md)
- [Timeline](../Timeline.md)
- [To The End](To-The-End.md)
<!-- backlinks:end -->
