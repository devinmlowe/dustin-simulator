[Home](../Home.md) › [Story](Story.md)

# Story Open Questions

Things noticed in the code while writing this binder that look unfinished, odd, or worth a decision. They are read from the code, not tested in the game, so some may be wrong. Answer or strike each one; move anything that becomes a plan to the storyline's **Planned / ideas** section.

<details>
<summary>Spoiler: the questions</summary>

1. ~~**Does the ghost light reset on a new day?**~~ **Settled ([#172](https://github.com/devinmlowe/dustin-simulator/issues/172)): yes.** `newDay()` now puts the ghost light back in the dimmer room, out of his hand if he is holding it, and clears `G.flags.ghostLit`, so the morning's lamp is dark and its job waits to be done again; every other prop stays where it was left, except the sandwich an errand hands over, which is back on the roof ([#260](https://github.com/devinmlowe/dustin-simulator/issues/260)). What was asked: ~~`newDay()` in `src/main.js` puts the pigeons and the headliner back, but not the props ("the set remembers"). Props are not saved, so reloading the page puts them back; but within one browser session, if the lamp is still centre stage, the next day's *put the ghost light centre stage* job seems to tick itself as soon as the day starts (as an early afternoon job), and `G.flags.ghostLit` is never cleared, so the light keeps talking from the morning. Is that the intent? It fits "Come and get me in the morning" less well.~~ See [Three Small Things](Storylines/Three-Small-Things.md).
2. **Do the dogs carry over?** `newDay()` does not clear `save.dogs` or `save.pack`, so a finished pack is still in the office the next day and only needs inviting to the show for the dogs' thank-you. Intended (it makes the *Seen* ending easier to collect over several days)? See [The Dog Situation](Storylines/The-Dog-Situation.md).
3. **An evening fold changes nothing in town.** The casino spreads "from the next act on", and the evening is the last act, so folding in the evening never changes the marquee or the lobby, though the ending is still a casino night. Intended? See [The Casino](Storylines/The-Casino.md).
4. **Quiet thank-yous.** Kyle, Marge and the ghost light get the on-screen "THANK YOU." banner, +500 score and −20 rage. Lou and the dogs are recorded quietly (Lou's is "only in the ending" by design, and the dogs' scene gives its own +300 / −10). Is the dogs' difference intended?
5. **Legacy ending card.** "Ms. {last} played to a full house and tipped the 'dealers' forty dollars each" only shows if the diva job is done with no `casino` flag, which only an old save can produce. Keep or remove? See [Endings](Endings.md).
6. **Kyle's "Not now" is final.** Choosing "Not now, Kyle." ends the thread for the day with no thank-you, even if the machine was fixed. Intended as the cost of brushing him off? See [What Kyle Did](Storylines/What-Kyle-Did.md).
7. **The in-joke placeholders.** Trent, Aunt Carol, Steve and Other Dustin are marked as invented placeholders to be replaced with real people. Steve carries the form errands and Other Dustin a whole arc; Aunt Carol owns a dog. See [Cast](Cast/Cast.md).

</details>

<!-- backlinks:start -->
## Linked from

- [Interactions](Interactions.md)
- [Story](Story.md)
- [The Casino](Storylines/The-Casino.md)
- [The Dog Situation](Storylines/The-Dog-Situation.md)
- [The HR File](Storylines/The-HR-File.md)
- [The Loop](The-Loop.md)
- [The Production Meeting](Storylines/The-Production-Meeting.md)
- [The Quiet One](Storylines/The-Quiet-One.md)
- [Three Small Things](Storylines/Three-Small-Things.md)
- [To The End](Storylines/To-The-End.md)
- [What Kyle Did](Storylines/What-Kyle-Did.md)
<!-- backlinks:end -->
