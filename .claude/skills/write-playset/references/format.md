# Deck format

Bad Plan reads decks as Markdown. `parseDeck()` in `library.js` is the authority: if this file and the parser disagree, the parser wins, and the help page (`client/help.js`) and README describe it for players. Run `scripts/check-deck.js` on every draft; it uses the real parser.

## Playset

```md
# Doing Time, Badly

This place is said to be escape-proof. … The Inspector arrives on Friday, the talent show is on Friday night, and the grand escape … is set for the show's second act.

This place is a gloomy fortress, unless you all prefer something sillier … Play inmates, staff, visitors or outsiders, and keep it a caper.

## Relationships
- CELL MATES An incurable optimist and the cellmate who has heard all forty plans
  Name: Lucky

## Needs
- TO GET OUT …before your family arrives on Friday afternoon
  Name: Mickey

## Objects
- GRAND PLANS A scale model of the escape, built from matchsticks and porridge
  Name: Doc

## Locations
- INSIDE The laundry, where the tunnel comes out for now
  Name: (Framed)

## Kickers
- Your character has found the tunnel, and someone else's character is standing in it. What do they offer you to keep quiet?

## Look
- Poster: art/doing-time-badly-poster.webp
- Backdrop: art/doing-time-badly-backdrop.webp
- Background: #121826
- Text: #f3ecdc
- Accent: #f2b950
```

- **Title:** the first line, after `# `. Built-in titles are reserved, so an imported deck can't reuse one.
- **Description:** plain paragraphs between the title and the first section, separated by a blank line. The shared screen shows them during setup, and all game under Bad Plan rules. Two paragraphs is the house pattern: the premise with its deadline, then who to play and the tone.
- **Card sections:** `## Relationships`, `## Needs`, `## Objects`, `## Locations`, spelled exactly, any order. One `- ` bullet per card.
- **Minimum:** 5 Relationships, 2 Needs, 1 Object, 1 Location, and 3 Objects and Locations together. That is the parser's floor, not a target.
- **House size:** the built-in decks have 18 Relationships, 18 Needs, 12 Objects and 12 Locations. The official decks have 18, 13, 9 and 9. The whole deck is dealt out, so 60 cards gives a five-player table twelve each.
- **Headings inside the text.** Each card starts with a category heading in capitals, and each heading covers three cards: six for Relationships, six for Needs, four each for Objects and Locations. A Need reads `TO GET EVEN …for an insult at breakfast`: the heading, a space, an ellipsis, then the specific half.
- **Names:** an indented `  Name: …` line under a card is what's printed on its back. Players tap these from their leftover cards to build a character name, up to 40 characters. Optional to the parser, but every built-in card has one.
- **Kickers (optional):** suggested opening scenes, offered to each player for their first scene. The house uses five.
- **Look (optional):** see below.
- **Encoding:** UTF-8. Use curly quotes and apostrophes (’ “ ”) and a real ellipsis (…), as the built-in decks do.

## Look

Dresses the shared screen once the playset is dealt. Every line is optional, but Background and Text go together.

| Key | Value | Rule the parser enforces |
| --- | --- | --- |
| Poster | picture address | Built-in decks: `art/<slug>-poster.webp`, shipped in `decks/art/`. Imported decks: `https://` only. |
| Backdrop | picture address | Same. |
| Background | `#rrggbb` | Required if Text is given. |
| Text | `#rrggbb` | At least 7:1 contrast with Background (it's read across a room). |
| Accent | `#rrggbb` | At least 4.5:1 with Background. Used for headings, highlights and the spotlight. |

Dark backgrounds with light text work; the screen's lines, borders and muted text are mixed from these two colors. Where each picture shows, and how to make them, is in `art.md`.

## Engine

```md
# Bad Plan Engine

Works with any playset. At the Tilt, blue twists are good news that makes things worse…

## Positive outcomes
- 1 | Someone offers to help, and they are far too good at it.

## Negative outcomes
- 3 | The deadline moves up, and not everyone has heard.

## Positive aftermath
- 0 | You lose everything, quietly, and nobody notices for weeks. Who notices first?

## Negative aftermath
- 11 | You get away with all of it. Years later, who still suspects?
```

- **Outcomes:** `- value | text`, values 1 to 5, at least 10 per color (a five-player game puts 10 of each into play). The house Engine has 20 per color, four at each value.
- **What the text is for:** the app shows outcome text only at the Tilt, as the twists for Act Two. Write twists, not scene results.
- **Aftermath:** `- minimum | ending`. Each color needs a `0` card and distinct minimums. A player gets the best ending their total reaches, and the biggest totals choose first. In either color a bigger number is a better ending, and near zero is worst.
- An Engine has no Kickers or Look. Its description shows during setup.

## Where decks go

- **Built into the app:** put the file in `decks/`, with its art in `decks/art/`. The build bundles every `.md` there. Only original, distributable decks belong there.
- **Imported:** any `.md` file can be imported from the lobby on the shared screen. It stays in that browser.
- **Drafts:** work in `deck-workshop/` (untracked) or the scratchpad until a deck is ready.
- When the format changes, update `parseDeck()`, its tests, the help page and the README together (see AGENTS.md).
