# Fiasco Screening Room

Play the card edition of Fiasco with **3–5 people**, on the couch or over Discord. One computer runs a shared screen showing the cast, relationships, and whose turn it is. Each player opens a private hand on their phone or in a browser tab. During a scene, you can put the phones down and act it out.

This is an unofficial companion to Fiasco by Jason Morningstar and Bully Pulpit Games. Two original decks come with the app, so you can try a complete game before importing anything.

## Host your first game

Only the host installs the app. Players just open an invite.

1. Install **Node.js 22.13 or newer** on the host computer. Clone this repository or use GitHub’s **Code → Download ZIP** and unzip it.
2. Open a terminal in the project folder. Run `npm ci` to install dependencies, then `npm start` to start the game. Keep that terminal open while you play. On later game nights, just run `npm start`.
3. On that computer, open the [host lobby](http://localhost:4263). Keep this window as the shared screen. If you have unfinished tables, the lobby address lists them so you can pick one up or start a new one.
4. Invite the group using the couch or Discord instructions below. **The first player to join gets the host controls for seating, dealing, and starting scenes.** If that’s you, join first from your phone or open the player link in a separate browser tab.
5. Once everyone is seated, choose **Last Broadcast** as the playset and **Studio Engine** as the Engine, then tap **Deal cards** on your player screen. The playset supplies the relationships and story details. The Engine supplies the outcomes, twists, and endings.

### On the couch

Connect the host computer to the TV, move the lobby window onto it, and choose **Full screen**. Everyone joins the host’s Wi-Fi and scans the TV’s QR code. Neighbors in the cast list share a relationship, and the last player and the first player are neighbors too. Before dealing, the host can move players earlier or later in the circle or remove a mistaken entry, and anyone can leave.

During a scene the TV shows whose scene it is, who still has to vote, the outcomes each player holds, and the whole circle of relationships in text sized to read from across the room. It asks the display to stay awake while the page is visible.

### Over Discord

1. Join your Discord call. In the host lobby, expand **Play remotely** and click **Start remote play**.
2. When **Copy invite** appears, paste the link into your group’s private chat. Friends open it on a phone or computer and enter their names. For a mixed group, people on the couch can still use the TV’s QR code.
3. Keep the host lobby open. Everyone can follow the turn on their player screen. If you want the group to see the TV view in Discord, share that window so your hand stays private.

Direct remote play uses UPnP to request a temporary port on your router. The invite reveals your public IP address and uses **unencrypted HTTP**. Anyone with the invite can reach that table. Use a private network or an HTTPS tunnel if you need encrypted transport.

Click **Stop remote play** to close access early. Thirty seconds after the last ending is revealed, the app closes the remote listener and asks the router to remove the mapping. Players who received their results can keep reading them. If remote setup fails, see [Connection help](#connection-help).

## What happens after the deal?

- **Build the cast.** On your turn, select a Relationship from your hand and an open pair of neighbors, or pass. Once the circle is complete, attach a Need, Object, or Location to each pair. When naming your character, type a name or tap names from your leftover cards in the order you want. Edit the result or tap **Clear name** to start over, then tap **Save name**. Once everyone has a name, the host taps **Start scenes**.
- **Play a scene.** If you **Establish**, you set the scene and the other players decide its outcome together. Each of them chooses positive or negative, and the app names who still has to choose. Nothing is drawn until they all agree. If they are split, the app shows who chose what so they can talk it over, and anyone can give way by changing their choice. If you **Resolve**, the others set the scene and you choose the outcome. Once an outcome is drawn, play out the ending and tap **Cut! End the scene**.
- **Choose the length.** One round gives every player one scene. For a standard game, play four rounds, choose the Tilt between rounds two and three, and go to the Aftermath after round four. To shorten Act One, choose **Skip to the Tilt** after round one. Act Two then starts at round three. The host can go to the Aftermath after any complete round or keep playing extra rounds after round four. Extra rounds replenish the outcome piles when both run out.
- **Tell the endings.** During Judgment, each player may give a facedown outcome to someone else. The app calculates the Aftermath and seals each ending. Totals are named as on the Aftermath cards: blue for positive, red for negative. In either color, a bigger number is a better ending. In order, tap **Reveal my ending** and tell the group what becomes of your character. The host can reveal an ending for someone whose phone is out of reach. When the last one is told, the credits offer a **Story recap to share** that you can copy into your group chat.

Anyone can tap **Let’s Not** to pause and revise a scene. The app doesn’t say who called it. If a mistaken tap needs taking back, the host opens **Host tools** and chooses **Undo this step**. It rewinds the last recorded step, up to ten in a row, and works during a pause.

<details>
<summary>How does the app handle ties and exhausted cards?</summary>

At the Tilt, players tied for the strongest positive total choose the positive twist together, and likewise for the negative one. If nobody has a net total on that side, everyone can choose from its drawn cards. If none were drawn, the app skips that side. At the Aftermath, if all eligible positive or negative endings have been taken, the app reuses zero.

</details>

## Bring your own decks

In the host lobby, expand **Import decks** and select one or more deck files. The imported titles appear in the host player’s deck pickers before the deal.

**Purchased PDFs.** The converter supports the 2019 English, 14-page print-and-play card sheets. It has been tested with Poppleton Mall, Dragon Slayers, Tales from Suburbia, and the Fiasco Engine. Select the card PDFs themselves. The rulebook, board, reference sheets, and tuckboxes use different layouts. Each deck is converted locally to an editable Markdown file in `.local/decks/`.

**Original playsets.** Copy [Last Broadcast](decks/last-broadcast.md), give it a new `#` title, and write one bullet per card under the four card headings in the example. The `## Kickers` section is optional: each bullet suggests an opening scene, and the app offers them while the first scene is being set. Include at least five Relationships, two Needs, one Object, one Location, and one additional Object or Location. Here’s one card:

```md
## Relationships
- Two rival magicians who hired the same assistant
  Name: Frankie
```

The indented `Name:` line is optional. PDF imports read it from the card back. PDF imports also read the playset’s Kickers. If you imported a playset with an older version, import the same PDF again to add its names and Kickers.

Import the finished `.md` file from the lobby or send it to another host. For a custom Engine, copy [Studio Engine](decks/studio-engine.md). Each positive and negative outcome section needs at least ten cards using `- value | prompt`, with values from 1 to 5. Each aftermath section uses `- minimum | ending`, with distinct thresholds including zero.

You can also import from a terminal:

```sh
npm run import -- "/path/to/Fiasco"
npm run import -- "/path/to/my-playset.md"
```

Restart the server after a command-line import or a manual file edit. Importing an identical deck twice keeps the existing copy. If the same title has different contents, edit the local file or choose a new title for the variant.

## Connection help

- **A phone can’t open the QR link.** Check that it’s on the same Wi-Fi as the host. If the host has several network interfaces, set `JOIN_ORIGIN` to the host address the phone can reach. For example, on macOS or Linux use `JOIN_ORIGIN=http://192.168.1.20:4263 npm start`, substituting the host’s LAN address.
- **A Discord friend can’t connect.** Direct invites require a public IPv4 address and a router with UPnP enabled that accepts temporary leases. Carrier-grade NAT or a firewall can block the connection. Test the invite from your phone with Wi-Fi off. If direct play is unavailable, a shared private network is another option. Set `JOIN_ORIGIN` to an address your group can already reach and share the lobby’s player link.
- **The remote invite stopped working.** Remote play stops on normal server shutdown, lease renewal failure, or about two minutes after the host screen stops checking in. After a crash, a router honoring the lease expires the mapping within two minutes of the last renewal. Restarting the server leaves remote play off. Reopen the saved table on the host and start remote play again to get a fresh invite. A fresh invite uses a new address, so remote players lose their seats. Send each one a rejoin link as described below.
- **Someone refreshed their browser.** Reopen the same table link in the same browser. The host saves game state in `.local/rooms.json`. A player’s seat also depends on their browser storage and the address they joined from.
- **A phone died or lost its seat.** After the deal, expand **Help a player rejoin** on the host screen and choose the player. Have them scan the code with the new device, or use **Copy link** and send it privately. While remote play is running, **Copy remote link** makes a link for a remote player. Each link works once, expires after 15 minutes, and signs the old device out.

## Accessibility

The player screens work with a keyboard and a screen reader. Each update keeps your place: focus, typed text, and open panels carry over, and the heading takes focus when the step changes. Turns, votes, outcomes, and Let’s Not are announced as they happen, and the page title shows when it is your move. Outcomes are always labeled positive or negative in words, and Aftermath totals are named Blue or Red as on the cards. Nothing in local play is timed, and nobody has to stand or mime to take part.

## Sharing the repository

The sample decks in `decks/` are original. Git ignores purchased PDFs and the entire `.local/` folder, which holds imported cards, saved games, and private seat credentials. Keep purchased decks there. Before publishing changes, check the file list with `git status --short --untracked-files=all`.
