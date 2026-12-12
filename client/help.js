import builtInDecks from 'built-in-decks';

// The help page, at #help. Sections are reachable as #help/<id>, for example #help/decks.
const code = text => '<pre><code>'+text.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</code></pre>';
const titleOf = markdown => markdown.match(/^# (.+)$/m)[1];

export function helpPage() {
  // Two templates are enough to copy: one playset and the Engine.
  const templates = builtInDecks.map((markdown,i) => ['Last Broadcast','Bad Plan Engine'].includes(titleOf(markdown)) &&
    '<a class="download" download="'+titleOf(markdown).toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.md" data-template="'+i+'" href="#">Download '+titleOf(markdown)+'</a>').filter(Boolean).join('');
  return `
<p class="stage">Help</p><h1 tabindex="-1">How to play Bad Plan</h1>
<p class="lead">Bad Plan runs a game of <cite>Fiasco</cite> for 3–5 people: one shared screen for the table, such as a laptop or a TV, and a private hand on each player’s phone.</p>
<nav class="panel" aria-label="Help sections"><ul class="twists">
<li><a href="#help/start">Start a game</a></li><li><a href="#help/discord">Play over Discord</a></li><li><a href="#help/play">During the game</a></li>
<li><a href="#help/rules">Bad Plan rules</a></li><li><a href="#help/decks">Import and write decks</a></li><li><a href="#help/playset">Playset format</a></li><li><a href="#help/engine">Engine format</a></li>
<li><a href="#help/privacy">Where your game lives</a></li><li><a href="#help/trouble">Troubleshooting</a></li></ul></nav>

<section class="panel" id="start"><h2>Start a game</h2>
<ol>
<li>Pick a computer everyone can see: a laptop in the middle of the table, or a computer connected to the TV. Open this site there and choose <strong>Start a new table</strong>. This window is the <strong>shared screen</strong>. Choose <strong>Full screen</strong> and keep it open: it runs the game.</li>
<li>Everyone scans the code on the shared screen with their phone and enters a name. <strong>Nobody hosts.</strong> Every phone has the same controls, and the shared screen never holds a hand.</li>
<li>Neighbors in the cast list share a relationship, and the last player sits next to the first. Move yourself earlier or later in the circle with <strong>Earlier</strong> and <strong>Later</strong>. Anyone can remove someone who hasn’t agreed to a playset, such as a little brother who scanned the code; the app asks first.</li>
<li>Tap a poster on your phone to put that playset on the shared screen, with its description, so the room can read it. Putting it there isn’t a vote. The app comes with nineteen original playsets and the <strong>Bad Plan Engine</strong>, so you can play without buying anything.</li>
<li>Every phone shows what’s on the screen, with an <strong>I’m in</strong> button. That button is your vote. To change it, put another playset on the screen and tap <strong>I’m in</strong> there. The cards are dealt when everyone has agreed to the same playset. A majority isn’t enough: anyone can hold out for something else, and the screen says who the group is waiting for.</li>
<li><strong>Options</strong> on your phone sets the Engine and the rules. <strong>Classic</strong> plays the card edition as printed. <strong>Bad Plan</strong> adds three changes, described under <a href="#help/rules">Bad Plan rules</a>. Changing an option asks everyone to agree again. The shared screen remembers the Engine you last imported or played with, and the rules you last chose, for the next table.</li>
</ol>
<p>Unfinished tables are listed when you open the site again on the same computer and browser.</p></section>

<section class="panel" id="discord"><h2>Play over Discord</h2>
<p>In the lobby on the shared screen, choose <strong>Copy invite link</strong> and paste it into your group’s private chat. Anyone with the link can join the table, so don’t post it publicly. Remote players open it on a phone or computer; people on the couch can still scan the code.</p>
<p>Share the shared screen’s window in your call if you want everyone to see the table. It never shows anyone’s hand.</p></section>

<section class="panel" id="play"><h2>During the game</h2>
<ul>
<li><strong>Setup.</strong> On your turn, place a relationship from your hand between two neighbors, or pass. Then attach a Need, Object, or Location to each pair. Name your character by typing, or tap names from your leftover cards.</li>
<li><strong>Kickers.</strong> If the playset has Kickers, everyone can borrow one to start their first scene.</li>
<li><strong>Scenes.</strong> Choose <strong>Establish</strong> to set the scene while the others decide how it ends, or <strong>Resolve</strong> to let them set it while you choose. When everyone agrees, an outcome is drawn. Play it out, then tap <strong>Cut!</strong></li>
<li><strong>Starting scenes.</strong> Once you’ve named your character, tap <strong>I’m ready to start</strong>. Act One begins when everyone is ready.</li>
<li><strong>Length.</strong> A standard game is four rounds, with the Tilt after round two. Between rounds, everyone chooses what happens next: another round, skipping ahead to the Tilt after round one, or the Aftermath. It happens when you all choose the same thing.</li>
<li><strong>Aftermath.</strong> Each player may give away one facedown outcome, then everyone reveals their ending in turn. The credits offer a story recap to paste into your group chat. To play again, anyone can tap <strong>Pick the next playset</strong>: the same group goes back to the lobby with their seats and tone lines, and the last game’s recap stays there.</li>
<li><strong>Tone and limits.</strong> At any time, anyone can open <strong>Tone and limits</strong> on their phone and add a line, such as “no spiders”. The shared screen shows every line at the top, without names. Only the writer can remove a line.</li>
<li><strong>Let’s Not.</strong> Anyone can pause play to revise a scene, and the app doesn’t say who called it. While play is paused, anyone can rewind the last few steps.</li>
<li><strong>Endings.</strong> Anyone can reveal the next ending for a player whose phone is out of reach.</li>
<li><strong>Lost a phone?</strong> On the shared screen, open <strong>Help a player rejoin</strong> and choose the player. The code or copied link works once, for 15 minutes, and signs the old device out.</li>
</ul></section>

<section class="panel" id="rules"><h2>Bad Plan rules</h2>
<p>Bad Plan rules are an option in the lobby. They change three things, aimed at problems players often report with the classic game:</p>
<ul>
<li><strong>The description stays on screen.</strong> The playset’s description, and the tone it sets, stays on the shared screen for the whole game, not only during setup.</li>
<li><strong>Each twist hits a pair.</strong> At the Tilt, whoever picks a twist also picks the pair of characters it lands on, so Act Two starts with trouble for someone in particular. Each pair can take only one twist.</li>
<li><strong>A Need for Act Two.</strong> At the Tilt, the character whose total is closest to zero, the one in the most trouble, picks one of three leftover Needs and attaches it to any pair. Act Two always has something new to chase.</li>
</ul></section>

<section class="panel" id="decks"><h2>Import and write decks</h2>
<p>A game needs two decks: a <strong>playset</strong>, which supplies relationships and story details, and an <strong>Engine</strong>, which supplies outcomes and endings. To add one, open <strong>Import decks</strong> in the lobby on the shared screen and choose the files. They appear among the posters on every phone before the deal.</p>
<p><strong>Purchased decks.</strong> Import the print-and-play card PDFs from the 2019 boxed edition of <cite>Fiasco</cite>, one file per deck. The rulebook, board, reference cards, and tuckboxes aren’t decks.</p>
<p><strong>Your own decks</strong> are plain text files in Markdown, ending in <code>.md</code>. Write them in any text editor, such as TextEdit in plain-text mode or Notepad. The easiest start is a copy of a built-in deck:</p>
<div class="actions">${templates}</div>
<p>Change the title on the first line, replace the cards, and import the file. Importing a deck with the same title again replaces the earlier version, so keep your file to make changes later. The titles of built-in decks are reserved.</p></section>

<section class="panel" id="playset"><h2>Playset format</h2>
<p>A playset starts with its title after <code>#</code>, then four sections. Each card is one line starting with <code>- </code>. Blank lines don’t matter, and the sections can be in any order. This example is shortened: a real playset needs the minimum below.</p>
${code(`# Last Broadcast

A small radio station on its final night. Everyone wants the last word.

## Relationships
- ON AIR Former co-hosts who still interrupt each other at dinner
  Name: Frankie
- FAMILY BUSINESS Siblings who each inherited half the station
  Name: Okafor

## Needs
- TO GET EVEN …with whoever sold the station to Brightline
  Name: Wanda

## Objects
- STUDIO GEAR The Golden Mic, which the founder said must never leave the booth
  Name: Old

## Locations
- UP THE HILL The transmitter hut, ankle-deep in spring water
  Name: (Off the Air)

## Kickers
- Two characters are locked in the studio during a live call-in show. Who has the key?`)}
<ul>
<li><strong>The four card sections</strong> are spelled exactly <code>## Relationships</code>, <code>## Needs</code>, <code>## Objects</code>, and <code>## Locations</code>.</li>
<li><strong>Minimum size:</strong> 5 Relationships, 2 Needs, 1 Object, 1 Location, and at least 3 Objects and Locations together. That is enough for 5 players, but more cards make better choices: the official playsets have 18, 13, 9, and 9. The whole playset is shuffled and dealt evenly to the players.</li>
<li><strong>Description (optional):</strong> plain paragraphs between the title and the first section introduce the playset. The shared screen shows them while the table is being set up, so someone can read them aloud. Separate paragraphs with a blank line.</li>
<li><strong>Names (optional):</strong> an indented <code>Name:</code> line under a card gives players a suggestion when they name their characters. Players see the names on their own leftover cards.</li>
<li><strong>House style (optional):</strong> the built-in decks start each card with a heading in capitals that groups three cards, write Needs as <code>TO GET EVEN …with whom, or by when</code>, and put titles on Objects, first names on Needs and surnames on Relationships, so that any two names combine into a character.</li>
<li><strong>Kickers (optional):</strong> each bullet under <code>## Kickers</code> suggests an opening scene. The app offers them to each player while their first scene is being set.</li>
<li><strong>Look (optional):</strong> a <code>## Look</code> section dresses the shared screen once the playset is dealt. See below.</li>
</ul>
<h3 id="look">Give a playset its own look</h3>
${code(`## Look
- Poster: https://example.com/my-playset-poster.webp
- Backdrop: https://example.com/my-playset-backdrop.webp
- Background: #141a2e
- Text: #fff7e6
- Accent: #ffc66d`)}
<ul>
<li><strong>Every line is optional</strong>, but Background and Text go together. Colors are written like <code>#141a2e</code>.</li>
<li><strong>Contrast is checked on import.</strong> The shared screen is read from across a room, so Text needs at least 7:1 contrast with Background and Accent at least 4.5:1. Dark backgrounds with light text work best. Accent colors headings, highlights and the table’s spotlight.</li>
<li><strong>Poster:</strong> a portrait picture, 2 wide by 3 tall, shown in the lobby on the shared screen and every phone, during setup and in the credits. Leave lettering off it: the app sets the title over the top third, so keep that part calm and dark.</li>
<li><strong>Backdrop:</strong> a wide 16:9 picture behind the whole shared screen during play. The left 40% is covered by a solid band in your Background color, where the text goes, and the rest is dimmed. Put the interesting part on the right third. It also fills the screen behind the act titles, so keep the middle simple.</li>
<li><strong>Pictures need https:// addresses</strong>, because an imported deck is only a text file. The shared screen fetches them from that address, so the site hosting them can see that the screen loaded them. Phones fetch posters only in the lobby.</li>
</ul></section>

<section class="panel" id="engine"><h2>Engine format</h2>
<p>An Engine has four sections. Each card is a number, a <code>|</code>, and the card’s text. This example is shortened too.</p>
${code(`# Bad Plan Engine

Works with any playset.

## Positive outcomes
- 1 | Someone offers to help, and they are far too good at it.
- 5 | A way out appears, with room for exactly one person.

## Negative outcomes
- 3 | The deadline moves up, and not everyone has heard.

## Positive aftermath
- 0 | You lose everything, quietly. Who notices first?
- 11 | Luck carries you all the way out. Who do you owe?

## Negative aftermath
- 0 | You go down fighting the wrong thing.
- 11 | You get away with all of it. Years later, who still suspects?`)}
<ul>
<li><strong>Description (optional):</strong> paragraphs after the title. The shared screen shows them during setup.</li>
<li><strong>Outcomes:</strong> at least 10 cards in each outcome section, each worth 1 to 5. Each scene draws one, and the values add up to a player’s total. The text is the twist offered at the Tilt, so write it as a complication for Act Two. A five-player game uses ten cards of each color, so twenty gives each game different twists.</li>
<li><strong>Aftermath:</strong> the number is the smallest total that earns the ending. Each section needs a <code>0</code> card, and no two cards in a section may share a number. A player with a positive total gets the best positive ending their total reaches, and likewise for negative. In either color, a bigger number is a better ending.</li>
</ul></section>

<section class="panel" id="privacy"><h2>Where your game lives</h2>
<p>The shared screen runs the game and saves your tables and imported decks in that browser. Nothing is uploaded: phones only receive the cards dealt to them. Phones connect to it through a relay that forwards sealed messages. The key that opens them travels only in the invite link, after the <code>#</code>, and browsers never send that part of a link to a server.</p>
<p>Clearing this site’s browser data removes your saved tables and imported decks. Keep your deck files so you can import them again.</p></section>

<section class="panel" id="trouble"><h2>Troubleshooting</h2>
<ul>
<li><strong>A phone says it’s waiting for the shared screen.</strong> That window is closed, asleep, or offline. Reopen the table there and phones reconnect by themselves.</li>
<li><strong>The shared screen says phones can’t reach the table.</strong> That computer has lost its internet connection. It keeps trying.</li>
<li><strong>The shared screen says the table opened in another window.</strong> Only one screen can run a table. Use the newest window.</li>
<li><strong>An import fails with a line number.</strong> Check that line against the formats above. Every card needs a <code>- </code> at the start, and <code>Name:</code> lines must be indented under their card.</li>
<li><strong>Someone refreshed their browser.</strong> Reopen the same link in the same browser to keep the seat. Otherwise, use a rejoin link from the shared screen.</li>
</ul></section>
<p><a href="#">Back to the screening room</a></p>`;
}

// Template links download the built-in decks as files.
export function wireHelp(root) {
  root.addEventListener('click',e => {
    const link = e.target.closest('[data-template]');
    if (!link) return;
    e.preventDefault();
    const url = URL.createObjectURL(new Blob([builtInDecks[link.dataset.template]],{type:'text/markdown'}));
    const a = Object.assign(document.createElement('a'),{href:url,download:link.getAttribute('download')});
    a.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  });
}
