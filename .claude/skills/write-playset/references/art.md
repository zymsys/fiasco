# Posters, backdrops and colors

A playset's `## Look` section dresses the shared screen. This is how the built-in decks got theirs, and what to keep in mind for a new one.

## Where each piece appears

| Piece | Where | What it needs |
| --- | --- | --- |
| Poster (2:3 portrait) | The lobby poster wall on the shared screen and every phone, large when a playset is on the screen, during setup, in the credits | No lettering. The app sets the title in type over the top third, in the deck's Text color on a Background gradient, so keep that third calm and dark. |
| Backdrop (16:9) | Behind the shared screen from the deal to the credits, and full-screen behind the act title cards | The left 40% sits under a solid band of Background, where the text goes; the rest is dimmed and shows around the table's opaque boxes. Put the interest on the right third. Keep the middle simple: the act titles sit there in huge type. |
| Background, Text, Accent | The whole shared screen during play | Text at least 7:1 against Background, Accent at least 4.5:1 (the parser refuses less). Lines, borders and muted text are mixed from Text and Background. |

Phones keep the house colors.

## Making the art (built-in decks)

`scripts/make-art.js` at the repo root renders everything in `scripts/art-briefs.json` with FLUX.2 [klein] 4B through `draw-things-cli`. The model is Apache 2.0, so the output can ship. Each image takes about 20 to 40 seconds on Vic's Mac.

1. Add an entry to `scripts/art-briefs.json`, keyed by the deck's file name (its slug):
   ```json
   "my-deck": {
     "palette": "deep slate blue and warm marigold",
     "poster": "a crumbling stone fortress at night, a searchlight sweeping the wall, …",
     "backdrop": "the outer wall of a gloomy fortress at night, a searchlight tower on the right, …",
     "look": {"background": "#121826", "text": "#f3ecdc", "accent": "#f2b950"}
   }
   ```
   The house style is a 1970s screen-printed film poster with a two-color palette, bold flat shapes and halftone grain. The script adds the style text; the brief supplies the subject and palette.
2. Render: `node scripts/make-art.js --only my-deck`. PNG masters go to `.art-masters/` (ignored by git); cropped, compressed WebP copies go to `decks/art/<slug>-poster.webp` and `-backdrop.webp`. Rerun with `--force` to replace them, `--seed <n>` for a different take, or `--reconvert` to redo only the WebP copies.
3. Add the `## Look` section to the deck with those paths and the brief's colors, then run `check-deck.js` (it confirms the files exist and reports the contrast).
4. Look at every image before it ships, at full size. Reject anything with lettering, a frame, a recognizable real logo or character, or a likeness of official *Fiasco* art.

## Lessons from the first batch

- **Say what you want, not what you don't.** Asking for "an empty left half" got a split-panel picture with a hard line down the middle. Asking for one continuous scene with the subject off to the right, falling into shadow on the left, worked.
- **The model paints a paper border** whatever the prompt says, so the script crops about 4% from every edge.
- **Render one at a time.** A second concurrent Metal job can crash the renderer. Background priority (`--nice`, which uses `taskpolicy -b`) made the Metal depalettize step crash on every attempt on this machine, so it's off by default.
- **Describe, don't copy.** Never feed official art in as an input, and keep parodies generic: a ghost-catching van, not a famous logo.

## Imported decks

An imported deck is a single Markdown file, so its pictures must be `https://` addresses. The shared screen fetches them from that host, which can see that the screen loaded them. Colors work the same as for built-in decks.
