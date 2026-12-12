# Bad Plan

Play the card edition of *Fiasco* with **3–5 people**, on the couch or over Discord. One shared screen, such as a laptop in the middle of the table or a computer connected to the TV, shows the cast, relationships, and whose turn it is. Each player opens a private hand on their phone or in a browser tab. During a scene, you can put the phones down and act it out.

Bad Plan is an unofficial companion for *Fiasco* by Jason Morningstar and Bully Pulpit Games. It is not affiliated with or endorsed by them. Eighteen original playsets and an original Engine come with the app, so you can play complete games without buying anything. To play with official cards, import the print-and-play PDFs you bought.

## How it works

The shared screen runs the game. It keeps the table, the decks, and every player's hand in that browser. Phones connect to it through a small relay that only forwards messages. On the hosted site, every message is sealed with a key carried in the invite link's `#` fragment. Browsers never send that part of a link to a server, so the relay can't read the game, and it stores nothing.

The same app runs two ways:

- **Hosted:** open the site, start a table, and share the code. It works on any network and over Discord. After the first visit, the shared screen opens without internet, but phones still need a connection to reach the relay.
- **Offline:** run the app on your own computer with Node.js. Phones on the same Wi-Fi connect to it directly, with no internet needed.

The site's [help page](https://badplan.vicmetcalfe.com/#help) covers the same steps for players, including how to write your own decks.

## Start your first game

1. On a computer everyone can see, open the site and choose **Start a new table**. This window is the shared screen: choose **Full screen** and keep it open. Unfinished tables are listed when you return, so you can pick one up later in the same browser.
2. Invite the group using the couch or Discord instructions below. **Nobody hosts:** every phone has the same controls, and the shared screen itself never holds a hand.
3. Tap a playset's poster on your phone to put it on the shared screen, with its description. That isn't a vote. Every phone shows what's on the screen with an **I'm in** button, which is the vote; to change it, put another playset up and tap **I'm in** there. The cards are dealt when everyone has agreed to the same playset: a majority isn't enough, and the screen names who the group is waiting for. The playset supplies the relationships and story details. The Engine supplies the outcomes, twists, and endings. Under **Options**, the built-in **Bad Plan Engine** and **Classic** rules are the defaults; **Bad Plan** rules are described below. Changing an option asks everyone to agree again. The shared screen remembers the Engine it last imported or played with, and the rules last chosen, for the next table.

### On the couch

Everyone scans the code on the shared screen. Neighbors in the cast list share a relationship, and the last player and the first player are neighbors too. Before dealing, each player can move themselves earlier or later in the circle, and anyone can remove a player who hasn't agreed to a playset, after a confirmation.

During a scene the shared screen shows whose scene it is, who still has to vote, the outcomes each player holds, and the whole circle of relationships in text sized to read from across the room. It asks the display to stay awake while the page is visible.

### Over Discord

In the lobby on the shared screen, choose **Copy invite link** and paste it into your group's private chat. Anyone with the link can join the table, so don't post it publicly. Friends open it on a phone or computer and enter their names. People on the couch can still scan the code.

Keep the shared screen open: it is the game. If you want the group to see it in Discord, share that window. It never shows a hand.

## What happens after the deal?

- **Build the cast.** On your turn, select a Relationship from your hand and an open pair of neighbors, or pass. Once the circle is complete, attach a Need, Object, or Location to each pair. When naming your character, type a name or tap names from your leftover cards in the order you want. Edit the result or tap **Clear name** to start over, then tap **Save name**. Then tap **I'm ready to start**. Act One begins when everyone is ready.
- **Borrow a Kicker.** If the playset has Kickers, each player sees them while setting up their first scene.
- **Play a scene.** If you **Establish**, you set the scene and the other players decide its outcome together. Each of them chooses positive or negative, and the app names who still has to choose. Nothing is drawn until they all agree. If they are split, the app shows who chose what so they can talk it over, and anyone can give way by changing their choice. If you **Resolve**, the others set the scene and you choose the outcome. Once an outcome is drawn, play out the ending and tap **Cut! End the scene**.
- **Choose the length.** One round gives every player one scene. For a standard game, play four rounds, choose the Tilt between rounds two and three, and go to the Aftermath after round four. To shorten Act One, choose **Skip to the Tilt** after round one. Act Two then starts at round three. Between rounds everyone chooses what happens next, and it happens when you all agree. You can go to the Aftermath after any complete round or keep playing extra rounds after round four. Extra rounds replenish the outcome piles when both run out.
- **Tell the endings.** During Judgment, each player may give a facedown outcome to someone else. The app calculates the Aftermath and seals each ending. Totals are named as on the Aftermath cards: blue for positive, red for negative. In either color, a bigger number is a better ending. In order, tap **Reveal my ending** and tell the group what becomes of your character. Anyone can reveal an ending for someone whose phone is out of reach. When the last one is told, the credits offer a **Story recap to share** that you can copy into your group chat. To play again, anyone can tap **Pick the next playset**: the same group goes back to the lobby with their seats, tone lines and options, and the last game's recap stays available there.

### Bad Plan rules

Bad Plan rules are an option in the lobby. Each answers a common complaint about the classic game:

- **The description stays on screen.** The playset's description, and the tone it sets, stays on the shared screen all game.
- **Each twist hits a pair.** At the Tilt, whoever picks a twist also picks the pair of characters it lands on, and each pair can take only one twist.
- **A Need for Act Two.** At the Tilt, the character whose total is closest to zero picks one of three leftover Needs and attaches it to any pair, so Act Two always has something new to chase.

**Tone and limits** is on every phone, all game. Anyone can add a line, such as "no spiders", and the shared screen shows every line at the top, without names. Only the writer can remove a line.

Anyone can tap **Let’s Not** to pause and revise a scene. The app doesn’t say who called it. While play is paused, anyone can tap **Rewind this step** to take back the last recorded step, up to ten in a row.

<details>
<summary>How does the app handle ties and exhausted cards?</summary>

At the Tilt, players tied for the strongest positive total choose the positive twist together, and likewise for the negative one. If nobody has a net total on that side, everyone can choose from its drawn cards. If none were drawn, the app skips that side. At the Aftermath, the biggest totals claim their endings first, so a higher total never gets a worse ending. If all eligible positive or negative endings have been taken, the app reuses zero.

</details>

## Bring your own decks

In the lobby on the shared screen, expand **Import decks** and select one or more deck files. The imported titles appear among the posters on every phone before the deal. Imported decks stay in that browser. Phones only receive the cards dealt to them, and nothing is uploaded.

**Purchased PDFs.** The converter supports the 2019 English, 14-page print-and-play card sheets. It has been tested with Poppleton Mall, Dragon Slayers, Tales from Suburbia, and the Fiasco Engine. Select the card PDFs themselves. The rulebook, board, reference sheets, and tuckboxes use different layouts.

**Original playsets.** Copy [Last Broadcast](decks/last-broadcast.md), give it a new `#` title, and write one bullet per card under the four card headings in the example. Paragraphs between the title and the first section are an optional description, which the shared screen shows during setup. The `## Kickers` section is optional: each bullet suggests an opening scene, and the app offers them to each player while their first scene is being set. Include at least five Relationships, two Needs, one Object, one Location, and one additional Object or Location. Here's one card:

```md
## Relationships
- Two rival magicians who hired the same assistant
  Name: Frankie
```

An optional `## Look` section dresses the shared screen once the playset is dealt: `Poster:` and `Backdrop:` take https:// picture addresses, and `Background:`, `Text:` and `Accent:` take colors like `#141a2e`. Import checks that Text has at least 7:1 contrast with Background and Accent at least 4.5:1, so the screen stays readable across a room. The help page explains where each picture appears and which parts stay calm under text.

The indented `Name:` line is optional. PDF imports read it from the card back, along with the playset's Kickers.

Import the finished `.md` file from the lobby or send it to another host. For a custom Engine, copy [Bad Plan Engine](decks/bad-plan-engine.md). Each positive and negative outcome section needs at least ten cards using `- value | prompt`, with values from 1 to 5. Each aftermath section uses `- minimum | ending`, with distinct thresholds including zero. Importing a deck with the same title again replaces the earlier import. The built-in titles are reserved.

## Play offline on your own network

Install **Node.js 22.13 or newer**, clone this repository, and run `npm ci` once. On game night, run `npm start` in the project folder and open [the shared screen](http://localhost:4263) on that computer. Everyone joins the same Wi-Fi and scans its code.

The shared screen must use the `localhost` address. Messages aren't sealed in this mode, because the relay is your own computer and the traffic never leaves your network. Tables and imported decks belong to each address's browser storage, so the hosted site and the offline app keep separate libraries.

## Connection help

- **A phone says it's waiting for the shared screen.** That window is closed, asleep, or offline. Reopen the table there, and phones reconnect by themselves.
- **The shared screen says phones can't reach the table.** It has lost its connection to the relay. It keeps retrying. Hosted play needs an internet connection; offline play needs the `npm start` terminal to stay open.
- **The shared screen says the table opened in another window.** Only one screen can run a table. Use the newest window and close the other.
- **A phone can't open the code offline.** Check that it's on the same Wi-Fi as the host. If the host has several network interfaces, set `JOIN_ORIGIN` to an address the phone can reach. For example, on macOS or Linux use `JOIN_ORIGIN=http://192.168.1.20:4263 npm start`.
- **Someone refreshed their browser.** Reopen the same link in the same browser. A player's seat lives in their browser storage, and the game lives in the shared screen's.
- **A phone died or lost its seat.** After the deal, expand **Help a player rejoin** on the shared screen and choose the player. Have them scan the code with the new device, or use **Copy link** and send it privately. Each link works once, expires after 15 minutes, and signs the old device out.

## Accessibility

The player screens work with a keyboard and a screen reader. Each update keeps your place: focus, typed text, and open panels carry over, and the heading takes focus when the step changes. Turns, votes, outcomes, and Let’s Not are announced as they happen, and the page title shows when it is your move. Outcomes are always labeled positive or negative in words, and Aftermath totals are named Blue or Red as on the cards. Nothing in play is timed, and nobody has to stand or mime to take part.

## Deploy your own copy

The hosted site is a Cloudflare Worker that serves the files in `dist/` and runs one relay per table in a Durable Object. Cloudflare's free plan is enough for game nights.

```sh
npx wrangler@4 login
npm run deploy
```

The site appears at `https://bad-plan.<your-subdomain>.workers.dev`. To try the hosted behavior locally, run `npm run build`, then `HOSTED=1 node server.js`. To run the Worker itself, use `npx wrangler@4 dev`.

## Sharing the repository

The decks in `decks/` are original, and only they are built into the app. Git ignores purchased PDFs, the build output in `dist/`, and the `.local/` folder used by earlier versions. Before publishing changes, check the file list with `git status --short --untracked-files=all`.
