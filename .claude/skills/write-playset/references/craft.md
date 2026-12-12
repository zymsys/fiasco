# Writing cards that play

Everything here comes from eighteen simulated playtests of draft decks (1,069 cards judged by nine personas built from published reviews) and a second round of five replays. The full report is in `deck-workshop/playtest-report.md` if it's still around. Simulated tables are good at finding cards that confuse, stall or go unused. They can't tell you whether a deck is funny.

## The premise

The table reads the description once, during setup. Players then meet the premise only through the few cards that land: six at three players, ten at five, out of sixty.

1. **A deadline and an event in the first paragraph.** Decks with a fixed time paced themselves. "The Inspector arrives on Friday, the talent show is on Friday night" ran a whole second act with no host.
2. **One named thing the cards keep returning to.** "Two people who know where Uncle Carmine really went" was in seven of ten scenes. A sealed sack nobody opened carried a whole game.
3. **Anchors on three or more cards, or not at all.** The Hotel Marguerite was on eight cards that never reached the table; a rival family on one card never appeared. Name every person, place and event a card relies on in the description, and put each on at least three cards (Relationships, Needs, Objects, Locations or Kickers). `check-deck.js` counts them: it treats any run of capitalized words in the description that doesn't start a sentence as an anchor, and a card counts if it has the whole name or any word of it five letters or longer (“Crumb” isn't enough for “Mavis Crumb”, but “Golden Capes” counts for “Golden Cape Awards”). Ordinary capitalized words it doesn't know about (a weekday it hasn't listed, a brand) may show up as false anchors; ignore those.
4. **A line about tone.** "Decide together how wholesome or how outrageous this gets" let a parent set limits in ten seconds. Without one, a player had to stop the game to ban a topic.
5. **Say that kinds mix.** "A reindeer can be somebody's favourite child." Without it, one card made two players reindeer and left a first-timer with nothing she could place.
6. **Don't open with a decision.** "Decide where you are going" stalled a table for nine minutes before anyone had a character. Ask after setup, with a default and examples ("an app, a robot, a very expensive lamp").

## Relationships

- **Give each player an attitude toward one other person, right now.** "A technician and the user who will not admit it was unplugged" gave a first-timer her opening line. A bare category ("Old friends") gives nothing.
- **Work for any two characters.** "The one who borrowed the ladder in July and the one who needs it tonight" fits a parent, an elf or a reindeer. Cards that fix both seats' job, species or rank break mixed tables: in one school deck, eight of eighteen Relationships fixed pupil or teacher, leaving an adult player one usable card in five.
- **Opposition, not just alliance.** When four of five Relationships were secrets or alliances, nobody opposed anybody. Give secret-sharers a demand between them.
- **One reading.** Pronoun tangles did most of the damage: "the handler who thinks they turned them first". Name the roles ("the handler and the asset…") so "they" has one referent.
- **Romance arrives by more routes than you'd think:** Needs, Kickers, headings ("IT'S COMPLICATED" read as dating) and the premise itself ("decide whose wedding it is" cast two strangers as fiancés). Keep every pair fillable without romance. In a deck that might reach a family table, no romantic card may cast an adult with a minor. Family ties across ages are fine: a grandparent and a grandchild make a good pair.

## Needs

- **Plainly a bad idea, with someone in the way.** "TO GET RICH …by selling tickets to the escape" was alive in six scenes. A Need nobody can block wins every scene: one starship table won six of six.
- **Not a mood.** "…without becoming the person you despise" can't be blocked. Give it an opponent ("…with the Fontanas until the wedding is over") or a clock.
- **Format:** heading in capitals, a space, an ellipsis, then the specific half: `TO MAKE THINGS RIGHT …before the Inspector reads the complaint you signed`.
- At three players the first Need placed is the only one, and it carries the game. A Need settled early leaves Act Two with nothing to chase. Bad Plan rules add an Act Two Need from the leftovers; Classic doesn't.

## Objects

- **Something someone would steal, hide or destroy.** "A sealed urn that complains whenever it is moved" was in seven of eight scenes.
- **Give it a rule or a use.** "A modified vacuum cleaner on a very long extension cord" gave a table its rule for ghosts and its best scene (the ghost pulls the plug).
- **Not a finished joke.** A menu with a "special" that isn't food got one laugh and stayed in the hand. Leave the joke for the players to make.

## Locations

- **Something already happening there.** "A cable car stopped halfway up the mountain". "A market stall selling the one true sacred relic, three for two". Rooms with nothing happening ("the reindeer break room") stalled until somebody invented an event.
- Locations tied to one place in the story (only on the ship, only at home) strand tables that never go there. Prefer places any pair could end up.

## Kickers

- Five per deck. Six or more was too long to read aloud, and a remote player couldn't hold them.
- **The player's character and one other player's character, then a question about what someone does.** "Your character has found the tunnel, and someone else's character is standing in it. What do they offer you to keep quiet?"
- Avoid crowds of extras, endings that are statements, "Who speaks first?" (unanswerable over a call), fixing the venue before the table has built one, and assuming what the first player's character is (an agent, a fighter, an inmate).

## Names on card backs

- **One scheme per deck, so any two taps make a name:** titles on Objects (Doc, Baron, Granny), first names on Needs, surnames or epithets on Relationships (Twice-Dead, of No Castle), and a second stock on Locations. "Doc Cheesecake" and "Inspector Sid (Framed)" came out of two taps. Epithets write backstory.
- **Sound different aloud.** Wei, Mei and Lei at one table; Holly and Dolly; Rusty and Dusty. `check-deck.js` flags rhyming first names.
- **No jobs or ranks as nicknames** where the cards hand out jobs: one table had a Doc who was the therapist and a Counsellor who was a lawyer. Titles are dealt at random, so a captain was offered "Lieutenant".

## Words

- **North American words.** "In your boot" was read as footwear and stopped play. Use trunk, gas, tire, highway, vacation, line, elevator, apartment. Canadian spellings are fine (colour, neighbour).
- **No blanks.** "What really happened at last year's Gala", "the letter", "the anomaly": experienced players fill these in, newcomers hold the card and play something else. Write the thing in: "the fountain at last year's Gala".
- **Spell out jargon and genre shorthand.** Mob slang ("earner", "a front") stopped a first-timer. A reference to the Odyssey means nothing to someone who hasn't read it.
- **Keep cards short.** Under 100 characters, counting the heading, reads at a glance on a phone. The checker warns above 110.

## The checklist

Run it on every card before a playtest. It's the personas' checklist from `personas.md`.

1. Can the premise be pitched in one sentence, with a deadline?
2. Does every card belong to this deck and no other?
3. Does each Relationship tell both people how they feel about each other right now?
4. Is each Need a goal someone else at the table can block?
5. Would somebody steal, hide or destroy each Object?
6. Does each Location already have something going on in it?
7. Can a table avoid romance and still fill every pair?
8. Can a first-timer read any card once and know what it means?
9. Does the card leave the joke for the players to make?
10. Do the Kickers put the first player in a scene with one other character and a question to answer?
11. Do the card-back names combine into names that sound different from each other?
12. Does the description say how to set the tone?

## Engines

The Engine supplies outcomes, Tilt twists and endings for every playset, so it must work in any setting.

- **Outcome text is only seen at the Tilt,** as a twist for Act Two. A scene result ("A witness remembers exactly the right detail") makes a weak twist.
- **Blue twists are good news that makes things worse.** "An exact copy of the Object turns up. Nobody can tell which one is real." **Red twists are plain trouble.** "The deadline moves up, and not everyone has heard."
- **Setting-neutral.** No phones, police, cars or email: the same twist has to work on a starship and in Ithaca. Point at what every table has: the Object, a Location, the deadline, someone in charge, the money.
- **Twenty per color,** four at each value. A five-player game puts ten of each into play, so twenty keeps the Tilt fresh from game to game.
- **Endings: thresholds where the scores fall.** With four outcomes each, about half of players finish within four of zero; the house Engine uses 0, 1, 3, 5, 8 and 11 on each side. Near zero is the worst ending ("neither luck nor nerve saved you").
- **Each ending asks a question about the player's own cards** ("Your Need comes true in a small, strange way. Who do you tell first?"). The most common complaint in reviews was endings that felt generic.
- Two twists can contradict each other ("the deadline is called off" and "the deadline moves up"). That's tolerable, but avoid near-duplicates in the same color.

## Originals only

Decks in `decks/` ship with the app, so they must be original. Parody titles and genre send-ups are fine; recreating an official playset, its cards, characters or art is not. The official decks are reference material, never source text.
