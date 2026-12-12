---
name: write-playset
description: Write, revise, check and playtest Bad Plan decks, the Fiasco-style playsets (Relationships, Needs, Objects, Locations, Kickers, Look) and Engine decks (outcomes, Tilt twists, endings) in this repo's decks/ folder. Use it whenever the user wants a new playset or Engine, a themed deck ("a heist deck", "something for Christmas", "a deck about my D&D group"), to fix or reword cards, to review or playtest a deck with simulated players, to add a poster, backdrop or colors to a deck, or to build a deck into the app, even if they just say "make a deck" or "this card doesn't make sense".
---

# Writing Bad Plan decks

Bad Plan plays *Fiasco*-style games from Markdown decks: a **playset** (the setting, dealt out as Relationships, Needs, Objects and Locations) and an **Engine** (outcomes, Tilt twists and endings, shared by every playset). This skill carries what eighteen simulated playtests and a live redesign taught about decks that play well, plus the tools to check and test a draft against the real game code.

Most of what makes a deck work is invisible in the file: only six to ten of its sixty cards reach a given table, a newcomer reads each card once on a phone, and the premise reaches players mainly through the cards that land. Keep that picture in mind while writing.

## Read first

- `references/format.md`: the file format, including `## Look` and the Engine format, and where decks go. Skim it every time, because the parser is strict.
- `references/craft.md`: what makes cards play: premise, each card type, Kickers, names, wording, Engines, and the twelve-point checklist. Read it before writing or reviewing cards.
- One or two built-in decks in `decks/` (for example `decks/doing-time-badly.md`) for the house voice and layout.

The other references load only when needed: `personas.md` and `playtest-brief.md` for simulated playtests, and `art.md` for posters, backdrops and colors.

## Workflow for a new playset

1. **Settle the brief.** Theme, audience (family table, adults, a specific group), and whether it ships in the app (`decks/`) or is a personal import. Ask only what you can't reasonably default: comic tone, mixed character kinds, house size and built-in are good defaults.
2. **Write the premise first:** the two description paragraphs. The first gives the setting, a deadline and the event everyone is heading toward, with one to three named anchors. The second says who to play (kinds mix), the tone, and any decision the table makes after setup, with a default. Pitch it to yourself in one sentence; if you can't, the deck isn't ready for cards.
3. **Plan the headings:** six Relationship headings, six Need headings (`TO GET EVEN`, `TO GET OUT`, …), and four each for Objects and Locations, three cards apiece. Spread the anchors so each is on three or more cards.
4. **Write the cards** with `craft.md` beside you: an attitude in every Relationship, a blocker in every Need, a use for every Object, an event in every Location, one reading each, no blanks, North American words.
5. **Name the card backs** with one scheme: titles on Objects, first names on Needs, surnames or epithets on Relationships, a second stock on Locations. Read the names aloud for rhymes.
6. **Write five Kickers:** your character and one other's, ending on a question about what someone does.
7. **Check it** (below), fix what's real, and check again.
8. **Playtest it** for a new deck, or for any deck the user is unsure about (below).
9. **Give it a look** if it ships in the app: see `references/art.md`.
10. **Ship it** (below).

To revise a deck, start at step 7 with the existing file, then rewrite cards from what the checks and playtests find. The eighteen original playsets began as unedited ChatGPT drafts, so rewrite unclear lines freely. *The Fungal Five* is Vic's own campaign: change its wording only, and ask before changing its content.

## Checking a deck

Run both from the repository root:

```sh
node .claude/skills/write-playset/scripts/check-deck.js decks/my-deck.md
node .claude/skills/write-playset/scripts/sim.js matrix decks/my-deck.md
```

- **`check-deck.js`** parses the deck with the app's own parser and warns about what the playtests found: anchors named in the description but on fewer than three cards, no tone line or deadline, a description that opens with a decision, Kickers that don't end on a question, malformed Needs, blanks, British words, possible pronoun tangles, job-titled nicknames, rhyming names, missing art and contrast. Warnings are prompts to look, not rules: "Doc" can be a fine title. Fix the parse errors; judge the rest.
- **`sim.js matrix`** deals the deck and plays it to the credits with random legal moves at three, four and five players, under both Classic and Bad Plan rules, to prove it can always be completed. Add an Engine file as a second argument to test an Engine. `sim.js auto <deck> "<players>" [engine] [rules]` runs a single game.

## Playtesting with simulated players

The workshop's method: one subagent per table plays the deck as three to five personas through the real game code and audits every card. It's good at finding cards that confuse, stall or never get used. It can't tell you whether a deck is funny, and simulated players are agreeable, so ignore "we'd play again" and use the card-level findings.

1. Pick tables from "Table mixes for playtests" in `references/personas.md`. For a new deck, run two or three tables of different sizes (for example a family table, a loud five-player table and a first-timer table) at the same time.
2. Give each subagent the brief, the deck path, the players and a transcript path:
   > Read `.claude/skills/write-playset/references/playtest-brief.md` and follow it. Deck: `<path>`. Players, in seat order: Jo, Milo, Dana, Kai. Rules: classic. State file: `<scratchpad>/<deck>-table1.json`. Write your transcript to `<workspace>/playtests/<deck>-table1.md` and send back the summary the brief asks for.
3. Each transcript ends with an audit line for every card (KEEP, FIX or CUT, with a reason and often a rewrite). Revise from those, applying your own judgment: the tables flag about three lines in ten, and each revision introduces a few problems of its own.
4. For a big revision, replay with a different table. New players stop at different cards.

Keep transcripts in `deck-workshop/` or the scratchpad, not in `decks/`.

## Engines

Engines follow the same loop, with different checks: read the Engines section of `craft.md`, write twenty outcomes per color as Tilt twists that work in any setting, and set aftermath thresholds where scores actually fall, each ending asking a question about the player's own cards. `check-deck.js` reports values per color, setting-bound words and thresholds. Play it with `sim.js matrix <any playset> <engine.md>`. The house Engine is `decks/bad-plan-engine.md`.

## Shipping a deck

- **Into the app:** put the file in `decks/` and its art in `decks/art/`. Then run `npm test` and `npm run build`. The test suite loads every built-in deck, so a parse error fails it.
- **Update the counts:** the help page (`client/help.js`) and the README say how many original playsets come with the app; change "eighteen" when the number changes.
- **Ask before committing or deploying.** Vic reviews decks before they ship, and the live site is public. When he says to ship, commit on main and run `npm run deploy`.
- **For a personal import:** hand over the `.md` file and point to **Import decks** in the lobby on the shared screen. Pictures in an import must be `https://` addresses.
- **Originals only** in `decks/`: no text, characters or art from official playsets.

## Things that went wrong before

- Premise details that live only in the description never reach the table.
- Cards that fixed both seats' species, job or rank left a first-timer with a dead hand.
- Half of all Kickers were flagged: crowd scenes, endings that were statements, "Who speaks first?".
- A Need nobody could block meant one table won six scenes out of six.
- "In your boot" stopped a game. So did "earner" and "a front".
- Romance slipped in through a heading ("IT'S COMPLICATED") and through the premise ("decide whose wedding it is").
