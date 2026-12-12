// ============================================================================
//  DUSTIN SIMULATOR — CAST & SCRIPT
//  Everything anyone says lives in this one file so it is easy to edit.
//
//  Line format: L('what they say', stupidity, ...replies)
//    stupidity   0-20, how much it hurts.
//    replies     after the stupidity number come the things Dustin can say
//                back, each written as ['what Dustin says', 'what they answer'].
//                Two per line, three if the line deserves it. The answer has
//                to make sense after that exact reply to that exact line.
//  That becomes { t: 'what they say', s: stupidity, r: [[dustin, answer], ...] }.
//  A bare string is shorthand for { t: string, s: 8 }.
//
//  Every character also has `back`: three things they say when Dustin just
//  answers with a flat "No." They have to work after any of that character's
//  lines, so they never mention a specific topic.
//
//  HOW TO ADD YOUR OWN IN-JOKES: scroll to "IN-JOKE STAND-INS" below. Those
//  four characters are invented placeholders. Rename them, rewrite their
//  lines, change their `look`, or copy one to add more people.
//
//  DOGS: scroll to DOGS / DOG_POOLS / PACK near the bottom. Same idea: every
//  dog, every dog thought, and the whole situation in the office are data.
//
//  ERRANDS AND EMAIL are in the file next to this one: missions.js.
// ============================================================================

import { BILL } from './marquee.js'; // tonight's headliner: her name comes from the marquee
import { BRAND } from '../assets/brand.js'; // and the publisher's, for the credit

const L = (t, s = 8, ...r) => ({ t, s, r });

// zone names refer to rectangles defined in src/world/map.js (ZONES)
export const CAST = [
  // ------------------------------------------------------------ THEATRE ----
  {
    id: 'kyle', name: 'Kyle', role: 'Overeager Intern', zone: 'stage',
    look: { shirt: '#3fb7e8', pants: '#c9b37a', hair: '#e8d27a', skin: '#f2c9a4', face: 'vacant', height: 1.62, extra: 'lanyard' },
    voice: { pitch: 1.7, rate: 1.25 }, oblivious: 0.97, chatty: 1.5, follow: true, speed: 2.6,
    persona: 'Kyle, a relentlessly cheerful unpaid theatre intern who worships Dustin, understands nothing, and has already broken something he has not mentioned yet.',
    lines: [
      L("Hey Dustin! Quick question. What's a wrench?", 9,
        ['It turns bolts. You are holding one.', "This? I've been calling it my metal friend. We go everywhere."],
        ['It is a spoon for bolts, Kyle.', 'That explains why my soup tasted like the catwalk!']),
      L("I labeled all the cables! They all say 'cable'.", 8,
        ['A label says where the cable goes. Not what it is.', "Oh! So I should write 'goes somewhere' on them. On it!"],
        ["Great. Now label the floor 'floor'.", "Already did! I couldn't reach the ceiling, so I labeled the floor twice."]),
      L('I organized the gel drawer by how the colors make me feel.', 9,
        ['They were sorted by number. The numbers mattered.', 'Numbers make me feel nervous, so I put those in the back.'],
        ["Where did you file 'quietly furious'?", "That's the reds! Third slot, right next to 'hungry'."]),
      L('Is stage left my left or your left? What if I turn around?', 8,
        ["The actor's left, facing the audience. It never changes.", "But I'm not an actor. So I don't have a left?"],
        ['It is whichever way gets you furthest from me.', "That's all of them! Wow. Stage left is huge."]),
      L("I heard you shouldn't whistle backstage, so I've been humming really loud instead.", 7,
        ['The rule is about noise. Humming is noise.', "Right, but it's not whistling noise. I checked with my mouth."],
        ['Good news. Silence is also allowed.', "I don't know that one. Can you hum a few bars?"]),
      L('I found a rope in the wings and pulled it. Is something supposed to be on the floor now?', 13,
        ['No. Nothing is ever supposed to be on the floor.', 'Okay. Then somebody should tell the chandelier.'],
        ['Depends. Is it a sandbag or an actor?', 'It has shoes on, so... a fancy sandbag?']),
      L("Do you want me to follow you around? I'm already doing it.", 8,
        ['No. I want you to stay in one place.', "Great! Which place are you going to? I'll stay there."],
        ['Sure. I have always wanted a louder shadow.', "A shadow! That's my first real job title. I'm telling my mom."]),
      L("I told the director you said yes. I don't remember the question.", 14,
        ['Go back and tell him I said no.', 'To which one? He asked six more after that. I said yes to those too.'],
        ['Wonderful. I hope I enjoy whatever it was.', "You will! He said 'finally' and hugged a ladder."]),
      L('How tall do you have to be to be a technical director? Is it, like, a requirement?', 9,
        ['No. You need to know how things work.', 'Oh no. Is there a height option instead? I could wear two hats.'],
        ['Yes. There is a line painted on the door.', "I'll stand under it every morning until I qualify!"]),
      L('The fog machine looked thirsty so I gave it some juice.', 15,
        ['It takes fog fluid. Only fog fluid. What kind of juice?', "Apple! With pulp. It's making a noise like a cat now."],
        ['Lovely. Now the fog will be sticky.', "And it smells like breakfast! You're welcome, audience."]),
      L('I coiled the cable around my elbow, just like you said never to do.', 11,
        ['Never. The word never was in the sentence.', 'Right! And I never forgot it. I remembered the elbow part perfectly.'],
        ['Perfect. Now it is a spring. A useless spring.', 'A spring! Wait until you see the other thirty.']),
      L('I think I saw your wrench at the bar. Or it was a spoon. It was shiny.', 6,
        ['Did it have my name on it in gaff tape?', "It had letters! I don't read at bars. It feels rude."],
        ['Thank you. That narrows it down to metal.', "No problem! I'm also pretty sure it wasn't a fork."]),
      L("I'm writing down everything you say. So far I have 'no' forty times.", 7,
        ['Then read it back and do what it says.', "I tried! It doesn't say what to do. It just says no."],
        ['Make it forty-one.', "Done! That's a whole page. I'm going to frame it."]),
    ],
    back: [
      "Okay! I'll ask again in five minutes, when you've thought about it.",
      'Another no! I am writing it down. You say it so well.',
      "Got it. No means later. I'll come find you later!",
    ],
  },
  {
    id: 'director', name: 'Bartholomew', role: 'Director With A Vision', zone: 'house',
    look: { shirt: '#2b2b33', pants: '#3a3a44', hair: '#d8d8d8', skin: '#e9b995', face: 'smug', height: 1.7, extra: 'scarf' },
    voice: { pitch: 0.9, rate: 0.85 }, oblivious: 0.85, chatty: 1.4,
    persona: 'Bartholomew Finch-Wexler, a pretentious community theatre director who makes physically impossible requests with total serenity and believes budgets are a state of mind.',
    lines: [
      L("I want the entire set to float. Not hang. Float. Do you see the difference? I don't, but I feel it.", 14,
        ['Things float in water or in space. We have neither.', "Then requisition some space. I'm told there is plenty of it."],
        ['Sure. I will switch gravity off at half hour.', 'Splendid. Do it earlier. The cast will want to rehearse it.']),
      L('Can the rain be real, but dry?', 12,
        ['Real rain is water. Water is wet. That is the whole deal.', "You're describing ordinary rain. I am asking for mine."],
        ['Dry rain exists. It is called dust.', 'Dust! Yes. Now have it fall wetly.']),
      L('The second act needs a real horse. Or the idea of a horse. Budget whichever is cheaper.', 12,
        ['A real horse needs a trainer, insurance and a shovel.', 'Fine. The idea of a horse. But the audience must smell it.'],
        ['The idea is free. It is standing in the wings now.', 'Wonderful. Keep it calm. Ideas spook easily around actors.']),
      L("I've rewritten the ending. It now takes place underwater. We open Friday.", 16,
        ['The stage does not hold water. Neither does this plan.', "Then seal the stage. You have until Thursday. I'm not a monster."],
        ['Fine. The cast can bring their own snorkels.', 'No snorkels. They cover the face. The face is where the acting lives.']),
      L('I had a dream the stage was round. Make it round.', 12,
        ['The building is a rectangle. The stage comes with the building.', 'Then the building is wrong. Let it know. Gently.'],
        ['Did the dream come with a budget?', 'It came with a swan and my mother. Use those.']),
      L('Is there a way to make the blackout brighter?', 13,
        ['A blackout is no light. Brighter is light. Pick one.', 'I pick both. That is why I am the director.'],
        ['Yes. It is called leaving the lights on.', 'Exactly. A blackout with the lights on. Why was that so hard?']),
      L("It should only take five minutes. I don't know what it involves, but five minutes.", 15,
        ['It involves welding. Welding does not take five minutes.', 'Then weld quickly. I believe in you, and belief is most of welding.'],
        ['Sure. Five minutes a day, for three weeks.', "You see? Five minutes. I knew you'd come round to my number."]),
      L("Can't you just build it out of something that doesn't weigh anything or cost anything?", 14,
        ['Everything weighs something. Everything costs something.', 'That is a very negative way to look at materials.'],
        ['You are describing air. I will build it out of air.', "Lovely. Paint it, though. I can't see it from the house."]),
      L("I'm not a technical person, but have you tried making it better?", 13,
        ['Better how? Give me one specific thing.', 'Specifics are your department. I gave you the important part.'],
        ['No. I have been aiming for worse this whole time.', "Well, it shows. I'm glad we caught it before we open."]),
      L('The wall is perfect. Move it four inches. No. Back. Perfect. Why did you move it?', 14,
        ['Because you told me to. Four inches. I measured.', 'I was thinking aloud. You must learn not to listen to that.'],
        ['It never moved. That was you, leaning.', 'Then put me back where I was. I was perfect.']),
      L("Theatre is a collaboration. I'll have the ideas, and you'll have the problems.", 15,
        ['The ideas are the problems. It is one list.', 'Then you already have both! You see how well we collaborate?'],
        ['Can we swap for one day?', "No, no. You'd only have practical ideas. Nobody claps for those."]),
    ],
    back: [
      'No is merely the first draft of yes.',
      "I don't accept no. It is a state of mind, like the budget.",
      'I hear resistance. Good. Use it. We open Friday.',
    ],
  },
  {
    id: 'sven', name: 'Sven', role: 'Lighting Designer', zone: 'house',
    look: { shirt: '#111118', pants: '#111118', hair: '#f0f0f0', skin: '#f4d3b5', face: 'glasses', height: 1.74, extra: 'beret' },
    voice: { pitch: 0.75, rate: 0.8 }, oblivious: 0.7, chatty: 1.0,
    persona: 'Sven, a dreamy lighting designer who describes light only in feelings and has never once turned in paperwork.',
    lines: [
      L('Can you make it more blue, but warmer?', 12,
        ['Blue is cool. Amber is warm. They are opposite ends.', 'Yes. Bring the ends together. Let them hold hands.'],
        ['Sure. I will put a blue gel on a space heater.', 'Careful. I said warm. Hot is orange. I did not ask for orange.']),
      L("I need forty more lights. I don't know where. Just... up.", 12,
        ['We have six spare circuits. And no plot from you.', 'Six circuits, forty lights. I trust the electricity to share.'],
        ['Up. Got it. I will let the ceiling know.', 'Thank you. The ceiling and I are not speaking.']),
      L('This cue should feel like a Tuesday.', 10,
        ['The board takes intensity and time. Give me numbers.', 'Tuesday is a number. It is two. But softer.'],
        ['Morning Tuesday or afternoon Tuesday?', 'Three in the afternoon. Raining. Someone has canceled.']),
      L('The darkness is too dark. I want a lighter dark.', 12,
        ['A lighter dark is dim light. That is a cue. Write it.', 'I do not write. I only want. You are the pencil.'],
        ['Fine. I will run the blackout at ten percent.', 'Ten percent blackout. Yes. Now you are speaking in feelings.']),
      L('Can the spotlight follow him before he moves?', 11,
        ['That is leading, not following. It would need to know the future.', 'Yes. A leadspot. I assumed the theatre owned one.'],
        ['Sure. I will ask him to move late.', 'No. He must be on time. Only the light is early.']),
      L('What if all the lights were just one very big light?', 10,
        ['Then every shadow falls one way and the dimmer melts.', 'One shadow. One dimmer. You see? Already it is simpler.'],
        ['That exists. It is called the sun.', 'Good. Rent it. I only need it for the second act.']),
      L("I don't do paperwork. The plot is in my heart.", 13,
        ['The crew cannot hang lights from your heart.', 'They have not tried. Nobody ever tries.'],
        ['Great. Lie on the copier and press start.', 'I did, once. It came out blank. It was correct.']),
      L('I love what you did with the focus. Undo it.', 12,
        ['That focus took four hours on a ladder.', 'And I felt every hour. That is why it must go.'],
        ['Naturally. Anything else you love that I should undo?', 'The front light. I adore it. It has to go.']),
    ],
    back: [
      'No is a very cold color. Try it again in amber.',
      'I felt that no. It was beautiful. Do it anyway.',
      'Hm. I will wait here until the no fades.',
    ],
  },
  {
    id: 'marge', name: 'Marge', role: 'Stage Manager', zone: 'wingR',
    look: { shirt: '#22222a', pants: '#22222a', hair: '#6b3f1f', skin: '#d9a57e', face: 'flat', height: 1.6, extra: 'headset' },
    voice: { pitch: 1.1, rate: 1.15 }, oblivious: 0.6, chatty: 0.9,
    persona: 'Marge, a stage manager who is terrifyingly organized about the wrong things and speaks entirely in schedule updates and passive-aggressive email phrases.',
    lines: [
      L("We're at places in five. We've been at places in five since nine A.M.", 7,
        ['Then it is not five. Call a real time.', 'Noted. Updating to places in five, effective immediately.'],
        ['Longest five minutes of my career.', "Correct. I've scheduled the next five for right after this one."]),
      L('I put it in the report. You read the report. Everyone reads the report.', 7,
        ['The report is ninety pages. I read the first one.', 'Page one is the cover. Thank you for confirming receipt.'],
        ['Loved it. Especially the ending.', 'The ending is an action item for you. It was due Tuesday.']),
      L('Per my last email, which I sent to the wrong Dustin.', 9,
        ['Then I never got it. Send it to me.', 'It has been sent. Resending creates a duplicate. Please see the original.'],
        ['What did the wrong Dustin say?', "He said yes to everything. Frankly, he's been easier to work with."]),
      L('The meeting about the schedule has been rescheduled to during the other meeting.', 11,
        ['I cannot be in two meetings at one time.', "You can. I've marked you as tentative for both."],
        ['Good. I will skip both and save time.', 'Skipping is on the agenda for both meetings. Attendance is required.']),
      L('I need you in two places at once at seven. Please confirm.', 11,
        ['There is one of me. I can confirm one place.', "One confirmed. I'll put the second place down as pending."],
        ['Confirmed. Which half of me goes where?', "Top half in the booth, legs at the dock. It's in the report."]),
      L('Somebody ate my prop sandwich. That sandwich was from nineteen ninety-eight.', 6,
        ['Then somebody needs a doctor, not a report.', 'Medical is a separate form. The sandwich comes first. It had seniority.'],
        ['It was not me. I respect my elders.', "That's what the last three suspects said. I'm following up with all of you."]),
      L("Thank you, five. ... You're supposed to say thank you, five.", 6,
        ['You say five. I say thank you, five. You said both.', "I covered for you. Again. It's in the report."],
        ['Thank you, five. Can I go now?', 'No. Now we are at four. Thank you, four is next.']),
      L("There's a production meeting in the green room. It started an hour ago. It also hasn't started.", 9,
        ['Which is it? Started or not started?', "Both. Please be on time for the part that hasn't."],
        ['Perfect. Then I am both late and early.', 'Late is noted. Early is not a category I track.']),
    ],
    back: [
      "Noted. I've logged that as a yes, pending.",
      "Per my last sentence, that wasn't a question.",
      "Thank you for your feedback. It's in the report.",
    ],
  },
  {
    id: 'chadwick', name: 'Chadwick', role: 'Leading Man', zone: 'stage', actor: true,
    look: { shirt: '#e8e2cf', pants: '#5a4632', hair: '#3a2a1a', skin: '#e9b995', face: 'smug', height: 1.72 },
    voice: { pitch: 0.8, rate: 0.95 }, oblivious: 0.75, chatty: 1.2,
    persona: 'Chadwick, a community theatre leading man who believes he is one phone call from Broadway and treats every technician as his personal assistant.',
    lines: [
      L('Where do I stand? No, emotionally.', 10,
        ['On the glow tape. Feel however you want there.', "Tape is so limiting. I'll stand near it, in protest."],
        ['Emotionally, in the light. Physically, also in the light.', 'I am the light. Have it come and find me.']),
      L("My character wouldn't use a door. Can I enter through the wall?", 12,
        ['That wall is plywood and it holds up the second floor.', 'So it is strong. Good. It can take a performance like mine.'],
        ['Sure. Once. On closing night.', "Once? I'm doing eight shows a week. Build me eight walls."]),
      L('Can you turn me up in the monitor? I can hear the other people.', 11,
        ['You are supposed to hear them. They give you your cues.', "I know my cues. They're whenever I feel ready."],
        ['Sure. I will mute the rest of the cast.', "Thank you. Out front too, if it's no trouble."]),
      L("I taped my microphone to my shoe so it wouldn't show.", 13,
        ['The mic goes near your mouth. That is where the words are.', 'I act with my whole body. The shoe hears plenty.'],
        ['Great. The audience will hear every step you take.', 'Good. I have a very expressive walk. Broadway is all footwork.']),
      L('Is the spotlight supposed to be this in my eyes?', 9,
        ['Yes. That is how light gets to a face.', 'Then tell it to stop staring. I do the staring.'],
        ['I can point it at somebody else.', "Let's not be hasty. I've decided to squint heroically."]),
      L('I do my own stunts. Where are the stunts?', 9,
        ['There are none. It is a play about a dinner party.', "Then I'll fall down the stairs during the soup. Build me stairs."],
        ['The stunt is hitting your mark. Still waiting.', "I never rehearse danger. I'll find it on opening night."]),
      L("I improved my prop. It's wet now.", 12,
        ['It was a paper letter. Now it is pulp.', "Pulp with history. Have a fresh one every night. I'll improve those too."],
        ['Improved. Is the light board next?', "If you insist. I'll need a bucket and a moment alone."]),
      L('Do you have a second? I need you to watch me do the speech and say nothing.', 10,
        ['I have a truck to unload. The speech is nine minutes.', "Eleven now. I've added pauses. The truck can watch too."],
        ['Saying nothing I can do. Starting now.', 'Perfect. Hold that. Now do it with more awe.']),
    ],
    back: [
      "I'll pretend I heard yes. I'm an actor. It's what I do.",
      "Careful. One day you'll want to say you knew me.",
      'Interesting choice. Try it again with a yes in it.',
    ],
  },
  {
    id: 'brynleigh', name: 'Brynleigh', role: 'Ingenue', zone: 'stage', actor: true,
    look: { shirt: '#f08fc0', pants: '#7a5ab5', hair: '#f7e08a', skin: '#f6d6bf', face: 'lashes', height: 1.58, hairStyle: 'long' },
    voice: { pitch: 1.8, rate: 1.1 }, oblivious: 0.8, chatty: 1.2,
    persona: 'Brynleigh, a bubbly young actor who thinks backstage is a mysterious place where shy people live, and who moves her own spike marks.',
    lines: [
      L('I moved my glow tape mark. It was in the wrong place for my journey.', 13,
        ['The mark is where the light is. Now you are dark.', "That's okay! My character is, like, in a dark place right now."],
        ['Did your journey mention the trap door?', "There's a door? Cute! I'll put my mark right on top of it."]),
      L('Is this the real stage or the practice stage?', 10,
        ['There is one stage. This is it.', 'Aw. So where does the real show happen?'],
        ['Practice. The real one is in a bigger town.', 'I knew it! Should I, like, save my good acting for there?']),
      L('My mic pack fell in the toilet, but only a little.', 15,
        ['There is no little. It is a radio and it drowned.', 'It still works! It just makes a noise like the ocean.'],
        ['Which part stayed dry? I will keep that part.', 'The clip! Mostly. Do you want me to hand it to you?']),
      L("Can the set be quieter when it moves? It's upstaging me.", 11,
        ['It is a ton of steel on wheels. It rumbles.', 'Could it rumble after my line? It needs to learn to share.'],
        ['Sure. I will ask it to tiptoe.', "Thank you! Tell it it's nothing personal. It's just not its moment."]),
      L("I'm allergic to the color green. Emotionally.", 9,
        ['The play is set in a forest. The forest is green.', 'Could it be, like, a fall forest? Or a beach?'],
        ['Bad news about the green room.', "I know! I've been getting ready in the hallway with my eyes closed."]),
      L('Do you guys, like, work here? Or do you just hang out in the dark?', 12,
        ['We work here. We built everything you are standing on.', "Aw, as a hobby? That's so sweet. And then you watch?"],
        ['We live back there. The dark is rent free.', 'I knew it! I leave snacks by the curtain. Do you get them?']),
      L('I plugged my phone into the light board. It said no.', 14,
        ['It is not a charger. It runs every light in the building.', 'So it has, like, tons of power! Why is it being stingy?'],
        ['Good. The board has better judgment than most of us.', "It's so smart! Can it do my cues if I text it?"]),
    ],
    back: [
      "Okay! I'll go ask one of the other shadow people.",
      "Aw, you're in a mood. I'll come back when you're, like, lit better.",
      'No is such a backstage word. You guys are so mysterious.',
    ],
  },
  {
    id: 'gerald', name: 'Gerald', role: 'Old Pro', zone: 'stage', actor: true,
    look: { shirt: '#7d6a52', pants: '#4a4036', hair: '#eeeeee', skin: '#e3b59a', face: 'mustache', height: 1.66, hairStyle: 'bald' },
    voice: { pitch: 0.5, rate: 0.75 }, oblivious: 0.9, chatty: 0.8, speed: 1.1,
    persona: 'Gerald, an ancient actor who has done theatre for sixty years, remembers none of it accurately, and loses track of every sentence halfway through.',
    lines: [
      L("In my day we didn't have lights. We just acted brighter.", 9,
        ['You had lights, Gerald. Candles count.', 'Candles! I worked with a candle once. Lovely fella. Went out young.'],
        ['Great. Act brighter tonight and I will save on power.', "Can't. Doctor says I'm down to forty watts."]),
      L('I worked with a fella once. Tall. Not you, though.', 7,
        ['Could have been me. I have been here nine years.', 'No, no. This was last week. Or the war. Tall, though.'],
        ['Glad we cleared that up.', "So am I. Now, who are you? You're very tall."]),
      L("I've been doing this forty years and I have never once known where the exit is.", 8,
        ['It is the door under the lit sign that says exit.', 'That one? I thought that sign was the name of the play.'],
        ['So how do you get home at night?', "I don't know that I do. Is this not my house?"]),
      L('Son, the secret to theatre is... what was I saying. Hold my teeth.', 9,
        ['I am not holding your teeth, Gerald.', "Well, somebody's got them. I came in with a full set. Or a hat."],
        ['Let me guess. The secret is teeth.', "Teeth! That's it. Write that down. No, wait. It was soup."]),
      L('You remind me of a stagehand I knew in sixty-two. Terrible man.', 8,
        ['I was not born in sixty-two.', 'Neither was he, the way he carried on. Terrible man.'],
        ['Thanks. What made him terrible?', 'He kept telling me where to stand. Just like you. Awful.']),
      L('Is this the matinee? It feels like a matinee. What year is the matinee?', 8,
        ['It is Tuesday night. No show. This is a rehearsal.', 'Then I was wonderful for nothing. Tell the audience to come back.'],
        ['This year, Gerald. Same as the evening show.', "Good, good. I'd hate to do them in the wrong order again."]),
    ],
    back: [
      'No? That was my first line, back in nineteen fifty... what did you say?',
      "That's what the last fella said. Then he... no, I've lost it.",
      "Speak up, son. I heard yes, and I'm sticking with it.",
    ],
  },
  {
    id: 'board', name: 'Mrs. Pennington-Voss', role: 'Board Member', zone: 'admin',
    look: { shirt: '#8e3b8e', pants: '#3b2a4a', hair: '#c9c9d9', skin: '#f0cdb4', face: 'glasses', height: 1.55, hairStyle: 'bun', extra: 'clipboard' },
    voice: { pitch: 1.4, rate: 0.9 }, oblivious: 0.9, chatty: 1.0,
    persona: 'Mrs. Pennington-Voss, a wealthy theatre board member who has never been backstage, assumes Dustin is the janitor, and wants everything bigger for less money.',
    lines: [
      L('The board feels the budget should be smaller, but the show should be bigger.', 15,
        ['Bigger costs more. That is what bigger means.', "Not if one is clever. Have you considered being clever? It's free."],
        ['Sure. I will make the lumber longer by cutting it.', "Lovely. I'll tell the board you've found savings in the lumber."]),
      L('Do we really need electricity for every performance?', 14,
        ['Yes. The lights, the sound and the exit signs all use it.', "Then we'll keep the exit signs. People do so enjoy leaving."],
        ['No. Tuesdays we can do in the dark, in silence.', 'Wonderful. Tuesdays were never our strongest night anyway.']),
      L('My nephew has a laptop. Could he do the lights?', 14,
        ['The lights are two hundred circuits and a trained operator.', "He has two hundred friends online. I'm sure it's similar."],
        ['Does the laptop have a ladder?', "It has a little stand. He's very proud of it."]),
      L("Are you the janitor? There's a situation in the lobby. Also, hello.", 13,
        ['I am the technical director. I have been for nine years.', "Yes, yes. A technical janitor. It's by the coat rack, and it's spreading."],
        ['Hello. What kind of situation? Solid or liquid?', "I couldn't say. I didn't look. I simply knew it was yours."]),
      L("We've sold the naming rights to your office. It's a vape shop now.", 12,
        ['My office has the rigging records and the first aid kit.', "They've agreed to work around you. They do ask that you sigh less."],
        ['Fine. Do I get an employee discount?', "You would have to apply, dear. I hear they're quite selective."]),
      L('Could the volunteers build the set? They have such spirit.', 12,
        ['It is a two-story set. It needs welders, not spirit.', "Deb has a glue gun and no fear. That's two stories right there."],
        ['Sure. And the audience can catch it when it falls.', 'Audience participation! The board has been asking for that.']),
      L("I've never understood what you do, but I'm told it's expensive.", 13,
        ['I keep the building from falling on the actors.', 'And has it fallen? No. So we are paying for nothing.'],
        ['I am the cheapest thing in this building.', 'Oh, I doubt that. We got the carpet for nothing.']),
      L('We need you to fill out a form explaining why you need the forms.', 11,
        ['I do not need the forms. You send them to me.', "Then put that on the form. In triplicate, there's a dear."],
        ['Is there a form to request that form?', "Of course. It's attached to the form you haven't filled out."]),
    ],
    back: [
      "I'll tell the board you're thinking it over.",
      'How refreshing. Do mop up on your way out.',
      'No is rather expensive, dear. Do you have a cheaper one?',
    ],
  },
  {
    id: 'deb', name: 'Deb', role: 'Volunteer Parent', zone: 'lobby',
    look: { shirt: '#f0a23c', pants: '#4f6fa8', hair: '#8a4b22', skin: '#f2c9a4', face: 'vacant', height: 1.6, hairStyle: 'bob' },
    voice: { pitch: 1.5, rate: 1.2 }, oblivious: 0.85, chatty: 1.3,
    persona: 'Deb, an unstoppable volunteer parent who solves problems nobody has with hot glue and confidence.',
    lines: [
      L('My husband has a drill. Should he just come by and fix the theatre?', 12,
        ['Fix what? Nothing here gets fixed with one drill.', 'He has two bits! The pointy one and the other one.'],
        ['Sure. Start him on the roof and work down.', 'Perfect! He loves roofs. He has fallen off ours twice.']),
      L("I brought forty-five cupcakes for the lighting booth. Where's the oven?", 8,
        ['There is no oven. The booth has a light board.', "A board that makes light must get warm. I'll set them on that."],
        ['Why do finished cupcakes need an oven?', "Oh, they're not finished! They're batter. I carried them very level."]),
      L("Is my daughter's solo going to be louder than the other children? I'll pay.", 11,
        ['Every kid gets the same level. That is the mix.', 'Right, the same. But hers a little more the same. Fifty dollars?'],
        ['Sure. Volume is ten dollars a decibel.', "I'll take forty! Do the decibels come in pink?"]),
      L("I painted the set last night as a surprise. It's beige now. All of it.", 17,
        ['It was a forest. It took three weeks to paint.', "And one night to fix! You're welcome. I did the trees twice."],
        ['Beige. Even the windows, I assume.', 'Especially the windows! They were see-through. Somebody had to say something.']),
      L('I hot-glued the costumes to the kids. To save time.', 14,
        ['Hot glue burns skin. And they have to change at intermission.', "I used the low setting! And they can change when they're older."],
        ['Great. How do they go home?', "In costume! The parents will love it. It's like free pajamas."]),
      L("I can run the spotlight! I'm great with flashlights.", 10,
        ['That spotlight weighs ninety pounds and gets hot enough to cook on.', "It cooks too? I'll bring foil and do snacks for the cast."],
        ['Great. Bring your own batteries.', "Already did! I brought double A's. How many does it take?"]),
      L('I rearranged your tool room by color. You had a lot of gray.', 14,
        ['They were sorted by size. I could find things.', "And now you can find the gray ones! They're everywhere. You're welcome."],
        ['Yes. Steel is known for it.', "Not anymore! I painted the hammers yellow so they'd feel included."]),
    ],
    back: [
      "Don't you worry, you won't have to do a thing. I'll handle it.",
      "You're so funny. I'll just do it and surprise you.",
      "That's okay, honey. I have a glue gun and a free afternoon.",
    ],
  },
  {
    id: 'fabrizio', name: 'Fabrizio', role: 'Costume Designer', zone: 'costume',
    look: { shirt: '#c43c6a', pants: '#1e1e28', hair: '#1a1a1a', skin: '#c98f6a', face: 'smug', height: 1.68, extra: 'scarf' },
    voice: { pitch: 1.2, rate: 0.9 }, oblivious: 0.7, chatty: 0.8,
    persona: 'Fabrizio, a dramatic costume designer who considers pockets, zippers, and deadlines to be vulgar.',
    lines: [
      L('The costume has no pockets, no zipper, and no way in. It is art.', 11,
        ['The actor has to be inside it by eight.', 'Then the actor should have been there when I sewed it.'],
        ['Great. We will hang it up and act next to it.', 'At last. Someone who understands. Light it from the left.']),
      L('Can the lights avoid touching the fabric? Visually.', 12,
        ['If no light touches it, nobody sees it.', 'Good. They have not earned it.'],
        ["Sure. I will light the actor's head and nothing else.", 'The head is wearing a hat. The hat is also fabric. Think.']),
      L('I need the actor shorter by Thursday.', 11,
        ['People stay the height they are. Hem the costume.', 'Hem. You say this word to me. In my own shop.'],
        ['Which end do you want me to take it off?', 'The legs. The face I can work with.']),
      L('I dyed everything. The sink is involved now. And the hallway.', 12,
        ['That hallway is the fire exit. It has to stay clear.', 'It is clear. It is simply plum now. Forever. You are welcome.'],
        ['Is anything in this building still its own color?', 'Only you. Come back Thursday. I will have more dye.']),
      L('The quick change is four seconds. The dress has ninety buttons. Figure it out.', 13,
        ['Ninety buttons in four seconds is not possible. Use snaps.', "Snaps are for children's raincoats. Hire faster hands."],
        ['Easy. Ninety dressers, one button each.', 'Fine. But they must be beautiful, and they must not touch the fabric.']),
    ],
    back: [
      'No. Such an ugly little word. It does not even drape.',
      'I did not ask. I announced.',
      'You wound me. I will be in the fitting room, suffering beautifully.',
    ],
  },

  // --------------------------------------------------------------- TOWN ----
  {
    id: 'skye', name: 'Skye', role: 'Barista', zone: 'coffee', stay: true,
    look: { shirt: '#2f6b4f', pants: '#2a2a2a', hair: '#7a4fd0', skin: '#f0cdb4', face: 'flat', height: 1.63, hairStyle: 'bun', extra: 'apron' },
    voice: { pitch: 1.3, rate: 0.9 }, oblivious: 0.8, chatty: 0.9,
    persona: 'Skye, a bored barista who has never gotten a customer name right and upsells drinks that are mostly air.',
    lines: [
      L('Large black coffee for... Justin? Dusty? Destiny?', 8,
        ['Dustin. It is on the card I just handed you.', 'Cool. Large black coffee for Card.'],
        ['Destiny. Sure. Close enough.', 'Destiny! Knew it. Your coffee is ready, Desmond.']),
      L("We're out of coffee. We do have a deconstructed oat mist.", 10,
        ['This is a coffee shop. Coffee is in the name.', "Yeah, the name's kind of aspirational. Mist?"],
        ['What is in a deconstructed oat mist?', "It's a cup. The oat part is, like, implied. Nine dollars."],
        ['Fine. One mist. Does it have caffeine?', "It has the memory of caffeine. That's a dollar extra."]),
      L('Do you want room for cream, or room for improvement?', 7,
        ['Neither. Fill the cup. With coffee. To the top.', 'So room for improvement. Got it.'],
        ['I get plenty of the second one at work.', "Cool. I'll leave room for both. It's mostly room now."]),
      L('Oh, you work at the theatre! Do you get to keep the costumes?', 9,
        ['I build the sets. I do not wear costumes.', 'So you get to keep the sets? Where do you even put those?'],
        ['Yes. This is one. I play a tired man.', "Wow. You're really good. I totally believed it."]),
      L("That'll be eleven dollars. The tip screen is going to ask you a question.", 9,
        ['Eleven dollars. For one black coffee.', "It's nine for the cup. The coffee's basically free."],
        ['What is the question?', "It asks if you're a good person. The options start at thirty percent."]),
      L("Name for the order? ... I'm just going to put 'Tall'.", 9,
        ['The name is Dustin. Six letters.', "Tall's four. I get paid the same either way."],
        ['Fine. Then I will have a tall.', "We don't do tall. It's small, less small, and Greg."]),
    ],
    back: [
      "Cool. I put it in as a yes. The screen doesn't have a no.",
      "Okay. That's still eleven dollars.",
      "Sure. I'll just write 'No' on the cup.",
    ],
  },
  {
    id: 'hank', name: 'Hank', role: 'Hardware Store Guy', zone: 'hardware', stay: true,
    look: { shirt: '#c0392b', pants: '#4a5a3a', hair: '#5a5a5a', skin: '#d9a57e', face: 'mustache', height: 1.7, extra: 'apron' },
    voice: { pitch: 0.6, rate: 0.9 }, oblivious: 0.9, chatty: 1.0,
    persona: 'Hank, a hardware store owner who is certain that gaff tape is just duct tape with a fancy name and who answers every request with a different product.',
    lines: [
      L("Gaff tape? Sure. Aisle three. It's called duct tape.", 14,
        ['Gaff tape comes off clean. Duct tape leaves a crime scene.', "So it's weaker duct tape. Aisle three."],
        ['Sure. And a hammer is a quiet drill.', 'Now you get it. Hammers are aisle five.']),
      L("It's the same thing. It's tape.", 15,
        ['One peels off a cable. The other becomes the cable.', "So it holds better. You're talking me into my own tape."],
        ['Then sell me the same thing. The black cloth one.', 'Can do. Silver, sticky, says duct on it. Same thing.']),
      L('You theatre folks sure buy a lot of black paint. Ever try a color?', 8,
        ['Black hides things backstage. That is the job.', 'You know what else hides things? A nice tarp. Aisle six.'],
        ['Black is a color. It is my favorite one.', "Then try navy. It's black with ambition. Two gallons?"]),
      L("This wrench has a lifetime warranty. Yours or the wrench's, whichever comes first.", 6,
        ['A wrench cannot die. So that is just my lifetime.', "You'd be surprised. I've buried three. Good wrenches."],
        ['At my job? The wrench wins.', 'Then buy two. One to carry on your name.']),
      L('You need a three-eighths bolt? Best I can do is a different bolt.', 10,
        ['The hole is three-eighths. A different bolt does not fit.', 'Then you need a different hole. Drills are aisle five.'],
        ['Any chance the different bolt is three-eighths?', "No, sir. It's a half inch. But it's a real friendly half inch."]),
      L('What are you building? A play? How many square feet is a play?', 10,
        ['It is a set. Thirty feet wide, two stories, on wheels.', 'So a shed that moves. You want shingles. Aisle eleven.'],
        ['About two hours, with an intermission.', 'Two hours of what? Lumber? I sell that by the foot.']),
    ],
    back: [
      "No's in aisle seven. Right next to the maybe.",
      "Suit yourself. I'll ring up the other one.",
      'Everybody says no. Then everybody buys the duct tape.',
    ],
  },
  {
    id: 'lou', name: 'Lou', role: 'Bartender (Reasonable)', zone: 'bar', stay: true, calming: true,
    look: { shirt: '#3a3a3a', pants: '#1e1e1e', hair: '#2a2a2a', skin: '#b98060', face: 'flat', height: 1.75, extra: 'apron' },
    voice: { pitch: 0.6, rate: 0.85 }, oblivious: 0, chatty: 0.3,
    persona: 'Lou, a calm bartender and the only reasonable person in town. Lou says very little, all of it sensible and dry, and is quietly on Dustin\'s side.',
    lines: [
      L('The usual?', 0,
        ['The usual. Maybe a little more than usual.', 'Already poured it that way.'],
        ['Yeah. Thanks, Lou.', "Sit. Nobody's going to ask you anything in here."]),
      L('You look like you had a production meeting.', 0,
        ['Two. One of them is still going.', "Then you're safe in here until it ends. So, forever."],
        ['That obvious?', "You've got the stare. First one's on the house."]),
      L("I didn't ask. I'm not going to ask.", 0,
        ['That is the nicest thing anyone has said today.', "Low bar. I'll keep clearing it."],
        ['Good. I would not know where to start.', "Then don't. Drink's coming."]),
      L('Kyle was in here looking for you. I told him you moved to Canada.', 0,
        ['Did he believe you?', 'He asked which stage Canada was on. So, yes.'],
        ['I owe you one.', 'You owe me nothing. He left to buy a map.']),
      L('You left a wrench here last night. Or somebody did. It had your name on it. In gaff tape.', 0,
        ['That is mine. I have been looking all day.', "It's behind the bar. I kept it away from the regulars."],
        ['At least you know it is gaff tape.', "Peels clean. I'm not Hank."]),
      L("Machine in the corner's free. Nobody else gets past wave three.", 0,
        ['Good. I need to hit something that is not a person.', "That's what it's for. Quarters are in the jar."],
        ['Is my high score still on it?', 'Wave nine. I never unplug it. Go on.']),
    ],
    back: [
      'Fair enough.',
      'Good. Practice it in here, where it works.',
      "That's the most sensible thing anyone's said all day.",
    ],
  },
  {
    id: 'cop', name: 'Officer Dunley', role: 'Local Law Enforcement', zone: 'street',
    look: { shirt: '#27407a', pants: '#1b2a4a', hair: '#3a2a1a', skin: '#e9b995', face: 'mustache', height: 1.72, extra: 'cap' },
    voice: { pitch: 0.7, rate: 0.95 }, oblivious: 0.85, chatty: 1.0,
    persona: 'Officer Dunley, a small-town cop who is deeply suspicious of anyone dressed in all black carrying tools, yet has seen Dustin do exactly that every day for nine years.',
    lines: [
      L('Sir, is that your ladder? Do you have a license for that height?', 10,
        ["It is the theatre's ladder. Ladders do not need a license.", 'And yet here you are, operating one. Dressed like that.'],
        ['The ladder or me? Neither of us is licensed.', "That's two violations. I'll need you both to come down."]),
      L('We got a report of a suspicious individual dressed all in black, carrying tools, entering a theatre. Every day. For nine years.', 10,
        ['That is me. Going to work. You wave at me every morning.', 'I wave at all my suspects. Keeps them comfortable.'],
        ['Nine years. You must be closing in.', "We believe he's on the inside. Stay alert, sir."]),
      L("You can't park a set here.", 9,
        ['It is on the loading dock. Docks are for loading.', 'Loading, yes. This is clearly a building. Buildings need permits.'],
        ['It is a castle. Castles park where they want.', "Not in my town. I'll need the king to move it."]),
      L('I did a play once. I was a tree. Nobody thanked me for my service.', 7,
        ['Trees matter. Somebody has to hold still.', "That's what I said. I held still through a fire drill."],
        ['Thank you for your service. Dismissed.', "A tree doesn't leave until the forest does, sir."]),
      L("Is that a wrench, or are you just... no, it's a wrench. Carry on.", 7,
        ['It is a wrench. It is always a wrench.', "That's what worries me. A man that consistent is up to something."],
        ['Good police work.', 'Thank you. I also identified a ladder today. Big week.']),
      L("I'm going to need you to keep the drama inside the building.", 9,
        ['It is inside. I came out here to get away from it.', "Then you're fleeing the scene. Walk slower."],
        ['Tell the drama. It does not listen to me.', "I'll need a description. Height, build, last known monologue."]),
    ],
    back: [
      "Sir, no is my word. I'm going to need it back.",
      "I'm writing that down as a maybe, with attitude.",
      "That's exactly what a suspicious individual would say.",
    ],
  },
  {
    id: 'local1', name: 'Local Man', role: 'Has Questions', zone: 'street',
    look: { shirt: '#6aa84f', pants: '#7a6a52', hair: '#4a3a2a', skin: '#e9b995', face: 'vacant', height: 1.7, extra: 'cap' },
    voice: { pitch: 0.9, rate: 1.0 }, oblivious: 0.8, chatty: 1.1, pool: 'towns',
    persona: 'a friendly townsperson who has no idea what a technical director is and assumes all theatre people are actors.',
    lines: [],
    back: [
      "Ha! What's that from? You actors are always doing lines.",
      'Great delivery. You should try out for something.',
      "Fair enough. I'll ask again when you're out of character.",
    ],
  },
  {
    id: 'local2', name: 'Woman With Opinions', role: 'Saw A Play Once', zone: 'park',
    look: { shirt: '#d05a5a', pants: '#3f3f58', hair: '#b06a2a', skin: '#f2c9a4', face: 'glasses', height: 1.6, hairStyle: 'bob' },
    voice: { pitch: 1.4, rate: 1.05 }, oblivious: 0.85, chatty: 1.1, pool: 'towns',
    persona: 'a townsperson with strong opinions about a play she saw once in 1994 and nothing since.',
    lines: [],
    back: [
      'A man said no just like that in the play I saw. Nineteen ninety-four.',
      'Well. They were much friendlier at the play I saw.',
      'No? In my day, theatre people said yes. And louder.',
    ],
  },
  {
    id: 'jogger', name: 'Jogger', role: 'Jogging In Place', zone: 'park', speed: 3.2,
    look: { shirt: '#f5e642', pants: '#222222', hair: '#222222', skin: '#a8754f', face: 'vacant', height: 1.76 },
    voice: { pitch: 1.1, rate: 1.4 }, oblivious: 0.8, chatty: 0.9, pool: 'towns',
    persona: 'a jogger who never stops jogging in place while asking breathless questions about what Dustin does for a living.',
    lines: [],
    back: [
      "No? Okay! Still jogging! I'll ask again next lap!",
      "Can't stop to argue! Heart rate! So that's a yes?",
      'Whoo! No! Great energy! Keep it up!',
    ],
  },

  // ---------------------------------------------------- IN-JOKE STAND-INS --
  // PLACEHOLDERS — invented characters. Replace with your real in-jokes.
  {
    id: 'trent', name: 'Trent', role: 'Used To Do Sound For A Band', zone: 'barFloor', inJoke: true,
    look: { shirt: '#30303a', pants: '#2a3a5a', hair: '#5a3a1a', skin: '#e9b995', face: 'smug', height: 1.73, hairStyle: 'long', extra: 'cap' },
    voice: { pitch: 0.8, rate: 1.0 }, oblivious: 0.9, chatty: 1.2,
    persona: 'Trent, a guy at the bar who once ran sound for his friend\'s band and now gives unsolicited audio advice to professionals.',
    lines: [
      L("I ran sound for my buddy's band. You want me to fix your mix?", 12,
        ['The mix is thirty wireless mics and an orchestra.', "So basically a band. I'd start by turning everything up."],
        ['Sure. How did the band do?', 'They broke up mid-set. Creative differences. Mostly about the sound.']),
      L('You know what that room needs? More subs.', 11,
        ['It is a musical about a librarian. It needs clear words.', 'Words hit harder with low end. Ask any librarian.'],
        ['Sure. Nothing says quiet drama like a rattling balcony.', 'Exactly. People pay extra to feel the balcony.']),
      L("I've got a guy who can get you cables. They're hot. Temperature-wise.", 9,
        ['A hot cable is about to be a fire.', "Nah, that's just the signal moving fast. You want fast signal."],
        ['Does your guy also sell oven mitts?', "Different guy. But yeah. I'll get you both numbers."]),
      L('Analog just sounds warmer. I read that on a forum in two thousand six.', 9,
        ['Our board is digital. It works. I am not replacing it.', 'Your call. But your audience can feel the ones and zeros.'],
        ['Two thousand six. So the research is current.', "Sound doesn't change, man. It's waves. Waves are forever."]),
    ],
    back: [
      "That's cool. I'd say no too, if I didn't know what I know.",
      "Classic tech answer. Respect. But I'm right.",
      "No worries. I'll be at the bar when it goes wrong.",
    ],
  },
  {
    id: 'carol', name: 'Aunt Carol', role: 'Posts Reviews Online', zone: 'lobby', inJoke: true,
    look: { shirt: '#7fb8d8', pants: '#8a7a9a', hair: '#d9c9a9', skin: '#f0cdb4', face: 'glasses', height: 1.57, hairStyle: 'bob' },
    voice: { pitch: 1.6, rate: 0.95 }, oblivious: 0.9, chatty: 1.1,
    persona: 'Aunt Carol, who reviews every show online without attending and holds Dustin personally responsible for the parking.',
    lines: [
      L("I gave the show two stars. I haven't seen it.", 12,
        ['You cannot review a show you did not see.', 'I do it all the time. Seeing it only confuses the stars.'],
        ['Two. What did we do to earn the second one?', 'The second star is for the building. From the outside. Driving past.']),
      L('It was too dark in the scene where the lights were off.', 13,
        ['That was a blackout. The dark is the scene.', "Well, I couldn't see the dark properly. One star for the dark."],
        ['Next time the lights are off, I will leave them on.', "Thank you. That's all I ask. I'll make it two and a half."]),
      L('The parking was terrible. I mentioned you by name.', 11,
        ['I do not run the parking. The city runs the parking.', 'Then the city should have a word with you. I mentioned them too.'],
        ['Did you spell it right?', 'D, U, S, T, Y. With a frowny face. People found it helpful.']),
      L('I clapped at the wrong time, and frankly that is on the lighting.', 12,
        ['The lights do not tell you when to clap.', 'Exactly my complaint. I put it in capital letters.'],
        ['Sure. I will hang an applause sign just for you.', "Good. Make it large. I'll be reading it from the parking lot."]),
    ],
    back: [
      "I'm putting that in the review. In quotes.",
      'One star for tone.',
      'Well. That is going online, and I am mentioning you by name.',
    ],
  },
  {
    id: 'steve', name: 'Steve', role: 'From The Rental House', zone: 'dock', inJoke: true,
    look: { shirt: '#e07a2a', pants: '#3a3a3a', hair: '#1a1a1a', skin: '#c98f6a', face: 'flat', height: 1.69, extra: 'clipboard' },
    voice: { pitch: 0.85, rate: 1.1 }, oblivious: 0.8, chatty: 1.0,
    persona: 'Steve from the equipment rental house, who insists all rented gear was due back yesterday and was already broken, by Dustin, before it was delivered.',
    lines: [
      L("That gear's due back yesterday. Also it was broken when we gave it to you. Also you broke it.", 13,
        ['It got here this morning. It is still on the truck.', "So you broke it in transit. That's a different fee."],
        ['Pick one. Broken before, or broken by me.', "Both. You broke it before. That's the early breakage charge."]),
      L('I dropped off the truss. Some of it. It is a kit now.', 12,
        ['Truss holds lights over people. It cannot be a kit.', "It's all there. Mostly. The bolts are a separate rental."],
        ['Dropped off, or dropped?', 'Yes. Initial here to say it arrived that way.']),
      L("Sign here. And here. Don't read it.", 9,
        ['I read things before I sign them.', "That's a reading fee. It's in the part you haven't read."],
        ['Sure. What am I renting? A boat?', "The boat's on page nine. Sign there too."]),
      L('We were out of the thing you ordered, so I brought a louder one.', 11,
        ['I ordered a ladder. Ladders do not come in louder.', "This one does. It's got a motor. Motor's extra."],
        ['Great. Does it come with a quieter invoice?', "Invoice is louder too. It's already overdue."]),
    ],
    back: ["I'm writing down that you said yes.", 'No is not a box on this form.', "That's fine. I'll bill you for the no."],
  },
  {
    id: 'otherdustin', name: 'Other Dustin', role: 'Gets All Your Email', zone: 'coffeeFloor', inJoke: true,
    // by the evening he has been taken for the technical director (THREADS.other)
    byAct: [null, null, { zone: 'house', extra: 'headset' }],
    look: { shirt: '#f2f2f2', pants: '#c9b37a', hair: '#e8d27a', skin: '#f6d6bf', face: 'vacant', height: 1.5 },
    voice: { pitch: 1.5, rate: 1.1 }, oblivious: 0.95, chatty: 1.2,
    persona: 'Other Dustin, a short, sunny man also named Dustin who receives all of Dustin\'s work email by mistake and replies to it enthusiastically.',
    lines: [
      L('Dustin! I got your emails again! I said yes to all of them.', 13,
        ['Forward them to me. Do not answer them.', "Too late! I answered them, and the answers. Everybody's so happy with us!"],
        ['Of course you did. What did we agree to?', "A parade, I think! And something called overtime. We're doing lots of it!"]),
      L('Your dentist says hi. I went. It seemed easier.', 9,
        ['That was my appointment. For my teeth.', 'And they are doing great! Well, mine are. We have two cavities.'],
        ['Thanks. Did I floss?', "You did not! I promised her we'd do better. We go back Tuesday."]),
      L("I approved the budget thing. I don't know what a hazer is, but we have nine now.", 15,
        ['The budget was for one. Send eight back.', "I can't! I approved the no-returns thing too. It had a little checkbox!"],
        ['Nine. Good. We can fog the whole county.', "That's what the tenth one is for! It comes Thursday."]),
      L('People keep telling me how tall I am over email. That is you, right?', 8,
        ['Yes. That is me. Stop answering them.', 'But I always say thank you! It feels so nice to be tall.'],
        ['No. You are very tall by email.', "I knew it! I've been ducking through doorways all week, just in case."]),
    ],
    back: [
      "No? I'll reply yes for you! It's no trouble.",
      "Ha! That is so us. I'll put us down as a yes.",
      "Okay, Dustin! I'll email you about it. Well, me.",
    ],
  },

  // ------------------------------------------------------------ ODDITIES ---
  {
    id: 'mannequin', name: 'Mannequin', role: 'Probably Not Alive', zone: 'costume', statue: true,
    look: { shirt: '#d8c8a8', pants: '#d8c8a8', hair: '#d8c8a8', skin: '#d8c8a8', face: 'blank', height: 1.7, hairStyle: 'bald' },
    voice: { pitch: 0.3, rate: 0.6 }, oblivious: 1, chatty: 0.5,
    persona: 'a costume shop mannequin that speaks rarely, flatly, and unsettlingly, as though nothing about a talking mannequin is unusual.',
    lines: [
      L('I am not in the union.', 4,
        ['You are a mannequin. There is no union for you.', 'There is. We meet when the lights are off. You are discussed.'],
        ['Good. Then you can work through lunch.', 'I have worked through every lunch. I watched you eat them.']),
      L('Please button me.', 4,
        ["That is wardrobe's job. I do scenery.", 'I am scenery. I have been scenery for a long time.'],
        ['Sure. Top to bottom, or bottom to top?', 'Start at the top. Do not look at the third button.']),
      L('I saw what the intern did.', 5,
        ['What did Kyle do? Specifically. I have to write it up.', 'He apologized to me afterward. I did not accept.'],
        ['Everybody saw. There is a hole in the wall.', 'That is a different thing he did. I saw that also.']),
      L('I have been wearing this since the previous administration.', 4,
        ['Fabrizio dresses you. Take it up with him.', 'I have. He does not hear me. Only you hear me.'],
        ['It still fits. You have kept your figure.', 'I have kept everything. It is all still in here.']),
    ],
    back: [
      'No. Yes. I have heard both. They sound the same from here.',
      'I will wait. I am very good at it.',
      'You said that last night. You were asleep.',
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
    `Ms. ${BILL.last} does not do shoving. I do.`,
    'The rider says no touching. It says nothing about me touching.',
    'Sir. The casino has a strict policy.',
    'Step away from the talent. Further. Thank you.',
    'I am paid by the shove.',
  ],
  shovedBackDustin: ['Oh, come ON.', 'Okay. Fair.', 'I am a HEAD of DEPARTMENT.', 'Noted.', 'That one I earned.'],
  towns: [
    L('Have you been in anything I have seen?', 11,
      ['I am not an actor. I build the sets.', "Oh, so you're in the background! I'll look for you next time."],
      ['Yes. I was the wall in the last one.', 'I knew it! You were very convincing. Very still.']),
    L('So what do you actually do? Like, during the day?', 11,
      ['I build, rig and fix everything on that stage.', 'Sure, but for work. What do you do for work?'],
      ['I say no to people. It is full time.', 'Are they hiring? I say no at home for free.']),
    L('Oh, theatre! I love movies.', 10,
      ['Theatre is live. The people are in the room with you.', 'Oh, like three D! I saw one of those. It made me dizzy.'],
      ['Same thing. Ours just cannot be paused.', 'You should look into that. People like to pause.']),
    L("Technical director. So you're like the I.T. guy for plays?", 12,
      ['No. I engineer the scenery. Steel, wood, rigging.', 'Right, right. So can you take a look at my printer?'],
      ['Yes. Have you tried turning the play off and on?', 'Ha! Does that work? My printer just blinks at me.']),
    L('Do you know anyone famous? Do they know you?', 9,
      ['No. It is a community theatre. I know a dentist who sings.', 'A singing dentist! Is he famous? Does he know you?'],
      ['Everyone famous knows me. They just never mention it.', "That's so humble of them. Tell them I said hi."]),
    L("My kid's in a play. Do you know him? He's a kid.", 9,
      ['Which play? Which theatre? What is his name?', "The one with the kids in it. He's about this tall. Brown shoes."],
      ['A kid. Yes. I think I have seen one.', "That's him! Tell him dinner is at six."]),
    L('Must be fun getting paid to play pretend. Wait, you get paid?', 12,
      ['I get paid to weld. Nobody pretends to weld.', "See, I'd do that for free. Do you get to keep the sparks?"],
      ['Barely. I pretend it is enough.', "Ha! See, that's the acting. You're a natural."]),
    L("Is it true you can't say Macbeth? MACBETH. Did something happen?", 10,
      ['It is a superstition. Please stop saying it near the building.', "Why, what happens? Macbeth. Is it happening? I don't see anything."],
      ['Something happened. I met you.', "Aw, likewise! See? It's good luck. MACBETH."]),
    L("Can you get me free tickets? What's the show? Doesn't matter.", 9,
      ['Tickets are twelve dollars. That pays for the lumber.', "Twelve! For lumber? I've got lumber at home. Can I trade?"],
      ['Sure. The free seats are on the roof.', 'Perfect, I love a view. Is there parking up there?']),
    L('I could never do what you do. What is it?', 10,
      ['I am the technical director. I build and run the shows.', 'No, I could do that. I meant the other thing you do.'],
      ['Mostly this. Standing here. Answering.', "Oh, I could never. I'd get so tired of people."]),
    L('When does the theatre season start? Is it like deer season?', 9,
      ['September. It is a list of plays. Nobody hunts anything.', 'Then how do you get the actors? Do they just wander in?'],
      ['Yes. You need a license and an orange vest.', "I've got the vest! Where do I pick up the actor tags?"]),
  ],
  height: [
    L("How's the weather up there?", 12,
      ['Same weather. I am a foot above you, not a mile.', "A whole foot! That's got to be a different forecast."],
      ['Cloudy. Chance of the same question.', 'Ooh, chance of rain too? I left my windows open.']),
    L('You must play basketball.', 12,
      ['No. I hang lights. That is the only thing I reach for.', "So you're a center. I knew it. Who do you play for?"],
      ['Yes. Constantly. I am playing right now.', "I thought so! You've got that look. Who's winning?"]),
    L("Wow, you're tall. Has anyone told you?", 11,
      ['Yes. Every day. Usually twice before lunch.', "Well, they're right! Somebody should really let you know."],
      ['No. You are the first. I had no idea.', "Glad I caught it! You'll want to watch out for doors."]),
    L('Can you reach that for me? No, nothing specific. Just reach.', 10,
      ['Reach what? I need a thing to reach for.', 'No, no. Just up. I want to see how far it goes.'],
      ['There. I reached. That was all of it.', 'Wow. Now do the other arm. Is it the same?']),
    L('Do you have to duck through doors? ... You missed one.', 10,
      ['Yes. The doors here are six foot four. I am not.', "So duck! It's easy. Watch, I'll show you. See? Nothing."],
      ['I miss most of them. It is a hobby.', "Good for you! It's important to have something outside of work."]),
    L('How tall ARE you? In feet. No, in regular feet.', 11,
      ['Six foot five. Those are the only feet there are.', 'Six five in your feet, sure. But in normal-sized feet?'],
      ['Two. I have two regular feet.', 'Two feet tall? Huh. You look taller. Must be the shoes.']),
  ],
  ginger: [
    L('Is that your real hair color?', 11,
      ['Yes. It grows out of my head like this.', 'Wow. And you just let it? Good for you.'],
      ['No. I dye it red so people will ask.', "Well, it's working! I asked right away."]),
    L("Are you Irish? My neighbor's Irish. Do you know him?", 10,
      ['I am from two towns over. I do not know your neighbor.', 'Two towns over! He drove through there once. You must have just missed him.'],
      ['Yes. We all know each other. There is a newsletter.', 'I knew it! Tell him his hedge is on my side.']),
    L('Red hair, huh. Do you sunburn at night?', 10,
      ['No. There is no sun at night. That is what night is.', "Sure, but the moon's out. Do you moonburn?"],
      ['Yes. I wear sunscreen to bed.', "Smart. What number? I'd go at least fifty for the moon."]),
    L("You look like a tall version of a guy who isn't tall.", 9,
      ['That describes every tall person.', "No, a specific guy. Short. You'd know him if you saw you."],
      ['Tell him I said hello. From up here.', "I will! He won't know who you are. He's never seen himself tall."]),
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
  // only used on lines nobody wrote answers for (the improvised ones)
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
  // a flat refusal fits anything; so does putting something off, and asking if that was all
  flat: ['No.', 'Absolutely not.', 'Wow. Okay. No.', "Great idea. Let's not.", 'I am going to say no to that.'],
  later: ['Not now.', 'Later. Maybe.', 'I have a thing. Ask me after the thing.'],
  more: ['Was there anything else.', 'Is that everything.', 'Go on, then. What else.', 'And? Anything else?'],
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
  // from THE THEORY's stage 3 (src/game/meltdown.js): one more place to wake, and the bar's line, a little thinner
  wakeThin: {
    under: 'under the stage. In the dark. A monitor beside him says NO SIGNAL.',
    bar: 'the bar. Lou says he was only gone a frame.',
  },
};

// The Diva (not-so-secret boss) ------------------------------------------------
// An affectionate parody: a legendary showbiz belter who has been told by her
// agent that tonight's gig is the grand opening of a casino. It is not.

export const DIVA = {
  id: 'diva', name: BILL.star, role: 'Legend. Here For The Casino.', zone: 'lobby',
  look: { shirt: '#d0182c', pants: '#111111', hair: '#101014', skin: '#f2cdb0', face: 'lashes', height: 1.57, hairStyle: 'pixie', extra: 'sequins' },
  voice: { pitch: 1.25, rate: 1.05 }, oblivious: 1, chatty: 1.0,
  persona: `${BILL.star}, a warm, dazzling, larger-than-life showbiz legend who calls everyone "darling". Her agent Morty told her tonight is the grand opening of the Sapphire Sands Casino. It is actually a small community theatre, but nothing anyone says can convince her: every explanation becomes further proof that it is a casino. She thinks Dustin is the pit boss.`,
  idle: [
    L('Darling, where are the slot machines? I can hear them. I can always hear them.', 12,
      ['That is the ice machine. This is a theatre lobby.', "An ice machine! For the high rollers' drinks. Darling, I knew it."],
      ['The only thing here that takes money is the roof.', 'A rooftop lounge! Of course. Have my chips sent up, darling.']),
    L("Is this the baccarat room? It's very... carpeted.", 11,
      ['It is a theatre lobby. That is a coat rack.', 'A coat check! Only the finest casinos take your coat, darling.'],
      ['Yes. We play for folding chairs.', 'High stakes, darling! Put me down for a dozen chairs on black.']),
    L('I was promised a shrimp tower. I see no tower. I see no shrimp.', 11,
      ['We have a vending machine. It has been empty since March.', "A machine that keeps your money! Darling, that's a slot. I told you."],
      ['I am the tower. The shrimp did not show.', 'A pit boss with jokes! Only in a casino, darling. Now, the shrimp.']),
    L('What time does the roulette open, darling? I feel lucky. I always feel lucky.', 12,
      ['There is no roulette. Curtain is at eight.', 'The curtain! They unveil the wheel at eight. Such showmanship, darling.'],
      ['The only thing that spins here is the turntable. It is stuck.', "A rigged wheel! Darling, now I know it's a real casino."]),
    L('Somebody tell the pit boss I have arrived. The tall one. With the hair.', 12,
      ['I am standing right here. I run a stage, not a pit.', "The pit, the stage, the boss. Darling, you've just described a casino."],
      ['He is busy. He is talking to a wall.', 'The wall with the cameras in it! A good pit boss never rests, darling.']),
  ],
  onStage: [
    L("Thank you, Sapphire Sands! Don't forget to tip your dealers!", 9,
      ['There are no dealers. Those are ushers. They are volunteers.', 'Unpaid dealers! The house always wins. Darling, what a casino.'],
      ['Tip the crew instead. We take cash.', 'A cash house! How old-fashioned. Darling, I adore this casino.']),
    L('This next number goes out to table nine. Let it ride, darlings!', 9,
      ['There are no tables. Row nine is a school group.', 'A junior high-roller program! Darling, what a forward-thinking casino.'],
      ['Table nine is a prop. It has three legs.', 'A wobbly table! That is how they beat the card counters, darling.']),
    L('What a gorgeous casino! You can barely see the machines!', 9,
      ['You cannot see them because there are none.', 'Hidden machines! Only the classiest casinos hide them, darling.'],
      ['Those are fog machines. They pay out in fog.', "A jackpot of fog! Darling, I've won! Somebody bring a bucket."]),
  ],
  back: [
    "No! He's bluffing. Darling, I love a pit boss who bluffs.",
    "Darling, the house always says no first. That's how I know it's a casino.",
    'Such a poker face! Deal me in anyway, darling.',
  ],
  guard: [`Ms. ${BILL.last} does not do shoving.`, 'Step away from the talent.', "The rider says no touching. And a casino."],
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
  // She comes back to it once in each act. `rounds` above and `final` below are
  // the morning's. These are the afternoon's and the evening's: an answer is
  // [what he says, what she says, 'hold' | 'fold' | nothing (she asks again)].
  later: [
    {
      say: 'Darling! The pit boss. I have walked the whole floor. Every table is empty and every chair faces the same way. Is it a tournament?',
      opts: [
        ['They face the stage. It is a theatre.', 'A stage! For the final table. Darling, is it televised?', 'hold'],
        ['Nobody is playing because nothing here is a game.', 'A casino where nobody wins. Darling, that is every casino. You are so honest.', 'hold'],
        ['...Yes. It is a sitting tournament.', 'I adore sitting. Put me down for the final. I knew you would come round, darling.', 'fold'],
      ],
    },
    {
      say: 'Darling, it is nearly eight. Tell me the truth. I can take it. Is the shrimp tower coming?',
      opts: [
        ['There is no shrimp. There is no tower. There is a show, and you are in it.', "No shrimp. ... Darling, that is the most honest thing a pit boss has ever said to me. I'll sing anyway. For the house.", 'hold'],
        ['It is on its way. Table nine.', 'Table nine! Send it up, darling. I KNEW it.', 'fold'],
        ['I am too tired to have this conversation a third time.', 'Tired! The night shift. Darling, every great pit boss looks exactly like you do now.'],
      ],
    },
  ],
  // what telling her the truth costs him, by act. It is the same on any day.
  hold: [10, 14, 18],
  folded: ['Dustin has agreed that it is a casino.', 'That is going to get around.'],
  held: ['It is still a theatre.', 'She does not agree. She is going to sing anyway.'],
  final: {
    say: 'So! The showroom. Which way do I go?',
    giveUp: ['...The casino floor is through those doors. Break a leg.', "I KNEW it. You're a doll. Deal me in, maestro!"],
    insist: [
      ['It is NOT a casino.', "Ha! He's doing a bit. I love a bit. So, the showroom?"],
      ['Please. I am begging you. It is a theatre.', 'Begging! At a casino! Darling, we have all been there. The showroom?'],
    ],
  },
};

// If he gives up on her (src/game/casino.js), it gets around: the marquee, the
// lobby, and a line from each of these people.
export const CASINO = {
  marquee: 'GRAND OPENING: SAPPHIRE SANDS',
  cashier: 'CASHIER',
  chips: 'CHIPS',
  tier: ' (House Rules)',
  lines: {
    kyle: L("Dustin! Ms. " + BILL.last + " gave me a chip! It's a button. I'm not cashing it in. I'm keeping it forever.", 9,
      ['It is off her coat, Kyle.', 'It is off a LEGEND, Dustin.'],
      ['Good. Keep it somewhere that is not the fog machine.', 'Why would I put it in the... okay. Okay, noted.']),
    marge: L('Places in five. Bets in four. Both are in the report.', 9,
      ['There are no bets, Marge.', 'There are eleven. I took them. They are also in the report.'],
      ['Who is the house?', 'I am. I have always been. It is on page two.']),
    director: L('A casino. Yes. I have always said the second act wanted a roulette wheel. I said it just now.', 11,
      ['You have never said that.', 'I am saying I have always said it. That is what vision is, Dustin.'],
      ['The turntable is stuck. That is your wheel.', 'A wheel that will not turn. ... Fate. Write that down. Somebody write that down.']),
    board: L('I am told a casino makes money. Why were we not always a casino?', 12,
      ['Because we are a theatre.', 'And whose idea was that? I would like it minuted that it was not mine.'],
      ['It loses money too. Faster.', 'Faster! Finally, some ambition in this building.']),
    deb: L('I made forty-five felt table covers! They are hot-glued to the tables. And to one usher.', 10,
      ['We have two tables, Deb.', 'And forty-three spares! You are welcome!'],
      ['Which usher.', "The quiet one. He hasn't complained. He can't really move his arms."]),
    hank: L("Poker chips? I've got washers. Same thing.", 8,
      ['It is not the same thing.', "Round, got a hole, nobody knows what they're worth. Same thing."],
      ['How much for a box.', 'For a casino? Double. House rules.']),
    cop: L('I will need to see your gaming licence. I do not know what one looks like. Describe it to me.', 10,
      ['It is a theatre. There is no licence.', 'An unlicensed theatre. That sounds worse. Is that worse?'],
      ['It is rectangular. It says LICENCE.', 'That matches. Carry on. I will need to see it again later.']),
    lou: L("Heard you're a casino now. I won't be changing anything.", 0,
      ['We are not a casino.', "Didn't think so. Still not changing anything."],
      ['Good.', 'Yeah.']),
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

// said by Marge in place of Sven's line (the third), when Dustin has read the agenda (src/game/prereads.js). It costs nothing.
export const MEETING_STRIKE = 2;
export const MEETING_STRUCK = "Sven's item has been struck. By Dustin, who read the agenda. Nobody reads the agenda.";

// for a sip of coffee taken while somebody is talking
// said when the meeting starts on a day he has been written up (src/game/wanted.js): one sip fewer
export const MEETING_COFFEE = 'HR has one of your coffees. Stay in the green room until it ends. Or do not.';

// THE THEORY at stage 3: Dustin sent "Re: the universe" and answered Marge's reply before the meeting
// (OUTBOX `universe`, missions.js). The eighth item, last: Marge, Dustin, Marge. None of it costs him patience,
// and it gives `back` (src/game/dialogue.js). Read as email, it is an eighth email.
export const MEETING_UNIVERSE = {
  item: 'Item eight. Dustin: the universe.',
  dustin: 'The building is a discarded simulation falling into a black hole.',
  parking: 'Thank you. Parking.',
  back: 10,
};

export const MEETING_CALLOUT = [
  'Dustin, are you with us?',
  'Sorry, is the coffee more interesting than the budget? Do not answer that.',
  'Dustin. We can all hear you slurping.',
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
  'TIP: If reality seems thin, that is the draw distance.',
];

// ============================================================================
//  DOGS
//  Strays, and a few dogs who are not strictly strays. They can talk. They
//  think like dogs. Ask one along and it moves into Dustin's office. Enough
//  of them in there and they try to build a society. It does not go well.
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
    'I smell an office. Is there a chair that spins? I have always wanted a chair that spins.',
  ],
  home: [
    'AN OFFICE. It has a chair that spins. I am home.',
    'I live here now. Tell the others. Tell everyone.',
    'This is where the sighing comes from! I have found the source!',
  ],
  fetch: [
    'I HAVE IT. I do not know what it is. I HAVE IT.',
    'You threw it! I got it! We are a team! Throw it again!',
    'This is not a ball. I have decided it is a ball.',
  ],
  packHappy: [
    'This is the best office. I have been to one office.',
    'We are a pack now! There are this many of us. I cannot count.',
    'We sleep in a pile under the desk. I am the bottom of the pile. It is an honour.',
  ],
  packOrganised: [
    'We are having a meeting. The meeting is about ball. There is no ball.',
    'We voted on where to sleep. Everybody voted for on top of each other.',
    'Somebody found a squeaky toy. It is the most important thing we own.',
  ],
  squeak: [
    'Whoever holds the Squeaky may bark. Those are the rules. I love rules.',
    'We keep the Squeaky safe. We take turns. It is my turn in nine turns.',
    'The others have toner on their faces now. I do not like the toner. I like the meetings.',
  ],
  hunt: [
    'We do not sit. Sitting is the old way.',
    'I have toner on my face. It means I am serious. It also means I ate a cartridge.',
    'The cat is out there. We will catch it. Then we will have a second idea.',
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
    'We do not talk about the toner time.',
    'You said sit, and I sat, and it was the best I have ever felt.',
  ],
};

// What happens in Dustin's office once enough dogs live there. Each beat
// plays when Dustin talks to the pack; every reply leads to the next beat.
// {chief} {hunter} {thinker} {pup} become the names of whichever dogs took
// those jobs (first match in `roles` that is actually in the office).
export const PACK = {
  critical: 4, // dogs in the office before they organise (one for each job)
  achieve: 6, // dogs collected for the hidden achievement
  // shown under a dog's name once the office has organised
  titles: {
    chief: 'Chief. Holds The Squeaky.',
    hunter: 'Hunter. Toner On Face.',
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
        ['Who put you in charge.', 'chief', 'Everybody! We voted! I won because I was standing on the chair. It spins. I won twice.'],
        ['I do not have time for this.', 'pup', 'We have so much time. It is all the time. Nobody has come for us.'],
      ],
    },
    {
      title: 'THE HUNT', who: 'hunter',
      say: 'I do not want meetings. I want to HUNT. There is a cat. It has a bed. In OUR office. I have put toner on my face. I am a different dog now.',
      opts: [
        ['You are a dog. Go lie down.', 'hunter', 'Lying down is the OLD WAY.'],
        ['What happens when you catch it.', 'hunter', '...I have not planned past the catching. Nobody plan past the catching!'],
        ['{chief}. Are you hearing this.', 'chief', 'I squeaked the Squeaky. Nobody came. Some of them have toner now.'],
      ],
    },
    {
      title: 'THE BEAST', who: 'pup',
      say: 'There is a Beast. It sits in the big chair. It is very tall. It sighs in the dark. It smells like coffee and disappointment.',
      opts: [
        ['...That is me. That is my chair.', 'pup', 'No. You are my friend. The Beast is scary. You are two different talls.'],
        ['There is no Beast.', 'thinker', 'That is what I said! I said it with reasons! Nobody listens to a dog like me.'],
        ['What does the Beast want.', 'hunter', 'A gift. We put a ball on a stick for it. It was a very good ball. It was hard to give up.'],
      ],
    },
    {
      title: 'TWO TRIBES', who: 'chief',
      say: '{hunter} took half the pack to the corner with the cat bed. They are a tribe now. They took the warm thing from {thinker} to make a flag. We still have the Squeaky. And under the desk. And the rules. I forget the rules.',
      opts: [
        ['Share the office. It is one room.', 'chief', 'Sharing! That was rule one! ...They do not have rules. They have a stick.'],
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
      say: 'Wait. You are tall. You sigh. You sit in the BIG CHAIR. ...It is you. YOU are the Beast.',
      opts: [
        ['I told you that. Nobody listened.', 'pup', 'I listened. I am sorry. I am going to chase you anyway. Everybody is doing it.'],
        ['I am not the Beast. I am the technical director.', 'hunter', 'That is EXACTLY what a Beast would be called.'],
        ['Do not.', 'hunter', 'GET THE BEAST.'],
      ],
    },
  ],
  // While they hunt him, Dustin can turn around and talk to one (or sigh at them).
  // after all of it, in the evening: the pack has heard there is a show. The
  // first answer invites them; the others bring the question round again.
  show: {
    title: 'THE SHOW', who: 'pup',
    say: 'Is tonight the show? We heard barking through the wall. It was people.',
    opts: [
      ['You can come. Back row. You sit.', 'pup', 'We SIT. We are so good at it now. We learned it today.'],
      ['Dogs are not allowed in the house.', 'thinker', 'There is no rule. I checked the rules. We ate the rules, but I checked first.'],
      ['Who told you about the show.', 'chief', 'The Squeaky. It does not squeak any more. It knows things now.'],
    ],
    dustin: 'Back row. Nobody barks at the tall lady.',
    hunter: 'Which tall lady. ... I will not bark at any of them.',
    toast: ['The pack is coming to the show.', 'They have been told about sitting.'],
    // the first answer, while his HR complaint about them stands or has been told to everybody
    refuse: ['chief', 'We heard about the paper. The one you sent to the clipboard lady, with our name on it. We do not sit for that.'],
  },
  finale: {
    say: 'BEAST. BEAST. BEAST.',
    opts: ['SIT.', 'What. Is going on. Here.', 'I am too tired to be your Beast.'],
    after: [
      ['hunter', '...I am sitting. Why am I sitting. It feels so good.'],
      ['chief', 'We had rules. Then we had toner. It went bad so fast. We were only in here one afternoon.'],
      ['thinker', 'May I have my warm thing back.'],
      ['pup', 'Are you taking us home? Is the office home? I would like the office to be home.'],
    ],
    close: 'Fine. You can stay. No tribes. And get off my desk.',
  },
};

// -------------------------------------------------------------- THREADS ---
// The people with a story of their own that runs through the day: a beat in
// each act, and a thank-you at the end if Dustin saw it through. What moves
// them along is src/game/threads.js; every word of them is here.
//
//   title    the name of it in the notebook and at the top of the screen
//   steps    the line under the title at each stage
//   beat     a scene: what they say, then three things Dustin can say, each
//            with their answer
//   after    what they say next, by how things stand
export const THREADS = {
  // under the name of whoever said it, across the screen
  thanked: 'Somebody noticed.',

  // Kyle gave the fog machine apple juice, and has not said.
  kyle: {
    title: 'What Kyle Did',
    // goes ahead of his other lines, once, in the morning
    hint: L('If something was making a noise, and it was a thing I knew about, would you want to know? Or would you want a nice day?', 10,
      ['I would want to know. What is making a noise.', "Nothing! It's a quiet noise. It's more of a smell."],
      ['I have never had a nice day. Tell me.', "Then I don't want to ruin your first one!"]),
    hintNote: 'Kyle knows about a noise. It is also a smell.',
    // one more for the ghost light, until something is done about it
    ghost: 'The fog machine is in prop storage. It is purring. Machines should not purr.',
    steps: {
      find: 'Find out what Kyle did',
      machine: 'Do something about the fog machine (prop storage)',
      wait: 'Kyle has not said anything. He will.',
      tell: 'Kyle has something to say',
      later: 'Kyle is going to tell you during the show. Quietly. On headset.',
      done: {
        fixed: 'The fog machine is fixed. Kyle said thank you.',
        covered: 'The fog machine is under a sign. Kyle said thank you.',
        left: 'The fog machine purrs. Kyle is sure it is fine.',
      },
    },
    machine: {
      who: 'Fog Machine', role: 'Purring',
      say: 'Apple juice. With pulp. It is caramelising.',
      fix: 'Drain it. Flush it. Tape the hose. Twenty minutes I do not have.',
      noTools: '(you would need your wrench, and real tape)',
      noToolsSay: 'Not with my bare hands. I need my wrench. And tape. Real tape.',
      cover: 'Unplug it. Put a sign on it.',
      leave: 'Not my juice. Not my problem.',
      fixed: ['The fog machine is fixed.', 'It still smells like breakfast. That will pass by Thursday.'],
      covered: ['OUT OF ORDER', 'Underneath, smaller: "artistic choice".'],
      left: ['Dustin leaves it.', 'It purrs.'],
      gaveUp: ['Half fixed.', 'Which is the same as not fixed. It purrs.'],
      done: 'It has been dealt with. It still smells like breakfast.',
    },
    // the minigame: what Kyle has to say over Dustin's shoulder
    game: {
      stages: ['DRAIN IT', 'FLUSH IT', 'TAPE THE HOSE'],
      how: ['HOLD TO POUR. LET GO BEFORE THE BUCKET IS FULL.', 'PRESS WHEN THE NEEDLE IS IN THE GREEN.', 'GET TO THE LEAK. TAPE IT.'],
      kyle: ['IS IT SUPPOSED TO BE BROWN?', 'I CAN GET MORE JUICE', 'IT SMELLS LIKE BREAKFAST', 'SHOULD I BLOW IN IT?', 'MY DAD USES DUCT TAPE'],
      good: ['CLEAN.', 'THAT IS WHAT A VALVE IS FOR.', 'GAFF TAPE. PEELS CLEAN.'],
      win: 'IT RUNS. IT STILL SMELLS LIKE BREAKFAST.',
    },
    // the evening: he owns up. The third answer puts him off (and he says nothing more today).
    beat: {
      say: "Dustin. I have to tell you something, and I need you to be the height you are when you're not mad.",
      opts: [
        ['Is it the fog machine.', "You KNEW? You knew and you didn't yell. I had a whole apology. It rhymes."],
        ['I am always this height.', "It's the fog machine. I gave it juice. Apple. I've been carrying it around all day. Not the machine. The secret. The machine is too heavy."],
        ['Not now, Kyle.', "Okay. I'll tell you during the show. Quietly. On headset.", 'later'],
      ],
    },
    after: {
      fixed: 'You fixed it? Before I even said? ... Thank you. I\'m writing that down. It\'s the first thing on the page that isn\'t "no".',
      covered: "You put a sign on it. For me. So nobody would know. ... Thank you, Dustin. I'm going to stand next to the sign.",
      left: "It's probably fine! It only does it when it's warm. Is it warm on stage?",
    },
  },

  // Marge's report is about Dustin, and nobody has ever read it to the end.
  // The errand is `report` in missions.js; these are the words.
  marge: {
    // if he walked out of the production meeting: once, until he has sat through one
    gap: L('You left the meeting. The report has a gap where you were. I cannot close a report with a gap in it.', 8,
      ['Write "left early". That closes it.', 'It does not. "Early" needs a time, and the meeting has not ended.'],
      ['I will go back in.', 'Thank you. I have kept your chair tentative.']),
    // the binder, a press a page. The last one depends on the HR file.
    pages: [
      ['REHEARSAL REPORT #213. Page 1 of 94.', 'Item 1: the sandwich has been recovered. See appendix C: bite.'],
      ['Page 47.', 'Item 212: form 12-B was filed. Under S. This has been logged as initiative.'],
    ],
    last: {
      good: ['Page 94. Technical: no notes.', 'Thank you, Dustin. (This line is not an action item.)'],
      neutral: ['Page 94. Technical: no notes. Conduct: some notes. See pages 60 to 93.', 'Thank you, Dustin. Per the above.'],
      bad: ['Page 94. Technical: no notes. Conduct: see the other report. The other report is longer.', 'Thank you is deferred, pending review.'],
    },
    closed: ['REHEARSAL REPORT #213', 'Ninety-four pages. It is about you. It is not final yet. It is never final yet.'],
    revised: ['Page 94 has been revised.', 'In pen. Marge does not use pen.'],
    beat: {
      say: 'You read it. To the end. Nobody reads it to the end. The end has been there since two thousand and nine.',
      opts: [
        ['You wrote thank you.', 'It is in the report. I do not say things that are in the report. That is what the report is for.'],
        ['Page ninety-four has a typo.', 'It does not. ... It does. Thank you. That one is not going in.'],
        ['No notes.', 'No notes. ... Thank you, five.'],
      ],
    },
  },

  // Lou has never seen one of his shows. Nobody ever walked into The Dead Mic
  // with a ticket. The errand is `comp` in missions.js. None of Lou's lines cost
  // any patience.
  lou: {
    title: 'The Quiet One',
    morning: L('Load-in day. What is it this time.', 0,
      ['A legend who thinks we are a casino.', 'Could be worse. Could be a casino that thinks it is a theatre. I worked at one.'],
      ['I do not know yet. Nobody will stop talking long enough to tell me.', "Then come back at two. I'll ask again."]),
    afternoon: L("Two o'clock. You came back. So it's bad.", 0,
      ['The lights are right. Nobody will ever know.', "I'd know. If I ever saw one. Nobody's ever walked in here with a ticket."],
      ['It is fine.', "You said that the way people say it. I wouldn't know. Never seen one of yours. Nobody brings a ticket in here."]),
    note: 'Lou has never seen a show. Nobody ever brought a ticket.',
    // once the ticket is in Lou's hand
    wear: L('What do I wear. Do not say black.', 0,
      ['Black.', 'Figures.'],
      ['Whatever you like. You will be sitting in the dark.', "Best seat I've been offered all year."]),
    steps: {
      back: 'Lou said to come back at two.',
      again: 'Look in on Lou again (The Dead Mic)',
      never: 'Lou has never seen a show. Nobody ever brought a ticket.',
      comps: 'There is a drawer of comps in the box office (lobby)',
      done: 'Lou is coming to the show. Row K, on the aisle.',
    },
    boxOffice: ['The box office.', 'There is a drawer of comps in there that nobody uses.'],
  },

  // The ghost light has seen every show, and has been watching Dustin's part of
  // them. Once it is on its mark it asks for three small things, one at a time.
  // Its other lines are GHOST_LIGHT, further down.
  ghost: {
    title: 'The Ghost Light',
    name: 'The Ghost Light',
    first: 'There. Centre. Nobody has put me on my mark since the Tuesday.',
    asks: [
      {
        say: 'Somebody left the work lights on in the dimmer room. It was not me this time. Turn them off.',
        step: 'Turn off the work lights (dimmer room)',
        label: 'Turn off the work lights',
        toast: ['Work lights off.', 'They have been on since the spring.'],
        after: 'Better. Now I am the brightest thing in the building. As agreed.',
      },
      {
        say: 'Stand here. With me. Fifteen seconds. They put me out and they run. Nobody stands.',
        step: 'Stand with the ghost light',
        toast: ['Standing with the ghost light.', 'Fifteen seconds. It is not counting. You are.'],
        broke: ['You moved.', 'Somebody had a question.', 'The ghost light did not.'],
        after: 'That is the longest anyone has stayed. The record was a moth.',
      },
      {
        // an evening one
        say: 'When you go tonight, say good night. Not to the house. To me.',
        step: 'Say good night to the ghost light',
        label: 'Say good night',
        dustin: 'Good night.',
        after: 'Good night. I have seen every show. Yours is the only part I watch. Thank you. Go and call places.',
      },
    ],
    done: 'The ghost light said good night back.',
    // It is the only one who knows the day is repeating. Its first line on a
    // later day, by what the day before was like: the first of these that fits.
    // `stop` is the exception: once that ending has been had, it fits every day after.
    again: {
      stop: 'You can stop, you know. I will leave a light on.',
      many: 'You have done this day {n} times. I have done it since nineteen eighty-four.',
      night: 'You said good night. Then it was morning. The same one. I am sorry about that.',
      casino: 'Last time it was a casino. I liked the carpet less.',
      fog: 'Last time you left the fog machine. I could smell it from here.',
      any: 'You again. Same day. I did not like to say anything.',
      // the day after the theory was presented, ahead of everything but `stop`
      bit: 'You looked at someone who was not there. I do that too.',
      landfill: 'You told Lou the world was ending. Then it was morning.',
      struck: 'You asked me what this was. I told you. Then it was morning.',
    },
    // the switch, when it has not asked, and when it has been seen to
    lights: { on: ['The work lights.', 'On. Nobody remembers turning them on.'], off: ['The work lights.', 'Off. Leave them.'] },
    // added to what it says as the day goes: the act they come in with
    byAct: [
      [1, 'Tech. I remember tech. Everything works until someone is looking.'],
      [2, 'They are letting people in. I can hear the seats.'],
      [2, 'After the bows they will put me back in the dimmer room. Come and get me in the morning.'],
    ],
  },

  // On a later day everybody else has it on the tip of their tongue. Once each, ahead of anything else.
  again: {
    lou: L('You look like you have had this day before.', 0,
      ['I have.', "Then you know what I'm going to pour."],
      ['Have you?', "I don't ask. I pour."]),
    marge: L('We are at places in five. I feel I have said that. It is in the report. It was already in the report.', 8,
      ['You said it yesterday. Which was today.', 'Noted. I have filed that under "Dustin, tired".'],
      ['How long is the report now.', 'Ninety-four pages. It is always ninety-four pages. I have stopped checking why.']),
    kyle: L('Dustin! Quick question. Have I asked you this already? It feels asked.', 8,
      ['Yes. The answer was no.', 'That is what I thought you would say! Because you said it! I think!'],
      ['What was the question.', "I don't know yet! But I remember the no."],
      // offered until THE THEORY is open (src/game/evidence.js)
      ['True. That could have been written by AI.', 'Are WE AI? Dustin. Am I AI? Can I be the good one?', 'theory']),
  },
  // Other Dustin gets the credit. He means well throughout: he never takes
  // anything on purpose and is delighted by all of it. Nothing stops it. These
  // go ahead of his own lines, once each; his email is STORY_MAIL in missions.js.
  other: {
    who: 'otherdustin',
    afternoon: L('Somebody called me the backbone of the production! I do not know what the production is. Is it the building?', 12,
      ['Who called you that.', 'A man in a scarf! He held my face. He said "finally, someone who says yes".'],
      ['It is a show. I am the backbone. You are the inbox.', 'I love that for us! Backbone and inbox. I am telling everybody.']),
    evening: [
      L("Dustin! They gave me a headset! I've been saying 'go' into it. Things keep happening!", 15,
        ['Take it off. Every go is a cue.', "That explains the curtain! And the other curtain. I didn't know we had a third curtain."],
        ['Say standby. Only ever standby.', 'Standby! ... Nothing happened. I like go better.']),
      L('Everybody keeps asking me if we are ready. I said we were born ready. Are we ready?', 13,
        ['No. Stop telling people that.', 'Too late! Marge wrote it down. She underlined born.'],
        ['We have been ready since nine this morning.', 'That is what I said! We are so in sync. I will tell them you agree with me.']),
    ],
  },
};

// ---------------------------------------------------------------- BRIEF ---
// What an improvised line is told about the day (story.brief() in
// src/game/story.js, added to the persona in src/game/llm.js). The story's own
// beats are never improvised: these are for everything said in between, so
// that nobody gives away what a beat is for, or forgets what one settled.
// Each: [who (an id, 'all', 'dogs' or 'others': everybody but the headliner), when(d), what they are told].
// d: { act, flag(id), thanked(id), town, theory: { open, stage }, who: the one being told }.
// An email of theirs that Dustin answered (`imp:<id>` in the day's flags: IMPORTANT in missions.js).
const mailed = (how, ...ids) => (d) => ids.some((id) => d.flag('imp:' + id) === how);
export const BRIEF = [
  ['all', (d) => d.act === 0, 'It is nine in the morning on load-in day. The show opens tonight.'],
  ['all', (d) => d.act === 1, 'It is the afternoon, in the middle of technical rehearsal. The show opens tonight.'],
  ['all', (d) => d.act >= 2, 'It is half an hour before the show. The audience is arriving.'],
  // THE THEORY (src/game/evidence.js): only while it is open, and not dropped for the day
  ['all', (d) => d.theory.open, "Never say you are an AI or a computer program. Never confirm or deny Dustin's theory."],
  ['kyle', (d) => d.theory.open && d.theory.stage >= 2, 'Dustin thinks the world is a simulation. You think this is the coolest thing that has ever happened and want to be the main character.'],
  ['others', (d) => d.theory.open && d.theory.stage >= 2 && d.who !== 'kyle', 'Dustin has been telling people the world might be a simulation. You think it is a phase.'],
  ['others', (d) => d.town, 'The whole town has decided the theatre is a casino tonight, and you go along with it happily.'],
  ['diva', () => true, 'Nothing anyone says ever convinces you it is a theatre. Never concede it.'],
  ['kyle', (d) => !d.flag('kyleTold'), 'You put apple juice in the fog machine and have not told Dustin. Never say what you did and never mention the fog machine first. If he mentions it, change the subject badly.'],
  ['kyle', (d) => !!d.flag('kyleTold'), 'You have told Dustin about the fog machine. You are relieved and will not stop apologising.'],
  ['marge', (d) => !d.flag('report'), 'You have written a 94-page report about today. Nobody has read it. You do not say what is on the last page.'],
  ['lou', (d) => !d.thanked('lou'), "You have never seen one of Dustin's shows. You would not ask for a ticket."],
  ['lou', (d) => d.thanked('lou'), 'You are closing the bar tonight to see the show. You are not making a fuss about it.'],
  ['otherdustin', (d) => !!d.flag('odAnswered'), 'You answered an email for Dustin today that he had been ignoring. The sender thanked you. You are very pleased.'],
  ['otherdustin', (d) => d.act >= 2, 'Somebody has given you a headset and people think you are the technical director. You are delighted and understand none of it.'],
  ['dogs', (d) => d.thanked('dogs'), 'You are going to the show tonight. You have been told about sitting.'],
  ['steve', mailed('replied', 'truck'), 'Dustin answered your email about signing for the truck. Nobody ever does.'],
  ['steve', mailed('all', 'truck'), 'Dustin replied all to your email about the truck. Head office saw it.'],
  ['director', mailed('replied', 'favour', 'change'), 'Dustin answered an email of yours today. You did not read the answer and assume it was yes.'],
  ['director', mailed('all', 'favour', 'change'), 'Dustin replied all to an email of yours today. Everyone saw it. You took it as a performance.'],
  ['marge', mailed('replied', 'avail', 'house'), 'Dustin replied to an email of yours today. You have it in writing and it is logged.'],
  ['marge', mailed('all', 'avail', 'house'), 'Dustin replied all to an email of yours today. You logged every recipient.'],
  ['board', mailed('replied', 'lights'), 'Dustin answered your email asking him to justify the lights. You initialled his reply.'],
  ['board', mailed('all', 'lights'), 'Dustin replied all to your email about the lights. The whole board and the donors saw it.'],
  ['chadwick', mailed('replied', 'mylight'), 'Dustin answered your email asking for more light. You read it aloud to the cast.'],
  ['chadwick', mailed('all', 'mylight'), 'Dustin replied all to your email about your light. Now everybody wants more light.'],
  ['kyle', mailed('replied', 'ladder'), 'Dustin answered your email asking to borrow the big ladder. You printed it out.'],
  ['kyle', mailed('all', 'ladder'), 'Dustin replied all to your email about the ladder. Everybody knows you asked first.'],
];

// ----------------------------------------------------------------- ACTS ---
// The day has a morning, an afternoon and an evening, and only the to-do list
// knows: each job in rules.js belongs to one of them, and an act opens when
// ACT_GATE of the jobs in the act before it are done. Nothing in the town is
// ever locked. `say` is what Dustin has to say about the time.
export const ACT_GATE = 3;
// ----------------------------------------------------------------- SHOW ---
// The show itself (src/game/show.js): sixteen cues at the stage manager's desk,
// of three kinds, on one button. It starts slow, closes up, runs four in a row
// and ends on one called alone.
//   cues: k is the kind. lights carry the colour of the three pools on the
//     stage; sound carries the noise it should make; fly says which way the
//     drop goes. part is where in the show's shape it falls.
//     pic is the stage picture the cast moves to when the cue runs right: for
//     each of the four, 'mark: pose'. A mark is a pool of light (right, centre
//     or left, as an actor facing the house has them) and, when two share one,
//     where in it (up, down, in toward centre stage, out toward the wing). A
//     pose is one of POSES in src/game/models.js. Every picture is different
//     from the one before it, and while the drop is in nobody is up, because
//     up is behind it.
//   places: the picture they hold in the dark, before the first cue.
//   react: what they do when a cue runs wrong, by kind, from wherever they are
//     standing. lights: whoever is nearest the exit sign walks to it and takes
//     `pose` there, and the others hold `rest` in the dark. sound: `who` goes
//     to the lip of the stage in `pose`. fly: whoever the drop lands on takes
//     `pose`. walk is the show seconds they have to get there; nobody is who
//     it hit when there was nobody on the stage. They stay like that until a
//     cue runs right.
//   walk: show seconds the cast has to get to a picture, by part.
//   tempo: seconds. lead is standby to "go"; gap is "go" to the next standby;
//     step is "go" to "go" in the run.
//   at: which cue each of the day's leftovers arrives on.
export const SHOW = {
  title: ['PLACES.', 'You are on headset. The cue light goes green on Marge\'s "go". Press GO on green.'],
  cues: [
    { k: 'lights', part: 'slow', look: [0x4a3a1a, 0x8a6a30, 0x4a3a1a],
      pic: { star: 'centre: jazz', chadwick: 'left: still', brynleigh: 'right: still', gerald: 'centre up: still' } },
    { k: 'sound', part: 'slow', sfx: 'jazz',
      pic: { star: 'centre: jazz', chadwick: 'left: present', brynleigh: 'right: present', gerald: 'centre up: present' } },
    { k: 'fly', part: 'slow', fly: 'in',
      pic: { star: 'centre down: jazz', chadwick: 'left in: present', brynleigh: 'right in: present', gerald: 'centre: still' } },
    { k: 'lights', part: 'slow', look: [0x203a8a, 0xc8a050, 0x203a8a],
      pic: { star: 'centre: talk', chadwick: 'centre down: reach', brynleigh: 'right: still', gerald: 'left: still' } },
    { k: 'lights', part: 'slow', look: [0x8a2040, 0xd0b070, 0x8a2040],
      pic: { star: 'centre: jazz', chadwick: 'left: sad', brynleigh: 'centre down: jazz', gerald: 'left out: present' } },
    { k: 'sound', part: 'mid', sfx: 'coo',
      pic: { star: 'centre: reach', chadwick: 'left: reach', brynleigh: 'centre down: reach', gerald: 'left out: still' } },
    { k: 'lights', part: 'mid', look: [0x304a30, 0x90b070, 0x304a30],
      pic: { star: 'right: jazz', chadwick: 'centre: present', brynleigh: 'right in: present', gerald: 'left: still' } },
    { k: 'fly', part: 'mid', fly: 'out',
      pic: { star: 'centre: jazz', chadwick: 'centre down: present', brynleigh: 'right: present', gerald: 'left: present' } },
    { k: 'lights', part: 'mid', look: [0x601a70, 0xd070c0, 0x601a70],
      pic: { star: 'centre: reach', chadwick: 'left up: still', brynleigh: 'right up: still', gerald: 'centre up: reach' } },
    { k: 'sound', part: 'mid', sfx: 'coin',
      pic: { star: 'centre down: talk', chadwick: 'left up: still', brynleigh: 'right up: still', gerald: 'centre up: still' } },
    { k: 'lights', part: 'mid', look: [0x0a1430, 0x3a4a80, 0x0a1430],
      pic: { star: 'centre: reach', chadwick: 'left: sad', brynleigh: 'right: sad', gerald: 'centre up: sad' } },
    { k: 'lights', part: 'fast', look: [0xa01020, 0xf0d090, 0xa01020],
      pic: { star: 'centre: jazz', chadwick: 'left in: jazz', brynleigh: 'right in: jazz', gerald: 'centre up: jazz' } },
    { k: 'sound', part: 'fast', sfx: 'thud',
      pic: { star: 'centre: still', chadwick: 'left in: still', brynleigh: 'right in: still', gerald: 'centre up: still' } },
    { k: 'lights', part: 'fast', look: [0xc07020, 0xe0c080, 0xc07020],
      pic: { star: 'centre down: jazz', chadwick: 'left in: reach', brynleigh: 'right in: reach', gerald: 'centre: jazz' } },
    { k: 'fly', part: 'fast', fly: 'in',
      pic: { star: 'centre down: reach', chadwick: 'left in: present', brynleigh: 'right in: present', gerald: 'centre: present' } },
    { k: 'lights', part: 'last', look: [0, 0, 0],
      pic: { star: 'centre down: bow', chadwick: 'left in: bow', brynleigh: 'right in: bow', gerald: 'centre: bow' } },
  ],
  places: { star: 'centre: still', chadwick: 'left: still', brynleigh: 'right: still', gerald: 'centre up: still' },
  react: { lights: { pose: 'present', rest: 'still' }, sound: { who: 'gerald', pose: 'look' }, fly: { pose: 'duck' }, walk: 1.4, nobody: 'nobody' },
  walk: { slow: 2.2, mid: 1.6, fast: 0.9, last: 1.2 },
  tempo: { first: 5, slow: { lead: 3, gap: 3.6 }, mid: { lead: 2.4, gap: 2.6 }, fast: { lead: 3.4, step: 2.2 }, last: { pause: 3.6, lead: 3 } },
  at: { fake: [2, 8, 13], kyle: 4, fog: 7, hr: 9, diva: 10, pack: 11 },
  points: 100,
  names: { lights: 'Lights', sound: 'Sound', fly: 'Fly' },
  // the noise a sound cue makes when it is called wrong
  wrongSfx: 'honk',
  headset: {
    open: 'House to half. Quiet on headset. Kyle, that is you. Dustin. You take your cues from me. Only from me.',
    standby: 'Standby {cue}.',
    run: 'Standby for the sequence. Four in a row. On my go, each time.',
    last: 'Standby {cue}. The blackout.',
    pre: '{cue}.',
    go: 'Go.',
    hold: 'Hold. HOLD. She is dealing.',
    now: 'She has finished. ... Go.',
    close: 'And that is the show. Thank you, five.',
    on: 'That was on time. I have nowhere to put that.',
    early: 'That was early. It is in the report.',
    late: 'That was late. It is in the report.',
    fake: 'Go! ... Was that one mine?',
    kyle: 'Dustin, quick question.',
    hr: 'Dustin, a word. After. There are slides.',
    pack: 'That was not a cue. It is in the report.',
    fog: 'What is that. That is not a cue. Nobody called that.',
    fogFixed: 'That was us!',
    sands: "Thank you, Sapphire Sands! You've been a wonderful casino!",
    // what the button says
    button: 'GO', killLabel: 'KILL THE FOG', wait: 'On headset', standbyLabel: 'Standby {cue}', runLabel: 'Standby: four in a row', goLabel: '{cue}: GO', holdLabel: 'Hold. She is dealing.',
  },
  toast: {
    on: ['{cue}.', ''],
    early: ['{cue}, early.', ''],
    late: ['{cue}, late. It ran itself.', ''],
    his: ['{cue}.', 'That one went on his "go". It does not count as yours.'],
    fake: ['That was Other Dustin.', 'He has a headset. The next cue is his now.'],
  },
  // where a cue ends up when it is called wrong, by kind, and who it hit
  wrong: { lights: 'It is on the exit sign. So is {who}.', sound: 'That was the car horn from the second act. {who} is looking for the car.', fly: 'It came in on {who}.' },
  fog: ['The fog machine has gone off.', 'Nobody called that. The house smells of apple.'],
  fogKilled: ['Fog off.', 'The front row can see each other again.'],
  lou: ['Row K, on the aisle.', 'One figure is still clapping.'],
  ghost: ['The blackout is not quite black.', 'Somebody left a light on.'],
  // cue 17, on a night the theory was presented that day (src/game/show.js): after the blackout, one more, in the
  // dark. It is not in the book: not one of the sixteen, not in the count, the score or Go. It cannot be failed.
  c17: {
    name: 'Cue 17',
    standby: 'Standby cue seventeen.',
    go: 'Cue seventeen. Go.',
    after: 'That one was not in the book. Good GO, though.',
    toast: { on: ['Cue 17.', 'Not a cue. Ran clean.'], late: ['Cue 17.', 'Not a cue. Ran late. It is in the report.'] },
  },
  // with a full file, Pat From HR is in row A and writes down every cue that goes wrong
  pat: '(writes something down)',
  // from the second day, at the desk
  ask: { who: 'Marge', role: 'On headset', text: 'Places. Are you running it, or have you seen this one?', opts: ['Run the show.', 'Straight to the bows.', 'Not yet.'] },
  // the line in the crawl, by how many of the cues were his and on time
  cards: {
    all: 'Dustin called every cue on time.\nNobody noticed, which is how you know.',
    most: 'Dustin called {n} of {of} cues.\nThe rest were called by a short man in a headset.',
    few: 'The show ran.\nThe cues ran somewhere nearby.',
    skipped: 'Dustin went straight to the bows.\nThe show ran anyway. Marge called it herself. It is in the report.',
  },
};
/** The crawl's line about the show: `n` is how many cues were his and on time, or 'skipped'. */
export function showCard(n) {
  const C = SHOW.cards, of = SHOW.cues.length;
  if (n === 'skipped') return C.skipped;
  return n >= of ? C.all : n >= of / 2 ? C.most.replace('{n}', n).replace('{of}', of) : C.few;
}

// --------------------------------------------------------------- THEORY ---
// The Cosmic Landfill: Dustin presents his theory to Lou at The Dead Mic
// (src/game/theory.js). The quote is a real message from the real Dustin,
// used verbatim: never correct its grammar or its spelling. One sentence to a
// subtitle; the long one is split at its natural breaks, with no words changed.
//   cut: the line on which the camera cuts close (panel two).
//   sheets: the finished theory board. x and y are metres from the middle of the
//     board's foot, w and h the size of the sheet; one is `middle`, and every
//     string runs to it. '{brand}' is three spellings of the publisher, crossed out.
//   string: more red string, between sheets, by their place in that list.
export const THEORY = {
  ask: 'Lou. I need to present something.',
  wall: 'You brought a wall.',
  quote: [
    'True, THAT could have been written by AI.',
    'We could all be AI.',
    'This could all be a simulation in a world bending over the event horizon in a black hole',
    'and all of our crazy happening and crazy world events are just symptoms of the simulation being broken down',
    'as space time is stretched to the breaking point by forces beyond our comprehension.',
    "Because our creators didn't give us the context for it.",
    'It is beyond our programming.',
    'Our simulation is just a discarded version falling into the cosmic landfill.',
  ],
  cut: 6,
  choice: { role: 'The theory', text: 'Lou is still listening.', bit: 'OOOOORRRRRR...', stop: "...That's it. That's the theory." },
  bit: 'OOOOORRRRRR, you are a bit of a lying liar that over commits to the bit.',
  usual: "I'll get you the usual.",
  huh: 'Huh.',
  poured: ['Lou pours the usual.', 'The universe held.'],
  // the other venue: the ghost light, on its mark, on the empty stage. The same quote, to the end of it, and no choice;
  // then the light's answer, very low and slow. The meter empties over its last line.
  ghost: {
    ask: 'I need to present something.',
    // with its good night still to be said: both are on the light
    role: 'On its mark', text: 'The ghost light is listening.', night: 'Good night.', later: 'Not now.',
    answer: [
      'A world built by people. Lit for two hours. Struck at nine.',
      'You have just described a set.',
      'Somebody built it. Somebody lit it. At nine they strike it.',
      'It was still worth doing.',
    ],
  },
  // The board's sheets: [x, y, w, h] in metres from the middle of its foot, and a tilt. Which are pinned up is the
  // theory's (src/game/evidence.js): `ev`, the piece of evidence that puts it there; `stage`, the stage that does;
  // `end`, the ending. `seed` is the first, dead centre until KYLE??? (`middle`) takes the middle at stage 4, when
  // it moves up to `x2`, `y2`. Every string runs to whichever is in the middle. A board that never had a theory
  // (the hook, the film) has every sheet but the endings', and every string.
  sheets: [
    { id: 'middle', stage: 4, text: 'KYLE???', x: 0, y: 1.25, w: 0.5, h: 0.4, middle: true, tilt: 0.04, paint: { bg: '#fff3a0' } },
    { id: 'seed', seed: true, text: "WHY DID KYLE'S POEM RHYME", x: 0, y: 1.25, x2: -0.95, y2: 1.85, w: 0.5, h: 0.5 },
    { id: 'doors', ev: 'doors', text: '6\'4"', x: 1.0, y: 1.98, w: 0.58, h: 0.2, paint: { bg: '#f0c419' } },
    { id: 'page95', ev: 'page95', text: 'PAGE 95', x: -1.3, y: 0.7, w: 0.4, h: 0.5 },
    { id: 'truck', ev: 'truck', text: 'SAME TRUCK', x: 1.25, y: 0.75, w: 0.5, h: 0.4, paint: { bg: '#c9d4dc' } },
    { id: 'subtitles', ev: 'subtitles', text: 'ERR: PATIENCE == NULL', x: -0.5, y: 0.45, w: 0.52, h: 0.36, paint: { bg: '#101418', fg: '#ff4a4a' } },
    { id: 'hills', ev: 'hills', text: 'HILLS = PAINT', x: 0.5, y: 0.5, w: 0.46, h: 0.38 },
    { id: 'rat', ev: 'rat', text: '{brand}', x: -0.3, y: 2.05, w: 0.5, h: 0.42, paint: { cross: true } },
    { id: 'build', ev: 'build', text: 'DEPRECATED', x: 0.45, y: 1.6, w: 0.5, h: 0.26, paint: { fg: '#c41e1e' } },
    { id: 'archive', ev: 'build', text: '/archive/discarded/', x: 1.3, y: 1.4, w: 0.5, h: 0.3, paint: { bg: '#101418', fg: '#7fff7f' } },
    { id: 'signed', stage: 3, text: 'SOMEBODY SIGNED OFF ON THIS', x: -1.3, y: 1.25, w: 0.48, h: 0.46 },
    { id: 'kyle', ev: 'kyle', text: 'THROUGH. NOT ROUND.', x: 0.55, y: 1.05, w: 0.44, h: 0.34 },
    { id: 'mirror', ev: 'mirror', text: 'LESS OF ME FROM THE BACK', x: -0.65, y: 1.15, w: 0.38, h: 0.38, paint: { bg: '#dfe6ea' } },
    { id: 'script', ev: 'script', text: 'WHO IS WRITING THIS', x: 0.38, y: 2.05, w: 0.44, h: 0.32 },
    { id: 'dogs', ev: 'dogs', text: 'THE MAILMAN???', x: 0, y: 0.6, w: 0.42, h: 0.36, paint: { bg: '#f6d8e4' } },
    { id: 'taxi', ev: 'taxi', text: 'TAXI: NOBODY GETS OUT', x: 1.05, y: 0.28, w: 0.5, h: 0.26, paint: { bg: '#f0c419' } },
    { id: 'bit', end: 'bit', text: 'THE BIT', x: 1.3, y: 1.08, w: 0.5, h: 0.22, tilt: -0.05, paint: { bg: '#c41e1e', fg: '#fff3a0' } },
    { id: 'landfill', end: 'landfill', text: 'LANDFILL', x: -1.3, y: 0.2, w: 0.5, h: 0.26, tilt: 0.05, paint: { bg: '#101418', fg: '#e8e0c8' } },
    { id: 'marquee', ev: 'marquee', text: 'WHICH LYZA', x: 1.38, y: 2.12, w: 0.42, h: 0.28, tilt: 0.06, paint: { bg: '#ffe9a8' } },
    { id: 'struck', end: 'struck', text: 'A SET', x: -0.05, y: 0.14, w: 0.5, h: 0.22, tilt: -0.03, paint: { bg: '#1a1a1e', fg: '#fff2b0' } },
  ],
  // and the mess besides, sheet to sheet: [one, the other, the stage it is up from]
  string: [
    ['seed', 'rat', 3], ['rat', 'build', 4], ['build', 'doors', 3], ['doors', 'archive', 4], ['archive', 'truck', 4], ['truck', 'hills', 3],
    ['hills', 'subtitles', 3], ['subtitles', 'page95', 4], ['page95', 'signed', 3], ['signed', 'seed', 4], ['seed', 'build', 4],
    ['page95', 'hills', 4], ['signed', 'archive', 4], ['doors', 'truck', 4], ['rat', 'subtitles', 4], ['kyle', 'taxi', 3],
    ['mirror', 'dogs', 3], ['script', 'kyle', 4], ['mirror', 'script', 4], ['dogs', 'taxi', 4], ['kyle', 'doors', 4], ['mirror', 'signed', 4],
  ],
};

// ----------------------------------------------------------- THE THEORY ---
// The thread that leads to the presentation (src/game/evidence.js). It opens
// only when Dustin picks the reply (`reply`) on Kyle's line: on a first day the
// poem (`seed`), on a later one the line he has already asked (THREADS.again).
// Or after a reload, at a rat spelled differently from the last load's. Never
// picked, none of it exists. Once it is open, things the game already does are
// evidence: each is one line on the notebook page and one sheet on the board
// in his office (THEORY.sheets); six make it ready to present. Every line here
// is written; the improviser is told only never to settle it (BRIEF).
//   opened: the page's first line, by how it was opened.
//   stages: the page's header at each stage; need: the pieces each stage wants.
//   evidence: the line each piece writes. The script has two, by whether he
//     heard an improvised line or a written one twice.
//   people: once each, at stage 2 or later, ahead of what they would say.
export const THEORY_THREAD = {
  title: 'THE THEORY',
  reply: 'True. That could have been written by AI.',
  answer: 'Are WE AI? Dustin. Am I AI? Can I be the good one?',
  seed: L('Dustin! I asked the computer to write my cue sheet and it wrote me a poem about fog.', 8,
    ['True. That could have been written by AI.', 'Are WE AI? Dustin. Am I AI? Can I be the good one?', 'theory'],
    ['Read me the poem.', '"Fog on the stage, fog in my heart, fog in the fog machine." It goes on. It gets darker.']),
  opened: {
    poem: "Kyle's poem rhymed. Kyle cannot rhyme.",
    asked: "Kyle's question had been asked. Kyle had not asked it.",
    rat: 'That rat was spelled differently this morning. Differently wrong.',
  },
  page: 'A new page in the notebook.',
  stages: [null, 'Something is off. Besides everything.', 'Load-in: reality.', 'It is worse than a simulation. It is a discarded one.', 'Ready to present.'],
  need: [0, 0, 2, 4, 6],
  todo: 'Verify reality. Owner: Dustin. Due: before places.',
  evidence: {
    doors: 'Every door is one inch shorter than me. That is not physics. That is a decision.',
    kyle: 'Kyle went through a wall. Not round it. Through.',
    subtitles: 'I read the subtitles. I am not supposed to be able to read the subtitles.',
    hills: 'The hills are painted. They are painted on a ring.',
    mirror: 'There is less of me from the back.',
    script: { live: 'Somebody is writing this live.', reused: 'Somebody wrote this once and is reusing it.' },
    dogs: 'The small one says the mailman made everything. The small one has thought about this more than I have.',
    taxi: 'The only car in town has been circling since nine. Nobody has ever got out.',
    rat: 'The rats are spelled differently every time I look away.',
    truck: 'It is the same truck. It has the same dent. The dent is in the same mood.',
    build: 'The building has been deprecated. No action is possible.',
    // stage 3's: the headliner's name on the marquee, changed while he was inside ({old}, {new}: her names), and a
    // page of Marge's report that has never existed
    marquee: 'She was {old} when I went in. She is {new} now. Nobody finds this interesting.',
    page95: "Marge's report has a page 95. There has never been a page 95.",
  },
  // the page after page 94, from stage 3 (src/game/threads.js)
  page95: ['Page 95.', 'See page 96.'],
  // the reply to any dog, while it is open
  dog: ['Is any of this real?', 'The mailman made everything. Then he left. He comes back every day to check.'],
  sighs: ['Hhhhhh. Rendered.', 'Twenty more years till retirement. If this build lasts.'],
  // to Lou, while it is open: it is closed for the day, until the notebook page is picked again
  forget: ['Forget the theory.', 'Good. It was making the ice nervous.'],
  dropped: ['THE THEORY', 'Dropped, for today. The page is still in the notebook.'],
  back: ['THE THEORY', 'Back on. It is at the top of the screen.'],
  follow: ['THE THEORY', 'At the top of the screen.'],
  unfollow: ['THE THEORY', 'Off the top of the screen. Still in the notebook.'],
  // the notebook says how to follow it
  pick: { keys: 'E: follow THE THEORY.', touch: 'Tap THE THEORY to follow it.' },
  // at the top of the screen, while he follows it
  track: { more: '{n} of 6 pieces.', ready: 'Ready to present. Lou, at The Dead Mic.' },
  conclusion: { bit: 'Conclusion: the bit.', landfill: 'Conclusion: landfill.', struck: 'Conclusion: it is a theatre.' },
  // the board, in his office: E reads out the newest line
  board: 'The theory',
  people: {
    kyle: L("If we're a simulation, can I respawn? Asking for the fog machine.", 6,
      ['No.', 'Okay but if I did. Would I come back with the juice or without the juice.']),
    lou: L("Everybody at this bar thinks the world's a simulation by the third one. You've had none.", 0),
    marge: L('The universe has been minuted.', 4),
    diva: L("Darling, every casino is a simulation. That's the décor.", 6),
    otherdustin: L("Someone said I'm the main character! I think it was a computer!", 8),
  },
  // Kyle, in the office with the board up, once; and HR, presenting in front of it
  string: L('Am I the string?', 4, ['You are the reason for the string.', 'I KNEW it. I knew I was load-bearing.']),
  // Kyle, the first time he comes through a wall while it is open
  wall: L("Did you see that? I didn't.", 5),
  hr: "We'll come back to the wall.",
};

// ------------------------------------------------------------- NARRATOR ---
// After the show, on the night the theory reached one of its endings, once for
// each ending (src/game/narrator.js): the colour goes, the picture becomes an
// old television's, and a host from an older kind of television closes the
// episode, to camera. He is a type, not anybody: nobody's name, nobody's show.
// One line to a subtitle.
//   lines: the monologue. `push` is the line from which the camera pushes in on
//     Dustin and the Narrator strolls toward him; `glance` is the line after
//     which he stops and looks back at the drop. Dustin looks at the camera
//     once, on the last line.
//   first: the third line, on a first day (nothing has been repeated yet).
//   last: the last line, by ending.
//   marge: the next day, once, ahead of anything else she says.
export const NARRATOR = {
  who: 'The Narrator',
  lines: [
    'Consider one Dustin. Technical director. Six foot five, in a world built to six foot four.',
    'A man who has lived the same opening night some number of times, and on this one, noticed.',
    'He went looking for the edge of the world and found it painted on a ring. He found the error messages, and read them.',
    'He built a board, ran string between the facts, and reached the only conclusion available to a reasonable man in an unreasonable building.',
    'Our Dustin believes he is in a simulation. He may be right.',
    'Or he may simply be a man who has been awake since load-in.',
  ],
  first: 'A man who lived one opening night, and noticed.',
  push: 3,
  glance: 4,
  last: {
    bit: 'Either way, strike is at nine.',
    landfill: 'And the archive runs at midnight. Either way, strike is at nine.',
    struck: 'Strike is at nine.',
  },
  // after Struck at Nine: in place of the two lines from "Our Dustin believes" to "since load-in." (the glance's and the next)
  struck: 'Every set is a world somebody built and somebody strikes. This one was well lit.',
  marge: 'Someone else was on my stage after the bows. He smoked. It is in the report.',
};

// --------------------------------------------------------------- REPORT ---
// After the credits (src/game/report.js): Marge reads the show report to
// Dustin in his office. most: how many wrong cues she reads before "and others".
// {who} in a wrong cue's line is whoever on stage it hit.
export const REPORT = {
  title: ['AFTER.', "Dustin's office. Marge has the show report."],
  skip: 'Skip',
  most: 4,
  open: 'Show report. One performance. {of} cues.',
  wrong: {
    lights: {
      early: '{cue} was early. It lit the exit sign. {who} went and stood in it. They got a round.',
      late: '{cue} was late. It ran itself, onto the exit sign. {who} followed it.',
    },
    sound: {
      early: '{cue} was early. It was the car horn. {who} went to look for the car. There is no car in this show.',
      late: '{cue} was late. It was the car horn, after the car had gone. {who} is still looking. There is no car.',
    },
    fly: {
      early: '{cue} was early. It came in on {who}, who has taken it as a note.',
      late: '{cue} was late. It came in on {who}, who bowed.',
    },
  },
  // [one, more than one]
  others: ['And one other. It is in the report.', 'And {n} others. They are in the report.'],
  his: ['One cue went on Other Dustin\'s "go". He has been thanked for it.', '{n} cues went on Other Dustin\'s "go". He has been thanked for them.'],
  fogKilled: 'The fog machine went off. Nobody called it. You stopped it. Nobody called that either.',
  fogLeft: 'The fog machine went off. Nobody called it. It stopped by itself. Row B has not been seen.',
  held: 'She dealt a hand to row A. I held the cue. Row A lost.',
  // a clean show, and then the thing she finds anyway: never his
  clean: 'Every cue was on time. I have nowhere to put that, so I have put it at the top.',
  found: [
    'However. During the quiet scene a man in row C unwrapped a sweet. It took him the whole scene. It is in the report.',
    'However. The blackout was eleven seconds. It is meant to be ten. That was me. It is in the report.',
    'However. Somebody on headset was breathing. I am not saying who. It is in the report.',
  ],
  // he went straight to the bows: the show she called herself
  openSkipped: 'Show report. You were at the bows, so I called it. I also pressed it.',
  skipped: [
    'Every cue was on time. I would like that noted. I have noted it.',
    'Other Dustin said "go" three times. I do not take cues from Other Dustin.',
    'You were missed. That is not in the report.',
  ],
  pat: 'I also took notes. Mine have slides.',
  // on a night that had cue 17 (src/game/show.js)
  c17: { on: 'Cue 17: not a cue. Ran clean.', late: 'Cue 17: not a cue. Ran late. It is in the report.' },
  dogs: 'The dogs are not in the report. They have asked to be.',
  close: 'That is the report. You have a copy. You will not read it. Good night, Dustin.',
};

// the first card of a later day
export const ACT_AGAIN = { name: 'LOAD-IN. AGAIN', sub: 'The truck is here. It was here yesterday. It is the same truck.' };
// after an ending: [title, text, the middle sentence once nobody can get any more stupid]
export const NEW_GAME = { title: 'NEW GAME+', text: 'The same day. {stupid} The set remembers.', more: 'Everyone is a little more stupid.', most: 'Everyone is as stupid as they can get.' };
// how many days make everybody as stupid as they get (a quarter more each)
export const STUPID_DAYS = 3;

// The last ending: all five who can notice have said thank you, over however
// many days it took. It is the same whatever HR thinks.
export const SEEN = {
  name: 'Seen',
  lines: [
    { t: 'OPENING NIGHT. AGAIN.', secs: 2.8 },
    { t: 'Kyle said it. Marge wrote it down.\nLou sat through it. The dogs sat.\nThe lamp stayed on.', secs: 6 },
    { t: 'The director thanked the other Dustin.', secs: 3.6 },
    { t: 'Dustin was asked how it went.\n\nDustin said: "Good."', secs: 5 },
    { t: 'Nobody had heard him say that before.\nMarge put it in the report.', secs: 5 },
    { t: `DUSTIN SIMULATOR\n\na ${BRAND.name} production\n\nStrike is at 9 AM. This time it is.`, secs: 5 },
  ],
};

export const ACTS = [
  { time: '9:00 AM', name: 'LOAD-IN', sub: 'The truck is here. The crew is you.' },
  { time: '2:00 PM', name: 'TECH', sub: 'Everything that was built this morning is now wrong.', say: "Two o'clock. Nothing is on fire. Check again." },
  { time: '7:30 PM', name: 'HALF HOUR', sub: 'The house is open. So is every question.', say: 'Half hour. Whatever is not done is now a feature.' },
];
// a job from a later act that he had already done, when its act opens
export const ACT_EARLY = ['Already done: {job}', 'Dustin was ahead of schedule. Nobody noticed.'];
// the stage manager's desk, before the evening
export const ACT_NOT_YET = ['Not yet.', 'Marge does not call places at two in the afternoon. She calls five.'];

// --------------------------------------------------------------- ENDING ---
// What the cards say once places has been called. The day decides.
//
//   t      the card. A new line in the text is a new line on screen.
//   secs   how long it stays up (a press moves on sooner).
//   when   (d) => true if the day earned it. No `when`: always.
//          d.job(id)   that job on the to-do list is done
//          d.flag(id)  something the story noted (src/game/story.js)
//          d.errands   every errand seen through
//          d.pack      the dogs in the office have been through all of it
//          d.inbox     unread email
//          d.theory    how the theory's presentation ended today: 'bit' | 'landfill' | null
//          d.archived  Other Dustin said YES to the build server today (theory.archived)
//          d.mail      the email that wanted an answer: { answered: every one
//                      that arrived got a reply, all: how many went to everybody }
//                      (and the flag `odAnswered`: whose email Other Dustin answered
//                      first, when one was ignored into the evening)
//                      (and the flag `zero`: he reached inbox zero today; true, or how
//                      many archived threads were still burning when he did)
//   keep   always shown when it applies. The rest compete: at most
//          ENDING.most of them make it, highest `pri` first (things that went
//          wrong are worth more than things that went right, and how somebody's
//          story came out is worth most), and they are shown in the order
//          written here.
//   last   shown after the cards an email he sent brings with it (OUTBOX in
//          missions.js: `cards`), which otherwise come after everything here.
//
// `after` come once HR has had its say (TIERS, by the day's record), and
// before the thank-yous: THANKS[who] for everybody in the day's story.thanks.
export const ENDING = {
  most: 4,
  title: 'OPENING NIGHT',
  lines: [
    { t: 'The show opened.\nNobody noticed the lighting, which is how you know it was good.', secs: 4.6, keep: true, when: (d) => d.job('focus') },
    { t: 'The show opened.\nEverybody noticed the lighting. It was pointing at the exit sign.', secs: 4.6, keep: true, when: (d) => !d.job('focus') },
    { t: (d) => showCard(d.flag('show')), secs: 4.8, keep: true, when: (d) => d.flag('show') !== undefined && d.flag('show') !== null },
    { t: 'The director thanked the cast, the board, the donors,\nhis mother, and "the spirit of theatre".', secs: 4.8, keep: true },
    { t: 'At the curtain call the director thanked\n"our technical director, Dustin".\nA short man in a headset stood up and waved. He got flowers.', secs: 5.6, keep: true },
    { t: "The flowers were delivered to Dustin's office by mistake.\nSo that is something.", secs: 4.2, keep: true, when: (d) => d.done('wrongdustin') },
    // the theory, presented (src/game/theory.js): ahead of every other card that competes, so all of them are shown
    { t: 'Dustin presented the theory at The Dead Mic.\nThen he turned and looked straight at you.', secs: 4.8, pri: 4, when: (d) => d.theory === 'bit' },
    { t: '"OOOOORRRRRR, you are a bit of a lying liar\nthat over commits to the bit."', secs: 4.8, pri: 4, when: (d) => d.theory === 'bit' },
    { t: 'Lou poured the usual. The universe held.\nStrike is at 9 AM.', secs: 4.4, pri: 4, when: (d) => d.theory === 'bit' },
    { t: "Dustin explained the universe to Lou.\nLou said 'Huh.'", secs: 4.4, pri: 4, when: (d) => d.theory === 'landfill' },
    { t: 'The building is falling into a black hole\nat the speed of a production meeting.\nThe show opened anyway.', secs: 5, pri: 4, when: (d) => d.theory === 'landfill' },
    // and Other Dustin said YES to the build server's archive today (missions.js: `build`)
    { t: 'The universe was archived at 11:14 PM.\nOther Dustin approved it. He got flowers.', secs: 4.6, pri: 4, when: (d) => d.theory === 'landfill' && d.archived },
    { t: "The ghost light heard the whole theory. Then it said:\n'Somebody built it, somebody lit it, and at nine they strike it.\nThat is a set. It was still worth doing.'", secs: 6, pri: 4, when: (d) => d.theory === 'struck' },
    { t: `Ms. ${BILL.last} played to a full house\nand tipped the "dealers" forty dollars each.`, secs: 4.6, pri: 1, when: (d) => d.job('diva') && !d.flag('casino') },
    { t: `The Plimpton Civic Playhouse was a casino for one night.\nIt lost four hundred dollars, which the board has called\n"our best opening in years".`, secs: 5.4, pri: 4, when: (d) => d.flag('casino') === 'house' },
    { t: `Ms. ${BILL.last} tipped the dealers. There were dealers.\nDeb had made them vests.`, secs: 4.4, pri: 2, when: (d) => d.flag('casino') === 'house' },
    { t: `Ms. ${BILL.last} sang to a full house, in a theatre.\nShe thanked the Sapphire Sands. Nobody corrected her.\nDustin had done enough of that.`, secs: 5.4, pri: 4, when: (d) => d.flag('casino') === 'theatre' },
    { t: `Ms. ${BILL.last} spent the first act looking for the cashier's cage.\nShe found the box office. She tipped it.`, secs: 4.8, pri: 3, when: (d) => !d.job('diva') && !d.flag('casino') },
    { t: 'Kyle coiled one cable correctly.\nHe does not know which one.', secs: 4.2, pri: 1, when: (d) => d.job('cable') },
    { t: 'Kyle coiled every cable around his elbow.\nThey are springs now. There are thirty-one.', secs: 4.4, pri: 3, when: (d) => !d.job('cable') },
    { t: 'The ghost light stayed on all night.\nIt had notes.', secs: 4, pri: 1, when: (d) => d.job('ghost') },
    { t: 'Nobody put the ghost light out.\nSomething in the dark had the stage to itself.', secs: 4.4, pri: 3, when: (d) => !d.job('ghost') },
    { t: 'Three pigeons watched from the catwalk.\nOne of them left a review.', secs: 4.2, pri: 3, when: (d) => !d.job('pigeons') },
    { t: 'A follow-up meeting has been scheduled about the meeting Dustin left.\nHe is marked as tentative.', secs: 4.6, pri: 3, when: (d) => d.flag('walkout') },
    { t: 'In the second act the fog machine went off by itself.\nThe house smelled of warm apple. Three people cried. Bartholomew called it his idea.', secs: 5.2, pri: 4, when: (d) => d.flag('fog') === 'left' || (d.flag('kyleHint') && !d.flag('fog')) },
    { t: "Dustin read Marge's report to the end.\nThe end was about him. It was fair.", secs: 4.6, pri: 4, when: (d) => d.flag('report') === 'bad' },
    { t: 'The cast found the stage on the first try,\nhaving been thrown off it that afternoon.', secs: 4.4, pri: 2, when: (d) => d.job('actors') },
    { t: 'Dustin had fifteen seconds to himself today.\nHe is still thinking about them.', secs: 4.2, pri: 2, when: (d) => d.job('break') },
    { t: 'Every errand was handled.\nThree more arrived during the bows.', secs: 4.2, pri: 2, when: (d) => d.errands },
    { t: "Four dogs live in the technical director's office now.\nNobody has asked. Nobody is going to.", secs: 4.6, pri: 2, when: (d) => d.pack && !d.thanked('dogs') },
    { t: 'Dustin answered every email that needed an answer.\nNobody noticed. That is how you know.', secs: 4.4, pri: 2, when: (d) => d.mail.answered },
    { t: 'Dustin replied all.\nIt has been printed and put up in the green room.', secs: 4.2, pri: 3, when: (d) => d.mail.all > 0 },
    { t: (d) => `${d.flag('odAnswered')} wrote to the technical director and got an answer within the hour.\nThe technical director was Other Dustin.`, secs: 5, pri: 3, when: (d) => !!d.flag('odAnswered') },
    { t: 'Dustin reached inbox zero today.\nIt lasted until he left the room.', secs: 4.4, pri: 2, when: (d) => d.flag('zero') === true },
    { t: (d) => `Dustin reached inbox zero today.\n${d.flag('zero') === 1 ? 'One of them was' : d.flag('zero') + ' of them were'} still burning.`, secs: 4.6, pri: 3, when: (d) => typeof d.flag('zero') === 'number' },
    { t: (d) => `There are ${d.inbox} unread emails.`, secs: 3.2, pri: 0, last: true },
  ],
  after: [
    // how he left his performance review, if he left it (src/game/wanted.js)
    { t: 'Dustin left his performance review through five people from Human Resources.\nThe review has been marked "incomplete". So have they.', secs: 5, when: (d) => d.flag('review') === 'conga' },
    { t: "Dustin's performance review was held on stage, in front of a full house.\nIt got better notices than the show.", secs: 4.8, when: (d) => d.flag('review') === 'blackout' },
    { t: 'The performance review was chaired by a dog.\nThe minutes are in the file. They are mostly about the Squeaky.', secs: 4.8, when: (d) => d.flag('review') === 'dogs' },
    { t: 'Dustin was flown out of his performance review on line twelve.\nHuman Resources has asked for the line to be taken out of service.\nThe crew has asked which line.', secs: 5.4, when: (d) => d.flag('review') === 'swat' },
  ],
  credit: { t: `DUSTIN SIMULATOR\n\na ${BRAND.name} production\n\nbuilt with three.js and Rapier\n\nStrike is at 9 AM.`, secs: 5 },
};

// The record at the end of the day (src/game/wanted.js) picks how it ends: what was
// written down, not how full the file happens to be. A performance review can move it a band.
export const TIERS = {
  good: { name: 'Professional', lines: [
    { t: 'Human Resources sent a card.\nIt says "Thank you for your professionalism."\nSomebody has underlined "your".', secs: 5 },
    { t: 'Dustin was asked how it went.\n\nDustin said: "Fine." He meant it.', secs: 5 },
  ] },
  neutral: { name: 'Fine.', lines: [
    { t: 'Dustin was asked how it went.\n\nDustin said: "Fine."', secs: 5 },
  ] },
  bad: { name: 'A File Of Its Own', lines: [
    { t: 'Human Resources has opened a file.\nIt is the thickest file in the building.\nIt has its own file.', secs: 5 },
    { t: 'Dustin was asked how it went.\n\nNobody asked twice.', secs: 5 },
  ] },
};

// Who said thank you, and how. Filled in as each of them gets a story.
export const THANKS = {
  dogs: { t: 'The pack sat in the back row for two hours.\nAt the bows the small one stood up and said:\n"Thank you for the office."\nAn usher wrote it down as a bark.', secs: 6.2 },
  ghost: { t: 'After the house emptied, the ghost light said thank you.\nNobody heard it but Dustin,\nwhich is how it prefers things.', secs: 5.4 },
  lou: { t: 'Lou closed The Dead Mic for the first time in eleven years\nand sat in row K.\nAfterwards Lou said: "Good lights." Then: "Thank you."\nThen nothing, which was the best part.', secs: 6.2 },
  marge: { t: 'Marge thanked Dustin in writing,\non page 94 of a report nobody else will finish.\nIt is the only page with no action items.', secs: 5.4 },
  kyle: { t: (d) => (d.flag('fog') === 'fixed'
    ? 'Kyle said thank you.\nOut loud, on headset, during a quiet scene.\nIt was the best cue of the night.'
    : 'The fog machine sat the show out under a sign.\nKyle said thank you. The sign got a mention in the review.'), secs: 5.4 },
};

// ------------------------------------------------------------------- HR ---
// What everybody else thinks of Dustin (src/game/wanted.js). Trouble fills a
// row of marks; at the top, Human Resources arrives. `reps` are the people HR
// sends, one after another, each from a different era of workplace training.
export const HR = {
  label: ['HR FILE', 'HR FILE: NOTED', 'HR FILE: A PATTERN', 'HR FILE: CONCERNING', 'HR FILE: ON THEIR WAY', 'HR FILE: HERE'],
  reps: [
    { name: 'Pat From HR', role: 'Human Resources', era: 'the current one', look: { shirt: '#5b6f8c', pants: '#2c2f3a', hair: '#6b4a2a', skin: '#e0b28e', face: 'smug', height: 1.68, hairStyle: 'bob', extra: 'clipboard' } },
    { name: 'Gary (1983)', role: 'Overhead Projector', era: 'overhead projector', look: { shirt: '#c8b48a', pants: '#6b4f2e', hair: '#3a2a1a', skin: '#d9a880', face: 'mustache', height: 1.8, extra: 'clipboard' } },
    { name: 'Donna (1996)', role: 'Trust Fall Facilitator', era: 'trust fall', look: { shirt: '#8a2b6a', pants: '#20203a', hair: '#c9a040', skin: '#f0c8a0', face: 'smug', height: 1.7, hairStyle: 'long' } },
    { name: 'Brayden (2009)', role: 'SYNERGY', era: 'flip chart', look: { shirt: '#e0e0e0', pants: '#3a3a44', hair: '#1a1a1a', skin: '#b98060', height: 1.82, extra: 'headset' } },
    { name: 'Corporate Video Man', role: 'VHS, 1974', era: 'training video', look: { shirt: '#4a5a3a', pants: '#4a3a2a', hair: '#8a8a8a', skin: '#e9b995', face: 'flat', height: 1.76, hairStyle: 'bald' } },
  ],
  // somebody has noticed: shown as a toast, once per mark
  notice: [
    null,
    ['Somebody saw that.', 'There is a row of marks under your patience now.'],
    ['People are talking.', 'About you. Not to you.'],
    ['Nobody wants to talk to Dustin.', 'Which is the first good news today.'],
    ['Human Resources is in the building.', 'Keep your head down. Your office is a good place for it.'],
    null,
  ],
  coming: ['Dustin? Do you have a minute?', 'Dustin. A word. Several words, actually. There are slides.', 'There you are. I have booked your office.'],
  call: ['Human Resources would like a word.', 'Thirty seconds on professionalism. Sit through it, or do not.'],
  // he has complained about somebody (OUTBOX `hr`): she turns round, and gives it to them instead
  divert: {
    turn: 'Oh! A concern. About a colleague. I will take this one in person. Right now.',
    open: 'Hi. Have you got a minute? You have thirty seconds. Somebody has raised a concern.',
    done: 'Thank you for your time. Somebody cared enough to raise it. I will not say who. I will not need to.',
  },
  // the third complaint of the day: the presentation anyway, with the one he named sat next to him
  mediate: 'Hi Dustin. Hi. Both of you, sit. This is a mediation. It is about the complaints. Mostly about who makes them.',
  open: 'Hi Dustin. Have a seat. This will only take thirty seconds. That is a lie. It will feel much longer.',
  // the title slide: the record is kept where people would keep it
  record: { title: 'YOUR RECORD', sub: '{n} INCIDENTS TODAY', one: '{n} INCIDENT TODAY' },
  // the first time anything is written down, each day
  recorded: ['That has been added to your record.', 'You have a record now.'],
  slides: [
    { title: 'PROFESSIONALISM', sub: 'in the workplace', say: 'Professionalism. In the workplace. The workplace is here. You are in it.' },
    { title: 'HANDS', sub: 'are for working', say: 'Hands are for working. Not for moving colleagues across the room.' },
    { title: 'FEELINGS', sub: 'use your words', say: 'When you feel frustrated, use your words. Not those words.' },
    { title: 'THE STAGE', sub: 'is not a launchpad', say: 'People are not props. Props are not projectiles. The roof is not a place.' },
    { title: 'QUIZ', sub: 'there is a quiz', say: 'There is a quiz. You will not be graded. You will be remembered.' },
    { title: 'THANK YOU', sub: 'questions?', say: 'Thank you for your attention. Do you have any questions? Good.' },
  ],
  // later visits in a day are longer: these go in before the quiz
  more: [
    { title: 'TONE', sub: 'yours, specifically', say: 'Tone. Everybody has one. Yours has been described to me. At length.' },
    { title: 'LISTENING', sub: 'with your whole face', say: 'Active listening. You do it with your whole face. Yours is doing something else.' },
    { title: 'THE SIGH', sub: 'we can hear it', say: 'The sigh. We can hear it. We have always been able to hear it.' },
    { title: 'DOORS', sub: 'are for staying', say: 'A door is an opportunity to remain in the room.' },
  ],
  // THE THEORY at stage 3 (src/game/evidence.js): one more slide. The first presentation after stage 3 has it for
  // certain, before the slide that says there is a quiz; after that it is one of `more`, by chance. Its quiz is its
  // own, asked on it and nowhere else, in one of the visit's quiz places (wanted.deck).
  existential: {
    id: 'existential', title: 'EXISTENTIAL CONCERNS', sub: 'in the workplace', say: 'Simulation or not, the dress code applies.',
    quiz: { q: 'You suspect reality is a simulation. Do you:', a: ['Tell the cast', 'Tell the dogs', 'Fill in form EX-1'], right: 2 },
  },
  // a wrong answer adds a slide: one of these, straight after the quiz
  remedial: [
    { title: 'REMEDIAL', sub: 'because of that answer', say: 'That answer has added a slide. This is the slide.' },
    { title: 'LET US REVISIT', sub: 'slide two, slowly', say: 'Let us revisit. Hands. Are for. Working. I will wait.' },
    { title: 'ONE MORE', sub: 'there is always one more', say: 'One more slide. There is always one more slide. I make them at night.' },
  ],
  // The pop quiz: three answers, and the right one (`right`, counted from 0) is always the most HR one.
  quiz: [
    { q: 'Which of these is a hostile gesture?', a: ['A shove', 'A sigh', 'Both, and also eye contact'], right: 2 },
    { q: 'A colleague asks you something you answered this morning. You:', a: ['Say it again, slower', 'Thank them for asking, and book a meeting about it', 'Sigh'], right: 1 },
    { q: 'What is the roof?', a: ['A shortcut', 'Not a place', 'Where the lunch went'], right: 1 },
    { q: 'When is it appropriate to raise your voice?', a: ['During a fire', 'During a cue', 'Never. Submit form 12-B and wait'], right: 2 },
    { q: 'Props are:', a: ['Projectiles', 'Not projectiles', 'Not projectiles, and neither are people'], right: 2 },
    { q: 'How long is a thirty-second presentation?', a: ['Thirty seconds', 'As long as it needs to be', 'Too long'], right: 1 },
    { q: 'Who is responsible for how Dustin feels?', a: ['Kyle', 'Dustin, in writing, by Friday', 'The headliner'], right: 1 },
    { q: 'The door is:', a: ['Part of the presentation', 'An exit', 'Right there'], right: 0 },
    { q: 'Feedback is:', a: ['A gift', 'A noise the speakers make', 'Something Kyle did to the monitors'], right: 0 },
    { q: 'You are frustrated. You should use:', a: ['Your hands', 'Your words', 'Your words. Not those words'], right: 2 },
  ],
  quizRole: 'Pop quiz. {n}',
  quizUntimed: 'Pop quiz.', // with No time limit on HR quizzes (Settings)
  quizRight: { toast: ['Correct.', 'HR goes easier on the next slide.'], say: ['Correct. I am as surprised as you are.', 'Yes. That is the HR answer. Well done.', 'Correct. That will be noted. Favourably.'] },
  quizWrong: { toast: ['Incorrect.', 'That answer has added a slide.'], say: ['No. I have a slide for that.', 'Incorrect. Let us go back over it.', 'That is not the HR answer. There is now another slide.'] },
  quizSlow: { toast: ['Too slow.', 'Silence has added a slide.'], say: ['No answer is also an answer. It is the wrong one.', 'I will take that silence as a request for another slide.'] },
  // a meltdown in front of HR
  writeup: ['Dustin has been written up.', 'The file is full, one mark is staying, and HR has taken a coffee.'],
  // the last one: places called on a day whose record is not good
  review: {
    call: ['Performance review.', 'Before places. Get through it and the day ends a little better than it went.'],
    title: 'PERFORMANCE REVIEW',
    sub: 'RECORD: {band}',
    band: { good: 'SATISFACTORY', neutral: 'CONCERNING', bad: 'EXTENSIVE' },
    open: 'Dustin. Before you call places. Your performance review. I have already heard about your complaints.',
    done: 'That concludes your review. You met expectations. I have lowered them specially.',
    sat: ['Review complete.', 'Meets expectations. The day ends a band better than the record says.'],
    writeup: ['Written up, in his own performance review.', 'The ending for that is the bad one.'],
    free: ['Dustin has left his own performance review.', 'The record stands. So does HR, eventually.'],
    busy: ['Human Resources is not finished with you.', 'Places can wait. Places is going to have to.'],
  },
  block: ['We are not finished.', 'Sit down, please. There is a quiz.', 'The door is part of the presentation.', 'Leaving is also a choice. Not one you have.', 'I can do this all day. I am salaried.'],
  done: ['That is everything. Your file has been updated. Favourably. Mostly.', 'And that concludes the session. Please do not be like this again.'],
  shoved: 'Ow. That is going in the file.',
  // the conga line, the default way out: one more rep at every attempt on a door
  spawn: [
    null,
    'Excuse me. I was sent from nineteen eighty-three. Please direct your attention to the overhead projector.',
    'Hi. Fall backwards. We will catch you. That is a lie, but fall anyway.',
    'Synergy! I wrote it on the flip chart. I wrote it on the other flip chart.',
    'This training video is forty minutes long. I am the training video.',
  ],
  conga: ['Everybody! Professional conduct!', 'One, two, three, compliance!', 'Synergy, synergy, synergy, hey!', 'Nobody leaves the training!'],
  congaShove: 'They go down like a seminar on a Friday.',
  free: ['Dustin has left the training.', 'HR will remember this. HR remembers everything.'],
  // the other ways out. Which one happens depends on how far the story has got (see pickScenario in wanted.js)
  blackout: {
    cue: ['GO: LX 99. BLACKOUT.', 'Somebody in the booth took the shove as a cue.'],
    up: ['Lights up. Full house.', 'He is on stage. Mid-presentation. Get to a stage door, in character.'],
    pat: ['And here he is, our volunteer!', 'Ladies and gentlemen: professionalism!', 'Dustin will now demonstrate an appropriate tone of voice.', 'Please hold your applause until the quiz.', 'Slide four. Props are not projectiles. Dustin, the prop.'],
    caught: ['Where are we going? The show is this way.', 'Our volunteer is shy! Let us encourage him!', 'Back to your mark, please. Marge is watching.'],
    house: ['The house cheers.', 'Somebody in row F is filming.'],
    free: ['Exit, pursued by HR.', 'The house gives it a standing ovation. Nobody knows why.'],
  },
  dogs: {
    call: ['The pack has called an emergency meeting.', 'You are on the agenda.'],
    vote: ['All in favour of sensitivity training for the Beast?', 'WOOF.', 'Motion carried. The Beast will now be sensitive.'],
    lesson: ['Lesson one. We do not shove. We lean. Like this.', 'Lesson two. When you are angry, lie down on the floor. All of you. On the floor.', 'Lesson three. Sniff, then speak. You never sniff.', 'Lesson four. The Squeaky speaks. Nobody else speaks. Squeak.', 'Questions? Questions must be barked.'],
    door: ['The meeting is in session.', 'Sit. SIT. The door is not on the agenda.', 'Nobody leaves until the Squeaky says.'],
    steal: 'Steal the Squeaky',
    stolen: ['Dustin has the Squeaky.', 'The meeting has no chair. There are no rules. Leave.'],
    howl: 'He has the Squeaky. He has the Squeaky!',
    free: ['Meeting adjourned.', 'The pack will want it back. Later.'],
  },
  swat: {
    call: ['FLY CREW, STAND BY.', 'Something is coming through the ceiling.'],
    crew: ['Rigging. Coming down.', 'Clip him. Clip him.', 'Line is set. Go fly twelve.'],
    go: ['GO: FLY 12.', 'Dustin is struck like a piece of scenery.'],
    land: ['In. And dead on his mark.', 'Nice landing. Somebody spike that.'],
    free: ['Dustin has been flown out of his own meeting.', 'The crew does not ask why. The crew never asks why.'],
  },
  sat: ['Training complete.', 'Your HR file is a little lighter. So is your record.'],
  // the inbox and the training: walking out of it costs no email, sitting through it does (office.js, wanted.js)
  left: ['You left the training.', 'Your inbox did not notice. Your inbox is the only one.'],
  learned: ['+{n} new emails.', 'They came in while you were learning.'],
  badge: 'INBOX {a} \u2192 {b}', // on the slide, in the corner: his monitor is behind him
  badgeHeld: 'INBOX {a}', // with nothing arriving (the sign is on the door)
};
