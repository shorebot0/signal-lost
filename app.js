const navButtons = document.querySelectorAll('.nav-item');
const screenName = document.querySelector('#screen-name');
const screenContent = document.querySelector('#screen-content');

const API_SERVERS = [
  'https://all.api.radio-browser.info',
  'https://de1.api.radio-browser.info',
];
const audio = new Audio();
audio.preload = 'none';

let candidates = [];
let activeStation = null;

const moduleCopy = {
  SCANNER: 'STATION DISCOVERY WILL BE CONNECTED AFTER THE RECEIVER TEST',
  ARCHIVE: 'YOUR DISCOVERED TRANSMISSIONS WILL APPEAR HERE',
  SYSTEM: 'APPLICATION CONFIGURATION NOT YET AVAILABLE',
};

function showSection(section) {
  screenName.textContent = `SYS://${section}`;
  navButtons.forEach((button) => {
    const selected = button.dataset.section === section;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });

  if (section === 'MAP') {
    audio.pause();
    screenContent.innerHTML = `
      <div class="map-placeholder">
        <div class="map-grid"></div>
        <span class="crosshair crosshair-one"></span><span class="crosshair crosshair-two"></span>
        <div class="map-message">
          <span class="eyebrow">GLOBAL NETWORK</span>
          <h2>AWAITING SIGNAL DATA</h2>
          <p>TACTICAL MAP MODULE NOT YET CONNECTED</p>
          <span class="cursor">_</span>
        </div>
        <span class="map-coordinate coordinate-one">GEO://WORLD</span>
        <span class="map-coordinate coordinate-two">GEO SCAN: STANDBY</span>
      </div>`;
    return;
  }

  if (section === 'RECEIVER') {
    renderReceiver();
    return;
  }

  screenContent.innerHTML = `
    <div class="module-placeholder">
      <span class="eyebrow">MODULE NOT INITIALIZED</span>
      <h2>${section}</h2>
      <p>${moduleCopy[section]}</p>
    </div>`;
}

function renderReceiver(message = 'NO TRANSMISSION ACQUIRED') {
  screenContent.innerHTML = `
    <div class="receiver-module">
      <div class="receiver-intro">
        <span class="eyebrow">RECEIVER // FIELD TEST 001</span>
        <h2>TEST THE AIRWAVES</h2>
        <p>SEARCH FOR A VERIFIED HTTPS STREAM IN THE PHILIPPINES.</p>
      </div>
      <div class="receiver-readout">
        <span class="readout-label">SIGNAL STATUS</span>
        <strong id="receiver-status" role="status">STANDBY</strong>
        <p id="receiver-message">${message}</p>
      </div>
      <div class="station-readout" id="station-readout">
        <span class="readout-label">CURRENT TARGET</span>
        <strong id="station-name">NO STATION SELECTED</strong>
        <p id="station-meta">Awaiting directory scan.</p>
      </div>
      <div class="receiver-controls">
        <button class="terminal-button primary" id="scan-button" type="button">SCAN PHILIPPINE STATIONS</button>
        <button class="terminal-button" id="play-button" type="button" disabled>▶ PLAY TRANSMISSION</button>
        <button class="terminal-button" id="stop-button" type="button" disabled>■ STOP</button>
      </div>
      <div class="receiver-footnote">DIRECTORY: RADIO BROWSER // STREAMS: HTTPS ONLY</div>
    </div>`;

  document.querySelector('#scan-button').addEventListener('click', scanStations);
  document.querySelector('#play-button').addEventListener('click', playStation);
  document.querySelector('#stop-button').addEventListener('click', stopStation);
  audio.onplaying = () => setReceiverStatus('RECEIVING', 'STREAM CONNECTED');
  audio.onwaiting = () => setReceiverStatus('BUFFERING', 'WAITING FOR AUDIO DATA');
  audio.onstalled = () => setReceiverStatus('BUFFERING', 'STREAM STALLED — WAITING');
  audio.onerror = () => setReceiverStatus('SIGNAL LOST', 'THIS STREAM COULD NOT BE PLAYED. SCAN AGAIN TO TRY ANOTHER.');
  audio.onpause = () => {
    const status = document.querySelector('#receiver-status');
    if (status && status.textContent === 'RECEIVING') setReceiverStatus('PAUSED', 'TRANSMISSION PAUSED');
  };
}

function setReceiverStatus(status, message) {
  const statusNode = document.querySelector('#receiver-status');
  const messageNode = document.querySelector('#receiver-message');
  if (statusNode) statusNode.textContent = status;
  if (messageNode) messageNode.textContent = message;
}

async function scanStations() {
  const scanButton = document.querySelector('#scan-button');
  const playButton = document.querySelector('#play-button');
  if (!scanButton) return;

  scanButton.disabled = true;
  playButton.disabled = true;
  setReceiverStatus('SCANNING', 'QUERYING RADIO BROWSER DIRECTORY…');
  candidates = [];
  activeStation = null;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();

  const query = new URLSearchParams({
    countrycode: 'PH',
    hidebroken: 'true',
    is_https: 'true',
    order: 'clickcount',
    reverse: 'true',
    limit: '20',
  });

  let lastError;
  for (const server of API_SERVERS) {
    try {
      const response = await fetch(`${server}/json/stations/search?${query}`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw new Error(`Directory returned HTTP ${response.status}`);
      const stations = await response.json();
      candidates = stations.filter((station) => station.stationuuid && station.url_resolved?.startsWith('https://'));
      if (candidates.length) break;
    } catch (error) {
      lastError = error;
    }
  }

  scanButton.disabled = false;
  if (!candidates.length) {
    setReceiverStatus('NO SIGNAL', lastError ? 'DIRECTORY UNREACHABLE OR NO HTTPS STATIONS FOUND. CHECK CONNECTION AND RETRY.' : 'NO HTTPS STATIONS FOUND IN THIS DIRECTORY QUERY.');
    return;
  }

  activeStation = candidates[0];
  const name = document.querySelector('#station-name');
  const meta = document.querySelector('#station-meta');
  name.textContent = activeStation.name || 'UNKNOWN STATION';
  meta.textContent = [activeStation.state, activeStation.country, activeStation.codec, activeStation.bitrate ? `${activeStation.bitrate} KBPS` : null]
    .filter(Boolean).join(' // ');
  playButton.disabled = false;
  setReceiverStatus('TARGET ACQUIRED', `${candidates.length} HTTPS STATION(S) FOUND. READY TO INTERCEPT.`);
}

async function playStation() {
  if (!activeStation) return;
  const playButton = document.querySelector('#play-button');
  const stopButton = document.querySelector('#stop-button');
  playButton.disabled = true;
  setReceiverStatus('CONNECTING', 'OPENING INTERNET STREAM…');

  // Record the station click; playback uses the directory's resolved stream URL.
  const clickUrl = `${API_SERVERS[0]}/json/url/${encodeURIComponent(activeStation.stationuuid)}`;
  fetch(clickUrl).catch(() => {});

  audio.src = activeStation.url_resolved;
  try {
    await audio.play();
    stopButton.disabled = false;
  } catch (error) {
    setReceiverStatus('PLAYBACK BLOCKED', 'TAP PLAY AGAIN OR CHECK WHETHER THIS STATION ALLOWS BROWSER STREAMING.');
  } finally {
    playButton.disabled = false;
  }
}

function stopStation() {
  audio.pause();
  audio.currentTime = 0;
  const stopButton = document.querySelector('#stop-button');
  if (stopButton) stopButton.disabled = true;
  setReceiverStatus('STOPPED', 'TRANSMISSION TERMINATED');
}

navButtons.forEach((button) => button.addEventListener('click', () => showSection(button.dataset.section)));
navButtons[0]?.setAttribute('aria-pressed', 'true');
