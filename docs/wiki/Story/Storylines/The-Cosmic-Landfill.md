[Home](../../Home.md) › [Story](../Story.md) › [Storylines](Storylines.md)

# The Cosmic Landfill

<<<<<<< HEAD
> **Partly built.** This storyline was designed and agreed with the owner on 7 December 2026. Built so far: the presentation at The Dead Mic and its two endings (the climax, built first so that it can be filmed), the Narrator after the show, and the thread that leads to it: the seed, THE THEORY in the notebook, the evidence, the four stages, the board in Dustin's office, what people say, and the office's part at stage 3 (the build-server email, HR's slide, the meeting's eighth item). Still to come: the stage's part (the marquee, page 95, cue 17, the ghost light's venue). The GitHub issues that build it are the source of truth; as each one merges, move its part of this page out of **Planned / ideas** and into the sections above it, and cite the source files.
=======
> **Partly built.** This storyline was designed and agreed with the owner on 7 December 2026. Built so far: the presentation at The Dead Mic and its two endings (the climax, built first so that it can be filmed), the Narrator after the show, the thread that leads to it (the seed, THE THEORY in the notebook, the evidence, the four stages, the board in Dustin's office, and what people say), and the stage's part: the marquee, page 95, cue 17, the ghost light's venue and its ending, and the small touches. Still to come: the office's part (the build-server email, HR's slide, the meeting item). The GitHub issues that build it are the source of truth; as each one merges, move its part of this page out of **Planned / ideas** and into the sections above it, and cite the source files.
>>>>>>> dc4e362 (feat(story): the theory on stage: cue 17, page 95, the marquee, the ghost light's answer)

**Summary (spoiler-free):** Dustin starts to notice that some things about the Plimpton Civic Playhouse do not add up. If the player lets him, he builds a theory. It is optional, it fits in one day, and it is his.

| | |
| --- | --- |
| Whose | [Dustin](../Cast/Dustin.md) |
| Also involves | [Kyle](../Cast/Kyle.md), [Lou](../Cast/Lou.md), [Ghost Light](../Cast/Ghost-Light.md), [Other Dustin](../Cast/Other-Dustin.md), [Marge](../Cast/Marge.md), HR, the dogs, a new character (the Narrator) |
| Spans | Morning (the seed) → evening (the presentation) → after the show |
| Notebook title | *THE THEORY* |
| Thank-you | No: it is outside the five who can notice, and does not count toward *Seen* |
<<<<<<< HEAD
| Sources | `src/game/evidence.js` (the thread: the seed, the evidence, the stages, the notebook page, following it, dropping it); `THEORY_THREAD` in `src/data/cast.js` (its words); `src/game/theory.js` (the scene, and the board: `dress()`, `home()`); `src/game/narrator.js` (after the show), `NARRATOR` in `src/data/cast.js`, the grey and the old television (`uGrey`, `uTv`) in `src/engine/gfx.js`, `afterBows()` in `src/main.js`, the poses `host` and `glance`; `THEORY` and the theory cards in `ENDING`, `src/data/cast.js`; `story.theory`, `src/game/story.js`; the poses `push`, `theory` and `horizon` in `poseHumanoid()`, `src/game/models.js`; the pull (`uPull`) in `src/engine/gfx.js`; the achievements in `ACH`, `src/game/rules.js`; Lou's reply in `renderReply()`, `src/game/dialogue.js`; the jukebox in `src/world/map.js`; at the office (stage 3, `evidence.office()`): the build server's email (`build` in `IMPORTANT`, `archived()`, and the forward in `OUTBOX` `od`, `src/data/missions.js`; its body and evidence in `office.triage()`, `src/game/office.js`), "Re: the universe" (`universe` in `OUTBOX`) and the meeting by email's eighth email (`meet` in `OUTBOX`), HR's slide (`HR.existential` in `src/data/cast.js`, `wanted.deck()` in `src/game/wanted.js`), the meeting's eighth item (`MEETING_UNIVERSE` in `src/data/cast.js`, `universeItem()` in `src/game/dialogue.js`), and the archive card in `ENDING` |
=======
| Sources | `src/game/evidence.js` (the thread: the seed, the evidence, the stages, the notebook page, following it, dropping it); `THEORY_THREAD` in `src/data/cast.js` (its words); `src/game/theory.js` (the scene, and the board: `dress()`, `home()`); `src/game/narrator.js` (after the show), `NARRATOR` in `src/data/cast.js`, the grey and the old television (`uGrey`, `uTv`) in `src/engine/gfx.js`, `afterBows()` in `src/main.js`, the poses `host` and `glance`; `THEORY` and the theory cards in `ENDING`, `src/data/cast.js`; `story.theory`, `src/game/story.js`; the poses `push`, `theory` and `horizon` in `poseHumanoid()`, `src/game/models.js`; the pull (`uPull`) in `src/engine/gfx.js`; the achievements in `ACH`, `src/game/rules.js`; Lou's reply in `renderReply()`, `src/game/dialogue.js`; the jukebox in `src/world/map.js`; the marquee's headliner, `src/game/rebill.js`; page 95, `readReport()` in `src/game/threads.js`; cue 17, the mannequins and the hint of grey, `src/game/show.js` (`SHOW.c17`, `REPORT.c17` in `src/data/cast.js`), and the wireframe (`fx.wire`) in `src/engine/gfx.js`; the ghost light's venue, `presentGhost()` in `src/game/theory.js` (`THEORY.ghost`); the room under the stage (`UNDER`, `WAKE_UNDER`) in `src/world/map.js` and the wake in `src/game/meltdown.js` |
>>>>>>> dc4e362 (feat(story): the theory on stage: cue 17, page 95, the marquee, the ghost light's answer)

## How it starts

<details>
<summary>Spoiler: how the presentation is reached</summary>

- **The seed.** On a first day Kyle has a morning line, once: *"Dustin! I asked the computer to write my cue sheet and it wrote me a poem about fog."* It comes after his line about the noise. Its first reply, **"True. That could have been written by AI."**, gets "Are WE AI? Dustin. Am I AI? Can I be the good one?" and opens a page in the notebook, **THE THEORY**, with one line: "Kyle's poem rhymed. Kyle cannot rhyme." On a later day the same reply is a third one on his line *"Have I asked you this already? It feels asked."* ([The Loop](../The-Loop.md)), and the page opens with "Kyle's question had been asked. Kyle had not asked it." (`THEORY_THREAD.seed`, the third pair of `THREADS.again.kyle`; a reply with a tag is offered only while `evidence.replyOk()` says so, `renderReply()` in `src/game/dialogue.js`.)
- **The second door.** The publisher's spelling on each load is kept (`theory.brand`). After a reload with a different one, the first rat collected opens the page: "That rat was spelled differently this morning. Differently wrong." (A rat cannot be looked at, only collected, so a player who has all seven has no second door.)
- **Never picked,** none of it exists: no page, no lines, no board, and nothing is written down.
- **Through Lou.** Once `save.story.theory.stage` is 4 or more, the theory has not been presented today and it has not been dropped, Lou's replies include **"Lou. I need to present something."** Dustin says it, and Kyle brings the board.
- **Through the ghost light.** The same, with the ghost light on its mark centre stage (and not in his hand): E on the light is **"I need to present something."** (`theory.ghostReady()`). If it is still waiting to be said good night to, both are offered. `G.hooks.theory.ghost()` starts it when the light is on its mark.
- **After the show.** On the night of an ending, the Narrator follows the bows by himself (see **Beats**). `G.hooks.theory.narrator(end)` starts him from anywhere, for the smoke run and for filming (`npm run film -- --scene=narrator --end=landfill`).
- **Through the hook.** `G.hooks.theory.present()` starts the scene from anywhere (not during a meltdown, the show or a minigame): for the smoke run, and for filming it (`npm run film`: [Filming Cutscenes](../../Mechanics/Filming-Cutscenes.md)). Nothing is locked; the player simply has not been told.

</details>

## Beats

<details>
<summary>Spoiler: the theory, piece by piece</summary>

Once the page is open, things the game already does are evidence (`src/game/evidence.js`). Each is written once, while it is open and not dropped: a line on the page, a toast, and a sheet on the board. Nothing points at any of it.

| Evidence | How it is found | Notebook line |
| --- | --- | --- |
| The doors | The third doorframe he hits after it opened | "Every door is one inch shorter than me. That is not physics. That is a decision." |
| Kyle and walls | Kyle turns up behind him through a wall (*Kyle Is Behind You*; it happens only when Kyle is stuck following him) | "Kyle went through a wall. Not round it. Through." |
| The subtitles | Waking from a meltdown | "I read the subtitles. I am not supposed to be able to read the subtitles." |
| The hills | On the roof, looking level at the horizon for two seconds | "The hills are painted. They are painted on a ring." |
| The mirror | Standing at the dressing-room mirror, facing it; or third person | "There is less of me from the back." |
| The script | An improvised line heard; or, with AI lines off, a written line heard a second time today | "Somebody is writing this live." / "Somebody wrote this once and is reusing it." |
| The dogs | A new reply to any dog, "Is any of this real?" Dog: "The mailman made everything. Then he left. He comes back every day to check." | "The small one says the mailman made everything. The small one has thought about this more than I have." |
| The taxi | Being hit by it, or seeing it turn at an end of Main Street | "The only car in town has been circling since nine. Nobody has ever got out." |
| The rat's spelling (bonus) | Collecting a rat after a reload with a different spelling | "The rats are spelled differently every time I look away." |
| The truck (bonus) | Near the truck at the loading dock, on day 2 or later | "It is the same truck. It has the same dent. The dent is in the same mood." |
<<<<<<< HEAD
| The build server (stage 3) | Its email coming up at his desk, whatever he then picks (see **the theory at the office**) | "The building has been deprecated. No action is possible." |

Nine can be found on a first day (one of them, the email, only once there are four); six are needed. The stages:
=======
| The marquee (stage 3) | Going into the theatre and back out: the headliner's name has changed | "She was {old} when I went in. She is {new} now. Nobody finds this interesting." (her two names) |
| Page 95 (stage 3) | Reading Marge's report to the end | "Marge's report has a page 95. There has never been a page 95." |

Ten can be found on a first day; six are needed. The stages:
>>>>>>> dc4e362 (feat(story): the theory on stage: cue 17, page 95, the marquee, the ghost light's answer)

| Stage | Opens at | Header on the page | What changes |
| --- | --- | --- | --- |
| 1 | the seed | "Something is off. Besides everything." | The board goes up in his office with one sheet. Two new sighs, now and then: "Hhhhhh. Rendered." / "Twenty more years till retirement. If this build lasts." |
| 2 | 2 pieces | "Load-in: reality." | Red string. A line in the to-do style on the page: "Verify reality. Owner: Dustin. Due: before places." (not one of the jobs; it counts toward nothing). People mention it, and the improviser is told. |
<<<<<<< HEAD
| 3 | 4 pieces | "It is worse than a simulation. It is a discarded one." | A sheet: *SOMEBODY SIGNED OFF ON THIS*, and more string. The theory reaches the office: the build server's email, HR's slide, and "Re: the universe" in Compose (see **the theory at the office**). |
| 4 | 6 pieces | "Ready to present." | *KYLE???* takes the middle of the board, every string runs to it, and Lou can be asked. |

**The board** is the presentation's, in Dustin's office from the moment the page opens: against the wall opposite the monitor, east of the door, facing into the room, solid. It shows only what he has (`theory.dress()`): the first sheet, *WHY DID KYLE'S POEM RHYME*, dead centre; a sheet for each piece (*6'4"*, *THROUGH. NOT ROUND.*, *ERR: PATIENCE == NULL*, *HILLS = PAINT*, *LESS OF ME FROM THE BACK*, *WHO IS WRITING THIS*, *THE MAILMAN???*, *TAXI: NOBODY GETS OUT*, the publisher's spellings crossed out, *SAME TRUCK*, and for the build server's email a printout, *DEPRECATED* and */archive/discarded/*); string from stage 2, everything to the middle and more of a mess at each stage; and at stage 4 *KYLE???* in the middle, the first sheet moved up out of its way. **E on it** has Dustin read out the newest line. The presentation takes it to The Dead Mic as it stands, and it stays there the rest of the day; the next morning it is back in the office. A board that never had a theory (the hook, the film) is the finished one, every sheet and string.
=======
| 3 | 4 pieces | "It is worse than a simulation. It is a discarded one." | A sheet: *SOMEBODY SIGNED OFF ON THIS*, and more string. The stage thins (below). |
| 4 | 6 pieces | "Ready to present." | *KYLE???* takes the middle of the board, every string runs to it, and Lou can be asked. |

**The stage thins** from stage 3, while it is open and not dropped (`evidence.thin()`):

- **The marquee.** The next time Dustin goes into the theatre and comes back out (`src/game/rebill.js`), the headliner's name on the marquee is a different one from the list (`LASTS`, `src/data/marquee.js`) for the rest of the day. She is whoever it says she is: her name over her head, her guards' "Ms." lines, the job on the list and the ending cards all say the new one, and nobody remarks on it. Once a day (`rebilled`); the next morning the bill is the one the game loaded with. The arrow, when THE THEORY is followed, points at the marquee.
- **Page 95.** Marge's report, read to the end (the first time, or again later), goes on after page 94 to a page 95: "See page 96." There is no page 96. It changes nothing about the report's own outcome or Marge's thank-you.
- **Somewhere new to wake.** A meltdown can wake him under the stage, in the dark, beside a monitor that reads NO SIGNAL: "Dustin wakes up under the stage. In the dark. A monitor beside him says NO SIGNAL." It is a small room under the stage-right wing, with a ladder up through a trap in the deck (a knee rail either side of it). And waking at the bar, "Lou says he was only gone a frame."
- **Kyle,** the first time he comes through a wall while it is open (`kyleWall`): "Did you see that? I didn't."
- **A loading tip,** for everybody: "TIP: If reality seems thin, that is the draw distance."

**The board** is the presentation's, in Dustin's office from the moment the page opens: against the wall opposite the monitor, east of the door, facing into the room, solid. It shows only what he has (`theory.dress()`): the first sheet, *WHY DID KYLE'S POEM RHYME*, dead centre; a sheet for each piece (*6'4"*, *THROUGH. NOT ROUND.*, *ERR: PATIENCE == NULL*, *HILLS = PAINT*, *LESS OF ME FROM THE BACK*, *WHO IS WRITING THIS*, *THE MAILMAN???*, *TAXI: NOBODY GETS OUT*, the publisher's spellings crossed out, *SAME TRUCK*, *WHICH LYZA*, *PAGE 95*); string from stage 2, everything to the middle and more of a mess at each stage; and at stage 4 *KYLE???* in the middle, the first sheet moved up out of its way. **E on it** has Dustin read out the newest line. The presentation takes it to The Dead Mic as it stands, and it stays there the rest of the day; the next morning it is back in the office. A board that never had a theory (the hook, the film) is the finished one, every sheet and string.
>>>>>>> dc4e362 (feat(story): the theory on stage: cue 17, page 95, the marquee, the ghost light's answer)

**The notebook.** THE THEORY is a page of its own on the notebook side of the map: the header, then every line. Picking it (E on the notebook page, or a tap on it) follows it: the top of the screen says how many pieces of six, with an arrow at the nearest piece that is somewhere (a doorframe, Kyle, the roof, the mirror, a dog, the taxi, the truck), and at stage 4 at Lou. Picking it again stops following it.

**Dropping it.** While it is open Lou has the reply **"Forget the theory."** ("Good. It was making the ice nervous."). It closes the thread for the day (`theory.dropped`): nothing is written, nobody mentions it, the dogs' reply and Lou's offer to present go, and the improviser is told nothing. It comes back when THE THEORY is picked in the notebook again, or the next morning.

**People,** at stage 2 or later, once a day each, ahead of what they would otherwise say: Kyle, "If we're a simulation, can I respawn? Asking for the fog machine."; Lou, "Everybody at this bar thinks the world's a simulation by the third one. You've had none."; Marge, "The universe has been minuted."; the headliner, "Darling, every casino is a simulation. That's the décor."; Other Dustin, "Someone said I'm the main character! I think it was a computer!". Kyle, in the office with the board up, once: "Am I the string?" HR, presenting in the office: "We'll come back to the wall."

**The improviser** (`BRIEF`), while it is open and not dropped: everybody, "Never say you are an AI or a computer program. Never confirm or deny Dustin's theory."; from stage 2, Kyle, "Dustin thinks the world is a simulation. You think this is the coolest thing that has ever happened and want to be the main character."; and everybody else but the headliner, "Dustin has been telling people the world might be a simulation. You think it is a phase."

</details>

<details>
<summary>Spoiler: the theory at the office (stage 3)</summary>

From stage 3, while the theory is open and not dropped today (`evidence.office()`), it reaches the office. With the thread never opened, below stage 3, or dropped, none of this appears.

**The build server's email.** An email that wants an answer (`build` in `IMPORTANT`), first in line of those, from `noreply@build-server`: *"Build {version} deprecated: scheduled for archive"*, where `{version}` is the build string on the pause screen. It is the one email that shows a body, under the subject, beside Reply, Ignore and Reply All: "This version is no longer supported. It has been moved to /archive/discarded/. No action is required. No action is possible." Its coming up is a piece of evidence, whatever he then picks: "The building has been deprecated. No action is possible.", and the printout on the board. It has a fuse of two notches a step, like most; nobody comes to find him about it, so it burns through its visit to the end.

| He | What happens |
| --- | --- |
| Replies | "Dustin replied to the build server. The build server does not read replies." It closes. |
| Replies all | As any reply all, and everyone knows: Kyle's next line is "Dustin! Are we deprecated? Is that good?" |
| Ignores it to the end of its fuse (any act) | Other Dustin answers it: "YES!! Love this. Archive away!" (`theory.archived`). If the day ends `landfill`, one more card (see **Branches and outcomes**). |
| Forwards it to Other Dustin (Compose, `Fwd:`) | The same, at once, on any forward of the day, and nothing comes back. |

**HR's slide.** HR's presentation has one more slide, *EXISTENTIAL CONCERNS: in the workplace*. HR: "Simulation or not, the dress code applies." The first presentation after stage 3 has it for certain, on a first visit too, as an extra slide before the slide that says there is a quiz (`theory.hrSlide` remembers it has been shown); after that it is one of the later-visit slides (`HR.more`), by chance. Its pop quiz is asked on it and nowhere else, in place of one of the visit's quizzes (on a first visit, the one the quiz slide would have had): "You suspect reality is a simulation. Do you:" 1) Tell the cast, 2) Tell the dogs, 3) Fill in form EX-1. The right answer is 3, and the pre-read's star marks it as it marks any other.

**The meeting.** Compose gains a send, once a day: **"Re: the universe", to Marge.** Sending it is worth what any send is. Her reply wants an answer and burns as any of hers does ("Re: Re: the universe (Logged. Please bring it to the production meeting as an agenda item.)"); left to its fuse, she goes to HR before the evening and Other Dustin answers it in the evening. Answered (at his desk, to everybody or to her face) before the production meeting (flag `universe`), the meeting has an eighth item, last: Marge: "Item eight. Dustin: the universe." Dustin: "The building is a discarded simulation falling into a black hole." Marge: "Thank you. Parking." It is the one item of the meeting that costs him no patience, and it gives 10 back. A meeting had by email gets it as an eighth email, which gives the 10 back as it is read, and its card says eight.

</details>

<details>
<summary>Spoiler: the presentation, shot by shot</summary>

The scene holds the player's controls and places the camera, in the manner of the show; its lines run on game time, so pausing pauses it. Everybody but Lou is cleared out of the bar for its length. Every line is written (`THEORY`); none is improvised.

1. **The board comes in.** A fade, and [Kyle](../Cast/Kyle.md) wheels the theory board (a 3.4 m by 2.4 m flat on casters) in through the bar's door, seen from inside, while Dustin waits on his mark. It scrapes the frame. Lou: "You brought a wall." Kyle goes and stands in the corner by the window, under the sign that says NO KYLE, and watches from there until it is over. He has no lines. (The design had Dustin wheel it in; the owner changed it after it was built.)
2. **Panel one, the theory.** A fixed camera over Lou's shoulder, Lou's back in the near right of the frame. Dustin stands in front of the board against the west wall, one arm flung wide at the string, the other pointing low, a Sharpie in his mouth (pose `theory`). He begins the quote, one sentence to a subtitle; the long sentence is split at its natural breaks, with no words changed.
3. **Panel two, the event horizon.** On "It is beyond our programming." the camera cuts close: both hands on his head, Sharpie still in his mouth (pose `horizon`). Held through "the cosmic landfill."
4. **The room.** From the second sentence on, the picture is pulled toward a point behind the jukebox in the corner: a slow swirl and pinch, with the colours coming a little apart, that grows with each sentence.
5. **Patience.** Each subtitle costs Dustin patience, the way a stupid line he hears does, tuned so that the meter is at about 95 at "the cosmic landfill" whatever it was when he started. It never goes past 97 in the scene, so it cannot set off a meltdown.
6. **The choice.** Two replies, with no timer (keys 1 and 2 work, or a click): **"OOOOORRRRRR..."** or **"...That's it. That's the theory."**

The board comes as far as the theory has got (see above); at stage 4 that is nearly all of it. The finished board, which the hook and the film get: pinned sheets, each painted on a 64-pixel canvas, reading *WHY DID KYLE'S POEM RHYME*, *KYLE???* (in the middle, where every string runs), *6'4"*, *PAGE 95*, *SAME TRUCK*, *ERR: PATIENCE == NULL*, *HILLS = PAINT*, three spellings of the publisher crossed out, *DEPRECATED*, */archive/discarded/* and *SOMEBODY SIGNED OFF ON THIS*, and the thread's own, with red string between the pins. After the scene it stays in the bar, solid, until the day starts again.

</details>

<details>
<summary>Spoiler: the other venue, the ghost light</summary>

With the ghost light on its mark and stage 4 reached, "I need to present something." on the empty stage (`theory.presentGhost()`). No board, no Lou, no camera tricks: the plain first-person view, turning to the lamp, with the stage cleared of anybody who wanders on. The quote, verbatim, one sentence to a subtitle, at the same cost in patience as at the bar (about 95 at "the cosmic landfill", never past 97), up to "the cosmic landfill." There is no choice. The light answers, very low and slow (`THEORY.ghost.answer`):

> A world built by people. Lit for two hours. Struck at nine.
> You have just described a set.
> Somebody built it. Somebody lit it. At nine they strike it.
> It was still worth doing.

The meter empties over its last line, and `theory.end` is `struck`. It is not one of the ghost light's three small things and does not change its thank-you.

</details>

<details>
<summary>Spoiler: after the show, the Narrator</summary>

**Cue 17.** On a night the theory was presented that day (`theory.end`, at either venue), a show that is run has one more cue, after the sixteenth (`SHOW.c17`). The sixteenth gives the blackout and holds it, even when the Narrator is due. In the dark, with only the cue light showing, Marge: "Standby cue seventeen." ... "Cue seventeen. Go." The cue light goes green. On GO the stage is drawn in wireframe for one second, out of the black: pale green lines on the dark, with the HUD and subtitles still up (`fx.wire`). Marge: "That one was not in the book. Good GO, though.", then her usual "And that is the show." It cannot be failed: a press before her "go" does nothing, and if nobody presses it runs itself. Its toast is "Cue 17." / "Not a cue. Ran clean." (or, when it ran itself, "Not a cue. Ran late. It is in the report."), and on a night with Marge's report the report gains "Cue 17: not a cue. Ran clean." (or the late one) after the sixteen. It is not one of the sixteen: it stays out of the count in the ending card and the report, out of the score, and out of *Go.*, for and against.

What the picture comes back to depends on the night. With the Narrator due, the stage comes back lit, on the bows, and wrong in three ways: a little of the colour has gone (`uGrey` to 0.22 over a second and a half, then held); the four on stage are mannequins (the costume shop mannequin's model, upright on the actors' marks); and the Narrator is already standing upstage among them, his back to the house, where the red drop hides him from the desk. With the Narrator not due (an ending repeated), it is black again after the wireframe second, and the curtain call and Marge's report follow as on any night. With the show skipped there is no cue 17.

On the night the theory reached an ending, if that ending has not had him before (`theory.narrated`), he follows the show, in place of Marge's show report; the ending cards still follow him. If the show was skipped ("Straight to the bows."), he follows the bows. Its clock is the scene's own, like the presentation's; a press skips it after its first two seconds, as it does the report. After cue 17 the scene opens with the bows cue 17 left: the hint of grey holds while Marge finishes on headset, the colour goes the rest of the way over the same eight seconds, the frame still closes in from nothing, and instead of walking on from the wing (step 6) he turns round where he stands and walks down between the mannequins to the same place. The mannequins stay mannequins to the end of the scene, and are the actors again after it.

1. **The bows.** The last cue runs as usual and the cast bows into the light, but the blackout does not come: the three pools stay amber. The house stays in its seats through the whole scene, and the actors hold their bow. Nothing in the scene simply appears or vanishes: scenery moves the way a theatre moves it.
2. **The colour goes,** from about a second in, over eight seconds, from the edges of the frame in, one family of hues at a time: blues and greens, then reds, and last the bright warm amber of the stage light, which holds a beat alone. It is done on the post-process shader (`uGrey`), before the 5-bit dither, so the grey is banded and grainy like everything else.
3. **The frame becomes an old television** over the same seconds (`uTv`), closing in smoothly from nothing: the picture closes in to a 4:3 box, cropped, never squashed, with corners rounded to about a sixth of its height, edges that bow outward like a tube face, a thin grey bezel, darker corners and a faint glare. On a screen narrower than 4:3 it keeps the width and gets only the corners, bezel and glare. The HUD goes; the subtitles stay, inside the box.
4. **The camera leaves Dustin,** at about two seconds. It lifts out of his eyes at the desk, pulls back and turns to a fixed place in the house, and he is in the shot: at the desk, headset on, facing the stage. While it goes, the show's red drop flies out.
5. **The studio camera is pushed in.** A period studio camera on a tripod, its operator behind it on headset and its red tally light lit, starts behind the viewer, out of the shot, and is pushed down the centre aisle past us to its place at the front of the house.
6. **The Narrator enters** during the camera's move, from behind the stage-right curtain, walks downstage of the actors into their light, and turns to camera: a dark narrow suit, a thin tie, a cigarette with a wisp of smoke (pose `host`).
7. **His drop flies in** where the red one hung, and shows the studio camera's feed. The feed is real video feedback: every frame the scene is drawn once more from that camera (rolled 9 degrees) into a 384 by 240 picture, with the drop showing the previous one, then put through a tube (grey, a little fainter each time round, a jitter on each scanline, every other line darker, bright things trailing, a little noise). The result is a spiral tunnel of the Narrator inside the Narrator.
8. **The monologue,** to camera, one line to a subtitle (`NARRATOR.lines`), from about ten seconds in, once the picture has finished changing. On a first day the second line is "A man who lived one opening night, and noticed." After *Struck at Nine*, one line, "Every set is a world somebody built and somebody strikes. This one was well lit." (`NARRATOR.struck`), stands in place of the fifth and sixth. Nobody else is heard while he talks. The wide shot from the house holds for the first three lines. From the fourth (`NARRATOR.push`) the camera pushes slowly in toward Dustin at the desk, and the Narrator strolls over toward him as he talks, his head to the camera, clear of the bowing cast, to just downstage of the desk. The camera passes his shoulder and loses him before the last line.
9. **The glance.** After the fifth line, "Our Dustin believes he is in a simulation. He may be right." (`NARRATOR.glance`), he stops and looks back at the drop. The feed is a frame late at each level, so each copy of him in the tunnel looks back after the one in front of it. Then he walks on: "Or he may simply be a man who has been awake since load-in."
10. **Dustin looks.** Dustin does not move at all until the last line ("Either way, strike is at nine.", or the landfill's). During it he turns his head and looks into the lens. The shot ends close on his face, from the house side of it, lit by a light that comes up with the push.
11. **Black,** as a cut. Then the ending cards, and after them the next morning (no report tonight).

The studio camera stands on the house floor just in front of the first row, slightly right of centre, lens at an operator's eye: large in the lower right of the wide shot, with the drop filling most of its view, so the tunnel reads as a spiral. Where exactly is to tune by eye.

</details>

## Branches and outcomes

<details>
<summary>Spoiler: the three endings</summary>

| Reply | What happens | `theory.end` | Ending cards (priority 4) | Hidden achievement |
| --- | --- | --- | --- | --- |
| "OOOOORRRRRR..." | The camera swings round to third person and Dustin turns to face it: "OOOOORRRRRR, you are a bit of a lying liar that over commits to the bit." The pull snaps back in a quarter of a second and the meter empties. Lou: "I'll get you the usual." He does (and it counts as *The Usual*). | `bit` | "Dustin presented the theory at The Dead Mic. Then he turned and looked straight at you." / "'OOOOORRRRRR, you are a bit of a lying liar that over commits to the bit.'" / "Lou poured the usual. The universe held. Strike is at 9 AM." | *Over Commits To The Bit* |
<<<<<<< HEAD
| "...That's it. That's the theory." | He stops. Lou: "Huh." A little of the pull stays on the picture for the rest of the day. | `landfill` | "Dustin explained the universe to Lou. Lou said 'Huh.'" / "The building is falling into a black hole at the speed of a production meeting. The show opened anyway." / and, if Other Dustin said YES to the build server today (`theory.archived`), "The universe was archived at 11:14 PM. Other Dustin approved it. He got flowers." | *Event Horizon* |
=======
| "...That's it. That's the theory." | He stops. Lou: "Huh." A little of the pull stays on the picture for the rest of the day. | `landfill` | "Dustin explained the universe to Lou. Lou said 'Huh.'" / "The building is falling into a black hole at the speed of a production meeting. The show opened anyway." | *Event Horizon* |
| (to the ghost light: no choice) | The light answers; the meter empties. | `struck` | "The ghost light heard the whole theory. Then it said: 'Somebody built it, somebody lit it, and at nine they strike it. That is a set. It was still worth doing.'" | *The Set Remembers* |
>>>>>>> dc4e362 (feat(story): the theory on stage: cue 17, page 95, the marquee, the ghost light's answer)

The cards are written ahead of every other competing card, so they are always among the four shown. See [Endings](../Endings.md).

**Afterwards** the theory keeps it (`theory.ended`): THE THEORY keeps its evidence and gains a last line, "Conclusion: the bit.", "Conclusion: landfill." or "Conclusion: it is a theatre.", and the board one sheet, *THE BIT*, *LANDFILL* or *A SET*. The next morning the ghost light's first line, ahead of everything but the *Seen* one, remembers it (`story.last.theory`): after the bit, "You looked at someone who was not there. I do that too."; after landfill, "You told Lou the world was ending. Then it was morning."; after the ghost light's own, "You asked me what this was. I told you. Then it was morning." The evidence and the stage carry over, so on a later day Lou or the ghost light can be asked again, for another ending. All three can be collected on separate days.

After the show, the Narrator's last line follows the ending: after *The Bit*, "Either way, strike is at nine."; after *Cosmic Landfill*, "And the archive runs at midnight. Either way, strike is at nine."; after *Struck at Nine*, "Strike is at nine." (with no "either way": the line before it no longer offers two).

</details>

## Effects on other storylines

<details>
<summary>Spoiler: effects</summary>

- **Kyle** has the seed, on day 1 and on a later day; going through a wall is evidence; in the office with the board up he asks if he is the string.
<<<<<<< HEAD
- **Lou** offers the presentation as a reply at stage 4, pours the usual after the bit, and while it is open will help Dustin forget it for the day.
- **The office,** from stage 3: the build server's email (Kyle mentions a reply all; Other Dustin approves the archive), HR's slide and its quiz, and "Re: the universe" to Marge, whose answer gives the production meeting an eighth item ([The Production Meeting](The-Production-Meeting.md)).
=======
- **Lou** offers the presentation as a reply at stage 4, pours the usual after the bit, and while it is open will help Dustin forget it for the day. From stage 3, waking at the bar, he says Dustin was only gone a frame.
- **The ghost light** hears the theory out on its mark at stage 4, and answers it (*Struck at Nine*); its three small things and thank-you are unchanged.
- **The headliner** is somebody else from stage 3, once he has been in and out of the theatre, until the morning.
>>>>>>> dc4e362 (feat(story): the theory on stage: cue 17, page 95, the marquee, the ghost light's answer)
- **Everybody,** from stage 2: a line each, once a day, and the improviser's brief. **The dogs:** a reply of their own. **HR** mentions the wall. **The ghost light,** the morning after an ending, remembers it.
- **Meltdowns, doorframes, the mirror, third person, the taxi, the rats, the roof, the truck, the marquee, Marge's report:** each is evidence while it is open. From stage 3 a meltdown can wake him under the stage.
- **Endings:** the theory's cards outrank every other competing card on the day it is presented.
- **Marge:** her report has a page 95 from stage 3. On a night the theory was presented she calls cue 17, and her show report has its line. On the night of a new ending, the Narrator takes the place of her show report. The next day, ahead of anything else she says: "Someone else was on my stage after the bows. He smoked. It is in the report."

Summarised in [Interactions](../Interactions.md).

</details>

## Flags

<details>
<summary>Spoiler: flags</summary>

| Where | Values | Meaning |
| --- | --- | --- |
| `save.story.theory.open` | 1 | THE THEORY has been opened. Carries over. Never set, none of the thread exists. |
| `save.story.theory.first` | a line | The page's first line: how it was opened. |
| `save.story.theory.stage` | 0 to 4 | How far the theory has got: 1 at the seed, then 2, 3 and 4 at 2, 4 and 6 pieces. Never goes back. Carries over from day to day. At 4 Lou can be asked. |
| `save.story.theory.evidence` | a list | The pieces found, in order (`doors`, `kyle`, `subtitles`, `hills`, `mirror`, `script`, `dogs`, `taxi`, `rat`, `truck`, `marquee`, `page95`). Carries over. |
| `save.story.theory.marquee` | [her name before, after] | The headliner's two names, for the marquee's line. |
| `save.story.theory.script` | `live` \| `reused` | Which of the script's two lines he wrote. |
| `save.story.theory.doors` | a number | Doorframes hit since it opened; the third is evidence. |
| `save.story.theory.brand` | a spelling | The publisher's name on the last load: a rat after a load with a different one is the second door, or evidence. |
| `save.story.theory.dropped` | 1 | "Forget the theory." today. Cleared by picking the page, or a new day. |
<<<<<<< HEAD
| `save.story.theory.ended` | a list of `bit`, `landfill` | Every ending the presentation has had: the conclusion line (the last) and the board's sheets. Carries over. |
| `save.story.theory.end` | `bit` \| `landfill` | How the presentation ended today. Cleared by a new day. |
| `save.story.theory.archived` | 1 | Other Dustin said YES to the build server's email today (its fuse ran out, or it was forwarded to him). Cleared by a new day. |
| `save.story.theory.hrSlide` | 1 | HR's slide has been in a presentation: from then on it comes by chance. Carries over. |
| flag `universe` | `answered` | Marge's reply to "Re: the universe" has been answered today: the meeting's eighth item. |
| `save.story.theory.narrated` | a list of `bit`, `landfill` | The endings the Narrator has followed. Each gets him once. Carries over. |
=======
| `save.story.theory.ended` | a list of `bit`, `landfill`, `struck` | Every ending the presentation has had: the conclusion line (the last) and the board's sheets. Carries over. |
| `save.story.theory.end` | `bit` \| `landfill` \| `struck` | How the presentation ended today (at either venue): the night has cue 17. Cleared by a new day. |
| `save.story.theory.narrated` | a list of `bit`, `landfill`, `struck` | The endings the Narrator has followed. Each gets him once. Carries over. |
>>>>>>> dc4e362 (feat(story): the theory on stage: cue 17, page 95, the marquee, the ghost light's answer)
| `save.story.theory.stranger` | a number of endings | Set when he has been on (to how many days had ended then); Marge's line clears it on a later day. |
| `rebilled` (today's flag) | a surname | The marquee's headliner has changed today. Once a day. |
| `kyleWall` (today's flag) | `due`, `said` | Kyle has come through a wall while it is open; his line is due, then said. |

Also in [Story Flags](../Story-Flags.md).

</details>

## Planned / ideas

Everything below is the agreed design. It is all spoilers.

<details>
<summary>Spoiler: what it is, and what was decided</summary>

Dustin builds a theory, over one day (or several, if the player takes longer), that the Playhouse is a discarded simulation falling into a black hole. Every piece of evidence is something the game already does. It ends when he presents the theory to Lou, in the words of a real message from the real Dustin, used verbatim with his permission:

> True, THAT could have been written by AI. We could all be AI. This could all be a simulation in a world bending over the event horizon in a black hole and all of our crazy happening and crazy world events are just symptoms of the simulation being broken down as space time is stretched to the breaking point by forces beyond our comprehension. Because our creators didn't give us the context for it. It is beyond our programming. Our simulation is just a discarded version falling into the cosmic landfill.
>
> OOOOORRRRRR, you are a bit of a lying liar that over commits to the bit.

Decisions, settled by the owner:

| | |
| --- | --- |
| **The quote** | Verbatim, as Dustin's own lines at the climax. No credit line. |
| **"You"** | The player. Dustin turns to the camera for the last line. |
| **One day** | The whole arc can be played in a single day, from a seed offered on day 1. Evidence that needs a reload or a repeated day is a bonus. Progress carries over for players who take longer. |
| ***Seen*** | Finishing the theory does not count toward it. |
| **Optional** | It opens only when the player picks one reply. Never picked, it never exists. Its beats get no arrow at the top of the screen unless the player follows THE THEORY from the notebook. |
| **The Narrator and the meme shots** | Recognisable types with original lines. No real person's name or likeness, no existing show's name or music, no text from the meme. |
| **After the show** | A fade to grey and an old-TV frame, the Narrator on stage, Dustin in shot behind him, a studio camera's feedback on the drop, then black. |

</details>

<details>
<summary>Spoiler: the seed</summary>

*(Built: see **How it starts**. The rat cannot be examined, only collected, so the second door is a rat collected after a reload.)*

- **Day 1:** a new Kyle morning line, *"Dustin! I asked the computer to write my cue sheet and it wrote me a poem about fog."*, has the reply **"True. That could have been written by AI."** Kyle: "Are WE AI? Dustin. Am I AI? Can I be the good one?"
- **Day 2 on:** the same reply is also offered on Kyle's line *"Have I asked you this already? It feels asked."* (see [The Loop](../The-Loop.md)).
- **Either way:** the notebook gets a page, **THE THEORY**, with one line: *"Kyle's poem rhymed. Kyle cannot rhyme."* (on a repeated day: *"Kyle's question had been asked. Kyle had not asked it."*).
- **Second door:** after a page reload, examining a publisher rat whose spelling differs from the last load opens the same page: "That rat was spelled differently this morning. Differently wrong."
- **Dropping it:** "Forget the theory." to Lou closes it for the day ("Good. It was making the ice nervous."). It comes back only if the player reopens the notebook page.

</details>

<details>
<summary>Spoiler: the four stages and the evidence</summary>

<<<<<<< HEAD
*(Built: see **Beats**, "the theory, piece by piece" and "the theory at the office", all but stage 3's glitches and two of its pieces of evidence: the marquee (9) and page 95 (11).)*
=======
*(Built: see **Beats**, "the theory, piece by piece", all but stage 3's email and slide and the build-server email (10). The marquee (9), page 95 (11) and the glitches are built.)*
>>>>>>> dc4e362 (feat(story): the theory on stage: cue 17, page 95, the marquee, the ghost light's answer)

| Stage | Opens at | Paced for | Notebook header | What changes |
| --- | --- | --- | --- | --- |
| 1. Noticing | The seed | Morning | "Something is off. Besides everything." | A few new sighs; the theory board goes up with one sheet |
| 2. Investigating | 2 pieces of evidence | Morning into afternoon | "Load-in: reality." | The town comments (the AI brief); a to-do line: *Verify reality. Owner: Dustin. Due: before places.* |
| 3. Escalating | 4 pieces | Afternoon | "It is worse than a simulation. It is a discarded one." | The build-server email; HR's new slide; same-day glitches |
| 4. The Theory | 6 pieces | Evening, before places | "Ready to present." | The presentation can be started |

"Paced for" is a target for tuning. Nothing is locked to an act.

| # | Evidence | How it is found | One day? | Notebook line |
| --- | --- | --- | --- | --- |
| 1 | The doors | Hit your head on 3 doorframes after the seed | Yes | "Every door is one inch shorter than me. That is not physics. That is a decision." |
| 2 | Kyle and walls | Kyle turns up behind Dustin through a wall | Yes | "Kyle went through a wall. Not round it. Through." |
| 3 | The subtitles | Wake up from a meltdown | Yes | "I read the subtitles. I am not supposed to be able to read the subtitles." |
| 4 | The hills | Look at the far hills from the roof | Yes | "The hills are painted. They are painted on a ring." |
| 5 | The mirror | Use the dressing-room mirror, or third person | Yes | "There is less of me from the back." |
| 6 | The script | AI lines on: an improvised line. Off: hear the same written line twice | Yes | "Somebody is writing this live." / "Somebody wrote this once and is reusing it." |
| 7 | The dogs | Ask a dog about it | Yes | "The small one says the mailman made everything. The small one has thought about this more than I have." |
| 8 | The taxi | Get hit by it, or watch it drive off the end of Main Street and come back | Yes | "The only car in town has been circling since nine. Nobody has ever got out." |
| 9 | The marquee (stage 3) | Go into the theatre and come back out: the headliner's name has changed | Yes | "She was Lyza Minestrone when I went in. She is Lyza Tagliatelli now. Nobody finds this interesting." |
| 10 | The build-server email (stage 3) | Read it | Yes | "The building has been deprecated. No action is possible." |
| 11 | Page 95 (stage 3) | Read Marge's report to the end | Yes | "Marge's report has a page 95. There has never been a page 95." |
| 12 | The rat's spelling | Examine a publisher rat after a reload | Bonus | "The rats are spelled differently every time I look away." |
| 13 | The truck | Walk to the loading dock on a repeated day | Bonus | "It is the same truck. It has the same dent. The dent is in the same mood." |

Eleven can be found in one day and six are needed, so no single beat is required and a player with AI lines off can finish it.

</details>

<details>
<summary>Spoiler: the theory board</summary>

*(Built: see **Beats**, all but the sheets for the marquee and page 95, and the dog asleep under it.)*

A scenic flat on casters in Dustin's office, opposite the email monitor.

- **Seed:** one sheet, pinned dead centre: *"WHY DID KYLE'S POEM RHYME"*.
- **Each piece of evidence** adds a sheet, painted on a 64-pixel canvas like every other texture: a rat poster with three spellings crossed out, a marquee photo, a tape measure reading 6'4", a printout of the build-server email, page 95.
- **From stage 2,** red string runs between the sheets, more at each stage. By stage 4 it is a mess of string with one sheet in the middle reading *"KYLE???"*.
- **Using it** has Dustin read out the newest line. Kyle, in the office, stands in front of it: "Am I the string?"
- **HR,** presenting in the office: "We'll come back to the wall." With the pack in the office, a dog sleeps under it.
- **After an ending** it stays up, with one sheet added for the conclusion (*"THE BIT"*, or *"LANDFILL"*).

</details>

<details>
<summary>Spoiler: what carries it (email, HR, the meeting, the show, people, the improviser)</summary>

<<<<<<< HEAD
*(Built: the people's lines but the ghost light's, the dogs' reply, the improviser, the new sighs, and the email, HR's slide and the meeting: see **Beats**, "the theory at the office". Still to come: the show, Marge's page 95, the loading tip and the NO SIGNAL wake place.)*
=======
*(Built: the people's lines, the dogs' reply, the improviser, the new sighs, the show (cue 17), Marge's page 95, the loading tip and the NO SIGNAL wake place: see **Beats**. The ghost light's line is its answer at its own venue. Still to come: the email, HR's slide, the meeting.)*

**Email**

- **The build-server email (stage 3):** from `noreply@build-server`, subject *"Build {version} deprecated: scheduled for archive"*, with the real build string from the pause screen. "This version is no longer supported. It has been moved to /archive/discarded/. No action is required. No action is possible."
- **Other Dustin replies YES:** left to its fuse, he answers it: "YES!! Love this. Archive away!"
- **Compose (stage 3 on):** *"Re: the universe"*, to Marge. She replies: "Logged. Please bring it to the production meeting as an agenda item."

**HR:** a new slide from stage 3, *"Existential Concerns in the Workplace."* Its quiz: "You suspect reality is a simulation. Do you: 1) tell the cast, 2) tell the dogs, 3) fill in form EX-1." The right answer is 3. "Simulation or not, the dress code applies."

**The production meeting:** if Marge's reply was answered, the meeting gains an item and Dustin gets a line at the table: "Item eight. Dustin: the universe." One sentence, then Marge: "Thank you. Parking." It costs him no patience.
>>>>>>> dc4e362 (feat(story): the theory on stage: cue 17, page 95, the marquee, the ghost light's answer)

**The show:** on the night of the presentation, Marge calls a seventeenth cue that does not exist. Press GO and the stage renders in wireframe for one second. "That one was not in the book. Good GO, though." The show report: "Cue 17: not a cue. Ran clean."

**Marge's report:** from stage 3, page 94 is followed by a page 95, blank except for "See page 96." There is no page 96.

| Who | Part | Sample line |
| --- | --- | --- |
| Kyle | Enthusiast who ruins it | "If we're a simulation, can I respawn? Asking for the fog machine." |
| Lou | The only one who hears it all | "Everybody at this bar thinks the world's a simulation by the third one. You've had none." |
| Ghost light | The rival explanation: it is a theatre | "A world built by people, lit for two hours, struck at nine. You have just described a set." |
| Other Dustin | Approves the archive | "Someone said I'm the main character! I think it was a computer!" |
| Marge | Logs it | "The universe has been minuted." |
| The headliner | Unbothered | "Darling, every casino is a simulation. That's the décor." |
| The dogs | Their own theology | "The mailman made everything. Then he left. He comes back every day to check." |

**The improviser** (new `BRIEF` entries):

- stage 2 on, `others`: "Dustin has been telling people the world might be a simulation. You think it is a phase."
- stage 2 on, `kyle`: "Dustin thinks the world is a simulation. You think this is the coolest thing that has ever happened and want to be the main character."
- every stage, everybody: "Never say you are an AI or a computer program. Never confirm or deny the theory."

**Small touches:** a loading tip ("TIP: If reality seems thin, that is the draw distance."); from stage 3 a new place to wake after a meltdown, under the stage, by a monitor reading `NO SIGNAL` ("Lou says he was only gone a frame."); new sighs ("Hhhhhh. Rendered." "Twenty more years till retirement. If this build lasts.").

</details>

<details>
<summary>Spoiler: the presentation (the climax)</summary>

At stage 4, in any act: "Lou. I need to present something." at The Dead Mic.

1. **The board comes too.** Dustin wheels the theory board in through the door. It scrapes the frame; he ducks; the board does not. Lou: "You brought a wall."
2. **Panel one, the theory.** A fixed camera over Lou's shoulder: Lou's back in the near right of the frame, Dustin in front of the board, one arm flung wide at the string, the other pointing low, a Sharpie in his mouth. The quote begins, verbatim, one sentence to a subtitle. Each sentence costs Dustin patience, like any stupid line he hears.
3. **Panel two, the event horizon.** On "beyond our programming" the camera cuts close: both hands on his head, Sharpie still in his mouth. All through, the bar is pulled toward a point behind the jukebox (the meltdown's effects, slowed down and aimed). By "the cosmic landfill" the meter is nearly full.
4. **The choice.** Two replies:
    - **"OOOOORRRRRR..."** finishes the quote. The camera swings to third person, Dustin turns to face it: *"OOOOORRRRRR, you are a bit of a lying liar that over commits to the bit."* The room snaps back. The meter empties. Lou: "I'll get you the usual."
    - **"...That's it. That's the theory."** He stops. The room stays slightly stretched for the rest of the day. Lou: "Huh."

    *(Steps 1 to 4 are built: see **Beats** and **Branches and outcomes** above. Still to come: the stage that opens it.)*
5. **Another venue.** With the ghost light on its mark, he can present to it on the empty stage. It hears him out and gives its own answer. *(Built: see **Beats**, "the other venue".)*

</details>

<details>
<summary>Spoiler: the endings</summary>

Each adds high-priority ending cards and a hidden achievement, on top of the day's ordinary ending. See [Endings](../Endings.md).

<<<<<<< HEAD
*(The Bit, Cosmic Landfill and its approved variant are built: see **Branches and outcomes** above. Still to come: Struck at Nine, and everything after the loop goes on.)*
=======
*(The Bit, Cosmic Landfill and Struck at Nine are built: see **Branches and outcomes** above. Still to come: the approved variant.)*
>>>>>>> dc4e362 (feat(story): the theory on stage: cue 17, page 95, the marquee, the ghost light's answer)

| Ending | How | Cards (shortened) | Achievement |
| --- | --- | --- | --- |
| **The Bit** | Finish the quote | "Dustin presented the theory at The Dead Mic. Then he turned and looked straight at you." / the last line, verbatim / "Lou poured the usual. The universe held. Strike is at 9 AM." | *Over Commits To The Bit* |
| **Cosmic Landfill** | Stop before the last line | "Dustin explained the universe to Lou. Lou said 'Huh.'" / "The building is falling into a black hole at the speed of a production meeting. The show opened anyway." | *Event Horizon* |
| **Cosmic Landfill, approved** | As above, and Other Dustin said YES to the archive | adds "The universe was archived at 11:14 PM. Other Dustin approved it. He got flowers." | (the same) |
| **Struck at Nine** | Present to the ghost light | "The ghost light heard the whole theory. Then it said: 'Somebody built it, somebody lit it, and at nine they strike it. That is a set. It was still worth doing.'" | *The Set Remembers* |

Afterwards the loop goes on. THE THEORY keeps its evidence and gains a last line ("Conclusion: the bit."). The ghost light's first line the next day reflects it: after *The Bit*, "You looked at someone who was not there. I do that too." All three can be collected on separate days. *(Built for The Bit and Cosmic Landfill: see **Branches and outcomes**.)*

</details>

<details>
<summary>Spoiler: after the show (the Narrator)</summary>

*(Built: see **Beats**, "after the show, the Narrator", with the last paragraph after *Struck at Nine* and the opening after cue 17.)*

</details>

<details>
<summary>Spoiler: tone rules</summary>

1. **Dustin stays Dustin.** Dry, tired, precise. He is not frightened; he is annoyed that reality was built to the wrong spec. "Somebody signed off on this."
2. **The town does not care.** Kyle is thrilled, Marge minutes it, HR has a form, the headliner thinks it is décor.
3. **Municipal, not cosmic.** Archives, deprecation notices, trash pickup. "We're not in the landfill. We're in recycling. Kyle put us in the wrong bin."
4. **The release valve is always there.** The last line is a choice at the climax, never hidden behind extra work. The theory costs patience; the bit gives it all back.
5. **No real fake errors.** Glitches stay plainly inside the game and never imitate a browser crash or a real error dialog: a fake crash would send players to the FEEDBACK form, which files real issues.
6. **Nobody dies, nothing ends.** No countdown that deletes anything, no save wipe as a joke. Strike is at 9 AM.
7. **The improviser never settles it.**

</details>

## Open questions

- Where the studio camera stands: built at the front of the house, near enough to be large in the shot (see **Beats**). The owner may move it.

</content>

<!-- backlinks:start -->
## Linked from

- [Achievements](../../How-to-Play/Achievements.md)
- [Email System](../../Mechanics/Email-System.md)
- [Endings](../Endings.md)
<<<<<<< HEAD
- [HR File System](../../Mechanics/HR-File-System.md)
=======
- [Ghost Light](../Cast/Ghost-Light.md)
>>>>>>> dc4e362 (feat(story): the theory on stage: cue 17, page 95, the marquee, the ghost light's answer)
- [Interactions](../Interactions.md)
- [Plot Map](../Plot-Map.md)
- [Story Flags](../Story-Flags.md)
- [Storylines](Storylines.md)
- [The Inbox](The-Inbox.md)
- [The Production Meeting](The-Production-Meeting.md)
<!-- backlinks:end -->
