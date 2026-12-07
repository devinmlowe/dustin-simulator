[Home](../../Home.md) › [Story](../Story.md) › [Storylines](Storylines.md)

# What Kyle Did

**Summary (spoiler-free):** [Kyle](../Cast/Kyle.md), the intern, has done something and has not said what. It involves a noise. It is also a smell.

| | |
| --- | --- |
| Whose | [Kyle](../Cast/Kyle.md) |
| Also involves | The fog machine (prop storage), [Ghost Light](../Cast/Ghost-Light.md), [The Inbox](The-Inbox.md) |
| Spans | Morning (hint) → afternoon (the machine) → evening (Kyle owns up) |
| Notebook title | *What Kyle Did* |
| Thank-you | Yes, if the machine was fixed or covered before Kyle owned up |
| Sources | `THREADS.kyle` in `src/data/cast.js`; Kyle's part of `src/game/threads.js`; `STORY_MAIL` in `src/data/missions.js` |

## Beats

<details>
<summary>Spoiler: the secret</summary>

Kyle put apple juice (with pulp) in the fog machine. It is caramelising, and the machine purrs.

</details>

<details>
<summary>Spoiler: the beats, act by act</summary>

### Morning (act 0): the hint

The thread starts in one of two ways. Either sets the flag `kyleHint`:

- **Kyle says it.** The first time Kyle talks in the morning (if nothing has been done to the machine yet), this line goes ahead of his usual ones:
  > "If something was making a noise, and it was a thing I knew about, would you want to know? Or would you want a nice day?"
  - "I would want to know. What is making a noise." → "Nothing! It's a quiet noise. It's more of a smell."
  - "I have never had a nice day. Tell me." → "Then I don't want to ruin your first one!"

  A notebook entry follows: *"Kyle knows about a noise. It is also a smell."*
- **Kyle's email.** Story mail `unsend`, *"how do i unsend the fog machine"*, arrives in the morning. Notebook: *"Kyle wants to 'unsend' the fog machine."*

Thread step: **Find out what Kyle did** (no arrow).

### Afternoon (act 1): the machine

Thread step: **Do something about the fog machine (prop storage)**, with an arrow on the machine.

Using the fog machine: *"Apple juice. With pulp. It is caramelising."* Dustin has three choices (plus walking away):

| Choice | Needs | Result |
| --- | --- | --- |
| **Drain it. Flush it. Tape the hose.** | The *wrench* and *gaff* jobs done (Dustin has his C-wrench and real tape) | A three-stage minigame (drain, flush, tape the hose) with Kyle heckling over Dustin's shoulder. Win: `fog = fixed`, +300 score, −10 rage. Lose: "Half fixed. Which is the same as not fixed." Nothing is set; he can try again. |
| **Unplug it. Put a sign on it.** | — | `fog = covered`, +150 score. The sign says OUT OF ORDER and, smaller, "artistic choice". |
| **Not my juice. Not my problem.** | — | `fog = left`. "It purrs." |

Without the tools, the fix option reads "(you would need your wrench, and real tape)" and Dustin says he needs them.

Once something is done, the step becomes **Kyle has not said anything. He will.** (no arrow).

### Evening (act 2): Kyle owns up

Thread step: **Kyle has something to say**, with an arrow on Kyle. Talking to him starts a scene:

> "Dustin. I have to tell you something, and I need you to be the height you are when you're not mad."

| Dustin says | Kyle answers | Then |
| --- | --- | --- |
| "Is it the fog machine." | "You KNEW? You knew and you didn't yell. I had a whole apology. It rhymes." | Kyle's line for the fog outcome (below) |
| "I am always this height." | "It's the fog machine. I gave it juice. Apple…" | Kyle's line for the fog outcome (below) |
| "Not now, Kyle." | "Okay. I'll tell you during the show. Quietly. On headset." | Thread ends. No thank-you. |

Kyle's line for the fog outcome (if nothing was done, the game treats it as `left`):

- **fixed**: "You fixed it? Before I even said? ... Thank you. I'm writing that down…" → **THANK YOU.**
- **covered**: "You put a sign on it. For me. So nobody would know. ... Thank you, Dustin…" → **THANK YOU.**
- **left**: "It's probably fine! It only does it when it's warm. Is it warm on stage?" → no thank-you.

</details>

## Branches and outcomes

<details>
<summary>Spoiler: outcome table</summary>

| Fog | Kyle owns up? | Thank-you | Notebook final line | Ending card |
| --- | --- | --- | --- | --- |
| fixed | yes | yes | "The fog machine is fixed. Kyle said thank you." | THANKS (fixed): "Kyle said thank you. Out loud, on headset, during a quiet scene. It was the best cue of the night." |
| covered | yes | yes | "The fog machine is under a sign. Kyle said thank you." | THANKS (covered): "The fog machine sat the show out under a sign. Kyle said thank you…" |
| left, or nothing done | yes | no | "The fog machine purrs. Kyle is sure it is fine." | Apple-fog card (priority 4): "In the second act the fog machine went off by itself. The house smelled of warm apple…" |
| any | "Not now" | no | "Kyle is going to tell you during the show. Quietly. On headset." | Apple-fog card if fog is `left`, or if there was a hint and nothing was done |
| — | never hinted, machine never touched | — | thread never starts | none |

A thread is never an obstacle: nothing else waits on it.

</details>

## Effects on other storylines

<details>
<summary>Spoiler: what this storyline touches</summary>

- **[Three Small Things](Three-Small-Things.md)**: from the afternoon on, while nothing has been done to the machine and Kyle has not owned up, the ghost light may say: "The fog machine is in prop storage. It is purring. Machines should not purr." One of its stock lines is also "Tell Kyle I know what he did to the fog machine."
- **[The Loop](../The-Loop.md)**: if yesterday's fog was `left`, the ghost light can open the next day with "Last time you left the fog machine. I could smell it from here." If the notebook still has *"Kyle knows about a noise…"* on a later day, `kyleHint` is set at the start of that day, so the thread starts already hinted.
- **[The Casino](The-Casino.md)**: if the town has gone casino, one of Dustin's answers to Kyle's casino line tells Kyle to keep his chip "somewhere that is not the fog machine".
- **[Endings](../Endings.md)**: the apple-fog card and Kyle's THANKS card.
- **[The Inbox](The-Inbox.md)**: the `unsend` email is one of the two ways the hint arrives.
- **AI lines**: until Kyle owns up, an improvised Kyle is told never to say what he did and to change the subject badly (`BRIEF`).

</details>

## Flags

`kyleLine`, `kyleHint`, `fog` (`fixed` \| `covered` \| `left`), `kyleTold` (`1` \| `later`). See [Story Flags](../Story-Flags.md).

## Planned / ideas

*(Empty. Add unbuilt story for this thread here.)*

## Open questions

- None noted yet. See also [Story Open Questions](../Story-Open-Questions.md).

<!-- backlinks:start -->
## Linked from

- [Cast](../Cast/Cast.md)
- [Endings](../Endings.md)
- [Errand Catalogue](Errand-Catalogue.md)
- [Errands and the Notebook](../../How-to-Play/Errands-and-the-Notebook.md)
- [Games in the Game](../../How-to-Play/Games-in-the-Game.md)
- [Ghost Light](../Cast/Ghost-Light.md)
- [Interactions](../Interactions.md)
- [Kyle](../Cast/Kyle.md)
- [Plot Map](../Plot-Map.md)
- [Story](../Story.md)
- [Story Open Questions](../Story-Open-Questions.md)
- [Storylines](Storylines.md)
- [The Inbox](The-Inbox.md)
- [The Loop](../The-Loop.md)
- [Three Small Things](Three-Small-Things.md)
- [Timeline](../Timeline.md)
<!-- backlinks:end -->
