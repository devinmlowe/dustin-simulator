[Home](../Home.md) › [How to Play](How-to-Play.md)

# Settings and AI Lines

Everything on the Settings screen, what the optional AI lines change and how to turn them off or use your own key, and the two options you can put in the game's address.

## Opening Settings

- **SETTINGS** is on the title screen and on the pause screen. **DONE** takes you back to where you came from.
- A change takes effect at once and is saved in this browser. Settings are kept apart from your save, so erasing the save keeps them.

## The options

| Setting | What it does | Default |
| --- | --- | --- |
| Volume | Everything: music, sound effects and voices | 0.7 |
| Music | The music only | 0.6 |
| Effects | The sound effects only: bonks, props, cues and the mumbling. At the top, the mix as it always was; at the bottom, none at all | Top |
| Look speed | How far the view turns for a given mouse move or drag, and how fast the look keys (I J K L) turn it (0.3 to 2.5) | 1 |
| Voices | Speech: people speak with your browser's text-to-speech. Mumble: they mumble in beeps. Silent: no voice at all, subtitles only. Subtitles show whichever you pick, and conversations go on the same | Speech |
| Invert look up/down | Moving the mouse or dragging up looks down. I still looks up and K down | Off |
| Expansion Pak (sharper picture) | Renders the picture at 480 lines instead of 240 | Off |
| Let NPCs improvise new stupid things | The AI lines. See below | On |
| Your OpenRouter key | Your own key for the AI lines. See below | Empty |
| Model | The model your key uses | Empty |

- **Voices:** what Speech sounds like depends on your browser and device. With no voices available, Speech mumbles instead. Switching to Silent stops whoever is talking at once. Settings saved before Voices existed carry over: Robot voices on became Speech, off became Mumble.
- **Expansion Pak** is the resolution toggle. The low picture is the intended look. On an old phone, leave it off.

## Erase save

**ERASE SAVE** starts the game over. Press it once and it says **REALLY ERASE? THE GAME WILL RESTART.**; press it again within three seconds and the game restarts at the title, as if it had just been loaded: press Start for a fresh morning, with Dustin in the scene shop and every rat back where it was. It works the same from the title and from the pause screen.

It clears your progress: the to-do list, the notebook and errands, the dogs, the HR file, achievements, the score and where the story has got to. It does not touch the settings, including your key. See [Save Data](../Mechanics/Save-Data.md).

## AI lines

The game is complete without them. With them on, people can say things nobody wrote.

### What they change

- **Fresh lines.** People near Dustin get a newly improvised line ready, and use it the next time they speak.
- **Your own replies.** In most conversations a text box appears under the replies: "Type what Dustin says…". Type up to 200 characters and press **SAY IT**. The person answers in character. Dogs answer too.
- **Answers.** When a reply has no answer written for it, the person makes one up instead of using a stock line.
- **Memory.** Each person is told what has already happened between them and Dustin today: what he said, that he sighed at them, shoved them, or threw something at them.

What stays written:

- The story's own scenes are never improvised.
- An improvised line is told the time of day and what that person must not give away yet, so it should not spoil the story.
- A few characters never improvise.
- A line that comes back garbled is thrown away, and a written line is used.

### Where the lines come from

The game tries these in order and falls back without saying anything:

1. **Your key**, if you typed one into Settings.
2. **The on-device brain**, in builds that offer it: a small model that runs in your browser after one download (**On-device brain** in Settings, shown only when there is one to download and only used with WebGPU). Experimental: see [NPC Brain](../Mechanics/NPC-Brain.md).
3. **The game relay**: a small server run for the game that holds its own OpenRouter key. It fixes the model, caps how long a reply can be, only answers the game's own pages, and is rate limited. Nothing to set up.
4. **The written lines**, if none of them answers.

The line above the checkbox says which one is in use:

| Status | Means |
| --- | --- |
| On, via the game relay | The relay is answering |
| On, with your key (*model*) | Your key is in use, with that model |
| Off (written lines only) | You turned AI lines off |
| Paused after repeated errors (written lines in use) | Four requests in a row failed |

- After four failures in a row the game stops asking and uses the written lines. Changing your key or model clears that, and so does reloading the page.
- It also stops after 400 requests in one session (until you reload).
- A request that takes too long is dropped, and a written line is used.

### Using your own key

- Paste an [OpenRouter](https://openrouter.ai) key (it starts `sk-or-`) into **Your OpenRouter key**. When a key is there, it is used ahead of the relay.
- The key is kept in this browser's local storage with the other settings, and is sent only to OpenRouter. Requests then go straight from your browser to OpenRouter and use your credit.
- **Model** is an OpenRouter model id. It only matters with your key. Leave it empty for the game's default model.
- Clear the key to go back to the relay.

### Turning them off

Untick **Let NPCs improvise new stupid things**. The status reads "Off (written lines only)", nothing is sent anywhere, and everyone uses the written lines.

How the improviser works inside: [AI Improviser](../Mechanics/AI-Improviser.md).

## Options in the address

Two things change every time the game loads. You can pin either one by adding it to the address. These are the only address options the game reads.

| Add | Pins | Example |
| --- | --- | --- |
| `?bill=` | Tonight's bill: the show on the marquee and the headliner | `?bill=friday` |
| `?brand=` | The publisher's name | `?brand=Bonk Monk` |

Both together: `https://devinmlowe.github.io/dustin-simulator/?bill=friday&brand=Bonk%20Monk`

### ?bill=

- Any text works. The text is a seed, not a name: the same text gives the same show and the same headliner every time, but you cannot type the show you want.
- The headliner is whoever the marquee says she is, so the bill decides her name too.

### ?brand=

- The name is used as you type it: the splash screen, the title screen, the pause screen, the posters, the rats around town, the to-do list and the credits.
- Letters, spaces, apostrophes and hyphens only; anything else is dropped. At most 24 characters.
- The colour of the logo and the line under it ("presents", or something less sure) follow from the name, so the same name always looks the same.
- One spelling is refused: the name of the real knife company it started as. Ask for that and you get a random spelling instead.

Neither option changes your save.

## See also

- [AI Improviser](../Mechanics/AI-Improviser.md)
- [Talking to People](Talking-to-People.md)
- [Controls](Controls.md)
- [Audio and Voice](../Mechanics/Audio-and-Voice.md)
- [Rendering and Look](../Mechanics/Rendering-and-Look.md)

<!-- backlinks:start -->
## Linked from

- [AI Improviser](../Mechanics/AI-Improviser.md)
- [Controls](Controls.md)
- [Getting Started](Getting-Started.md)
- [How to Play](How-to-Play.md)
- [NPC Brain](../Mechanics/NPC-Brain.md)
- [Talking to People](Talking-to-People.md)
<!-- backlinks:end -->
