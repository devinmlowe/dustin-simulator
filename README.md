# Dustin Simulator

*a Bonchmate production. Or Blenchmant. Possibly Bonk Monk.*

<img src="assets/logo.svg" alt="The publisher's mark: an angular rat in a maid's cap, over one of its many spellings" width="130" align="right">

A first-person sandbox in the spirit of the goat one. You are **Dustin**: tall, red-haired,
technical director of the Plimpton Civic Playhouse, and surrounded by people who have
questions. When you hear something stupid, the edges of the screen blur and everything
turns a little red. When you hear enough of it, reality breaks.

It runs entirely in a web browser, as **one HTML file**, on desktop and on phones.
Glitches and slop are features, not bugs.

**Play:** https://devinmlowe.github.io/dustin-simulator/ (live once `main` has been deployed)

| | |
| --- | --- |
| ![Main Street in the morning](docs/screens/street.png) | ![Kyle has a question, and Dustin has answers](docs/screens/people.png) |
| ![The stage on load-in day](docs/screens/stage.png) | ![Hearing something stupid](docs/screens/rage.png) |
| ![The casino argument](docs/screens/diva.png) | ![LOAD-IN! arcade cabinet](docs/screens/arcade.png) |
| ![Meltdown](docs/screens/meltdown.png) | ![Phone controls](docs/screens/phone.png) |
| ![Raulk against the house](docs/screens/raulk.png) | ![A dog with something to say](docs/screens/dog.png) |
| ![The fold-out map and to-do list](docs/screens/map.png) | ![The cop shoves back](docs/screens/shoved-back.png) |
| ![An errand, handled](docs/screens/errand.png) | ![The notebook page of the map](docs/screens/notebook.png) |
| ![The office, now with dogs](docs/screens/office.png) | ![An email that wants something](docs/screens/email.png) |
| ![Compose: every send begets a reply](docs/screens/inbox-compose.png) | ![Tell us what broke](docs/screens/feedback.png) |
| ![HR has a presentation](docs/screens/hr.png) | ![The performance review](docs/screens/hr-review.png) |
| ![Calling the show](docs/screens/show.png) | ![A cue that runs wrong](docs/screens/show-wrong.png) |
| ![Main Street at two in the afternoon](docs/screens/afternoon.png) | ![Main Street at half past seven](docs/screens/evening.png) |

## What is in it

- A low-poly, low-resolution, 1998-cartridge-styled theatre (stage, house, lighting booth,
  catwalk, scene shop, green room, dressing room with a working mirror, your office) and the
  town around it (hardware store, coffee shop, bar, park, loading dock, parking lot).
- About two dozen NPCs who walk up and say things. Robot voices (browser text-to-speech)
  with subtitles. Kyle the intern follows you and does not respect walls.
- Four ways to respond: **sigh**, **talk back**, **shove** (ragdolls), or **walk away**.
  The cop and the headliner's entourage shove back, and every one of those costs more
  patience than the last.
- The **production meeting** in the green room: seven lines, nowhere to go, and three sips
  of coffee (E). A sip in the quiet between lines takes the edge off; a sip while somebody
  is talking gets Dustin called out. From an empty meter it can be survived, only just,
  with the coffee well spent. Walking out is always an option.
- A fold-out **map** (M, Tab, or MAP on a phone): where you are, which way you are facing,
  a numbered pin for every job on the to-do list (the list itself names a place only once
  Dustin has been there), a star on the stage manager's desk, and a
  **notebook** of errands and things overheard. The game keeps running under it. A notebook
  longer than its page scrolls: swipe the list, or use the wheel or PgUp/PgDn. A swipe on the
  list leaves the map open; a tap anywhere else on a phone still folds it.
- **Errands.** Small jobs with a beginning and an end, in the manner of the open-world games
  this one admires. People with a pink arrow over them want something; some errands arrive by
  **email**; one is just an idea Dustin has on the roof. The one you are on is written at the
  top of the screen with an arrow and a distance, and a pink marker stands over where to go.
  They work from both ends: find a cupcake before you meet the dog who wants one and Dustin
  makes a note of it, and when you meet the dog it falls into place. The errands start again
  each morning, and so does Marge's prop sandwich: handed over yesterday, it is back on the
  roof; never handed over, it stays where he left it.
- **Threads.** A few people have a story of their own that runs through the day: something
  in the morning, something in the afternoon, something in the evening. The notebook keeps
  track and the arrow at the top of the screen follows whichever has just moved. See one
  through and that person says thank you, which is rarer here than it should be. The first
  is Kyle's, and it involves a fog machine and a third piece of real work. Marge's is a
  report, 94 pages long, about you. Lou's is that Lou has never seen a show. The ghost light, once it is on
  its mark, asks for three small things. The dogs, once they have been told to sit, would like to come.
- **The casino** cannot be won, but it can be lost. The headliner comes back to it once in each act.
  Give up at any point and it is a casino night: by the next act the marquee, the lobby and half the
  town have gone along with it. Tell her the truth all three times and it stays a theatre, at a price.
- **Other Dustin** gets the credit. Nothing stops it.

Calling places starts the show: Dustin is on headset at the stage manager's desk, Marge calls sixteen
cues (lights, sound and fly), and he presses GO when the cue light goes green. Cues come from Marge and
nobody else. It starts slow and ends fast, it cannot be failed, and whatever the day left behind turns up
in it. From the second day it can be skipped, and the crawl says so.

The stage is cleared for it: the headliner's guards stop circling her and stand in front of the stage,
facing the house, and anybody who is not in the show is sent back to wherever they belong. Kyle, who
belongs on the stage, stands by the desk. The house is full and seated, and anybody out in it at places
takes an empty seat and stays in it until the show is over. Afterwards the guards pick up where they left off.

On it are the headliner and the three actors who live there: Chadwick, Brynleigh and Gerald. Every cue
has a stage picture, a pool of light and a pose for each of them, and when the cue runs right they walk
to it: the lights find her, the drop comes in behind them, the three go upstage and leave her alone in
the middle, the run of four is four pictures in a row, and they bow into the blackout. The pictures are
`pic` in `SHOW.cues` (`src/data/cast.js`).

A cue that runs wrong gets a reaction instead, from wherever they were standing. A wrong lights cue
leaves them still in the dark, and whoever is nearest the exit sign walks over to be lit by it. The car
horn has Gerald at the lip of the stage with a hand over his eyes, looking for the car. The drop lands
on whoever is under it, headliner or not, and they duck. They stay like that until a cue runs right
(`react` in `SHOW`).

After the credits Marge reads the show report to Dustin in his office: what actually went wrong, in
order, and who on stage it hit. It can be skipped.

The light says what time it is: a low sun in the morning, a high one at two, and by half hour the sun has
gone, the street lamps and the marquee are on, and the sky is blue going on dark.

Finishing the day starts it again: the same day, with everybody a quarter more stupid (for three days,
then no worse). The notebook carries over, and so does who has ever said thank you. The ghost light is
the only one who knows. When all five have said it, over however many days, the ending is a different one.

Dustin can have a theory of his own, about the Playhouse and what it is, if the player lets him. On the first
day Kyle has a poem the computer wrote him, and one reply to it ("True. That could have been written by AI.")
opens a page in the notebook, THE THEORY (on a later day it is offered on the line Kyle has already asked; after a
reload, a rat spelled differently from last time opens it too). Never picked, none of it exists. Once it is open,
things the game already does are evidence: the third doorframe, Kyle coming through a wall, waking from a
meltdown, the hills from the roof, the dressing-room mirror (or third person), a line heard twice (or an improvised
one), asking a dog if any of this is real, the taxi turning at the end of Main Street, and, as bonuses, a rat after a
reload and the truck on a later day. Each is one line on the page and one sheet on a theory board that stands in
Dustin's office, opposite the monitor, filling up and growing red string as the theory goes through its four
stages; E on it has him read out the newest line. Two, four and six pieces move it on, and at the second stage the
town starts mentioning it (the improviser is told never to settle it). It fits in one day, and nothing points at
it unless the player picks THE THEORY on the notebook page (E, or a tap), when the top of the screen follows it.
"Forget the theory." to Lou drops it for the day; picking the page again brings it back. The progress carries
over from day to day (`src/game/evidence.js`, `THEORY_THREAD` in `src/data/cast.js`).

From the third stage the Playhouse wears a little thin. The next time Dustin goes into the theatre and comes back
out, the headliner on the marquee is somebody else, and so is she, for the rest of the day, and nobody finds this
interesting (`src/game/rebill.js`). Marge's report, read to the end, has a page 95 after page 94: "See page 96."
Both are evidence. A meltdown can wake him somewhere new, under the stage, in the dark, beside a monitor that says
NO SIGNAL (there is a ladder up through a trap in the stage-right wing), and at the bar Lou says he was only gone
a frame. Kyle, the first time he comes through a wall, asks if Dustin saw that.

At the third stage the theory reaches the office. An email from `noreply@build-server` says the current build
(the same string as on the pause screen) has been deprecated and archived: the one email that shows its body, and
its coming up is a piece of evidence. Replied to, it does not read replies; replied all, Kyle wants to know if
being deprecated is good; ignored to the end of its fuse, or forwarded to him, Other Dustin says YES to the
archive, and a day that ends in the landfill gets one more card about it. HR's presentation gains a slide,
"Existential Concerns in the Workplace", certain in the first presentation after that and by chance in later ones,
with a pop quiz of its own. And Compose can send "Re: the universe" to Marge, once a day: answer her reply before
the production meeting and the meeting has an eighth item, Dustin's, the one that costs him nothing
(`IMPORTANT`, `OUTBOX` in `src/data/missions.js`; `HR.existential`, `MEETING_UNIVERSE` in `src/data/cast.js`).

With six pieces it is ready, and Dustin can tell Lou he needs
to present something, and Kyle wheels the theory board into The Dead Mic for him: two fixed shots, the theory one sentence at a
time, every sentence costing him patience while the bar is pulled, slowly, toward the corner behind the jukebox.
At the end there are two replies and no timer: finish the quote, to the camera, or stop there. The day remembers
which, in its ending cards and a hidden achievement, and the theory keeps it: a conclusion on the page, a sheet
on the board, and a word from the ghost light the next morning. `__dustin.hooks.theory.present()` starts the
scene from the browser console, from anywhere (`src/game/theory.js`, `THEORY` in `src/data/cast.js`).

There is another venue. With the ghost light on its mark, centre stage, Dustin can tell it he needs to present
something, on the empty stage, in his own eyes: the same quote at the same cost, and no choice at the end. The
light answers, very low and slow, and the meter empties over its last line. That is a third ending, with its own
card, hidden achievement and conclusion (`__dustin.hooks.theory.ghost()` starts it, when the light is on its mark).

On a night the theory was presented, Marge calls one more cue after the blackout, a seventeenth that is not in the
book. On GO the stage is drawn in its lines for one second, pale green on the dark, with the HUD still up; it
cannot be failed, it is a toast and a line in the report, and it stays out of the count, the score and *Go.*
(`src/game/show.js`).

On the night the theory reaches one of its endings, the show does not stay dark, once for each ending: after cue
17 the bows come back lit, a little grey, with mannequins on the actors' marks and the host already standing among
them, his back to the house (if the show was skipped, the bows simply stay lit).
The colour drains out of the picture, the screen closes in to an old 4:3 television with round corners, and the
camera leaves Dustin's eyes to find him at the desk. The show's red drop flies out, a studio camera is pushed in
from behind the shot, and a host from an older kind of television walks on (or, among the mannequins, turns and walks down), turns to camera and closes the
episode, while the drop that has flown in behind him shows that camera's own feed: real video feedback, a spiral
of him inside himself, each copy a frame behind the one in front. As he talks the camera pushes in on Dustin and
the host strolls over to him, until it is close on Dustin's face and he looks into the lens. Then black, as a
cut. The house stays in its seats throughout. He is that night's show report, and
the next day Marge has a word about him. `__dustin.hooks.theory.narrator('bit')` starts him from anywhere
(`src/game/narrator.js`, `NARRATOR` in `src/data/cast.js`).

With AI lines on, an improvised line is told where the day stands (`BRIEF` in `src/data/cast.js`): the
time of day, and what that person must not give away yet. The story's own scenes are never improvised.
- **Floating arrows** over anything worth walking up to: gold for a job on the list (it goes
  away when the job is done), green for a game (labelled, with a lit-up screen or a board you
  can see from across the room), pink for an errand, blue for a ladder. Ladders are painted
  yellow and the arrow points the way the ladder goes from where you are. Whichever end you
  get on at, holding forward takes you to the other one, where it puts you down a step clear
  and leaves you alone until you let go.
- **Email.** The monitor in Dustin's office shows how many are unread. Reading one takes the
  number down by one. Leaving the room puts it up by twenty to a hundred and fifty. Most of
  it is one press. A few each act want an answer, and the monitor counts those in red: they
  come up as a sender and a subject, with three things to do before opening them. **Reply**
  costs what reading it costs, gives a little back, and the sender has something to say about
  it next time you meet. **Ignore** is free, and it is first in line the next time you sit
  down. **Reply All** gives a lot back and takes a batch of junk with it, and everyone saw
  it: a mark on the HR file that will not wear off until the act changes.
  An ignored one burns. Every time you walk out of the office it burns a little further, and
  every time an act opens it burns a lot further; some senders have less patience than
  others. The monitor says how many are burning, in red, and nothing says how far. First it
  comes back as a follow-up, at the front of the queue. Then its sender comes to find you,
  wherever you are: answer it there, which costs more than replying would have, or brush
  them off. Then something happens. During the day the sender replies all (twenty to forty
  more unread, and a new email that wants an answer), unless it is Marge or Mrs.
  Pennington-Voss, who go to HR. By the evening Other Dustin answers it for you, and gets
  thanked for it. A reply at any point stops it.
  HR's presentation turns it round. Walking out of the training costs no email and burns
  nothing, and neither does the next walk out of the office after it. Sitting through it is
  what costs: twelve more unread on every slide, counted on a badge in the slide's corner
  (the monitor is behind his chair), and when it is over everything ignored burns once, as
  if he had stepped out.
  Inbox zero can be reached, and it lasts until he steps out of his office. The monitor
  flashes, he says so, and once an act it is worth all his patience back and 500. Two things
  in the office help. **The big red key** on his keyboard archives everything: all the junk
  goes at once, and only the day's own email is left to read. Everything that wanted an
  answer goes with it, and goes dark: off the monitor, out of the queue, and still burning,
  with no follow-up, so the next he hears of it is its sender in person. **The sign on the
  outside of his door** can be hung to say OUT. Until he takes it down or the act changes,
  leaving the office brings no email; all of it arrives at once when the sign comes down.
  What he has ignored burns all the same, and HR reads the sign: a mark on the file that
  will not wear off until the act changes, and two the second time in a day.
  A **pre-read** is email that helps with a scene coming up, if it is read before the scene
  starts. It comes up after the day's own email, tagged `PRE-READ:`, with two choices:
  **Read** costs 8 patience, and **Skip** is free. It wants no answer and never burns, and
  it does not wait: left unread when its scene starts, it is gone. Marge's agenda arrives
  in the afternoon: read, the next production meeting is six lines, not seven, and Marge
  says whose item was struck and by whom. HR's arrives each time the file reaches three
  marks: read, the next presentation's quizzes have the right answer starred, a small star
  HR forgot to take off the slide.
  He can send email as well as read it: at the computer **E reads and F sends** (SHOVE on a
  phone), even with his hands full. F opens Compose, a short list of what can be sent right
  now, and says so when there is nothing. Sending one gives 10 patience back and does what
  it says, and it is answered: the reply is an email that wants an answer, which arrives the
  next time he leaves the office and burns from then like any other. That is all sending
  costs. (While HR has him in his office, F is still a shove.)
  The first thing he can send is **a favour, to Kyle**, offered while an errand is going
  (not the two that end in somebody's thank-you: Marge's report and Lou's ticket). Kyle
  finishes the errand: it is done, for everything that counts errands, and Dustin gets half
  its points. The first ask of the day goes fine, the second is done Kyle's way, and from
  the third on it is done and something else broke; once the fog machine is settled, each
  goes one step better. Kyle writes back to ask how he did. Left unanswered, he comes to
  find Dustin about it, and that is all, unless something broke: that one goes the whole
  way, and is in the ending.
  The second is **"Can this be an email?", to Marge**, offered while the production meeting
  job is open, once a day. It can. Tentatively. The meeting arrives in his inbox as a
  reply-all thread of seven emails, one for each line of it from whoever says it, on one
  fuse: each E at the computer reads the next, for less than sitting through the line would
  have cost. Read all seven and the job is done, though Marge has logged his attendance in
  italics, and her report still wants a meeting sat through. Left unread until its fuse
  runs out, one of three things happens: by the evening Other Dustin reads it for him, and
  the job is ticked by Other Dustin, for no points; with 300 or more unread it snowballs,
  and each walk out of the office brings another reply all from somebody at the table (three
  at most); otherwise it counts as walking out of the meeting.
  The third is **"Fwd:", to Other Dustin**, offered while anything is burning. He gets all
  of Dustin's email anyway, and he says yes to everything. Dustin forwards the most urgent
  burning thread (he does not pick which): it closes, and Other Dustin replies YES to the
  sender for him. What he agreed to depends on who sent it (a redesign for Bartholomew,
  half the budget for the board, a follow-up meeting for Marge, nine hazers for Steve, a
  parade for anybody else). Forwarded in the morning or afternoon, it comes back when the
  next act opens as a new burning thread from that sender: reply to it and it is walked
  back; leave it to its fuse and the YES happened, in the ending, on top of whatever the
  fuse does. Forwarded in the evening, there is no next act: it goes straight to the
  ending. The first two forwards of the day get a YES; from the third on, Other Dustin
  forwards it back to everyone ("I said yes to you too!") and the thread is a step further
  along its fuse.
  The fourth is **"A concern about {name}", to Human Resources**, offered only while HR is
  on her way to him (four marks, before she reaches him): a race to the computer. It names
  whoever last cost him patience today (never HR, never Lou; it can be a dog), and he does
  not pick. The first two of the day turn her round: the file drops to 3, and she walks to
  them and gives them the presentation instead. Naming Kyle, Marge or the dogs closes their
  thank-you for the day (the pack turns down a seat at the show while it stands). The one he named writes to him: reply, which is owning up, and the
  file goes up a mark and the thank-you opens again; leave it to its fuse and they tell
  everybody, nobody walks over to talk to him for the rest of the act, and the ending has a
  card about it. From the third complaint, HR sees a pattern: a mediation, the presentation
  anyway with the one he named sat beside him, and nothing off the file for it.
- **The roof** (the ladder up the outside of the east wall): an air handler to kick,
  somebody's lunch, a way up onto the shop roof, and a dumpster a long way below.
- Tall-guy problems: Dustin hits his head on every door unless you duck, and now and then
  says he should have. People comment on the height and the hair. Press **V** or find the
  mirror to see him.
- A stupidity meter. Fill it and you get a full glitch meltdown, then wake up somewhere odd.
  There is no fail state.
- **Reduce flashing** and **Reduce motion** in Settings. Reduce flashing keeps a meltdown's
  sky one steady dim colour, with no torn picture, no inversions and no white: it fades to
  black instead, and the HUD stops jittering. Reduce motion takes the walking bob and the
  rage tremble out of the first-person view, stops a bonk wobbling the picture, and holds
  the rage blur steady instead of throbbing. Neither changes what happens in the game. Until
  you tick or untick one, it follows the system's reduced-motion setting; after that your
  choice is kept, through a new day too.
- **Effects** and **Voices** in Settings. Effects is a slider for the sound effects alone
  (bonks, props, cues and the mumbling) that leaves music and volume where they are: at the
  top the mix is as it always was, at the bottom there are no effects at all. Voices is
  **Speech** (browser text-to-speech, mumbling where there is none), **Mumble**, or
  **Silent**: subtitles only, with conversations going on exactly as before. Switching to
  Silent stops whoever is talking at once. Settings from before keep their choice: Robot
  voices on is Speech, off is Mumble.
- **The taxi's horn is written out** under the picture whatever the volume, with where it is
  coming from: "[Taxi horn — behind you]", "from your left", "from your right" or "ahead of
  you", as seen from where Dustin is looking. It goes up once per honk, about a second before
  the taxi gets there, so a player with the sound off can still step out of the lane.
- **Text size** in Settings: 100, 125, 150 or 175%, applied as the slider moves. It enlarges
  the small in-play text (subtitles, toasts, the errand under the meter, the reply box and
  its replies, the HR FILE label and the line under the map) without changing the 3D view or
  the menus. Larger text wraps rather than being cut off; a reply box too tall for the room
  under the subtitle scrolls. The size is kept through a reload, a new day and ERASE SAVE.
- An **HR file**: a row of marks under the meter for what everybody else thinks of Dustin.
  Shoving people, throwing things at them, a meltdown, kicking the air handler, throwing
  somebody's lunch off the roof and taking somebody's dog all go on it; taking in a stray takes
  a little off. It wears off if he keeps his head down, faster in his office. With three marks
  nobody wants to talk to him. At four, HR comes looking; at five he is in his office for
  thirty seconds on professionalism. Sit through it and the file gets lighter. Or shove the
  presenter and make for the door, and find out how many people HR employs (or, later in the
  day, what else can happen: there are four ways out, and the story decides which comes next).
- **HR is the day's boss.** Whatever goes on the file also goes on Dustin's **record**, and the
  record does not wear off: only taking in a stray or sitting through a presentation takes
  anything off it. The record, not the file, decides which of three endings he gets, so keeping
  his head down for two minutes before calling places no longer changes anything. It is not on
  the screen. It is on the presentation's first slide, and on page 94 of Marge's report.
  The presentation fights back: his patience goes while it plays, faster on every slide, and
  some slides end in a **pop quiz** (1-3, or a tap; about four seconds, counted once HR has
  finished asking: the clock stays full while she reads the question out, or, with the robot
  voices off, for about as long as she would take to). An answer counts from the moment the
  box is up. **No time limit on HR quizzes** in Settings takes the clock away altogether: the
  question waits for an answer, and the box is kept through a new day. The right answer is
  always the most HR one. Get it right and the next slide goes easier; get it wrong, or say
  nothing, and there is one more slide. Melt down in front of HR and he is **written up**: the
  file is full, one mark of it stays for the rest of the day, HR takes one of his coffees out
  of the production meeting, and it goes on the record. Each visit in a day is longer and
  faster and takes less off, so sitting through it is a good first answer and a poor third.
  Call places with a record that is not good and there is a **performance review** first, the
  hardest presentation there is: get through it and the day ends a band better than it went,
  get written up and it ends badly, leave and the record stands.
- **A day in three acts.** 9:00 AM load-in, 2:00 PM tech, 7:30 PM half hour. Only the to-do
  list knows: it shows the morning's five jobs, three of them done opens the afternoon's, and
  so on. Nothing in town is ever locked, and a job done before the list asks for it is ticked
  the moment the list catches up. Places can be called in the evening.
- An optional to-do list of 15 jobs, two "real work" minigames (focus a light on the
  catwalk; coil a cable in the wings, stage right), an ending once 10 jobs are done and you
  call places at the stage manager's desk (stage left), and New Game+ (the same morning again, with a clear list, and the ghost light back in the dimmer room, dark, to be fetched again). The ending is about
  the day you had: what got done, what did not, and what that looked like from the house.
  A press moves it on a card.
- **Tonight's headliner**, a legend, who is performing here soon and is certain this is the
  grand opening of a casino. You cannot win that argument. The marquee out front changes
  every time the game loads (a show that has given up on itself, a star named after a soup
  or a pasta: Lyza Minestrone, Lyza Tagliatelli...), and she is whoever it says she is.
  The list is in `src/data/marquee.js`; `?bill=anything` in the address pins a night.
- **LOAD-IN!**, a 2D arcade cabinet (green room and the bar) in which Dustin stands at the
  top of the truss and throws cable spools at people climbing toward him with notes.
- **Raulk**, a board game for two, played here against the house. There is a board on a table
  in the bar (Lou plays) and one on a stone table in the park (nobody admits to playing).
  Blocks step forward and capture diagonally, Crosses slide up to two squares straight,
  Sweeps slide up to three diagonally; win by taking everything or holding all four corners.
  Three board sizes. No pass-and-play, no manual set-up: just you and something patient.
- Stray dogs. You can talk to them, and they talk back, and they have a lot on their minds
  (mostly one thing at a time). Some will come with you, and the ones that do move into your
  office. Some belong to people, which is a detail. Four dogs in one office is a meeting.
  There are hidden achievements here, so this paragraph stops.
- A publisher whose name is **spelled differently every time the game loads** (the title
  screen, the posters, the rats hidden around town, the credits). It began as a knock-off of
  a good knife company's name on a bad wooden knife. Add `?brand=Bonk Monk` to the address
  to pin it.
- Synthesised 90s-console music and sound effects, generated in code. No audio files.
- Optional AI improvisation for NPC lines (see below). The game is complete without it.
- The game saves as you go, in the browser. If the browser will not let it (a private
  window, storage turned off, a full disk), the first save that fails says **NOT SAVED**,
  once, and a screen reader reads it out: play goes on, but anything new is gone on a
  reload. **ERASE SAVE** in Settings says what its own attempt came to: **ERASED** only
  when the empty save was stored, and **NOT ERASED**, with the old save left as it was, when
  it was not.

## Controls

| Desktop | Phone | Does |
| --- | --- | --- |
| W A S D or arrows, mouse or I J K L | left stick, drag right side | Walk, look |
| Shift / Space / C | JUMP, DUCK | Hurry / jump / duck |
| Click or F | SHOVE | Shove, or throw what you are holding |
| E | USE | Talk back, pick up, use, pet |
| Q | SIGH | Sigh |
| R | | Drop what you are holding |
| M or Tab | MAP | Map and to-do list |
| V | on the pause screen | Third person |
| Esc | II | Pause |
| 1 to 9, or Tab and Space / Enter | tap | Pick a reply in a conversation |

In a conversation the keyboard starts on the first reply. Tab and Shift+Tab go round the
replies (and the box to type in, when there is one), Space or Enter picks the one it is on,
and the number keys pick the reply with that number. Tab is the map again once the
conversation is over.

On the way back from a conversation the game takes the mouse again. If the browser will not
hand it over, the prompt says **Click to look around** beside what it offers; one click on the
game takes the mouse back (or, if the browser still refuses, dragging looks around).

With a screen reader: the conversation box is a dialog named for whoever is talking, a new
errand or any other notice is read out as it arrives (the notices are a polite live log, and
nothing moves the focus to them), the subtitles are read as before, and the meter is a
progress bar, named by its label, that reads its level from 0 to 100.

## Run it

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # writes dist/index.html, the whole game in one file
npm run smoke      # end-to-end test of the built file in headless Chromium (about 15 minutes)
npm run smoke:fast # its first few sections only (about 2 minutes)
npm run smoke:parallel # the same checks as smoke, its five groups side by side (about 8 minutes on four cores)
npm run smoke -- --section="pre-reads" # one section, and only as much of its group as it needs
npm run film -- --scene=presentation  # films a cutscene, with its sound, to film/presentation-bit.mp4
```

The smoke test needs a Chromium for Playwright: `npx playwright install chromium`, once.

`npm run film` plays a cutscene of the built game in headless Chromium and writes it to
`film/` as a 1280×720 MP4, with the game's own sound: its music, its effects and the voices'
mumble. `--scene=presentation --end=landfill` picks the other reply at the choice; with no
`--scene` it films every scene it knows, every ending. Headless Chromium draws slowly, so the
film is made a frame at a time on a clock of its own (and the sound rendered in step with it),
and plays at the game's real speed however long it took: about twenty minutes for a minute of
film at the default 30 fps (`--fps=24` is quicker). The voices are the mumble because the
browser's own text-to-speech cannot be recorded, and headless Chromium has none anyway. It needs
`ffmpeg` on the PATH; without it, it says so and films nothing. `film/` is not committed.

`dist/index.html` can be opened straight from disk or hosted anywhere. Pushing to `main`
builds and publishes it to GitHub Pages (`.github/workflows/pages.yml`).

Changes reach `main` through pull requests that merge by themselves once the smoke test
and an automated review of the diff both pass. [`CLAUDE.md`](CLAUDE.md) has the details.

## Make it yours: the script

Every character, every line and every in-joke lives in [`src/data/cast.js`](src/data/cast.js).
Errands, the notebook and the inbox are next to it in
[`src/data/missions.js`](src/data/missions.js).

- `CAST` is the list of people. Each has a `name`, a `role` (shown under the name), a `look`,
  a `zone` they live in, and `lines`. A line is
  `L('what they say', stupidity, ['what Dustin can say back', 'what they say to that'], ...)`,
  where the number (0 to 20) is how much it hurts. The pairs are the conversation: each reply
  on offer belongs to that line, and gets the answer written for it. `back` is what that
  person says to a flat "No."
- `ERRANDS` (in `missions.js`) are the small jobs: who asks (`who`), whether it also turns up
  as an email (`mail`), and the `steps` (bring a thing to someone, say something to someone,
  use a fixture). An errand can wait for another (`after`), for an act (`act`) or for the
  story (`needs`). `STORY_MAIL` is the email that arrives in order as the day goes on. `IMPORTANT` is the email that wants an answer (reply, ignore or reply all), and `TRIAGE` is what each choice is worth. `FUSE` is what happens to the ones that are ignored (`src/game/fuses.js`). `OUTBOX` is the email he can send, each with when it can be sent, what it does, the reply it brings and what that reply does if it is left (`src/game/outbox.js`), and `SEND` is what sending is worth. `ZERO`, `ARCHIVE` and `OOO` are inbox zero, the big red key and the sign on the door. `PREREAD` is the two pre-reads and what reading one costs (`src/game/prereads.js`). `EMAILS` is the junk in the inbox. `HEARD` is what gets written in the
  notebook when somebody says something useful.
- The entries marked `inJoke: true` (Trent, Aunt Carol, Steve, Other Dustin) are
  **invented placeholders**. Replace them with the real ones.
- `THREADS` (in `cast.js`) is each person's story across the day: their lines, the scene
  where it comes to a head, and what they say afterwards. `ENDING` and `THANKS` are the cards
  after places is called. The wiki's [Plot Map](https://github.com/devinmlowe/dustin-simulator/wiki/Plot-Map)
  draws every storyline as a tree: where each branches, and where they meet (spoilers).
- `DUSTIN` holds his sighs, comebacks and head-bonk noises. `DIVA` is the whole casino
  argument. `MEETING` is the production meeting. `POOLS` are shared one-liners (height,
  hair, getting shoved).
- `persona` is a one-sentence description used only by the AI improviser.
- `DOGS` is the list of dogs (name, where they hang around, `look`, `lines`, and for a dog
  with an `owner`, what the owner says when it goes missing). `DOG_POOLS` are the lines dogs
  share. `PACK` is the script for what happens when enough of them end up in Dustin's office:
  how many it takes, who gets which job, and every line of every scene. Spoilers in there.

Zone names and coordinates are in [`src/world/map.js`](src/world/map.js).

## AI NPC lines (optional)

With it on, NPCs get freshly improvised stupid lines, you can type your own replies, and
each NPC remembers what you did to them. Requests go to a cheap model on OpenRouter.

The game looks for a source in this order and falls back silently:

1. A key the player typed into Settings (kept in that browser's local storage only).
2. The game relay: a small Cloudflare Worker ([`proxy/worker.js`](proxy/worker.js)) that
   holds the OpenRouter key as a secret, fixes the model, caps reply length, only answers
   the game's own origins, and is rate limited. The key is never in this repository or in
   the built game.
3. The written lines in `cast.js`.

The relay URL and model are baked in at build time from the repository variables
`LLM_PROXY_URL` and `LLM_MODEL`. Players can switch AI off in Settings.

## Feedback from inside the game

**FEEDBACK** on the title screen and the pause screen opens a short form: an idea or a
problem, in the player's words. It becomes an issue on this repository, marked as coming
from the game (`<!-- from-game -->` at the top of its body, and the `from-game` label where
the account filing it may label).

- **With it goes** the build (`git describe` at build time, also on the pause screen), the
  browser family and major version, the operating system family, the window size, the
  graphics renderer, the frame rate, and where the game had got to: place, day and act,
  jobs done, score, the meter, the HR file, the view, and the settings that change how it
  runs. The form lists every line before anything is sent. The list is `facts()` in
  [`src/game/feedback.js`](src/game/feedback.js).
- **Never with it:** the raw user agent, language, time zone, address, the OpenRouter key,
  or anything typed elsewhere in the game.
- **How it is filed.** The game asks the relay first (`POST /feedback`). If the relay has a
  `FEEDBACK_GITHUB_TOKEN`, it files the issue and the player needs no account. Otherwise
  the form offers a link to GitHub's own new-issue page, filled in, and the player presses
  Submit there as themselves.
- **The token is a bot account's, never the owner's.** Issues the owner opens are approved
  and built by the issue automation; the relay refuses to file with the owner's token, and
  deep triage never approves a `from-game` issue whoever opened it
  ([`docs/issue-automation.md`](docs/issue-automation.md)).

## Visit counts

The published game counts visits with Cloudflare Web Analytics
([`src/analytics.js`](src/analytics.js)), so the owner can see how many people play and when.

- **What it records:** the page, the referring site, the country, the browser and device
  type, and page-load timings, all aggregated. It sets no cookies, keeps nothing in the
  browser, and does not fingerprint, so there is no consent banner.
- **What it never sees:** anything inside the game: saves, scores, choices, typed lines or
  feedback.
- **When it loads:** only on the published site (`https://devinmlowe.github.io`), only when
  the build has a site token, and never in a browser that sends Global Privacy Control or
  Do Not Track. A local build, a downloaded release opened from disk and the smoke run load
  nothing.
- **Configuring it:** the token is `analyticsToken` in [`src/state.js`](src/state.js), or
  `VITE_CF_ANALYTICS_TOKEN` at build time; `VITE_ANALYTICS_HOSTS` (comma-separated) replaces
  the list of hosts that count. The token is public by design: it is in the page either way.
  With no token, there are no analytics.

## How it is built

- [three.js](https://threejs.org) renders at 240 lines into a small target and upscales it;
  a post-process shader does the blur, the red, and the meltdown.
- [Rapier](https://rapier.rs) (WebAssembly) does collisions, thrown props and ragdolls.
- The look aims at a 1998 cartridge, and gets there the way those games did:
  - **Soft picture.** The scene is rendered at 240 lines with anti-aliased edges, smeared a
    little sideways (the console's video filter), cut to 5 bits a channel with an ordered
    dither, and stretched to the screen.
  - **Painted textures.** Every texture is drawn on a 64-pixel canvas at start-up (courses of
    brick, floorboards, shingles, a little grain) and stretched big, so a brick is 80 cm long.
  - **Baked light.** Nothing in the town is lit while the game runs. Each vertex is coloured
    once at load from the sun, the sky, the lamps in its room and any building in the sun's
    way (`src/world/light.js`). Every room has its own colour of gloom. The two real lights
    only touch people and props, and take on the mood of the room the camera is in.
  - **A painted sky.** A dome with a gradient and clouds, and a ring of far hills and rooftops
    in front of it. Distance fades into haze outdoors and into the dark indoors.
  - **Shapes that are not boxes.** Pitched roofs, awnings, cornices, door frames, round and
    conical trees, cars built from a side profile.
  - **People.** Cut from flat planes and left unsmoothed: a chamfered block of a head with a
    wedge nose and a pointed chin, four-sided limbs that taper to the elbow and flare at the
    cuff, mitts for hands. Hair is a faceted shell with spikes for a fringe. The detail (face,
    collar, belt, lanyard) is painted on, the face at twice the resolution of everything else.
    Dogs, the cat and props are faceted the same way.
- The map is drawn on a 2D canvas from the same rectangles the game uses to name places.
- Vite with `vite-plugin-singlefile` inlines everything, WebAssembly included, into one page.

```
src/data/cast.js     the script: people, dogs, conversations (edit this)
src/data/missions.js errands, the notebook, the inbox (and this)
src/assets/brand.js  today's spelling of the publisher; logo.js draws its rat
src/world/           the world layout, textures, baked lighting and the world builder
src/mapview.js       the fold-out map
src/game/            player, NPCs, dogs, props, dialogue, rules, errands, the office,
                     meltdown, minigames, arcade (and its attract screens), Raulk (rules,
                     house player and board), AI, floating arrows
src/engine/          rendering, physics, input, audio, voice
proxy/               the Cloudflare Worker relay (AI lines, and filing feedback)
scripts/smoke.cjs    end-to-end test
```

## Known jank (intentional and otherwise)

- NPCs steer in straight lines and get stuck on furniture. Kyle solves this by teleporting.
  Dogs do the same thing, lower down, which is how they get into the office.
- Stage left is the east side of the building (the stage manager's desk); stage right is the
  west (the cable). The audience would disagree, but nobody asks them.
- The Raulk house player looks two moves ahead and makes deliberate mistakes. It is beatable.
- Voices depend on what the browser and device provide; with none, NPCs mumble in beeps.
- Performance on old phones is untested. Settings has a higher-resolution toggle; leave it off.

## License

The code is MIT. The story, characters and writing are all rights reserved, wherever they
appear in the source: see [LICENSE](LICENSE). The game bundles three.js (MIT) and Rapier
(Apache-2.0); see [ATTRIBUTIONS.md](ATTRIBUTIONS.md).

Dustin Simulator is a parody. Any resemblance to real stage managers is statistically
unavoidable.
