[Home](../Home.md) › [Story](Story.md)

# Plot Map

**Spoiler-free:** Every storyline in one day, drawn as trees: where each one starts, what it waits for, where it branches, and where the branches meet again (the thank-yous, the ending cards, the HR tier, and the next day). The first diagram is the whole day; the rest zoom in on one storyline each. All of them are spoilers, so all of them are collapsed.

The diagrams summarise the storyline pages, which cite the code. Where a diagram and a storyline page disagree, the page (and behind it the code) is right, and the diagram needs fixing.

## How to read the diagrams

| Shape or colour | Means |
| --- | --- |
| Rectangle | A beat: something that happens, or something Dustin does |
| Diamond | A choice or a check: the tree branches here |
| Label on an arrow | What takes that branch: a reply, a condition, a job |
| Dotted arrow | A link into another storyline, or something that helps without being needed |
| Indigo, bold | A meeting point: where storylines converge (calling places, the ending, the next day) |
| Green | A thank-you: one of the five who can notice |
| Yellow | An ending card (`p4` = priority 4, the highest; see [Endings](Endings.md)) |
| Orange, dashed | **Written but not merged yet** (an open pull request) |
| Grey, dashed | **Planned, not built** (an open issue) |

Built or not is as of 7 December 2026. When a pull request or issue named here merges, its nodes lose their dash: see [The Cosmic Landfill](Storylines/The-Cosmic-Landfill.md), the only storyline with unbuilt parts.

## The whole day

<details>
<summary>Spoiler: every storyline, from load-in to the next morning</summary>

The acts are opened by the to-do list, not the clock, and nothing is ever locked: a storyline row only says when it first *can* start. Each storyline ends in one of the four meeting points at the bottom. Details are in the diagrams after this one.

```mermaid
flowchart TD
  classDef hub fill:#e0e7ff,stroke:#4f46e5,color:#1e1b4b,font-weight:bold
  classDef thanks fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef card fill:#fef9c3,stroke:#ca8a04,color:#713f12
  classDef pr fill:#fff7ed,stroke:#d97706,color:#7c2d12,stroke-dasharray:5 5
  classDef planned fill:#f3f4f6,stroke:#6b7280,color:#374151,stroke-dasharray:3 3

  A0["Act 0: LOAD-IN, 9:00 AM"]:::hub
  A1["Act 1: TECH, 2:00 PM"]:::hub
  A2["Act 2: HALF HOUR, 7:30 PM"]:::hub
  PL["Call places at Marge's desk"]:::hub
  A0 -->|"3 of the morning's 5 jobs"| A1
  A1 -->|"3 of the afternoon's 5 jobs"| A2
  A2 -->|"10 listed jobs done"| PL

  subgraph S0["Can start in the morning"]
    KY["What Kyle Did: Kyle's noise line, or his 'unsend' email"]
    LO["The Quiet One: Lou, 'Load-in day.'"]
    CA["The Casino: the headliner's first argument"]
    OD["Gets The Credit: Other Dustin's YES email"]
    TH["The Cosmic Landfill: Kyle's poem, 'That could have been written by AI.'"]
  end
  subgraph SA["Can start any time"]
    MA["To The End: the sandwich, form 12-B"]
    DO["The Dog Situation: a dog talks"]
    HR["The HR File: marks, the record, HR's visits"]
    IN["The Inbox: email that burns if ignored"]
  end
  subgraph S1["Can start in the afternoon"]
    GL["Three Small Things: the ghost light on its mark"]
    ME["The Production Meeting"]
  end

  THX["Thank-yous today: Kyle, Marge, Lou, the ghost light, the dogs"]:::thanks
  CARDS["Competing ending cards: the 4 with the highest priority"]:::card
  TIER["HR tier: Professional, Fine. or A File Of Its Own"]:::hub
  NEXT["What carries to the next day"]:::hub

  KY --> THX
  KY --> CARDS
  MA --> THX
  MA --> CARDS
  LO --> THX
  GL --> THX
  GL --> CARDS
  DO --> THX
  DO --> CARDS
  CA --> CARDS
  OD --> CARDS
  ME --> CARDS
  ME -.->|"a meeting sat through"| MA
  IN --> CARDS
  HR --> TIER
  HR -.->|"page 94 reads the record"| MA
  TH --> CARDS
  KY --> NEXT
  GL --> NEXT
  CA --> NEXT
  TH --> NEXT

  PL --> REV{"Record 2 or more?"}
  REV -->|"yes"| PREV["HR's performance review: sit, written up, or escape"]
  PREV --> SHOW
  REV -->|"no"| SHOW["The show: call the cues, or straight to the bows"]
  SHOW --> NARQ{"The theory reached an ending today that the Narrator has not followed?"}
  NARQ -->|"yes"| NAR["The Narrator, after the bows"]
  NARQ -->|"no"| END
  NAR --> END
  THX --> END
  CARDS --> END
  TIER --> END
  END{"All five thank-yous had, over any number of days?"}
  END -->|"yes, the first time"| SEEN["Ending: Seen"]:::thanks
  END -->|"no"| ORD["Ending cards, then the tier's name"]:::card
  ORD -->|"no Narrator tonight"| REP["Marge's show report"]
  ORD -->|"the Narrator was tonight's report"| NEW
  SEEN --> REP
  REP --> NEW["NEW GAME+: the same day, a little more stupid"]:::hub
  NEXT --> NEW
  NEW -.->|"LOAD-IN. AGAIN."| A0
```

</details>

## The five who can notice

<details>
<summary>Spoiler: What Kyle Did (the fog machine)</summary>

From [What Kyle Did](Storylines/What-Kyle-Did.md). Nothing else waits on this thread.

```mermaid
flowchart TD
  classDef hub fill:#e0e7ff,stroke:#4f46e5,color:#1e1b4b,font-weight:bold
  classDef thanks fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef card fill:#fef9c3,stroke:#ca8a04,color:#713f12

  H1["Morning: Kyle, 'If something was making a noise...'"] --> HINT["kyleHint: Find out what Kyle did"]
  H2["Morning email: 'how do i unsend the fog machine'"] --> HINT
  GH["Ghost light, afternoon: 'The fog machine is in prop storage. It is purring.'"] -.->|"a second way to find it"| FOG
  HINT --> FOG{"Afternoon: the fog machine, prop storage. Apple juice, with pulp."}
  FOG -->|"Drain, flush, tape: needs the wrench and gaff jobs, then a minigame"| FX["fog = fixed"]
  FOG -->|"Unplug it, put a sign on it"| CV["fog = covered"]
  FOG -->|"Not my juice / nothing done"| LF["fog = left"]
  FX --> OWN
  CV --> OWN
  LF --> OWN
  OWN{"Evening: 'Dustin. I have to tell you something.'"}
  OWN -->|"owns up, fog fixed or covered"| KT["Kyle: THANK YOU"]:::thanks
  OWN -->|"owns up, fog left"| KF["'It's probably fine!'"]
  OWN -->|"'Not now, Kyle.'"| KN["No thank-you: 'I'll tell you during the show.'"]
  KF --> APPLE["Card p4: the fog machine went off in act two, warm apple"]:::card
  KN -.->|"if fog left, or hinted and nothing done"| APPLE
  LF -.-> NEXT["Next day: the ghost light, 'Last time you left the fog machine.' The noise in the notebook starts the day hinted."]:::hub
```

</details>

<details>
<summary>Spoiler: To The End (Marge's report): where three storylines meet</summary>

From [To The End](Storylines/To-The-End.md). The report is the one thread that waits on other storylines: two errands, the production meeting, and the HR record.

```mermaid
flowchart TD
  classDef hub fill:#e0e7ff,stroke:#4f46e5,color:#1e1b4b,font-weight:bold
  classDef thanks fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef card fill:#fef9c3,stroke:#ca8a04,color:#713f12
  classDef planned fill:#f3f4f6,stroke:#6b7280,color:#374151,stroke-dasharray:3 3

  SW["Errand Property Of Props: the prop sandwich, on the roof"] --> G
  FM["Errand Sign Here: form 12-B, signed by Marge, filed under S"] --> G
  MT["The production meeting, sat through (metSat)"] --> G
  WO["Walked out of the meeting"] -.->|"Marge: 'The report has a gap where you were.' Until one is sat through."| MT
  G{"Evening, and all three done?"}:::hub
  G -->|"no"| NONE["The report errand never appears"]
  G -->|"yes"| RD["Read all 94 pages at the lectern, stage left"]
  REC["The HR record, at that moment"] --> P94
  RD --> P94{"Page 94 reads the HR tier"}
  P94 -->|"good or neutral"| TELL["Tell Marge you read it"]
  TELL --> MT2["Marge: THANK YOU"]:::thanks
  P94 -->|"bad"| BAD["Card p4: 'The end was about him. It was fair.'"]:::card
  BAD -->|"the record improves, and he reads page 94 again"| REV["'Page 94 has been revised. In pen.'"]
  REV --> TELL
  P95["Theory at stage 3: a page 95, 'See page 96.' (issue 198)"]:::planned
  RD -.-> P95
```

</details>

<details>
<summary>Spoiler: The Quiet One (Lou)</summary>

From [The Quiet One](Storylines/The-Quiet-One.md). There is no wrong answer; the only way to miss it is not to go back.

```mermaid
flowchart TD
  classDef thanks fill:#dcfce7,stroke:#16a34a,color:#14532d

  LM["Morning: 'Load-in day. What is it this time.' (louM)"] -.->|"helps, not needed"| LA
  LA["Afternoon or later: 'Two o'clock. You came back. So it's bad.' Lou has never seen a show. (louA)"]
  LA --> BOX{"Evening: walk into the box office end of the lobby"}
  BOX --> COMP["Errand One For Lou: a comp, row K, on the aisle"]
  COMP --> LT["Lou: 'I'll close the bar.' THANK YOU (given in the ending)"]:::thanks
  NO["Never talked to Lou from the afternoon on"] --> NONE["No comp errand"]
  TH["The theory, stage 4: 'Lou. I need to present something.'"] -.->|"see The Cosmic Landfill"| LA
```

</details>

<details>
<summary>Spoiler: Three Small Things (the ghost light)</summary>

From [Three Small Things](Storylines/Three-Small-Things.md). The ghost light is also the only one who remembers yesterday, so its tree runs into the next morning.

```mermaid
flowchart TD
  classDef hub fill:#e0e7ff,stroke:#4f46e5,color:#1e1b4b,font-weight:bold
  classDef thanks fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef card fill:#fef9c3,stroke:#ca8a04,color:#713f12
  classDef planned fill:#f3f4f6,stroke:#6b7280,color:#374151,stroke-dasharray:3 3

  JOB{"Job: put the ghost light centre stage"}
  JOB -->|"never done"| DARK["Card p3: 'Nobody put the ghost light out.'"]:::card
  JOB -->|"done"| ON["Card p1: 'It had notes.'"]:::card
  JOB -->|"done"| ASK1["Ask 1: turn off the work lights, dimmer room"]
  ASK1 --> ASK2["Ask 2: stand with it, 15 seconds, uninterrupted"]
  ASK2 --> ASK3["Ask 3, evening only: say good night"]
  ASK3 --> GT["Ghost light: THANK YOU"]:::thanks
  ON -.->|"may tell on Kyle"| KY["'The fog machine is purring.'"]
  STRUCK["Theory at stage 4: present to the ghost light instead. 'Struck at nine.' (issue 198)"]:::planned
  JOB -.-> STRUCK

  NEXT{"The next morning, its first line: first match wins"}:::hub
  NEXT -->|"Seen ever had"| L1["'You can stop, you know. I will leave a light on.'"]
  NEXT -->|"the theory ended yesterday"| L2["'You looked at someone who was not there.' or 'You told Lou the world was ending.'"]
  NEXT -->|"day 4 or later"| L3["'You have done this day n times.'"]
  NEXT -->|"good night said"| L4["'You said good night. Then it was morning.'"]
  NEXT -->|"a casino night"| L5["'Last time it was a casino.'"]
  NEXT -->|"fog left"| L6["'Last time you left the fog machine.'"]
  NEXT -->|"otherwise"| L7["'You again. Same day.'"]
```

</details>

<details>
<summary>Spoiler: The Dog Situation</summary>

From [The Dog Situation](Storylines/The-Dog-Situation.md). The dogs reach into the HR file both ways, and a finished pack opens an HR escape.

```mermaid
flowchart TD
  classDef thanks fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef card fill:#fef9c3,stroke:#ca8a04,color:#713f12

  D0["A dog speaks: 'The dogs in this town talk.'"] --> D1{"Ask a dog to come, walk it to the office"}
  D1 -->|"a stray"| ST["HR file and record: half a mark off"]
  D1 -->|"an owned dog: 'Steal this dog.'"| OW["HR: a full mark. Technically A Felony"]
  D1 -->|"Gravy"| GR["Errand Something Sweet: a cupcake first"]
  ST --> PK
  OW --> PK
  GR --> PK
  PK{"Four dogs in the office"}
  PK --> CH["Chapters 1 to 6: THE ASSEMBLY ... THE BEAST IS TALL. 'YOU are the Beast.'"]
  CH --> HUNT["The pack hunts Dustin: turn around and be the adult"]
  HUNT --> DONE["Pack done: Lord Of The Fleas. Unlocks HR's dogs escape."]
  DONE --> Q{"Evening: 'Is tonight the show?'"}
  Q -->|"'You can come. Back row. You sit.'"| DT["The dogs: THANK YOU (given in the ending)"]:::thanks
  Q -->|"either other reply"| Q
  Q -->|"never invited"| FOUR["Card p2: 'Four dogs live in the technical director's office now.'"]:::card
```

</details>

## The arcs with no thank-you

<details>
<summary>Spoiler: The Casino (the headliner)</summary>

From [The Casino](Storylines/The-Casino.md). Holding all day costs 10 + 14 + 18 patience. A fold changes the town from the next act on.

```mermaid
flowchart TD
  classDef hub fill:#e0e7ff,stroke:#4f46e5,color:#1e1b4b,font-weight:bold
  classDef card fill:#fef9c3,stroke:#ca8a04,color:#713f12

  C0{"Morning: three rounds, then 'So! The showroom. Which way do I go?'"}
  C0 -->|"'The casino floor is through those doors.'"| HOUSE
  C0 -->|"hold, costs 10"| C1{"Afternoon: 'Is it a tournament?'"}
  C1 -->|"'Yes. It is a sitting tournament.'"| HOUSE
  C1 -->|"hold, costs 14"| C2{"Evening: 'Is the shrimp tower coming?'"}
  C2 -->|"'It is on its way. Table nine.'"| HOUSE
  C2 -->|"'I am too tired...'"| C2
  C2 -->|"third hold, costs 18"| THEATRE["casino = theatre: Front Of House"]
  C0 -.->|"never finished"| UNS["Card p3: she tipped the box office"]:::card

  HOUSE["casino = house: The House Always Wins"]
  HOUSE --> TOWN["From the next act: the marquee, the lobby, and a casino line each from Kyle, Marge, Lou, Bartholomew, Deb, Hank, the board, the cop. The improviser plays along."]
  HOUSE --> HC["Card p4: 'a casino for one night', card p2: the dealers' vests, and '(House Rules)' on the ending's name"]:::card
  THEATRE --> TC["Card p4: 'She thanked the Sapphire Sands. Nobody corrected her.'"]:::card
  HOUSE -.-> NEXT["Next day: the ghost light, 'Last time it was a casino.'"]:::hub
```

</details>

<details>
<summary>Spoiler: Gets The Credit (Other Dustin) and the inbox</summary>

From [Gets The Credit](Storylines/Gets-The-Credit.md) and [The Inbox](Storylines/The-Inbox.md). Nothing stops Other Dustin; the inbox is where most of his branches come from.

```mermaid
flowchart TD
  classDef thanks fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef card fill:#fef9c3,stroke:#ca8a04,color:#713f12

  OD["Other Dustin, all day: an email each act, and a line at the coffee shop each act from the afternoon"]
  OD --> CURT["Card, always: the director thanked 'Dustin'. A short man in a headset stood up."]:::card
  WD["Errand Wrong Dustin, from 'Re: Re: your dentist'"] --> FL["Card: the flowers were delivered to Dustin's office by mistake"]:::card
  OD -.-> WD
  FWD{"Forward an email to Other Dustin"} --> YES["He says YES for you: one card each, p3 (the set redesigned, the budget halved, nine hazers, a parade...)"]:::card
  IGN["An ignored email burns out in the evening"] --> ODA["Card p3: 'The technical director was Other Dustin.'"]:::card
  MM["The meeting by email, left to burn in act 2 or later"] --> MO["Card p3: 'He replied YES to all seven.' He ticks your job."]:::card
  SEEN["Ending Seen: 'The director thanked the other Dustin.'"]:::thanks
  OD -.-> SEEN
```

Other branches of the inbox, each ending in a card: Reply All (p3, and an HR mark that stays), inbox zero (p3 or p2), favours asked of Kyle (p3, p2 or p1), complaints to HR about somebody else (p3), and every email answered (p2). See [The Inbox](Storylines/The-Inbox.md).

</details>

<details>
<summary>Spoiler: The Production Meeting</summary>

From [The Production Meeting](Storylines/The-Production-Meeting.md). Sitting through it is what Marge's report needs.

```mermaid
flowchart TD
  classDef card fill:#fef9c3,stroke:#ca8a04,color:#713f12
  classDef pr fill:#fff7ed,stroke:#d97706,color:#7c2d12,stroke-dasharray:5 5

  AG["Pre-read: Marge's agenda, read"] -.->|"Sven's item is struck: six lines, not seven"| M
  UNI["Theory at stage 3: 'Re: the universe' to Marge, answered. An eighth item, costs nothing. (PR 231)"]:::pr
  UNI -.-> M
  M{"Afternoon, green room: seven lines, coffee in the quiet"}
  M -->|"sat through"| SAT["metSat: the job is done. Needed for Marge's report."]
  M -->|"walked out"| WALK["walkout: This Could Have Been An Email. Marge's 'gap' line."]
  M -->|"melted down"| MELT["Does not count: start it again"]
  M -->|"'Can this be an email?'"| MAIL{"Seven emails"}
  WALK -->|"sit through it later"| SAT
  WALK --> WC["Card p3: a follow-up meeting about the meeting he left"]:::card
  MAIL -->|"read to the end"| RD["The job is done, but no metSat. Card p1."]:::card
  MAIL -->|"burns, act 2 or later"| OTH["Other Dustin attends. Card p3."]:::card
  MAIL -->|"burns, 300 or more unread"| SNOW["The snowball: reply two hundred and eleven. Card p3."]:::card
  MAIL -->|"burns, otherwise"| WALK
```

</details>

<details>
<summary>Spoiler: The HR File: it picks the ending tier</summary>

From [The HR File](Storylines/The-HR-File.md). The **file** decides when HR comes; the **record** decides the tier. Other storylines feed both.

```mermaid
flowchart TD
  classDef hub fill:#e0e7ff,stroke:#4f46e5,color:#1e1b4b,font-weight:bold
  classDef card fill:#fef9c3,stroke:#ca8a04,color:#713f12
  classDef pr fill:#fff7ed,stroke:#d97706,color:#7c2d12,stroke-dasharray:5 5

  T["Trouble: shoves, throws, meltdowns, a stolen dog, Reply All, the Out of Office sign"] --> F["The file and the record go up"]
  S["A stray taken in"] --> F2["Both go down half a mark"]
  F --> P{"File at 5: HR's presentation in the office"}
  P -->|"sit through it"| PS["Marks off the file and the record. Costs email."]
  P -->|"melt down"| PW["Written up: the record +2 on top"]
  P -->|"shove the presenter, leave"| PR["Renegade exit: the file set to 3, the record kept"]
  SLIDE["Theory at stage 3: HR's existential slide, and its quiz (PR 231)"]:::pr
  SLIDE -.-> P

  PS --> REC
  PW --> REC
  PR --> REC
  F --> REC
  REC{"Places called: the day's record"}:::hub
  REC -->|"under 2"| GOOD["Professional"]
  REC -->|"2 or more"| REV{"Performance review"}
  REV -->|"sit through it"| UP["One band better than the record"]
  REV -->|"written up"| BAD["A File Of Its Own"]
  REV -->|"escape"| EX{"The exit least seen, of those unlocked"}
  EX --> X1["Conga: always"]
  EX --> X2["Blackout: having talked to Marge"]
  EX --> X3["Dogs: the pack done, two dogs or more"]
  EX --> X4["Swat: every other unlocked exit seen"]
  X1 --> BAND["The record's band, and a card for the way he left"]:::card
  X2 --> BAND
  X3 --> BAND
  X4 --> BAND
  REC -.->|"read at that moment"| P94["Marge's page 94"]
```

The bands: under 2 is **Professional**, 2 to under 5 is **Fine.**, 5 and over is **A File Of Its Own**. *Seen* ignores the tier.

</details>

## The Cosmic Landfill

<details>
<summary>Spoiler: The Cosmic Landfill: built, in review, and planned</summary>

From [The Cosmic Landfill](Storylines/The-Cosmic-Landfill.md). This is the one storyline that is still being built:

- **Built** (on `main`): the seed, THE THEORY in the notebook, the evidence and the four stages, the board, people's lines, the presentation at The Dead Mic and its two endings, and the Narrator after the show.
- **Written, not merged** (orange): the office's part, in [pull request 231](https://github.com/devinmlowe/dustin-simulator/pull/231) (issue [197](https://github.com/devinmlowe/dustin-simulator/issues/197)).
- **Planned** (grey): the stage's part, issue [198](https://github.com/devinmlowe/dustin-simulator/issues/198): the marquee, page 95, cue 17 and a third ending at the ghost light; and the restaged end of the show, issue [226](https://github.com/devinmlowe/dustin-simulator/issues/226).

```mermaid
flowchart TD
  classDef hub fill:#e0e7ff,stroke:#4f46e5,color:#1e1b4b,font-weight:bold
  classDef card fill:#fef9c3,stroke:#ca8a04,color:#713f12
  classDef pr fill:#fff7ed,stroke:#d97706,color:#7c2d12,stroke-dasharray:5 5
  classDef planned fill:#f3f4f6,stroke:#6b7280,color:#374151,stroke-dasharray:3 3

  subgraph SEED["The seed: the player has to pick it"]
    K1["Day 1, morning: Kyle's poem about fog"]
    K2["Later day: Kyle, 'Have I asked you this already?'"]
    RAT["After a reload: a rat spelled differently"]
  end
  K1 -->|"'True. That could have been written by AI.'"| OPEN
  K2 -->|"the same reply"| OPEN
  RAT --> OPEN
  NEVER["Never picked: none of it exists"]
  OPEN["THE THEORY opens: stage 1. The board goes up in the office."]:::hub

  OPEN --> EV["Evidence, each found once: doorframes, Kyle through a wall, a meltdown's subtitles, the painted hills, the mirror, the script, a dog, the taxi. Bonus: a rat after a reload, the same truck."]
  EV -->|"2 pieces"| S2["Stage 2: red string. Everybody has a line, once a day."]
  S2 -->|"4 pieces"| S3["Stage 3: 'It is a discarded one.'"]
  S3 -->|"6 pieces"| S4["Stage 4: 'Ready to present.' KYLE??? in the middle."]
  OPEN -.->|"Lou: 'Forget the theory.'"| DROP["Dropped for the day: no evidence, no lines. Pick the notebook page to pick it up."]
  DROP -.-> OPEN

  S3 --> BUILD["Email from the build server: deprecated, scheduled for archive"]:::pr
  BUILD -->|"ignored, or forwarded to Other Dustin"| ARCH["theory.archived"]:::pr
  S3 --> HRS["HR's existential slide"]:::pr
  S3 --> UNI["'Re: the universe' to Marge: an eighth meeting item"]:::pr
  S3 --> MARQ["The marquee changes its headliner"]:::planned
  S3 --> P95["Marge's report has a page 95"]:::planned
  MARQ -.->|"more evidence"| EV
  P95 -.->|"more evidence"| EV

  S4 --> LOU{"At The Dead Mic: 'Lou. I need to present something.'"}
  LOU --> PRES["Kyle wheels the board in. Dustin gives the theory, the room pulls toward the jukebox."]
  PRES --> CH{"The choice, no timer"}
  CH -->|"'OOOOORRRRRR...'"| BIT["theory.end = bit: he turns to camera. Lou pours the usual."]
  CH -->|"'...That's it. That's the theory.'"| LAND["theory.end = landfill: Lou, 'Huh.' Event Horizon"]
  BIT --> BC["Three cards p4, written first, so always shown"]:::card
  LAND --> LC["Two cards p4, written first, so always shown"]:::card
  ARCH -.->|"on a landfill day"| ARC["One more card p4: 'The universe was archived at 11:14 PM.'"]:::pr
  S4 --> GHOST{"With the ghost light on its mark: 'I need to present something.'"}:::planned
  GHOST --> STRUCK["theory.end = struck: 'It was still worth doing.' The Set Remembers"]:::planned
  STRUCK --> SC["Card p4: the ghost light heard the whole theory"]:::planned

  BC --> NIGHT
  LC --> NIGHT
  SC --> NIGHT
  NIGHT{"That night: has the Narrator followed this ending before?"}:::hub
  NIGHT -->|"no"| C17["Cue 17: a wireframe second, mannequins on the bows"]:::planned
  C17 --> NARR
  NIGHT -->|"no"| NARR["The Narrator: the colour drains, an old television, a studio camera's feedback on the drop, the monologue to camera. Then black."]
  NARR --> RESTAGE["Restaged: a seated house, the camera closes in on Dustin"]:::planned
  NARR --> CARDS["The ending cards. No show report: the next morning comes."]
  NIGHT -->|"yes"| USUAL["The curtain call and Marge's report, as usual"]

  CARDS --> AFTER["Next day: the stage and evidence carry over. The ghost light remembers the ending. Marge: 'Someone else was on my stage after the bows.' Lou can be asked again, for the other ending."]:::hub
  USUAL --> AFTER
```

Not part of *Seen*: the theory has no thank-you.

</details>

## Where the storylines meet

<details>
<summary>Spoiler: the convergences, in one place</summary>

The links between storylines, drawn from [Interactions](Interactions.md), which explains each one. An arrow means "changes".

```mermaid
flowchart LR
  classDef hub fill:#e0e7ff,stroke:#4f46e5,color:#1e1b4b,font-weight:bold

  KY["What Kyle Did"]
  MA["To The End"]
  LO["The Quiet One"]
  GL["Three Small Things"]
  DO["The Dog Situation"]
  CA["The Casino"]
  OD["Gets The Credit"]
  ME["The Production Meeting"]
  HR["The HR File"]
  ER["Errands"]
  TH["The Cosmic Landfill"]
  TM["Talking to Marge"]
  END["The ending"]:::hub
  NEXT["The next day"]:::hub

  GL -->|"tells on the fog machine"| KY
  ME -->|"sat through: needed for the report"| MA
  HR -->|"page 94 reads the record"| MA
  ER -->|"sandwich and form 12-B"| MA
  ER -->|"Gravy needs the cupcake"| DO
  ER -->|"Wrong Dustin is his"| OD
  DO -->|"strays and stolen dogs; the dogs' escape"| HR
  TM -->|"unlocks the blackout escape"| HR
  CA -->|"a casino line each, after a fold"| KY
  CA --> MA
  CA --> LO
  KY -->|"the seed"| TH
  TH -->|"present at stage 4; 'Forget the theory'"| LO
  TH -->|"the Narrator takes her report; her line next day"| MA
  TH -->|"a line each from stage 2"| OD

  KY --> END
  MA --> END
  LO --> END
  GL --> END
  DO --> END
  CA --> END
  OD --> END
  ME --> END
  HR -->|"the tier"| END
  ER --> END
  TH -->|"cards that always show"| END

  KY -->|"fog left"| NEXT
  GL -->|"good night"| NEXT
  CA -->|"a casino night"| NEXT
  TH -->|"stage, evidence, the ending"| NEXT
  END -->|"thank-yous add up to Seen"| NEXT
```

</details>

## Sources

The storyline pages, each of which cites its code: [What Kyle Did](Storylines/What-Kyle-Did.md), [To The End](Storylines/To-The-End.md), [The Quiet One](Storylines/The-Quiet-One.md), [Three Small Things](Storylines/Three-Small-Things.md), [The Dog Situation](Storylines/The-Dog-Situation.md), [The Casino](Storylines/The-Casino.md), [Gets The Credit](Storylines/Gets-The-Credit.md), [The Production Meeting](Storylines/The-Production-Meeting.md), [The HR File](Storylines/The-HR-File.md), [The Cosmic Landfill](Storylines/The-Cosmic-Landfill.md) and [The Inbox](Storylines/The-Inbox.md); and [Timeline](Timeline.md), [Interactions](Interactions.md), [Endings](Endings.md) and [The Loop](The-Loop.md). The order at the end of the day is `callPlaces()`, `afterBows()`, `endingLines()`, `startEnding()` and `endEnding()` in `src/main.js`. The unbuilt parts are from the open pull request and issues linked above.

When a storyline changes, change its diagram here in the same pull request.

## Planned / ideas

*(Empty.)*

<!-- backlinks:start -->
## Linked from

- [Dustin Simulator Wiki](../Home.md)
- [Interactions](Interactions.md)
- [Story](Story.md)
- [Storylines](Storylines/Storylines.md)
<!-- backlinks:end -->
