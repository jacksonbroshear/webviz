# webviz

A retro sci-fi movie themed music visualizer for the browser. It is the web sibling of [termviz](https://github.com/jacksonbroshear/termviz): the same twelve modes and the same music analysis, redrawn with full graphics, glow and scanlines so they sit much closer to the screens they are styled after.

Movies include: Alien, Jurassic Park, WarGames, Star Wars, Escape from New York, Aliens and Blade Runner, plus the classic Winamp visualizers.

![Four webviz modes: the Alien approach screen, the Jurassic Park control console, the WarGames situation room and the Blade Runner dashboard](docs/preview.jpg)

## Run it

It is a static page with no build step and no dependencies. Serve the folder with any web server and open it:

```bash
git clone https://github.com/jacksonbroshear/webviz.git
cd webviz
python3 -m http.server 8000
```

Then open http://localhost:8000. (Opening `index.html` straight from disk will not work: browsers only load JavaScript modules over http.)

## Mac app

Browsers cannot hear the Mac's own output, so there is also a small Mac app in `mac/` that shows webviz in its own window and feeds it whatever the Mac is playing (Spotify, Apple Music, YouTube in any browser), using the same audio-only system tap as termviz. It needs macOS 14.2 or later and Apple's Command Line Tools (`xcode-select --install`); Xcode itself is not needed.

```bash
mac/build.sh
open mac/build/webviz.app
```

It opens full screen (`f` or Control-Command-F toggles it; add `--args --windowed` to `open` to start in a window). The first launch asks for permission to record system audio: choose Allow. If you missed the prompt, turn webviz on under System Settings → Privacy & Security → Screen & System Audio Recording → System Audio Recording Only, then reopen it.

The app is signed ad hoc, so macOS remembers the permission for that exact build: after rebuilding it asks again. The audio is analysed on the Mac and never recorded or sent anywhere.

## Choosing what it listens to

When it starts, pick a source:

| Source | Notes |
| --- | --- |
| **Share a tab's audio** | Chrome and Edge. Choose the tab playing music (Spotify Web, YouTube, SoundCloud and so on) and switch on "Share tab audio". Some systems also offer whole-system audio when sharing the entire screen. Safari and Firefox cannot share audio this way. |
| **Play a file** | Any audio file your browser can play. It loops. |
| **Microphone** | Listens to the room, so it reacts to music from speakers or another device. |
| **Demo beat** | A built-in synth loop, no permissions needed. |

Nothing is recorded or sent anywhere: the audio is analysed in the page and discarded.

## Keys

| Key | Action |
| --- | --- |
| `m` or → | Next mode (`M` or ← for the previous one) |
| `a` | Auto-cycle through the modes, on or off |
| `+` / `-` | Lengthen or shorten the auto-cycle time (5 seconds to 10 minutes) |
| `c` | Next colour theme (bars and mirror modes) |
| `f` | Full screen |
| `h` | Hide the footer |
| `s` | Pick a different source |

The current mode and keys are shown in the bottom-left corner, and each item there can be clicked.

The address bar keeps your place, so links work too: `#mode=park` opens a given mode and `#mode=wargames&cycle=30` starts auto-cycling every 30 seconds.

## Modes

| Mode | Styled after | How the music drives it |
| --- | --- | --- |
| `bars` | — | Spectrum bars with falling peak caps and a floor reflection |
| `mirror` | — | The same bars mirrored around a centre line |
| `approach` | Alien (1979) | A corridor of frames along an approach path to a slowly turning planet; the path leans and the frames pulse and twist with the music |
| `park` | Jurassic Park (1993) | A control console: doors unlock as their bands get loud, bass hits send tremor rings across the floor plan, loudness drives the tour car |
| `wargames` | WarGames (1983) | Six situation-room screens: drum hits launch tracks between continents, detection rings fire on their bands, loudness sets the DEFCON level |
| `trench` | Star Wars (1977) | A targeting computer: trench walls are cut from the bass and treble, and the brackets lock on each hit |
| `glide` | Escape from New York (1981) | A wireframe city whose eight building columns are the spectrum, with hidden lines removed |
| `glide2` | Escape from New York (1981) | One long glider approach: high over the island, down a street canyon with a collision countdown, then a turning down view onto a tower roof. Every building rises and falls with its band |
| `tracker` | Aliens (1986) | A motion tracker: drum hits send out pings, sharp high hits drop in contacts that close on you |
| `winamp` | Winamp's main window (1997) | Segmented bars, green to red, with hanging peak caps and an oscilloscope, in a player-style window |
| `milkdrop` | MilkDrop (2001) | The waveform drawn into an image that keeps zooming, turning and rippling into itself |
| `avs` | Winamp AVS | A waveform ring pulled into a spiral, flashing on the beat |
| `spinner` | Blade Runner (1982) | A flying car's dashboard: corridor lines flow with the tempo, gates expand on each hit, the city either side is the spectrum |

The film modes are original designs made in the style of those screens, not copies of them, and this project is not affiliated with any of the films.

## How it works

- **Analysis** (`src/audio.js`): the Web Audio API's analyser gives a 4096-point spectrum, which is grouped into 96 log-spaced bands with automatic gain so quiet and loud music both fill the display. A second, short analyser watches for sudden jumps in low and high energy to detect drum hits within a frame or two. The waveform is aligned to a zero crossing so it holds still.
- **Drawing** (`src/modes/`): each mode draws on a canvas every frame. A blurred copy of the picture is laid over it for the phosphor glow, and a scanline overlay adds the tube-monitor look.
- **Feedback** (`src/feedback.js`): the MilkDrop and AVS modes use WebGL to warp, fade and re-draw the previous frame, the technique those plug-ins were built on.

## Notes

- With Bluetooth headphones the picture can lead the sound slightly, because the audio reaches your ears later than it reaches the page.
- If a mode stutters on an older machine, make the window smaller: the drawing cost grows with screen size.

## Licence

MIT. See [LICENSE](LICENSE).
