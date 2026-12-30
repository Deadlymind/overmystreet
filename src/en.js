// English user interface. Interpolated map names are always inserted as plain text by the app.
export const en={
  trialTitle:'Over My Street · Flight trial',
  trialCopy:'60 s · Grey box flight · Program-made town<br>← → turn · ↑ ↓ climb or dive · Shift to sprint · Drag to steer',
  trialButton:'Start trial',
  back:'Find your way home →',
  title:'Over My Street',
  auto:'Program-made example',
  mapped:'Map heights are estimates',
  sample:'Alder Row',
  nearby:'Nearby roof',
  spots:[
    {lat:47.5622,lon:13.6493,title:'Hallstatt'},
    {lat:35.6595,lon:139.7005,title:'Tokyo'},
    {lat:52.5219,lon:13.4132,title:'Berlin'}
  ],
  start:'Take flight',resume:'Resume',restart:'Fly again',
  outcomes:{home:'Home before dawn',dawn:'Morning has come',lost:'You left town',paused:'Flight paused'},
  recap:(f)=>Math.floor(f.elapsed)+' s in flight · '+f.caught+(f.caught===1?' moth':' moths'),
  go:'Follow the arrow to your roof. Call to see in the dark.',
  pick:'Choose a place',
  searching:'Searching…',empty:'Enter a place first.',disabled:'Address search is off. Choose a town or enter coordinates.',
  range:'Use latitude from −80 to 80 and longitude from −180 to 180.',
  service:'Could not reach search. Try a saved place or the example.',
  loading:(done,total)=>'Reading the map… '+done+' / '+total,
  noResults:'No matches. Try a street and town.',
  noRoof:'No mapped roof nearby. Choose a street closer to houses.',
  mapError:'The map did not load. Try the example or another place.',
  erased:'Saved places and map tiles cleared.',
  damaged:'This flight is incomplete. Start a new flight to replace it.',
  expired:'Your flight needs its map. Reloading requests nearby tiles from OpenFreeMap.',
  invalidLink:'This street link is incomplete or has changed. Ask for a fresh link.',
  copied:'Link copied.',manual:'Select and copy the link above.',
  exampleLink:'The link contains the example and the level.',
  realLink:'Anyone with this link can see your exact coordinates and level. Share only a public place.',
  bestTime:n=>'Best here · '+n+' s',
  savedFile:'Your browser handles the download.',
  photoError:'Could not save the picture. Try again after pausing.',
  photoCredit:'OpenFreeMap · OpenMapTiles · © OpenStreetMap contributors',
  fileError:'Choose a valid Over My Street flight file under 100 KB.',
  sampleFlight:'Program-made example',
  mapChanged:'The map has changed since this flight. Choose a new place or try the example.',
  retry:'Reload map',restored:'Your flight is back.',undo:'Undo',undone:'Saved places restored.',
  storeError:'Storage is unavailable or full. Changes may not survive a reload.',
  success:'Moth caught', wait:'Rest to recharge', align:'Straight ahead',
  left:'Turn left', right:'Turn right',home:'Home', level:'Energy', sound:'Sound',
  street:'Street',roof:'Roof',goHome:'Fly over the bright roof.',
  credit:'<a href="https://openfreemap.org/">OpenFreeMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',
  help:'How to fly',
  calm:'Calm flight',
  pause:'Pause',reset:'Start over',
  liveKeys:'Hold ← or → to steer. Space sends a call. P pauses.',
  call:'Call',change:'Change town',
  seconds:n=>n+' s',metres:n=>n+' m',
  main:`
    <header>
      <h1><img alt="" src="/icon.svg" width="46" height="46">Over My Street</h1>
      <nav>
        <button id="sound" aria-label="Sound" title="Sound" aria-pressed="true">
          <svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3Z"/><path class="on" d="M16 8q4 4 0 8m3-11q7 7 0 14"/><path class="off" d="m16 9 6 6m0-6-6 6"/></svg>
        </button>
        <button id="calm" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M3 9q5-5 9 0t9 0M3 15q5-5 9 0t9 0"/></svg>Calm flight</button>
        <button id="help" aria-label="How to fly" title="How to fly">?</button>
        <!-- Design and language controls go here. -->
      </nav>
    </header>
    <main>
      <div id="recovery" role="status" hidden><span></span> <button id="recover" hidden>Reload map</button></div>
      <p id="storage" role="status"></p>
      <section id="sky" aria-label="Flight">
        <canvas id="world" aria-label="Your bat looks out over the town"></canvas>
        <div id="stats">
          <div><span>Until dawn</span><strong id="timer"></strong></div>
          <div id="compass"><svg id="needle" viewBox="0 0 32 32"><path d="M16 2 28 29 16 23 4 29Z"/></svg><b id="range"></b></div>
          <div id="power"><span>Energy</span><div id="bar"><div></div></div></div>
        </div>
        <div id="sky-label"></div>
        <div id="preview">
          <h2 id="outcome" tabindex="-1"></h2>
          <p id="goal"></p>
          <button id="launch" class="primary"><svg viewBox="0 0 24 24"><path d="M6 4 20 12 6 20Z"/></svg><span>Take flight</span></button>
          <button id="reset">Start over</button>
        </div>
        <div id="pilot" hidden>
          <button id="left" aria-label="Turn left">←</button>
          <button id="call" class="primary"><svg viewBox="0 0 24 24"><path d="M7 8q-4 4 0 8M4 5q-7 7 0 14M17 8q4 4 0 8m3-11q7 7 0 14"/><circle cx="12" cy="12" r="1.5"/></svg>Call</button>
          <button id="right" aria-label="Turn right">→</button>
          <button id="pause" aria-label="Pause"><svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg></button>
        </div>
        <div id="message" role="status"></div>
      </section>
      <section id="tray">
        <div id="where">
          <svg viewBox="0 0 24 24"><path d="M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13Z"/><circle cx="12" cy="9" r="2.5"/></svg>
          <div><h2 id="town"></h2><p id="source"></p><p id="best"></p></div>
        </div>
        <button id="change">Change town <span>↗</span></button>
      </section>
      <div id="restore" hidden><button id="undo">Undo</button></div>
      <div id="actions">
        <label for="level">Level</label>
        <select id="level">
          <option value="easy">Easy · 90 s</option>
          <option value="normal" selected>Normal · 60 s</option>
          <option value="hard">Hard · 40 s</option>
        </select>
        <button id="share">Send my street</button>
        <button id="photo">Save picture</button>
        <button id="file">Flight file</button>
      </div>
      <p role="status" id="fileStatus"></p>
      <p id="tips">Drag to steer or use <kbd>←</kbd> <kbd>→</kbd> <em>·</em> <kbd>Space</kbd> to call <em>·</em> Catch moths for energy</p>
    </main>
    <footer>
      <button id="privacy">Privacy</button>
      <a href="https://github.com/Deadlymind/overmystreet">GitHub</a>
      <a href="https://deadlymind.com/en/loadout">Loadout ↗</a>
      <div id="credits"></div>
    </footer>
    <dialog id="guide">
      <button data-close aria-label="Close">×</button>
      <h2>How to fly</h2>
      <p>Choose a level and follow the arrow to your roof before dawn. Fly over the golden building. Your bat lifts over obstacles on its own.</p>
      <p>Drag or hold the arrow buttons to steer. Tap <b>Call</b> to see for about two seconds. Catch golden moths to regain energy, or wait for it to return.</p>
      <p>Use <b>← →</b> to turn, <b>↑ ↓</b> to climb or dive, <b>Shift</b> to sprint, <b>Space</b> to call and <b>P</b> to pause. On a keyboard, press Enter on a focused button.</p>
      <p>If flying makes you dizzy, pause. Calm flight turns more slowly and keeps the horizon level.</p>
      <p>On a standard gamepad, steer with the left stick or pad. Press A to call, hold B to sprint and press Menu to pause. Use Resume to fly on.</p>
      <p>Pause to save a picture or a flight file. Your best time is kept for each place and level.</p>
      <a href="/trial.html">Try the grey box flight</a>
    </dialog>
    <dialog id="places">
      <button data-close aria-label="Close">×</button>
      <h2>Choose a place</h2>
      <p>Fly over a mapped town. Your roost is the roof at or nearest the point you choose.</p>
      <div id="presets"></div>
      <form id="search">
        <label for="query">Address, place or coordinates</label>
        <div><input id="query" type="text" maxlength="180" autocomplete="off" placeholder="Street, town"><button class="primary" type="submit">Search</button></div>
      </form>
      <p class="fine">Search sends your words to Nominatim. Keep private details out. Coordinates stay here. Choosing a real place requests nearby tiles from OpenFreeMap. Searches and tiles are saved here.</p>
      <p id="status" role="status"></p>
      <div id="results"></div>
      <button id="example">Use the program-made example</button>
      <div class="credit"></div>
    </dialog>
    <dialog id="send">
      <button data-close aria-label="Close">×</button>
      <h2>Send my street</h2>
      <p id="disclose"></p>
      <label for="link">Street link</label>
      <input id="link" readonly dir="ltr">
      <button class="primary" id="copy">Copy link</button>
      <p id="copied" role="status"></p>
    </dialog>
    <dialog id="receive">
      <button data-close aria-label="Close">×</button>
      <h2>Open this flight?</h2>
      <p id="sharedTown" dir="auto"></p>
      <p id="shareWarning">Opening the map requests nearby tiles from OpenFreeMap.</p>
      <button id="accept" class="primary">Open flight</button>
      <p id="opening" role="status"></p>
    </dialog>
    <dialog id="backup">
      <button data-close aria-label="Close">×</button>
      <h2>Flight file</h2>
      <p>The file contains your flight and exact place. Keep it private. A real town needs its map again on another device.</p>
      <button id="saveFlight" class="primary">Save flight</button>
      <label for="loadFlight">Open a saved flight</label>
      <input id="loadFlight" type="file" accept=".json,application/json">
      <p id="backupStatus" role="status"></p>
    </dialog>
    <dialog id="data">
      <button data-close aria-label="Close">×</button>
      <h2>Privacy</h2>
      <p>Play the example entirely on this device. No tracking, account or location permission.</p>
      <p>Search sends your words to OpenStreetMap’s Nominatim. Use a nearby public landmark or type coordinates to skip this. Choosing a real place sends map tile numbers to OpenFreeMap. Both services can see your IP address.</p>
      <p>Searches, best times, preferences and map tiles stay in this browser. A flight stays in this tab. Street links and flight files reveal the exact place.</p>
      <p>Clearing removes saved places, best times and this flight. Undo lasts in memory until you leave or make another change.</p>
      <button id="clear">Clear saved places</button>
      <button id="undoClear" hidden>Undo</button>
      <p id="cleared" role="status"></p>
    </dialog>`
}
