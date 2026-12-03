// ============================================================================
//  DUSTIN SIMULATOR — CAST & SCRIPT
//  Everything anyone says lives in this one file so it is easy to edit.
//
//  Line format: { t: 'what they say', s: stupidity (0-20, how much it hurts) }
//  A bare string is shorthand for { t: string, s: 8 }.
//
//  HOW TO ADD YOUR OWN IN-JOKES: scroll to "IN-JOKE STAND-INS" below. Those
//  four characters are invented placeholders. Rename them, rewrite their
//  lines, change their `look`, or copy one to add more people.
//
//  DOGS: scroll to DOGS / DOG_POOLS / PACK near the bottom. Same idea: every
//  dog, every dog thought, and the whole loading dock situation are data.
// ============================================================================

const L = (t, s = 8) => ({ t, s });

// zone names refer to rectangles defined in src/world/map.js (ZONES)
export const CAST = [
  // ------------------------------------------------------------ THEATRE ----
  {
    id: 'kyle', name: 'Kyle', role: 'Overeager Intern', zone: 'stage',
    look: { shirt: '#3fb7e8', pants: '#c9b37a', hair: '#e8d27a', skin: '#f2c9a4', face: 'vacant', height: 1.62, extra: 'lanyard' },
    voice: { pitch: 1.7, rate: 1.25 }, oblivious: 0.97, chatty: 1.5, follow: true, speed: 2.6,
    persona: 'Kyle, a relentlessly cheerful unpaid theatre intern who worships Dustin, understands nothing, and has already broken something he has not mentioned yet.',
    lines: [
      L("Hey Dustin! Quick question. What's a wrench?", 9),
      L("I labeled all the cables! They all say 'cable'.", 8),
      L('I organized the gel drawer by how the colors make me feel.', 9),
      L('Is stage left my left or your left? What if I turn around?', 8),
      L("I heard you shouldn't whistle backstage, so I've been humming really loud instead.", 7),
      L('I found a rope in the wings and pulled it. Is something supposed to be on the floor now?', 13),
      L("Do you want me to follow you around? I'm already doing it.", 8),
      L("I told the director you said yes. I don't remember the question.", 14),
      L('How tall do you have to be to be a technical director? Is it, like, a requirement?', 9),
      L('The fog machine looked thirsty so I gave it some juice.', 15),
      L('I coiled the cable around my elbow, just like you said never to do.', 11),
      L('I think I saw your wrench at the bar. Or it was a spoon. It was shiny.', 6),
      L("I'm writing down everything you say. So far I have 'no' forty times.", 7),
    ],
  },
  {
    id: 'director', name: 'Bartholomew', role: 'Director With A Vision', zone: 'house',
    look: { shirt: '#2b2b33', pants: '#3a3a44', hair: '#d8d8d8', skin: '#e9b995', face: 'smug', height: 1.7, extra: 'scarf' },
    voice: { pitch: 0.9, rate: 0.85 }, oblivious: 0.85, chatty: 1.4,
    persona: 'Bartholomew Finch-Wexler, a pretentious community theatre director who makes physically impossible requests with total serenity and believes budgets are a state of mind.',
    lines: [
      L("I want the entire set to float. Not hang. Float. Do you see the difference? I don't, but I feel it.", 14),
      L('Can the rain be real, but dry?', 12),
      L('The second act needs a real horse. Or the idea of a horse. Budget whichever is cheaper.', 12),
      L("I've rewritten the ending. It now takes place underwater. We open Friday.", 16),
      L('I had a dream the stage was round. Make it round.', 12),
      L('Is there a way to make the blackout brighter?', 13),
      L("It should only take five minutes. I don't know what it involves, but five minutes.", 15),
      L("Can't you just build it out of something that doesn't weigh anything or cost anything?", 14),
      L("I'm not a technical person, but have you tried making it better?", 13),
      L('The wall is perfect. Move it four inches. No. Back. Perfect. Why did you move it?', 14),
      L("Theatre is a collaboration. I'll have the ideas, and you'll have the problems.", 15),
    ],
  },
  {
    id: 'sven', name: 'Sven', role: 'Lighting Designer', zone: 'house',
    look: { shirt: '#111118', pants: '#111118', hair: '#f0f0f0', skin: '#f4d3b5', face: 'glasses', height: 1.74, extra: 'beret' },
    voice: { pitch: 0.75, rate: 0.8 }, oblivious: 0.7, chatty: 1.0,
    persona: 'Sven, a dreamy lighting designer who describes light only in feelings and has never once turned in paperwork.',
    lines: [
      L('Can you make it more blue, but warmer?', 12),
      L("I need forty more lights. I don't know where. Just... up.", 12),
      L('This cue should feel like a Tuesday.', 10),
      L('The darkness is too dark. I want a lighter dark.', 12),
      L('Can the spotlight follow him before he moves?', 11),
      L('What if all the lights were just one very big light?', 10),
      L("I don't do paperwork. The plot is in my heart.", 13),
      L('I love what you did with the focus. Undo it.', 12),
    ],
  },
  {
    id: 'marge', name: 'Marge', role: 'Stage Manager', zone: 'wingR',
    look: { shirt: '#22222a', pants: '#22222a', hair: '#6b3f1f', skin: '#d9a57e', face: 'flat', height: 1.6, extra: 'headset' },
    voice: { pitch: 1.1, rate: 1.15 }, oblivious: 0.6, chatty: 0.9,
    persona: 'Marge, a stage manager who is terrifyingly organized about the wrong things and speaks entirely in schedule updates and passive-aggressive email phrases.',
    lines: [
      L("We're at places in five. We've been at places in five since nine A.M.", 7),
      L('I put it in the report. You read the report. Everyone reads the report.', 7),
      L('Per my last email, which I sent to the wrong Dustin.', 9),
      L('The meeting about the schedule has been rescheduled to during the other meeting.', 11),
      L('I need you in two places at once at seven. Please confirm.', 11),
      L('Somebody ate my prop sandwich. That sandwich was from nineteen ninety-eight.', 6),
      L("Thank you, five. ... You're supposed to say thank you, five.", 6),
      L("There's a production meeting in the green room. It started an hour ago. It also hasn't started.", 9),
    ],
  },
  {
    id: 'chadwick', name: 'Chadwick', role: 'Leading Man', zone: 'stage', actor: true,
    look: { shirt: '#e8e2cf', pants: '#5a4632', hair: '#3a2a1a', skin: '#e9b995', face: 'smug', height: 1.72 },
    voice: { pitch: 0.8, rate: 0.95 }, oblivious: 0.75, chatty: 1.2,
    persona: 'Chadwick, a community theatre leading man who believes he is one phone call from Broadway and treats every technician as his personal assistant.',
    lines: [
      L('Where do I stand? No, emotionally.', 10),
      L("My character wouldn't use a door. Can I enter through the wall?", 12),
      L('Can you turn me up in the monitor? I can hear the other people.', 11),
      L("I taped my microphone to my shoe so it wouldn't show.", 13),
      L('Is the spotlight supposed to be this in my eyes?', 9),
      L('I do my own stunts. Where are the stunts?', 9),
      L("I improved my prop. It's wet now.", 12),
      L('Do you have a second? I need you to watch me do the speech and say nothing.', 10),
    ],
  },
  {
    id: 'brynleigh', name: 'Brynleigh', role: 'Ingenue', zone: 'stage', actor: true,
    look: { shirt: '#f08fc0', pants: '#7a5ab5', hair: '#f7e08a', skin: '#f6d6bf', face: 'lashes', height: 1.58, hairStyle: 'long' },
    voice: { pitch: 1.8, rate: 1.1 }, oblivious: 0.8, chatty: 1.2,
    persona: 'Brynleigh, a bubbly young actor who thinks backstage is a mysterious place where shy people live, and who moves her own spike marks.',
    lines: [
      L('I moved my glow tape mark. It was in the wrong place for my journey.', 13),
      L('Is this the real stage or the practice stage?', 10),
      L('My mic pack fell in the toilet, but only a little.', 15),
      L("Can the set be quieter when it moves? It's upstaging me.", 11),
      L("I'm allergic to the color green. Emotionally.", 9),
      L('Do you guys, like, work here? Or do you just hang out in the dark?', 12),
      L('I plugged my phone into the light board. It said no.', 14),
    ],
  },
  {
    id: 'gerald', name: 'Gerald', role: 'Old Pro', zone: 'stage', actor: true,
    look: { shirt: '#7d6a52', pants: '#4a4036', hair: '#eeeeee', skin: '#e3b59a', face: 'mustache', height: 1.66, hairStyle: 'bald' },
    voice: { pitch: 0.5, rate: 0.75 }, oblivious: 0.9, chatty: 0.8, speed: 1.1,
    persona: 'Gerald, an ancient actor who has done theatre for sixty years, remembers none of it accurately, and loses track of every sentence halfway through.',
    lines: [
      L("In my day we didn't have lights. We just acted brighter.", 9),
      L('I worked with a fella once. Tall. Not you, though.', 7),
      L("I've been doing this forty years and I have never once known where the exit is.", 8),
      L('Son, the secret to theatre is... what was I saying. Hold my teeth.', 9),
      L('You remind me of a stagehand I knew in sixty-two. Terrible man.', 8),
      L('Is this the matinee? It feels like a matinee. What year is the matinee?', 8),
    ],
  },
  {
    id: 'board', name: 'Mrs. Pennington-Voss', role: 'Board Member', zone: 'admin',
    look: { shirt: '#8e3b8e', pants: '#3b2a4a', hair: '#c9c9d9', skin: '#f0cdb4', face: 'glasses', height: 1.55, hairStyle: 'bun', extra: 'clipboard' },
    voice: { pitch: 1.4, rate: 0.9 }, oblivious: 0.9, chatty: 1.0,
    persona: 'Mrs. Pennington-Voss, a wealthy theatre board member who has never been backstage, assumes Dustin is the janitor, and wants everything bigger for less money.',
    lines: [
      L('The board feels the budget should be smaller, but the show should be bigger.', 15),
      L('Do we really need electricity for every performance?', 14),
      L('My nephew has a laptop. Could he do the lights?', 14),
      L("Are you the janitor? There's a situation in the lobby. Also, hello.", 13),
      L("We've sold the naming rights to your office. It's a vape shop now.", 12),
      L('Could the volunteers build the set? They have such spirit.', 12),
      L("I've never understood what you do, but I'm told it's expensive.", 13),
      L('We need you to fill out a form explaining why you need the forms.', 11),
    ],
  },
  {
    id: 'deb', name: 'Deb', role: 'Volunteer Parent', zone: 'lobby',
    look: { shirt: '#f0a23c', pants: '#4f6fa8', hair: '#8a4b22', skin: '#f2c9a4', face: 'vacant', height: 1.6, hairStyle: 'bob' },
    voice: { pitch: 1.5, rate: 1.2 }, oblivious: 0.85, chatty: 1.3,
    persona: 'Deb, an unstoppable volunteer parent who solves problems nobody has with hot glue and confidence.',
    lines: [
      L('My husband has a drill. Should he just come by and fix the theatre?', 12),
      L("I brought forty-five cupcakes for the lighting booth. Where's the oven?", 8),
      L("Is my daughter's solo going to be louder than the other children? I'll pay.", 11),
      L("I painted the set last night as a surprise. It's beige now. All of it.", 17),
      L('I hot-glued the costumes to the kids. To save time.', 14),
      L("I can run the spotlight! I'm great with flashlights.", 10),
      L('I rearranged your tool room by color. You had a lot of gray.', 14),
    ],
  },
  {
    id: 'fabrizio', name: 'Fabrizio', role: 'Costume Designer', zone: 'costume',
    look: { shirt: '#c43c6a', pants: '#1e1e28', hair: '#1a1a1a', skin: '#c98f6a', face: 'smug', height: 1.68, extra: 'scarf' },
    voice: { pitch: 1.2, rate: 0.9 }, oblivious: 0.7, chatty: 0.8,
    persona: 'Fabrizio, a dramatic costume designer who considers pockets, zippers, and deadlines to be vulgar.',
    lines: [
      L('The costume has no pockets, no zipper, and no way in. It is art.', 11),
      L('Can the lights avoid touching the fabric? Visually.', 12),
      L('I need the actor shorter by Thursday.', 11),
      L('I dyed everything. The sink is involved now. And the hallway.', 12),
      L('The quick change is four seconds. The dress has ninety buttons. Figure it out.', 13),
    ],
  },

  // --------------------------------------------------------------- TOWN ----
  {
    id: 'skye', name: 'Skye', role: 'Barista', zone: 'coffee', stay: true,
    look: { shirt: '#2f6b4f', pants: '#2a2a2a', hair: '#7a4fd0', skin: '#f0cdb4', face: 'flat', height: 1.63, hairStyle: 'bun', extra: 'apron' },
    voice: { pitch: 1.3, rate: 0.9 }, oblivious: 0.8, chatty: 0.9,
    persona: 'Skye, a bored barista who has never gotten a customer name right and upsells drinks that are mostly air.',
    lines: [
      L('Large black coffee for... Justin? Dusty? Destiny?', 8),
      L("We're out of coffee. We do have a deconstructed oat mist.", 10),
      L('Do you want room for cream, or room for improvement?', 7),
      L('Oh, you work at the theatre! Do you get to keep the costumes?', 9),
      L("That'll be eleven dollars. The tip screen is going to ask you a question.", 9),
      L("Name for the order? ... I'm just going to put 'Tall'.", 9),
    ],
  },
  {
    id: 'hank', name: 'Hank', role: 'Hardware Store Guy', zone: 'hardware', stay: true,
    look: { shirt: '#c0392b', pants: '#4a5a3a', hair: '#5a5a5a', skin: '#d9a57e', face: 'mustache', height: 1.7, extra: 'apron' },
    voice: { pitch: 0.6, rate: 0.9 }, oblivious: 0.9, chatty: 1.0,
    persona: 'Hank, a hardware store owner who is certain that gaff tape is just duct tape with a fancy name and who answers every request with a different product.',
    lines: [
      L("Gaff tape? Sure. Aisle three. It's called duct tape.", 14),
      L("It's the same thing. It's tape.", 15),
      L('You theatre folks sure buy a lot of black paint. Ever try a color?', 8),
      L("This wrench has a lifetime warranty. Yours or the wrench's, whichever comes first.", 6),
      L('You need a three-eighths bolt? Best I can do is a different bolt.', 10),
      L('What are you building? A play? How many square feet is a play?', 10),
    ],
  },
  {
    id: 'lou', name: 'Lou', role: 'Bartender (Reasonable)', zone: 'bar', stay: true, calming: true,
    look: { shirt: '#3a3a3a', pants: '#1e1e1e', hair: '#2a2a2a', skin: '#b98060', face: 'flat', height: 1.75, extra: 'apron' },
    voice: { pitch: 0.6, rate: 0.85 }, oblivious: 0, chatty: 0.3,
    persona: 'Lou, a calm bartender and the only reasonable person in town. Lou says very little, all of it sensible and dry, and is quietly on Dustin\'s side.',
    lines: [
      L('The usual?', 0),
      L('You look like you had a production meeting.', 0),
      L("I didn't ask. I'm not going to ask.", 0),
      L('Kyle was in here looking for you. I told him you moved to Canada.', 0),
      L('You left a wrench here last night. Or somebody did. It had your name on it. In gaff tape.', 0),
      L("Machine in the corner's free. Nobody else gets past wave three.", 0),
    ],
  },
  {
    id: 'cop', name: 'Officer Dunley', role: 'Local Law Enforcement', zone: 'street',
    look: { shirt: '#27407a', pants: '#1b2a4a', hair: '#3a2a1a', skin: '#e9b995', face: 'mustache', height: 1.72, extra: 'cap' },
    voice: { pitch: 0.7, rate: 0.95 }, oblivious: 0.85, chatty: 1.0,
    persona: 'Officer Dunley, a small-town cop who is deeply suspicious of anyone dressed in all black carrying tools, yet has seen Dustin do exactly that every day for nine years.',
    lines: [
      L('Sir, is that your ladder? Do you have a license for that height?', 10),
      L('We got a report of a suspicious individual dressed all in black, carrying tools, entering a theatre. Every day. For nine years.', 10),
      L("You can't park a set here.", 9),
      L('I did a play once. I was a tree. Nobody thanked me for my service.', 7),
      L("Is that a wrench, or are you just... no, it's a wrench. Carry on.", 7),
      L("I'm going to need you to keep the drama inside the building.", 9),
    ],
  },
  {
    id: 'local1', name: 'Local Man', role: 'Has Questions', zone: 'street',
    look: { shirt: '#6aa84f', pants: '#7a6a52', hair: '#4a3a2a', skin: '#e9b995', face: 'vacant', height: 1.7, extra: 'cap' },
    voice: { pitch: 0.9, rate: 1.0 }, oblivious: 0.8, chatty: 1.1, pool: 'towns',
    persona: 'a friendly townsperson who has no idea what a technical director is and assumes all theatre people are actors.',
    lines: [],
  },
  {
    id: 'local2', name: 'Woman With Opinions', role: 'Saw A Play Once', zone: 'park',
    look: { shirt: '#d05a5a', pants: '#3f3f58', hair: '#b06a2a', skin: '#f2c9a4', face: 'glasses', height: 1.6, hairStyle: 'bob' },
    voice: { pitch: 1.4, rate: 1.05 }, oblivious: 0.85, chatty: 1.1, pool: 'towns',
    persona: 'a townsperson with strong opinions about a play she saw once in 1994 and nothing since.',
    lines: [],
  },
  {
    id: 'jogger', name: 'Jogger', role: 'Jogging In Place', zone: 'park', speed: 3.2,
    look: { shirt: '#f5e642', pants: '#222222', hair: '#222222', skin: '#a8754f', face: 'vacant', height: 1.76 },
    voice: { pitch: 1.1, rate: 1.4 }, oblivious: 0.8, chatty: 0.9, pool: 'towns',
    persona: 'a jogger who never stops jogging in place while asking breathless questions about what Dustin does for a living.',
    lines: [],
  },

  // ---------------------------------------------------- IN-JOKE STAND-INS --
  // PLACEHOLDERS — invented characters. Replace with your real in-jokes.
  {
    id: 'trent', name: 'Trent', role: 'Used To Do Sound For A Band', zone: 'barFloor', inJoke: true,
    look: { shirt: '#30303a', pants: '#2a3a5a', hair: '#5a3a1a', skin: '#e9b995', face: 'smug', height: 1.73, hairStyle: 'long', extra: 'cap' },
    voice: { pitch: 0.8, rate: 1.0 }, oblivious: 0.9, chatty: 1.2,
    persona: 'Trent, a guy at the bar who once ran sound for his friend\'s band and now gives unsolicited audio advice to professionals.',
    lines: [
      L("I ran sound for my buddy's band. You want me to fix your mix?", 12),
      L('You know what that room needs? More subs.', 11),
      L("I've got a guy who can get you cables. They're hot. Temperature-wise.", 9),
      L('Analog just sounds warmer. I read that on a forum in two thousand six.', 9),
    ],
  },
  {
    id: 'carol', name: 'Aunt Carol', role: 'Posts Reviews Online', zone: 'lobby', inJoke: true,
    look: { shirt: '#7fb8d8', pants: '#8a7a9a', hair: '#d9c9a9', skin: '#f0cdb4', face: 'glasses', height: 1.57, hairStyle: 'bob' },
    voice: { pitch: 1.6, rate: 0.95 }, oblivious: 0.9, chatty: 1.1,
    persona: 'Aunt Carol, who reviews every show online without attending and holds Dustin personally responsible for the parking.',
    lines: [
      L("I gave the show two stars. I haven't seen it.", 12),
      L('It was too dark in the scene where the lights were off.', 13),
      L('The parking was terrible. I mentioned you by name.', 11),
      L('I clapped at the wrong time, and frankly that is on the lighting.', 12),
    ],
  },
  {
    id: 'steve', name: 'Steve', role: 'From The Rental House', zone: 'dock', inJoke: true,
    look: { shirt: '#e07a2a', pants: '#3a3a3a', hair: '#1a1a1a', skin: '#c98f6a', face: 'flat', height: 1.69, extra: 'clipboard' },
    voice: { pitch: 0.85, rate: 1.1 }, oblivious: 0.8, chatty: 1.0,
    persona: 'Steve from the equipment rental house, who insists all rented gear was due back yesterday and was already broken, by Dustin, before it was delivered.',
    lines: [
      L("That gear's due back yesterday. Also it was broken when we gave it to you. Also you broke it.", 13),
      L('I dropped off the truss. Some of it. It is a kit now.', 12),
      L("Sign here. And here. Don't read it.", 9),
      L('We were out of the thing you ordered, so I brought a louder one.', 11),
    ],
  },
  {
    id: 'otherdustin', name: 'Other Dustin', role: 'Gets All Your Email', zone: 'coffeeFloor', inJoke: true,
    look: { shirt: '#f2f2f2', pants: '#c9b37a', hair: '#e8d27a', skin: '#f6d6bf', face: 'vacant', height: 1.5 },
    voice: { pitch: 1.5, rate: 1.1 }, oblivious: 0.95, chatty: 1.2,
    persona: 'Other Dustin, a short, sunny man also named Dustin who receives all of Dustin\'s work email by mistake and replies to it enthusiastically.',
    lines: [
      L('Dustin! I got your emails again! I said yes to all of them.', 13),
      L('Your dentist says hi. I went. It seemed easier.', 9),
      L("I approved the budget thing. I don't know what a hazer is, but we have nine now.", 15),
      L('People keep telling me how tall I am over email. That is you, right?', 8),
    ],
  },

  // ------------------------------------------------------------ ODDITIES ---
  {
    id: 'mannequin', name: 'Mannequin', role: 'Probably Not Alive', zone: 'costume', statue: true,
    look: { shirt: '#d8c8a8', pants: '#d8c8a8', hair: '#d8c8a8', skin: '#d8c8a8', face: 'blank', height: 1.7, hairStyle: 'bald' },
    voice: { pitch: 0.3, rate: 0.6 }, oblivious: 1, chatty: 0.5,
    persona: 'a costume shop mannequin that speaks rarely, flatly, and unsettlingly, as though nothing about a talking mannequin is unusual.',
    lines: [
      L('I am not in the union.', 4),
      L('Please button me.', 4),
      L('I saw what the intern did.', 5),
      L('I have been wearing this since the previous administration.', 4),
    ],
  },
];

// Shared pools ---------------------------------------------------------------

export const POOLS = {
  // Some people shove back. The cop, and anyone paid to stand near a legend.
  shoveBackCop: [
    "That's assaulting an officer. This is assaulting a technical director. Now we're even.",
    'Sir. I took a weekend seminar for exactly this.',
    'Do NOT make me fill out a form.',
    "I've got a whistle and I'm not afraid to use it. Shove.",
    'That was a warning shove. The next one comes with paperwork.',
  ],
  shoveBackGuard: [
    'Ms. Minestrone does not do shoving. I do.',
    'The rider says no touching. It says nothing about me touching.',
    'Sir. The casino has a strict policy.',
    'Step away from the talent. Further. Thank you.',
    'I am paid by the shove.',
  ],
  shovedBackDustin: ['Oh, come ON.', 'Okay. Fair.', 'I am a HEAD of DEPARTMENT.', 'Noted.', 'That one I earned.'],
  towns: [
    L('Have you been in anything I have seen?', 11),
    L('So what do you actually do? Like, during the day?', 11),
    L('Oh, theatre! I love movies.', 10),
    L("Technical director. So you're like the I.T. guy for plays?", 12),
    L('Do you know anyone famous? Do they know you?', 9),
    L("My kid's in a play. Do you know him? He's a kid.", 9),
    L('Must be fun getting paid to play pretend. Wait, you get paid?', 12),
    L("Is it true you can't say Macbeth? MACBETH. Did something happen?", 10),
    L("Can you get me free tickets? What's the show? Doesn't matter.", 9),
    L('I could never do what you do. What is it?', 10),
    L('When does the theatre season start? Is it like deer season?', 9),
  ],
  height: [
    L("How's the weather up there?", 12),
    L('You must play basketball.', 12),
    L("Wow, you're tall. Has anyone told you?", 11),
    L('Can you reach that for me? No, nothing specific. Just reach.', 10),
    L('Do you have to duck through doors? ... You missed one.', 10),
    L('How tall ARE you? In feet. No, in regular feet.', 11),
  ],
  ginger: [
    L('Is that your real hair color?', 11),
    L("Are you Irish? My neighbor's Irish. Do you know him?", 10),
    L('Red hair, huh. Do you sunburn at night?', 10),
    L("You look like a tall version of a guy who isn't tall.", 9),
  ],
  ow: [
    'Ow! My everything!', 'I am okay! I landed on my talent!', 'H.R. will hear about this!',
    'Wheeee— oh no.', "That's assault! ...Do it again, I wasn't ready.", 'I think I saw the fly loft.',
    'Is this part of the show?', 'I regret nothing. I regret some of it.', 'Clear!',
  ],
  deflate: [
    "Oh. Okay. I'll... go stand over there.", 'Wow. Okay. I was just asking.',
    "I'm telling the stage manager.", 'You theatre people are so intense.', 'Noted. Hurtful, but noted.',
  ],
  doubledown: [
    "I don't get it. Anyway—", "Ha! You're so funny. So is that a yes?", 'Okay, but hear me out.',
    'Right, right. But what if you did it anyway?', "I'm going to ask you again later in a different voice.",
    'So we agree.', "I'll take that as a maybe-yes.",
  ],
  sighReact: [
    'Did you just sigh at me?', 'Was that a sigh, or is the fog machine leaking?',
    "Somebody's grumpy.", 'You should smile more.', 'Big breath! Good for you.',
  ],
  getup: ['Anyway.', 'As I was saying.', 'Walk it off.', 'I meant to do that.'],
};

// Dustin ---------------------------------------------------------------------

export const DUSTIN = {
  sighs: [
    'Hhhhhhhh.', '...Unbelievable.', 'Mm.', 'Sure.', 'Why.', "I should've been a plumber.",
    'Twenty more years till retirement.', 'Great. Fantastic.', 'Every day.',
  ],
  replies: [
    'No.', "Sure. And I'd like a pony.", "That's not a thing. That has never been a thing.",
    'Write that down. Then throw it away.', 'Have you tried thinking about it for one second?',
    'Physics says no. I also say no.', "I'll add it to the list. The list is a trash can.",
    "Great idea. Let's not.", 'Uh huh. Put it in the report.', 'I have a wrench and very little patience.',
    "Cool. Who's paying for that?", "That's a tomorrow problem, and tomorrow I'm calling in sick.",
    'Wow. Okay. No.', "I'm sure that made sense in your head.",
    'Let me check with the laws of gravity and get back to you.',
    "It's fine. Everything's fine. Go stand over there.", 'Did you read the email? There was an email.',
    'Absolutely. Right after never.', 'If I say yes, will you stop talking?', 'Bold. Wrong, but bold.',
    'I need you to go ask literally anyone else.', "That's above my pay grade. Everything is.",
    "I've seen things you people wouldn't believe. This is one of them.",
    "I'm going to go look at a wall for a while.",
  ],
  bonks: ['Ow.', 'Every. Time.', 'Who builds doors this short.', 'Son of a—', 'Yep.', 'Great.'],
  // said after walking into a doorframe: the hint is that ducking exists
  duck: [
    'You would think I would learn to duck.', 'Duck. I keep meaning to duck.', 'Six foot five. Doors are six foot four. Duck, Dustin.',
    'One day I will remember to duck.', 'Should have ducked.', 'The door has not moved in forty years. I could duck.',
    'Note to self: duck.', 'Every doorway in this building. Duck. Just duck.',
  ],
  pet: ['Hey, cat.', "You're the only one here with any sense.", 'Good cat.'],
  wake: [
    'the dumpster. He does not want to talk about it.',
    'the roof. Nobody knows how. The ladder is gone.',
    'the fountain. His socks are wet.',
    'the back of the truck. It was not locked.',
    'center stage. In the dark. Alone. Nice.',
    'the catwalk. A pigeon is judging him.',
    'the bar. Lou says he was only gone a minute.',
  ],
};

// The Diva (not-so-secret boss) ------------------------------------------------
// An affectionate parody: a legendary showbiz belter who has been told by her
// agent that tonight's gig is the grand opening of a casino. It is not.

export const DIVA = {
  id: 'diva', name: 'Lyza Minestrone', role: 'Legend. Here For The Casino.', zone: 'lobby',
  look: { shirt: '#d0182c', pants: '#111111', hair: '#101014', skin: '#f2cdb0', face: 'lashes', height: 1.57, hairStyle: 'pixie', extra: 'sequins' },
  voice: { pitch: 1.25, rate: 1.05 }, oblivious: 1, chatty: 1.0,
  persona: 'Lyza Minestrone, a warm, dazzling, larger-than-life showbiz legend who calls everyone "darling". Her agent Morty told her tonight is the grand opening of the Sapphire Sands Casino. It is actually a small community theatre, but nothing anyone says can convince her: every explanation becomes further proof that it is a casino. She thinks Dustin is the pit boss.',
  idle: [
    L('Darling, where are the slot machines? I can hear them. I can always hear them.', 12),
    L("Is this the baccarat room? It's very... carpeted.", 11),
    L('I was promised a shrimp tower. I see no tower. I see no shrimp.', 11),
    L('What time does the roulette open, darling? I feel lucky. I always feel lucky.', 12),
    L('Somebody tell the pit boss I have arrived. The tall one. With the hair.', 12),
  ],
  onStage: [
    L("Thank you, Sapphire Sands! Don't forget to tip your dealers!", 9),
    L('This next number goes out to table nine. Let it ride, darlings!', 9),
    L('What a gorgeous casino! You can barely see the machines!', 9),
  ],
  guard: ['Ms. Minestrone does not do shoving.', 'Step away from the talent.', "The rider says no touching. And a casino."],
  twirl: ['Ooh, choreography!', 'A lift! I love a lift!'],
  // Each round: her line, then three things Dustin can say, each with her answer.
  rounds: [
    {
      say: 'Darling! Finally, someone in uniform. Where is the casino floor? I open the Sapphire Sands tonight.',
      opts: [
        ['This is a theatre.', 'A theatre INSIDE the casino! How glamorous. Which way to the baccarat?'],
        ['There is no casino.', "That's exactly what a casino would say. Very discreet. I love it."],
        ['Ma\'am. Look around you.', "I am looking, darling. I see lights, I see carpet, I see a man who's losing. It's a casino."],
      ],
    },
    {
      say: 'Now, where do I pick up my chips? My contract says five thousand in chips and a shrimp tower.',
      opts: [
        ['We have a concession stand. It sells one kind of cookie.', 'A high-roller cookie! Put it on my room.'],
        ["You're here to sing. On a stage. In a community theatre.", 'Community! Yes. A casino is a community. Of people who believe.'],
        ['Who told you this was a casino?', "My agent, Morty. Morty has never been wrong. Morty also thinks I'm in Reno."],
      ],
    },
    {
      say: 'And YOU must be the pit boss. So tall! You can see all the cheaters from up there.',
      opts: [
        ['I am the technical director.', 'Of the casino. Wonderful. Direct me, technically, to the slots.'],
        ['I build scenery.', 'And what scenery! That one is a slot machine, yes? It took my quarter.'],
        ['[Point at the sign that says THEATRE]', 'Thee-ah-truh. That is French for casino, darling.'],
      ],
    },
  ],
  final: {
    say: 'So! The showroom. Which way do I go?',
    giveUp: ['...The casino floor is through those doors. Break a leg.', "I KNEW it. You're a doll. Deal me in, maestro!"],
    insist: [
      ['It is NOT a casino.', "Ha! He's doing a bit. I love a bit. So, the showroom?"],
      ['Please. I am begging you. It is a theatre.', 'Begging! At a casino! Darling, we have all been there. The showroom?'],
    ],
  },
};

// Production meeting barrage (green room table) --------------------------------

export const MEETING = [
  ['director', "Before we start, I'd like to restart the design process."],
  ['marge', 'Item one: why are we behind. Item two: more meetings about item one.'],
  ['sven', "I haven't started, but I'm almost done."],
  ['fabrizio', "The costumes are finished. They're for the wrong show, but they're finished."],
  ['board', "Can we do all this for half? And by 'this' I mean twice as much."],
  ['director', "Dustin, you've been quiet. I'm going to take that as enthusiasm."],
  ['marge', "Great meeting. Let's schedule a follow-up to discuss what we decided. Which was nothing."],
];

export const GHOST_LIGHT = [
  'I have seen every show. They were all too long.',
  'Someone left the work lights on in nineteen eighty-four. It was me.',
  'Do not strike the set. The set remembers.',
  'Tell Kyle I know what he did to the fog machine.',
  'Places. Places. Places.',
];

export const LOADING_TIPS = [
  'TIP: Gaff tape is not duct tape. Nobody at the hardware store agrees.',
  'TIP: Duck for doors. Or do not. Dustin never does.',
  'TIP: The booth is quiet. That is why they keep the door so far away.',
  'TIP: If a physics object vibrates, that is its way of saying hello.',
  'TIP: Glitches are features. Features are also glitches.',
  'TIP: Kyle can find you anywhere. Walls are a suggestion to Kyle.',
  'TIP: Pet the cat. The cat has never asked you a question.',
];

// ============================================================================
//  DOGS
//  Strays, and a few dogs who are not strictly strays. They can talk. They
//  think like dogs. Collect enough of them and they gather at the loading
//  dock, where they will try to build a society. It does not go well.
//
//    at      where the dog starts: [x, z] (see src/world/map.js)
//    owner   id of someone in CAST. Taking that dog is stealing.
//    wants   a prop type Dustin must be holding before the dog will come
//    look    fur / alt colours, size, long (body length), leg (leg height),
//            ears 'flop' | 'up', extra 'sweater' | 'bow' | 'vest' | 'bandana'
// ============================================================================
export const DOGS = [
  {
    id: 'biscuit', name: 'Biscuit', role: 'Stray. Very Good.', at: [-33, 3.5],
    look: { fur: '#d9a441', alt: '#b07a22', size: 1.05, ears: 'flop' }, voice: { pitch: 1.3, rate: 1.2 },
    persona: 'Biscuit, a golden stray dog: earnest, fair-minded, and thrilled by any rule he has just learned.',
    lines: [
      'Hello! You are a tall one! I have decided you are my favourite.',
      'I found a stick today. I do not have it now. It was the best stick.',
      'Are you sad? You smell like sighing. I will stand near you about it.',
      'I know sit. I know stay. I am doing neither! But I know them.',
    ],
  },
  {
    id: 'pickles', name: 'Sergeant Pickles', role: 'Stray. Small. Furious.', at: [-22.6, 21.9],
    look: { fur: '#c9b28a', alt: '#6a4a2a', size: 0.62, ears: 'up', leg: 0.16 }, voice: { pitch: 2, rate: 1.35 },
    persona: 'Sergeant Pickles, a tiny, furious stray dog who believes he is enormous and at war with pigeons, trucks and sitting down.',
    lines: [
      'I am small but I am MANY. In my heart I am nine dogs.',
      'That pigeon looked at me. I have declared war on the pigeon.',
      'You are very tall. I could take you. I choose not to. Today.',
      'I bark at the truck every day, and every day it leaves. I am undefeated.',
    ],
  },
  {
    id: 'gravy', name: 'Gravy', role: 'Stray. Large. Stationary.', at: [41, -4.5], wants: 'cupcake',
    wantLine: 'I would come. But I am lying down, and you do not have a cupcake. I can smell that you do not.',
    look: { fur: '#8a5a34', alt: '#f0e6d2', size: 1.5, ears: 'flop', long: 1.1 }, voice: { pitch: 0.7, rate: 0.95 },
    persona: 'Gravy, a huge, slow, gentle stray dog who thinks only about food and lying down, and leans on everyone.',
    lines: [
      'I am Gravy. I was going to stand up. Then I did not.',
      'Do you have food? You look like a person who had food once.',
      'I ate a thing. I do not know what it was. It was a mistake and I would do it again.',
      'You are warm. I am going to lean on you now. This is happening.',
    ],
  },
  {
    id: 'waffles', name: 'Professor Waffles', role: 'Stray. Has Theories.', at: [-22, -12],
    look: { fur: '#d8c3a0', alt: '#3a2e26', size: 0.78, ears: 'flop', leg: 0.17, extra: 'sweater', extraColor: '#3f6fb5' }, voice: { pitch: 1.1, rate: 1.05 },
    persona: 'Professor Waffles, a wheezy stray pug in a little sweater who thinks hard, is usually right, and is never listened to.',
    lines: [
      'I have been thinking. It hurt. I am going to keep doing it.',
      'The round bright thing in the sky follows me at night. I have told the others. Nobody listens.',
      'My sweater has a pocket. I do not have hands. This is the great sadness of my life.',
      'I have a theory about the vacuum. It is not alive. It is only angry.',
    ],
  },
  {
    id: 'noodle', name: 'Noodle', role: 'Stray. Long.', at: [2.5, 32.4],
    look: { fur: '#7a4a2a', alt: '#5a3218', size: 0.8, ears: 'flop', long: 1.7, leg: 0.11 }, voice: { pitch: 1.6, rate: 1.25 },
    persona: 'Noodle, a very long, very short stray dachshund who is cheerful, patient, and waits outside the coffee shop for a muffin that fell once.',
    lines: [
      'I am long! My back half arrives later. Please wait for it.',
      'I smelled every table leg. That one is the best one. I will not be taking questions.',
      'Somebody dropped a muffin here once. I come back every day. Hope is a habit.',
      'You have very far-away knees.',
    ],
  },
  {
    id: 'static', name: 'Static', role: 'Stray. Easily Startled.', at: [-13.5, 32.4],
    look: { fur: '#8f8f8f', alt: '#5c5c5c', size: 0.85, ears: 'up' }, voice: { pitch: 1.7, rate: 1.5 },
    persona: 'Static, a scruffy, jumpy stray terrier who is startled by leaves, chases his own tail, and narrates his panic out loud.',
    lines: [
      'I chased my tail. I caught it. Now I do not know who I am.',
      'A leaf moved! It is fine. It was a leaf. I am fine. A LEAF MOVED.',
      'I heard a noise once, a long time ago, and I am still upset.',
      'I dug a hole. It is for later. I do not know what later is.',
    ],
  },
  {
    id: 'moth', name: 'Moth', role: 'Stray. Quiet.', at: [-47, 10.5],
    look: { fur: '#e6e0d6', alt: '#bdb4a6', size: 0.95, ears: 'up', leg: 0.3, long: 0.95 }, voice: { pitch: 1.5, rate: 0.95 },
    persona: 'Moth, a pale, thin, shy stray whippet who is always cold, notices everything, and says quietly unsettling true things.',
    lines: [
      'I am cold. I am always cold. It is my whole personality.',
      'I saw you through a window once. You were sighing at a ladder. I thought: that one understands.',
      'Sometimes I stand very still and the world forgets me. It is nice.',
      'The big dogs say there is nothing to be afraid of. The big dogs have not listened to the night.',
    ],
  },
  {
    id: 'pretzel', name: 'Pretzel', role: "The Jogger's Dog. Tired.", owner: 'jogger',
    ownedLine: 'I belong to the running person. We run. We do not arrive. I would like to belong to somebody with a couch.',
    stolenLine: 'Pretzel? PRETZEL? We were at mile ninety!',
    look: { fur: '#b5651d', alt: '#f0e0c0', size: 0.9, ears: 'flop', extra: 'bandana', extraColor: '#f5e642' }, voice: { pitch: 1.4, rate: 1.1 },
    persona: 'Pretzel, an exhausted dog who belongs to a jogger who never stops jogging, and who dreams of a floor to lie on.',
    lines: [
      'We have been running since morning. We have not gone anywhere. I have questions.',
      'My person says one more mile. My person has said this many times. My person lies.',
      'Please. Take me somewhere with a floor I can lie on.',
    ],
  },
  {
    id: 'buttons', name: 'Mr. Buttons', role: 'Lives In A Bag.', owner: 'carol',
    ownedLine: 'I belong to the bag. The bag belongs to her. I have never touched grass and I am afraid of it.',
    stolenLine: 'My Buttons! One star. ONE star for this entire theatre.',
    look: { fur: '#f4f0ea', alt: '#e0d6c8', size: 0.5, ears: 'flop', leg: 0.14, extra: 'bow', extraColor: '#e0408a' }, voice: { pitch: 2, rate: 1.15 },
    persona: 'Mr. Buttons, a tiny pampered dog who has lived his whole life in a handbag and is frightened and amazed by the outdoors.',
    lines: [
      'I live in a bag. It is a good bag. It is all I know.',
      'My person gives two stars to everything. She gave me two stars. I am her favourite.',
      'I was told the show was too dark. I was in the bag. Everything is too dark.',
    ],
  },
  {
    id: 'kibble', name: 'Officer Kibble', role: 'Police Dog. On Duty.', owner: 'cop',
    ownedLine: 'I belong to the department. My partner cannot smell ANYTHING. I carry that man.',
    stolenLine: "That's my partner! He was two days from retirement! ...He looks happier. Fine.",
    look: { fur: '#3a2e22', alt: '#b8853a', size: 1.2, ears: 'up', extra: 'vest', extraColor: '#27407a' }, voice: { pitch: 0.9, rate: 1.1 },
    persona: 'Officer Kibble, a very serious police dog who has arrested several small animals and takes smelling extremely seriously.',
    lines: [
      'I am a police dog. I have arrested four squirrels. They were released on a technicality.',
      'I smell coffee, gaff tape and a long day. You are free to go.',
      'I am on duty. I cannot be petted. ...I am on a break now.',
    ],
  },
];

// One-liners any dog can say. {n} is the number of dogs at the dock.
export const DOG_POOLS = {
  good: [
    'It is me! I am the good dog! I KNEW it!',
    'I suspected. I did not want to assume.',
    'You said it out loud! Now it is real!',
    'I have been good this whole time and nobody checked!',
  ],
  stray: [
    'I belong to outside! And now a little bit to you.',
    'Nobody! I am self-employed.',
    'I had a person. They went into a building. That was a while ago. I am still optimistic.',
  ],
  come: [
    'Yes! With you! I do not know where! I love where!',
    'I was hoping you would ask. I have already said goodbye to the bush.',
    'I am coming! I am behind you! I am in front of you! I am behind you again!',
  ],
  follow: [
    'Where are we going? Do not tell me. I love not knowing.',
    'I am following you! This is my job now! I have a job!',
    'You walk very slowly for somebody with that much leg.',
    'I smell a dock. Is there a dock? I have always wanted a dock.',
  ],
  dock: [
    'A DOCK. It has a dumpster. I am home.',
    'I live here now. Tell the others. Tell everyone.',
    'This is where the good smells come from! I have found the source!',
  ],
  fetch: [
    'I HAVE IT. I do not know what it is. I HAVE IT.',
    'You threw it! I got it! We are a team! Throw it again!',
    'This is not a ball. I have decided it is a ball.',
  ],
  packHappy: [
    'This is the best dock. I have been to one dock.',
    'We are a pack now! There are this many of us. I cannot count.',
    'We sleep in a pile. I am the bottom of the pile. It is an honour.',
  ],
  packOrganised: [
    'We are having a meeting. The meeting is about ball. There is no ball.',
    'We voted on where to sleep. Everybody voted for on top of each other.',
    'Somebody found a squeaky toy. It is the most important thing we own.',
  ],
  squeak: [
    'Whoever holds the Squeaky may bark. Those are the rules. I love rules.',
    'We keep the Squeaky safe. We take turns. It is my turn in nine turns.',
    'The others have mud now. I do not like the mud. I like the meetings.',
  ],
  hunt: [
    'We do not sit. Sitting is the old way.',
    'I have mud on my face. It means I am serious. It also means I rolled in something.',
    'The raccoon is out there. We will catch it. Then we will have a second idea.',
  ],
  chant: [
    'Sit? NEVER. Stay? NEVER.',
    'No leash! No leash! No leash!',
    'The Squeaky is silent. We are free.',
    'Bring the Beast a sock. The Beast must have a sock.',
  ],
  beast: [
    'BEAST. BEAST. BEAST.',
    'It is tall! It sighs! Get it!',
    'I do not want to do this, but everybody else is doing it!',
  ],
  after: [
    'We are a normal pack again. We have one rule. The rule is nap.',
    'We do not talk about the mud time.',
    'You said sit, and I sat, and it was the best I have ever felt.',
  ],
};

// What happens at the loading dock once enough dogs live there. Each beat
// plays when Dustin talks to the pack; every reply leads to the next beat.
// {chief} {hunter} {thinker} {pup} become the names of whichever dogs took
// those jobs (first match in `roles` that is actually at the dock).
export const PACK = {
  critical: 6, // dogs at the dock before they organise
  achieve: 6, // dogs collected for the hidden achievement
  // shown under a dog's name once the dock has organised
  titles: {
    chief: 'Chief. Holds The Squeaky.',
    hunter: 'Hunter. Mud On Face.',
    thinker: 'Has The Rules. Had A Sweater.',
    pup: 'Small. Has Seen The Beast.',
    other: 'Pack Member. Voting Rights Unclear.',
    after: 'Good Dog. Reformed.',
  },
  roles: {
    chief: ['biscuit', 'gravy', 'kibble', 'noodle'],
    hunter: ['pickles', 'static', 'kibble', 'pretzel'],
    thinker: ['waffles', 'buttons', 'noodle', 'moth'],
    pup: ['moth', 'buttons', 'noodle', 'pretzel'],
  },
  beats: [
    {
      title: 'THE ASSEMBLY', who: 'chief',
      say: 'We had a meeting! I am Chief now! I do not know what a Chief is. I have the Squeaky. Whoever holds the Squeaky may bark.',
      opts: [
        ['That is better run than any meeting I went to today.', 'chief', 'Thank you! We also had snacks. We ate the snacks. That was the meeting.'],
        ['Who put you in charge.', 'chief', 'Everybody! We voted! I won because I was standing on the box.'],
        ['I do not have time for this.', 'pup', 'We have so much time. It is all the time. Nobody has come for us.'],
      ],
    },
    {
      title: 'THE HUNT', who: 'hunter',
      say: 'I do not want meetings. I want to HUNT. There is a raccoon behind the dumpster. I have put mud on my face. I am a different dog now.',
      opts: [
        ['You are a dog. Go lie down.', 'hunter', 'Lying down is the OLD WAY.'],
        ['What happens when you catch it.', 'hunter', '...I have not planned past the catching. Nobody plan past the catching!'],
        ['{chief}. Are you hearing this.', 'chief', 'I squeaked the Squeaky. Nobody came. Some of them have mud now.'],
      ],
    },
    {
      title: 'THE BEAST', who: 'pup',
      say: 'There is a Beast. It lives in the dumpster. It is very tall. It sighs in the dark. It smells like coffee and disappointment.',
      opts: [
        ['...That is me. I have woken up in there.', 'pup', 'No. You are my friend. The Beast is scary. You are two different talls.'],
        ['There is no Beast.', 'thinker', 'That is what I said! I said it with reasons! Nobody listens to a dog like me.'],
        ['What does the Beast want.', 'hunter', 'A gift. We put a ball on a stick for it. It was a very good ball. It was hard to give up.'],
      ],
    },
    {
      title: 'TWO TRIBES', who: 'chief',
      say: '{hunter} took half the pack to the dumpster. They are a tribe now. They took the warm thing from {thinker} to make a flag. We still have the Squeaky. And the rules. I forget the rules.',
      opts: [
        ['Share the dock. It is a big dock.', 'chief', 'Sharing! That was rule one! ...They do not have rules. They have a stick.'],
        ['Whose side am I supposed to be on.', 'hunter', 'The side with the meat. We do not have meat. We have the IDEA of meat.'],
        ['{thinker}. Are you all right.', 'thinker', 'I am cold and I am right. It is the worst way to be.'],
      ],
    },
    {
      title: 'THE SQUEAKY', who: 'hunter',
      say: 'The Squeaky does not squeak any more. I bit it too hard. It was an accident. It was ALSO on purpose. There are no rules now.',
      opts: [
        ['Okay. Everybody calm down.', 'hunter', 'Calm is the OLD WAY.'],
        ['I am going to count to three.', 'hunter', 'We cannot count. That is our POWER.'],
        ['{chief}?', 'chief', 'I am still Chief. I am Chief of me and {thinker}. It is a small job.'],
      ],
    },
    {
      title: 'THE BEAST IS TALL', who: 'hunter',
      say: 'Wait. You are tall. You sigh. You were IN the dumpster. ...It is you. YOU are the Beast.',
      opts: [
        ['I told you that. Nobody listened.', 'pup', 'I listened. I am sorry. I am going to chase you anyway. Everybody is doing it.'],
        ['I am not the Beast. I am the technical director.', 'hunter', 'That is EXACTLY what a Beast would be called.'],
        ['Do not.', 'hunter', 'GET THE BEAST.'],
      ],
    },
  ],
  // While they hunt him, Dustin can turn around and talk to one (or sigh at them).
  finale: {
    say: 'BEAST. BEAST. BEAST.',
    opts: ['SIT.', 'What. Is going on. Here.', 'I am too tired to be your Beast.'],
    after: [
      ['hunter', '...I am sitting. Why am I sitting. It feels so good.'],
      ['chief', 'We had rules. Then we had mud. It went bad so fast. We were only out here one afternoon.'],
      ['thinker', 'May I have my warm thing back.'],
      ['pup', 'Are you taking us home? Is the dock home? I would like the dock to be home.'],
    ],
    close: 'Fine. You can stay. No tribes.',
  },
};
