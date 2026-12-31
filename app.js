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
let activeIndex = -1;
let scanToken = 0;
let directoryOptionsLoaded = false;

const moduleCopy = {
  SCANNER: 'GLOBAL DIRECTORY SCANNER',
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
    renderMap();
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


function renderMap() {
  screenContent.innerHTML = `
    <div class="map-console">
      <div class="map-toolbar">
        <div><span class="eyebrow">GLOBAL NETWORK // CARTOGRAPHIC VIEW</span><strong>WORLDWIDE FREQUENCY FIELD</strong></div>
        <span class="map-live"><i></i> DIRECTORY LINK STANDBY</span>
      </div>
      <div class="tactical-map" id="tactical-map">
        <div class="map-grid"></div>
        <div class="map-crosshair map-crosshair-a"></div><div class="map-crosshair map-crosshair-b"></div>
        <div class="map-coordinates map-coordinates-top">LAT 90°N <span>GLOBAL / 2D</span> 90°S</div>
        <svg class="world-graphic" viewBox="0 0 900 440" role="img" aria-label="Stylized world map silhouette">
          <g class="landmass">
            <path d="M83 104l31-24 49-7 25 13 30-2 24 20-8 20-26 8-12 25-22 8-9 31-20 7-9 34-22 12-17-22-7-29-20-19-5-34-17-14z"/>
            <path d="M218 242l24 7 20 24-3 35-17 34-8 39-17 27-13-22-3-37-13-29 5-36z"/>
            <path d="M386 92l25-20 43 4 19 14 35-4 31 16-6 21-31 7-13 21-24-4-17 20-28-6-10-22-21-9-16-20z"/>
            <path d="M434 173l33-17 36 11 23 29-6 38-18 32-12 48-23 33-21-15-10-36-20-31-4-45z"/>
            <path d="M520 93l43-19 49 8 22 17 43-2 37 22 39 4 28 25-17 22-36-3-21 21-31-7-21 17-24-12-19 12-26-17-22 5-22-25-25-8-14-27z"/>
            <path d="M706 274l28-13 32 9 19 25-13 24-34 8-26-17z"/>
            <path d="M780 342l13-7 12 12-8 13-15-4z"/>
          </g>
          <g class="map-graticule"><path d="M0 220H900M450 0V440M0 110H900M0 330H900M225 0V440M675 0V440"/></g>
        </svg>
        <div class="map-origin"><span class="origin-ring"></span><span>NETWORK ORIGIN</span></div>
        <div class="map-corner map-corner-bl">PROJECTION: EQUIRECTANGULAR<br>DATA: RADIO BROWSER</div>
        <div class="map-corner map-corner-br">GEO NODES: PENDING<br>LAST SYNC: NOT CONNECTED</div>
        <div class="map-zoom"><button type="button" id="map-zoom-in" aria-label="Zoom map in">+</button><button type="button" id="map-zoom-out" aria-label="Zoom map out">−</button><button type="button" id="map-zoom-reset" aria-label="Reset map zoom">1:1</button></div>
      </div>
      <div class="map-data-row">
        <div class="map-data-cell"><span>STATIONS MAPPED</span><strong>—</strong><small>GEO DATA NOT LOADED</small></div>
        <div class="map-data-cell"><span>ACTIVE SIGNALS</span><strong>—</strong><small>AWAITING DIRECTORY</small></div>
        <div class="map-data-cell"><span>GLOBAL COVERAGE</span><strong>UNKNOWN</strong><small>NO LOCATION CLAIMS</small></div>
      </div>
      <div class="map-legend"><span><i class="legend-dot"></i> VERIFIED STATION NODE</span><span><i class="legend-ring"></i> CURRENT RECEIVER</span><span class="legend-note">MAP RENDERER // FIELD UI PREVIEW</span></div>
    </div>`;
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  const graphic = document.querySelector('.world-graphic');
  const mapSurface = document.querySelector('#tactical-map');
  const pointers = new Map();
  let dragOrigin = null;
  let pinchOrigin = null;
  const clampZoom = value => Math.max(.7, Math.min(3.2, value));
  const applyTransform = () => {
    graphic.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
  };
  const distanceBetween = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const midpointBetween = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  mapSurface.addEventListener('pointerdown', event => {
    if (event.target.closest('.map-zoom')) return;
    mapSurface.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    mapSurface.classList.add('is-interacting');
    if (pointers.size === 1) {
      dragOrigin = { x: event.clientX - panX, y: event.clientY - panY };
      pinchOrigin = null;
    } else if (pointers.size === 2) {
      const points = [...pointers.values()];
      pinchOrigin = {
        distance: distanceBetween(points[0], points[1]),
        zoom,
        midpoint: midpointBetween(points[0], points[1]),
        panX,
        panY,
      };
      dragOrigin = null;
    }
  });

  mapSurface.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1 && dragOrigin) {
      panX = event.clientX - dragOrigin.x;
      panY = event.clientY - dragOrigin.y;
      applyTransform();
    } else if (pointers.size === 2 && pinchOrigin) {
      const points = [...pointers.values()];
      const midpoint = midpointBetween(points[0], points[1]);
      const distance = distanceBetween(points[0], points[1]);
      const nextZoom = clampZoom(pinchOrigin.zoom * distance / Math.max(1, pinchOrigin.distance));
      const rect = mapSurface.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const ratio = nextZoom / pinchOrigin.zoom;
      panX = midpoint.x - centerX - (pinchOrigin.midpoint.x - centerX - pinchOrigin.panX) * ratio;
      panY = midpoint.y - centerY - (pinchOrigin.midpoint.y - centerY - pinchOrigin.panY) * ratio;
      zoom = nextZoom;
      applyTransform();
    }
  });

  const endPointer = event => {
    pointers.delete(event.pointerId);
    if (pointers.size === 1) {
      const remaining = [...pointers.values()][0];
      dragOrigin = { x: remaining.x - panX, y: remaining.y - panY };
      pinchOrigin = null;
    } else if (!pointers.size) {
      dragOrigin = null;
      pinchOrigin = null;
      mapSurface.classList.remove('is-interacting');
    }
  };
  mapSurface.addEventListener('pointerup', endPointer);
  mapSurface.addEventListener('pointercancel', endPointer);
  mapSurface.addEventListener('lostpointercapture', endPointer);
  mapSurface.addEventListener('wheel', event => {
    event.preventDefault();
    zoom = clampZoom(zoom * (event.deltaY < 0 ? 1.12 : .89));
    applyTransform();
  }, { passive: false });

  document.querySelector('#map-zoom-in').addEventListener('click', () => { zoom = clampZoom(zoom + .15); applyTransform(); });
  document.querySelector('#map-zoom-out').addEventListener('click', () => { zoom = clampZoom(zoom - .15); applyTransform(); });
  document.querySelector('#map-zoom-reset').addEventListener('click', () => { zoom = 1; panX = 0; panY = 0; applyTransform(); });
}

function renderReceiver(message = 'NO TRANSMISSION ACQUIRED') {
  screenContent.innerHTML = `
    <div class="receiver-module">
      <div class="receiver-intro">
        <span class="eyebrow">RECEIVER // FIELD TEST 002</span>
        <h2>GLOBAL TRANSMISSION DECK</h2>
        <p>GLOBAL DISCOVERY // COUNTRY + GENRE FILTERS.</p>
      </div>
      <div class="receiver-readout">
        <span class="readout-label">SIGNAL STATUS</span>
        <strong id="receiver-status" role="status">STANDBY</strong>
        <p id="receiver-message">${message}</p>
      </div>
      <div class="station-readout">
        <span class="readout-label">CURRENT TARGET</span>
        <strong id="station-name">NO STATION SELECTED</strong>
        <p id="station-meta">Awaiting directory scan.</p>
      </div>
      <div class="directory-filters">
        <label class="filter-field"><span class="readout-label">COUNTRY</span><select class="station-select" id="country-filter"><option value="">ALL COUNTRIES</option></select></label>
        <label class="filter-field"><span class="readout-label">GENRE / TAG</span><select class="station-select" id="genre-filter"><option value="">ALL GENRES</option></select></label>
      </div>
      <label class="readout-label" for="station-select">AVAILABLE TRANSMISSIONS</label>
      <select class="station-select" id="station-select" disabled>
        <option value="">SCAN TO LOAD STATIONS</option>
      </select>
      <div class="receiver-controls">
        <button class="terminal-button primary" id="scan-button" type="button">SCAN GLOBAL DIRECTORY</button>
        <div class="transport-controls">
          <button class="terminal-button" id="previous-button" type="button" disabled>◀ PREVIOUS</button>
          <button class="terminal-button" id="play-button" type="button" disabled>▶ PLAY</button>
          <button class="terminal-button" id="next-button" type="button" disabled>NEXT ▶</button>
        </div>
        <button class="terminal-button" id="stop-button" type="button" disabled>■ STOP TRANSMISSION</button>
      </div>
      <div class="receiver-footnote">DIRECTORY: RADIO BROWSER // HTTPS STREAMS // ${candidates.length} TARGETS</div>
    </div>`;

  document.querySelector('#scan-button').addEventListener('click', scanStations);
  loadDirectoryOptions();
  document.querySelector('#station-select').addEventListener('change', (event) => selectStation(Number(event.target.value), false));
  document.querySelector('#previous-button').addEventListener('click', () => moveStation(-1));
  document.querySelector('#next-button').addEventListener('click', () => moveStation(1));
  document.querySelector('#play-button').addEventListener('click', playStation);
  document.querySelector('#stop-button').addEventListener('click', stopStation);
}

function setReceiverStatus(status, message) {
  const statusNode = document.querySelector('#receiver-status');
  const messageNode = document.querySelector('#receiver-message');
  if (statusNode) statusNode.textContent = status;
  if (messageNode) messageNode.textContent = message;
}

function updateStationDisplay() {
  const station = candidates[activeIndex];
  if (!station) return;
  document.querySelector('#station-name').textContent = station.name || 'UNKNOWN STATION';
  document.querySelector('#station-meta').textContent = [
    station.state, station.country, station.language,
    station.codec, station.bitrate ? `${station.bitrate} KBPS` : null,
  ].filter(Boolean).join(' // ') || 'METADATA UNAVAILABLE';
  const selector = document.querySelector('#station-select');
  if (selector) selector.value = String(activeIndex);
  document.querySelector('#previous-button').disabled = candidates.length < 2;
  document.querySelector('#next-button').disabled = candidates.length < 2;
  document.querySelector('#play-button').disabled = false;
  document.querySelector('#stop-button').disabled = audio.paused;
}

function selectStation(index, autoplay = false) {
  if (!Number.isInteger(index) || index < 0 || index >= candidates.length) return;
  const changed = index !== activeIndex;
  activeIndex = index;
  if (changed) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    setReceiverStatus('TARGET SELECTED', 'READY TO INTERCEPT THIS TRANSMISSION.');
  }
  updateStationDisplay();
  if (autoplay) playStation();
}

function moveStation(direction) {
  if (!candidates.length) return;
  const next = (activeIndex + direction + candidates.length) % candidates.length;
  selectStation(next, !audio.paused);
}

async function loadDirectoryOptions() {
  if (directoryOptionsLoaded) return;
  const countrySelect = document.querySelector('#country-filter');
  const genreSelect = document.querySelector('#genre-filter');
  if (!countrySelect || !genreSelect) return;
  try {
    const [countries, tags] = await Promise.all([
      fetchDirectory('/json/countries?order=stationcount&reverse=true').then(r => r.json()),
      fetchDirectory('/json/tags?order=stationcount&reverse=true&limit=100').then(r => r.json()),
    ]);
    countrySelect.innerHTML = '<option value="">ALL COUNTRIES</option>' + countries.filter(x => x.iso_3166_1).map(x => `<option value="${escapeHtml(x.iso_3166_1)}">${escapeHtml(x.name)} (${x.stationcount})</option>`).join('');
    genreSelect.innerHTML = '<option value="">ALL GENRES</option>' + tags.filter(x => x.name && x.stationcount > 0).map(x => `<option value="${escapeHtml(x.name)}">${escapeHtml(x.name)} (${x.stationcount})</option>`).join('');
    directoryOptionsLoaded = true;
  } catch (error) {
    setReceiverStatus('DIRECTORY LIMITED', 'FILTER LISTS COULD NOT LOAD. YOU CAN STILL SCAN ALL STATIONS.');
  }
}

async function fetchDirectory(path) {
  let lastError;
  for (const server of API_SERVERS) {
    try {
      const response = await fetch(`${server}${path}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response;
    } catch (error) { lastError = error; }
  }
  throw lastError || new Error('Directory unavailable');
}

async function scanStations() {
  const scanButton = document.querySelector('#scan-button');
  if (!scanButton) return;
  const thisScan = ++scanToken;
  scanButton.disabled = true;
  document.querySelector('#station-select').disabled = true;
  document.querySelector('#play-button').disabled = true;
  setReceiverStatus('SCANNING', 'QUERYING RADIO BROWSER DIRECTORY…');
  candidates = [];
  activeIndex = -1;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();

  const country = document.querySelector('#country-filter')?.value || '';
  const tag = document.querySelector('#genre-filter')?.value || '';
  const query = new URLSearchParams({
    hidebroken: 'true', is_https: 'true', order: 'clickcount', reverse: 'true', limit: '60',
  });
  if (country) query.set('countrycode', country);
  if (tag) query.set('tag', tag);
  let lastError;
  for (const server of API_SERVERS) {
    try {
      const response = await fetch(`${server}/json/stations/search?${query}`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw new Error(`Directory returned HTTP ${response.status}`);
      const stations = await response.json();
      candidates = stations.filter((station) =>
        station.stationuuid && station.url_resolved?.startsWith('https://')
      );
      if (candidates.length) break;
    } catch (error) {
      lastError = error;
    }
  }
  if (thisScan !== scanToken || !document.querySelector('#scan-button')) return;
  scanButton.disabled = false;

  const selector = document.querySelector('#station-select');
  if (!candidates.length) {
    selector.innerHTML = '<option value="">NO STATIONS FOUND</option>';
    setReceiverStatus('NO SIGNAL', lastError
      ? 'DIRECTORY UNREACHABLE. CHECK CONNECTION AND RETRY.'
      : 'NO HTTPS STATIONS FOUND. TRY AGAIN LATER.');
    return;
  }

  selector.innerHTML = candidates.map((station, index) =>
    `<option value="${index}">${escapeHtml(station.name || 'UNKNOWN STATION')}</option>`
  ).join('');
  selector.disabled = false;
  selectStation(0);
  setReceiverStatus('TARGETS ACQUIRED', `${candidates.length} HTTPS STATIONS FOUND${country ? ' IN SELECTED COUNTRY' : ' WORLDWIDE'}${tag ? ' FOR SELECTED GENRE' : ''}. SELECT A TRANSMISSION.`);
  const footnote = document.querySelector('.receiver-footnote');
  if (footnote) footnote.textContent = `DIRECTORY: RADIO BROWSER // HTTPS STREAMS // ${candidates.length} TARGETS`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

async function playStation() {
  const station = candidates[activeIndex];
  if (!station) return;
  const playButton = document.querySelector('#play-button');
  const stopButton = document.querySelector('#stop-button');
  playButton.disabled = true;
  setReceiverStatus('CONNECTING', 'OPENING INTERNET STREAM…');

  const clickUrl = `${API_SERVERS[0]}/json/url/${encodeURIComponent(station.stationuuid)}`;
  fetch(clickUrl).catch(() => {});
  audio.pause();
  audio.src = station.url_resolved;
  try {
    await audio.play();
    stopButton.disabled = false;
  } catch (error) {
    setReceiverStatus('PLAYBACK FAILED', 'THIS STATION REFUSED OR FAILED TO OPEN. TRY ANOTHER TARGET.');
    stopButton.disabled = true;
  } finally {
    playButton.disabled = false;
  }
}

function stopStation() {
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  const stopButton = document.querySelector('#stop-button');
  if (stopButton) stopButton.disabled = true;
  setReceiverStatus('STOPPED', 'TRANSMISSION TERMINATED');
}

audio.addEventListener('playing', () => {
  setReceiverStatus('RECEIVING', 'STREAM CONNECTED');
  const stopButton = document.querySelector('#stop-button');
  if (stopButton) stopButton.disabled = false;
});
audio.addEventListener('waiting', () => setReceiverStatus('BUFFERING', 'WAITING FOR AUDIO DATA'));
audio.addEventListener('stalled', () => setReceiverStatus('BUFFERING', 'STREAM STALLED — WAITING'));
audio.addEventListener('error', () => {
  if (activeIndex >= 0) {
    setReceiverStatus('SIGNAL LOST', 'STREAM ERROR. SELECT ANOTHER STATION OR TRY AGAIN.');
    const stopButton = document.querySelector('#stop-button');
    if (stopButton) stopButton.disabled = true;
  }
});
audio.addEventListener('pause', () => {
  const status = document.querySelector('#receiver-status');
  if (status && status.textContent === 'RECEIVING') setReceiverStatus('PAUSED', 'TRANSMISSION PAUSED');
});

navButtons.forEach((button) => button.addEventListener('click', () => showSection(button.dataset.section)));
navButtons[0]?.setAttribute('aria-pressed', 'true');
