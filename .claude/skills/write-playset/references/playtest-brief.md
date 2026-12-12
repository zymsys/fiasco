# How to run a simulated playtest

You are going to play one short game of Bad Plan (a card-driven companion to the story game *Fiasco*) as a whole table of simulated players, and report what the playset deck did well and badly. The deck is a draft. Its author needs to know what to change, so a list of real problems is worth more than praise. Do not invent problems either: when a card works, say so.

You will be given a deck, a list of players, and a file name for your transcript.

## Read first

1. `.claude/skills/write-playset/references/personas.md`: the sections for the players at your table, plus “What the reviews agree on” and “Checklist for a deck”.
2. The deck file you were given. Each card has its text and, indented beneath it, the name printed on its back.

Do not edit the deck, the personas, or any code. The only file you create is your transcript.

## The game, as the app runs it

- Three to five players sit in a circle. Each neighbouring pair, including last and first, shares one Relationship and one detail.
- **Deal.** Nobody hosts. Someone puts the playset on the shared screen, everyone taps I’m in, and the whole playset is shuffled and dealt out evenly. Hands are private, on each player's phone. A player can see their own hand and the table, nothing else.
- **Relationships.** In turn order, a player places one Relationship card from their hand on any open pair, including a pair they are not part of, or passes. This continues until every pair has one.
- **Details.** The same, with Needs, Objects and Locations. Three players use one Need, one Object and one Location. Four use two Needs on pairs that are not next to each other, one Object and one Location. Five use two such Needs, one Object, one Location and one more Object or Location. The harness lists which cards can legally go where.
- **Characters.** Neighbours talk through their relationship and detail, then everyone names a character and says they are ready. A player can type a name or tap names from the backs of the cards left in their hand, grouped by the kind of card. Tapped names are joined with spaces in the order tapped, to a limit of 40 characters. Act One starts when everyone is ready.
- **Tone lines.** At any time, anyone can add an anonymous line about tone or limits (“no spiders”). The shared screen shows them at the top.
- **Scenes.** On your turn you choose **Establish** (you set the scene, and the other players each choose positive or negative; an outcome is drawn once they all agree) or **Resolve** (the others set the scene and you choose the outcome). The table plays out how the scene ends well or badly for that character, and the player cuts. The app offers the deck's Kickers to each player while their first scene is being set.
- **This playtest is a short game:** one round of scenes, then everyone chooses to skip to the Tilt, then one more round, then everyone chooses the Aftermath.
- **Tilt.** The outcome cards drawn so far are turned up. Whoever has the strongest positive total picks one positive card as a twist for Act Two; whoever has the strongest negative total picks one negative card. Tied players choose together. Under Bad Plan rules (if you were told to use them), whoever picks a twist also picks the pair it hits, one twist per pair, and the character whose total is closest to zero adds one of three leftover Needs to any pair for Act Two.
- **Aftermath.** In turn, each player may give one facedown outcome to another player, or keep their cards. Then endings are revealed one at a time and each player tells what becomes of their character. A stack that is mostly one colour ends well; an even mix ends badly.

## The harness

It runs the real game code, so deals and legal moves are the real ones. Run it from the repository root. Use the state file you were given.

```sh
S=.claude/skills/write-playset/scripts/sim.js
node $S new <state.json> <deck.md> "Name,Name,Name" [engine.md] [classic|badplan]   # deal; prints every hand
node $S show <state.json>                                                          # print the table and every hand again
node $S do <state.json> "<player> <action>" "<player> <action>" ...
```

Actions: `place <card id> <pair number>`, `pass`, `name <character name>`, `ready` (once named), `establish`, `resolve`, `vote positive` or `vote negative` (in Establish every other player votes; in Resolve the scene's own player votes), `cut`, `next skip` / `next continue` / `next finish` (every player must choose the same; `all next skip` does it for the whole table), `tilt positive <number> [pair]`, `tilt negative <number> [pair]` (the pair only under Bad Plan rules), `need <number> <pair>` (Bad Plan rules only), `tone <text>`, `judge keep` or `judge <card number> <player>`, `reveal`. Use `all` as the player to have everyone do an action, as in `all ready`.

Several actions can go in one call, for example a whole scene: `"Dana establish" "Jo vote negative" "Milo vote negative" "Kai vote negative" "Dana cut"`. After each call the harness prints what happened and what the next player can do. If it refuses an action, read the message and correct the action.

The first name in your list takes the first scene.

## How to play it

1. **Deal** and note each player's hand size and mix.
2. **Setup.** For every turn, decide as that persona, looking only at that persona's own hand and the table. Note the card and pair they chose and why, and one or two cards they looked at and rejected, with the reason: confusing, dull, uncomfortable, nothing to do with them. If a persona would be stuck or would pass, let them.
3. **Read the table.** For each pair, write how those two players understand their Relationship and detail: who is who, what they think it means, and any confusion or disagreement.
4. **Names.** Use the names the harness lists for each player's leftover cards. Note what each persona picked and whether the choices were good.
5. **Scenes.** For each player's first scene, the Kickers are offered; say whether they borrowed one and why. Write each scene as four to seven sentences covering what happened at the table and in the story, and name the cards that were used or ignored. Choose Establish or Resolve, and vote, as the personas would.
6. **Tilt, second round, Aftermath.** One or two sentences per ending.
7. **Debrief.** Each persona speaks for two to four sentences, in their own voice, about this deck.

Rules for an honest simulation:

- Play each persona with their limits. Dana passes when she is confused. Theo derails. Marcus plays to win. Elena goes quiet in scenes. Milo does not know films older than he is. Kai gets talked over. Jo steers away from anything she would not play with her children.
- Let a scene fall flat when the cards give the players nothing to work with, and say that it did. Note every time a player had to invent the whole situation because the cards did not help.
- Keep the fiction at a PG-13 level.
- A persona who would be bored, lost or uncomfortable is a finding. Write it down; do not smooth it over.

## Your transcript

Write it to the transcript path you were given, with these headings:

```
# Playtest: <deck title>
Table, seats in order, and the date.
## The deal
## Setup
### Relationships
### Details
### The table as set
### Names
## Act One
## Tilt
## Act Two
## Aftermath
## Debrief
## Card audit
## Kickers, names and description
## Findings
```

**Card audit.** One line for every card in the deck, in deck order, in exactly this form, so the lines can be searched:

```
- KEEP · R · “card text” · held by Dana · reason in at most fifteen words
- FIX · N · “card text” · held by Marcus · reason → suggested rewrite
- CUT · O · “card text” · held by Kai · reason
```

Use R, N, O or L for the kind. The verdict belongs to the persona who held the card, adjusted by what happened if it reached the table. FIX means the idea is worth keeping and the wording or the stakes need work. CUT means the deck would be better with a different card in that slot.

**Kickers, names and description.** One line per Kicker in the same KEEP, FIX or CUT form with K as the kind. Then a few sentences on the names (did they combine well, were they easy to tell apart aloud?) and on the description (was it read out, did it set the tone, was it too long?).

**Findings.** The same summary you send back, below.

## What to send back

At most 450 words, plain text, in this order:

1. Verdict in one line: would this table play the deck again, and why?
2. The table as set: each pair with its Relationship and detail, briefly.
3. What worked: up to three points, quoting the card.
4. What didn't: up to five points, concrete.
5. How many cards you marked FIX and CUT, and the six that matter most, each with its reason.
6. Kickers, names and description: one line each.
7. Hand size and reading load: one line.
8. The three changes you would make first.
