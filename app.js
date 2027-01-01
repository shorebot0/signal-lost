const navButtons = document.querySelectorAll('.nav-item');
const screenName = document.querySelector('#screen-name');
const screenContent = document.querySelector('#screen-content');

const API_SERVERS = [
  'https://all.api.radio-browser.info',
  'https://de1.api.radio-browser.info',
];
const ONLINE_RADIOS_API = 'https://www.onlineradios.app/api/v1';
const audio = new Audio();
audio.preload = 'none';

let candidates = [];
let activeIndex = -1;
let scanToken = 0;
let directoryOptionsLoaded = false;
const MAP_SCAN_MIN_INTERVAL_MS = 12000;
const MAP_SCAN_CACHE_TTL_MS = 30 * 60 * 1000;
const RECEIVER_SCAN_LIMIT = 500;
const RECEIVER_SCAN_CACHE_TTL_MS = 30 * 60 * 1000;
const receiverScanCache = new Map();
const mapScanCache = new Map();

const moduleCopy = {
  SCANNER: 'BLACK CHANNEL // NON-MAINSTREAM TRANSMISSIONS',
  TAPES: 'ON-DEMAND AUDIO // PODCAST TRANSMISSIONS',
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
  if (section === 'SCANNER') {
    renderScanner();
    return;
  }
  if (section === 'TAPES') {
    renderTapes();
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
        <span class="map-live" id="map-link-status"><i></i> CARTOGRAPHIC LINK</span>
      </div>
      <div class="tactical-map" id="tactical-map">
        <div id="signal-map" class="signal-map" aria-label="Interactive world map. Tap a region to zoom, then tap a location to select coordinates."></div>
        <div class="map-coordinates map-coordinates-top"><span id="map-zoom-readout">ZOOM 1.5X</span><span>GLOBAL / 2D</span><span>WGS84</span></div>
        <div class="map-center-reticle" aria-hidden="true"><i></i></div>
        <div class="map-zoom">
          <button type="button" id="map-zoom-in" aria-label="Zoom map in">+</button>
          <button type="button" id="map-zoom-out" aria-label="Zoom map out">−</button>
          <button type="button" id="map-zoom-reset" aria-label="Reset map view">WORLD</button>
        </div>
        <div class="map-selection-hint" id="map-selection-hint">TAP A REGION TO APPROACH // TAP AGAIN TO FIX COORDINATES</div>
      </div>
      <div class="map-attribution" id="map-attribution" aria-label="Map data attribution"></div>
      <div class="coordinate-console">
        <div class="coordinate-readout">
          <span class="readout-label">COUNTRY LOCK // DIRECTORY FILTER</span>
          <strong id="target-coordinates">GLOBAL POPULAR STATIONS</strong>
          <small id="target-location-hint">TAP A COUNTRY TO FILTER STATIONS</small>
        </div>
        <div class="coordinate-actions">
          <div class="map-filter-stack"><select class="station-select country-map-select" id="map-country-select" aria-label="Select country"><option value="">SELECT COUNTRY…</option></select><select class="station-select country-map-select" id="map-state-select" aria-label="Select state or region" disabled><option value="">ALL STATES / REGIONS</option></select></div>
          <button class="terminal-button" id="clear-coordinate" type="button" disabled>UNLOCK</button>
        </div>
      </div>
      <div class="map-data-row">
        <div class="map-data-cell"><span>STATIONS MAPPED</span><strong id="mapped-station-count">—</strong><small>GEO-LOCATED TARGETS</small></div>
        <div class="map-data-cell"><span>ACTIVE SIGNALS</span><strong id="active-signal-count">—</strong><small>DIRECTORY SNAPSHOT</small></div>
        <div class="map-data-cell"><span>MAP STATUS</span><strong id="map-status-value">ONLINE</strong><small>OPEN STREET MAP DATA</small></div>
      </div>
      <section class="unlocated-console" aria-labelledby="unlocated-title">
        <div class="unlocated-heading"><div><span class="eyebrow">DIRECTORY // NO COORDINATES</span><strong id="unlocated-title">UNLOCATED SIGNALS</strong></div><span id="unlocated-count">0 FOUND</span></div>
        <p class="unlocated-note">ONLINE STATIONS WITHOUT MAP COORDINATES. THESE TRANSMISSIONS CAN STILL BE INTERCEPTED.</p>
        <div id="unlocated-list" class="unlocated-list"><span class="unlocated-empty">AWAITING COUNTRY SCAN…</span></div>
      </section>
      <div class="map-legend"><span><i class="legend-ring"></i> SELECTED COUNTRY</span><span class="legend-note">COUNTRY BOUNDARIES: NATURAL EARTH // MAP DATA © OPENSTREETMAP</span></div>
    </div>`;
  const mapElement = document.querySelector('#signal-map');
  const status = document.querySelector('#map-link-status');
  const targetReadout = document.querySelector('#target-coordinates');
  const targetHint = document.querySelector('#target-location-hint');
  const clearButton = document.querySelector('#clear-coordinate');
  const countrySelect = document.querySelector('#map-country-select');
  const stateSelect = document.querySelector('#map-state-select');
  const hint = document.querySelector('#map-selection-hint');

  if (!window.maplibregl) {
    status.innerHTML = '<i></i> MAP ENGINE UNAVAILABLE';
    targetHint.textContent = 'MAP LIBRARY COULD NOT LOAD. CHECK NETWORK ACCESS.';
    mapElement.innerHTML = '<div class="map-engine-error">CARTOGRAPHIC ENGINE OFFLINE</div>';
    return;
  }

  const map = new maplibregl.Map({
    container: mapElement,
    center: [15, 18],
    zoom: 1.45,
    minZoom: 1,
    maxZoom: 16,
    attributionControl: false,
    style: {
      version: 8,
      sources: {
        osm: {
          type: 'raster',
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
          attribution: '© OpenStreetMap contributors'
        }
      },
      layers: [{ id: 'osm-base', type: 'raster', source: 'osm',
        paint: {
          'raster-opacity': 0.78,
          'raster-saturation': -0.88,
          'raster-contrast': 0.18,
          'raster-brightness-min': 0.05,
          'raster-brightness-max': 0.72
        }
      }]
    }
  });

  const attributionControl = new maplibregl.AttributionControl({ compact: false });
  map.addControl(attributionControl, 'bottom-left');
  map.once('load', () => {
    const attribution = mapElement.querySelector('.maplibregl-ctrl-attrib');
    const attributionSlot = document.querySelector('#map-attribution');
    if (attribution && attributionSlot) {
      attributionSlot.appendChild(attribution);
      attribution.classList.add('signal-attribution-external');
    }
  });
  let selectedCountry = null;
  let selectedState = '';
  const clearCountry = () => {
    selectedCountry = null;
    countrySelect.value = '';
    stateSelect.value = '';
    stateSelect.disabled = true;
    selectedState = '';
    mapScanSequence++;
    clearTimeout(mapScanPendingTimer);
    if (map.getLayer('selected-country-fill')) map.setFilter('selected-country-fill', ['==', ['get', 'iso2'], '']);
    targetReadout.textContent = 'GLOBAL POPULAR STATIONS';
    targetHint.textContent = 'TAP A COUNTRY TO FILTER STATIONS';
    clearButton.disabled = true;
    hint.textContent = 'GLOBAL DIRECTORY // TAP A COUNTRY TO LOCK AND SCAN';
    loadMapStations(map, status);
  };
  const selectCountry = async (iso2, name, geometry = null) => {
    const code = String(iso2 || '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) return;
    selectedCountry = { code, name: name || code };
    mapScanSequence++;
    clearTimeout(mapScanPendingTimer);
    if (map.getLayer('selected-country-fill')) map.setFilter('selected-country-fill', ['==', ['get', 'iso2'], code]);
    targetReadout.textContent = selectedCountry.name.toUpperCase();
    targetHint.textContent = `COUNTRY LOCKED // ISO ${code}`;
    clearButton.disabled = false;
    countrySelect.value = code;
    await loadStateOptions(code, stateSelect);
    hint.textContent = `COUNTRY LOCKED: ${selectedCountry.name.toUpperCase()} // SCANNING DIRECTORY…`;
    if (geometry?.coordinates) {
      const bounds = new maplibregl.LngLatBounds();
      const walk = coordinates => {
        if (typeof coordinates[0] === 'number' && typeof coordinates[1] === 'number') bounds.extend(coordinates);
        else coordinates.forEach(walk);
      };
      walk(geometry.coordinates);
      if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: 34, maxZoom: 5.5, duration: 900 });
    }
    selectedState = stateSelect.value || '';
    scanCountryStations(map, status, selectedCountry, selectedState);
  };
  const setCountry = feature => {
    const props = feature.properties || {};
    selectCountry(props.iso2, props.name, feature.geometry);
  };


  map.on('load', async () => {
    status.innerHTML = '<i></i> LOADING COUNTRY INDEX…';
    map.resize();
    await loadCountryBoundaries(map, status);
    await loadMapCountryOptions(countrySelect);
    countrySelect.addEventListener('change', async () => {
      const option = countrySelect.selectedOptions[0];
      if (!countrySelect.value) return;
      await loadStateOptions(countrySelect.value, stateSelect);
      selectCountry(countrySelect.value, option?.textContent?.replace(/ \\(\\d+\\)$/, '') || countrySelect.value);
    });
    stateSelect.addEventListener('change', () => {
      if (selectedCountry) {
        selectedState = stateSelect.value || '';
        scanCountryStations(map, status, selectedCountry, selectedState);
      }
    });
    if (status.textContent.includes('LOADING')) status.innerHTML = '<i></i> CARTOGRAPHIC LINK ACTIVE';
    await loadMapStations(map, status);
  });
  map.on('zoom', () => {
    document.querySelector('#map-zoom-readout').textContent = `ZOOM ${map.getZoom().toFixed(1)}X`;
  });
  map.on('click', event => {
    const countries = map.getLayer('country-fill') ? map.queryRenderedFeatures(event.point, { layers: ['country-fill'] }) : [];
    if (countries.length) { setCountry(countries[0]); return; }
    hint.textContent = 'NO COUNTRY BOUNDARY HERE // SELECT A COUNTRY AREA';
  });

  document.querySelector('#map-zoom-in').addEventListener('click', () =>
    map.zoomTo(Math.min(16, map.getZoom() + 1), { duration: 450 }));
  document.querySelector('#map-zoom-out').addEventListener('click', () =>
    map.zoomTo(Math.max(1, map.getZoom() - 1), { duration: 450 }));
  document.querySelector('#map-zoom-reset').addEventListener('click', () => {
    clearCountry();
    map.flyTo({ center: [15, 18], zoom: 1.45, duration: 800 });
  });
  clearButton.addEventListener('click', () => {
    clearCountry();
    map.flyTo({ center: [15, 18], zoom: 1.45, duration: 800 });
  });
  map.on('error', event => {
    if (event?.error) {
      status.innerHTML = '<i></i> TILE SOURCE DEGRADED';
      targetHint.textContent = 'SOME MAP TILES COULD NOT BE LOADED.';
    }
  });
}


const SCANNER_CHANNELS = {
  ROGUE: { title: 'ROGUE TRANSMISSIONS', description: 'INDEPENDENT, COMMUNITY AND PIRATE-STYLE WEB RADIO.', tags: ['pirate radio', 'free radio', 'community radio'] },
  OBSCURE: { title: 'OBSCURE FREQUENCIES', description: 'EXPERIMENTAL, AMBIENT, NOISE AND UNDERGROUND BROADCASTS.', tags: ['experimental', 'ambient', 'underground'] },
  ANOMALOUS: { title: 'ANOMALOUS AUDIO', description: 'UNUSUAL PROGRAMMING AND UNEXPECTED CORNERS OF WEB RADIO.', tags: ['avant-garde', 'noise', 'oddities'] },
  NUMBERS: { title: 'NUMBERS & SHORTWAVE', description: 'SEARCH FOR RELATED LIVE WEB STREAMS. ARCHIVAL AUDIO AND SDR SOURCES WILL BE ADDED SEPARATELY.', tags: ['numbers station', 'shortwave', 'shortwave radio'] },
};
let scannerChannel = 'ROGUE';
let scannerSource = 'RADIO_BROWSER'; // Online Radios disabled pending native-app transport support.
let scannerExcludeUS = true;
let scannerResults = [];
let scannerSequence = 0;

function renderScanner() {
  const channel = SCANNER_CHANNELS[scannerChannel];
  screenContent.innerHTML = `
    <section class="scanner-module">
      <header class="scanner-intro">
        <span class="eyebrow">BLACK CHANNEL // UNLISTED TRANSMISSIONS</span>
        <h2>NON-MAINSTREAM RADIO DISCOVERY</h2>
        <p>INDEPENDENT VOICES // OBSCURE FREQUENCIES // UNUSUAL AUDIO</p>
      </header>
      <div class="scanner-warning">SOURCE LIMITATION // RESULTS ARE LIVE INTERNET RADIO DIRECTORY ENTRIES. NO RF OR SHORTWAVE RECEPTION IS IMPLIED.</div>
      <div class="scanner-source-select" role="group" aria-label="Directory source">
        <button type="button" class="scanner-source-option ${scannerSource === 'RADIO_BROWSER' ? 'active' : ''}" data-source="RADIO_BROWSER" aria-pressed="${scannerSource === 'RADIO_BROWSER'}">RADIO BROWSER</button>
        <button type="button" class="scanner-source-option ${scannerSource === 'ONLINE_RADIOS' ? 'active' : ''}" data-source="ONLINE_RADIOS" aria-pressed="${scannerSource === 'ONLINE_RADIOS'}">ONLINE RADIOS</button>
      </div>
      <div class="scanner-channels" role="group" aria-label="Transmission category">
        ${Object.entries(SCANNER_CHANNELS).map(([key, item]) => `<button type="button" class="scanner-channel ${key === scannerChannel ? 'active' : ''}" data-channel="${key}" aria-pressed="${key === scannerChannel}"><span>${key}</span><small>${item.title}</small></button>`).join('')}
      </div>
      <label class="scanner-exclude-control"><input type="checkbox" id="scanner-exclude-us" ${scannerExcludeUS ? "checked" : ""}><span>EXCLUDE UNITED STATES</span></label>
      <div class="scanner-target">
        <div><span class="readout-label">ACTIVE SCAN PROFILE</span><strong id="scanner-profile">${channel.title}</strong><p id="scanner-description">${channel.description}</p></div>
        <button type="button" class="terminal-button primary" id="scanner-sweep">INITIATE SWEEP</button>
      </div>
      <div class="scanner-status" id="scanner-status" role="status">SCANNER STANDBY // SELECT A CHANNEL AND INITIATE SWEEP.</div>
      <div class="scanner-results-heading"><span class="readout-label">INTERCEPT CANDIDATES</span><span id="scanner-result-count">0 FOUND</span></div>
      <div class="scanner-results" id="scanner-results"><div class="scanner-empty">NO TRANSMISSIONS ACQUIRED. INITIATE A SWEEP.</div></div>
      <footer class="scanner-footnote">RADIO DATA BY <a href="https://www.onlineradios.app/radio-api" target="_blank" rel="noopener noreferrer">ONLINE RADIOS</a> // SCANNER SOURCES: RADIO BROWSER + ONLINE RADIOS // HTTPS STREAMS ONLY</footer>
    </section>`;

  screenContent.querySelectorAll('[data-source]').forEach(button => button.addEventListener('click', () => {
    scannerSource = button.dataset.source;
    scannerResults = [];
    renderScanner();
  }));
  screenContent.querySelectorAll('[data-channel]').forEach(button => button.addEventListener('click', () => {
    scannerChannel = button.dataset.channel;
    scannerResults = [];
    renderScanner();
  }));
  document.querySelector('#scanner-exclude-us').addEventListener('change', event => {
    scannerExcludeUS = event.target.checked;
    scannerResults = [];
    const status = document.querySelector('#scanner-status');
    if (status) status.textContent = scannerExcludeUS ? 'UNITED STATES FILTER ACTIVE // INITIATE A NEW SWEEP.' : 'UNITED STATES FILTER DISABLED // INITIATE A NEW SWEEP.';
    renderScannerResults();
  });
  document.querySelector('#scanner-sweep').addEventListener('click', scanBlackChannel);
  if (scannerResults.length) renderScannerResults();
}

async function scanBlackChannel() {
  const button = document.querySelector('#scanner-sweep');
  const status = document.querySelector('#scanner-status');
  const results = document.querySelector('#scanner-results');
  if (!button || !status || !results) return;
  const sequence = ++scannerSequence;
  const profile = SCANNER_CHANNELS[scannerChannel];
  button.disabled = true;
  button.textContent = 'SWEEPING…';
  status.textContent = `SWEEP IN PROGRESS // QUERYING ${scannerSource === 'ONLINE_RADIOS' ? 'ONLINE RADIOS' : 'RADIO BROWSER'}…`;
  results.innerHTML = '<div class="scanner-empty">SEARCHING UNLISTED FREQUENCIES…</div>';
  try {
    let found;
    if (scannerSource === 'ONLINE_RADIOS') {
      const responses = await Promise.all(profile.tags.map(async term => {
        const query = new URLSearchParams({ q: term, hls: 'false', limit: '35' });
        const response = await fetch(`${ONLINE_RADIOS_API}/stations?${query}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12000) });
        if (!response.ok) throw new Error(`Online Radios returned HTTP ${response.status}`);
        return response.json();
      }));
      found = responses.flatMap(payload => payload.stations || []).map(station => ({
        ...station,
        stationuuid: `online-radios:${station.id}`,
        url_resolved: station.stream_url,
        country: station.country,
        tags: Array.isArray(station.tags) ? station.tags.join(', ') : '',
        codec: station.content_type || '',
        bitrate: null,
        sourceName: 'ONLINE RADIOS',
      }));
    } else {
      const responses = await Promise.all(profile.tags.map(async tag => {
        const query = new URLSearchParams({ tag, hidebroken: 'true', is_https: 'true', order: 'clickcount', reverse: 'true', limit: '35' });
        const response = await fetchDirectory(`/json/stations/search?${query}`);
        return response.json();
      }));
      found = responses.flat();
    }
    if (sequence !== scannerSequence || !document.querySelector('#scanner-sweep')) return;
    const unique = new Map();
    found.forEach(station => {
      const id = station.stationuuid || station.stream_url;
      if (id && station.url_resolved?.startsWith('https://')) unique.set(id, station);
    });
    const normalized = [...unique.values()].filter(station => {
      if (!scannerExcludeUS) return true;
      const country = String(station.country || station.country_name || '').trim().toLowerCase();
      const code = String(station.countrycode || station.country_code || '').trim().toUpperCase();
      return code !== 'US' && !['us', 'usa', 'united states', 'united states of america'].includes(country);
    });
    scannerResults = normalized.sort((a,b) => (b.clickcount || 0) - (a.clickcount || 0)).slice(0, 80);
    status.textContent = scannerResults.length ? `SWEEP COMPLETE // ${scannerResults.length} LIVE STREAMS ACQUIRED${scannerExcludeUS ? ' // US FILTER ACTIVE' : ''}.` : 'NO MATCHES // TRY ANOTHER CHANNEL OR DISABLE THE US FILTER.';
    renderScannerResults();
  } catch (error) {
    if (sequence !== scannerSequence) return;
    status.textContent = 'DIRECTORY LINK DEGRADED // SWEEP COULD NOT COMPLETE.';
    results.innerHTML = '<div class="scanner-empty">DIRECTORY UNAVAILABLE. CHECK CONNECTION AND RETRY.</div>';
  } finally {
    if (sequence === scannerSequence && document.querySelector('#scanner-sweep')) {
      button.disabled = false;
      button.textContent = 'INITIATE SWEEP';
    }
  }
}

function renderScannerResults() {
  const results = document.querySelector('#scanner-results');
  const count = document.querySelector('#scanner-result-count');
  if (!results || !count) return;
  count.textContent = `${scannerResults.length} FOUND`;
  if (!scannerResults.length) {
    results.innerHTML = '<div class="scanner-empty">NO MATCHING STREAMS FOUND.</div>';
    return;
  }
  results.innerHTML = scannerResults.map((station, index) => `
    <article class="scanner-result">
      <div class="scanner-result-copy"><span class="scanner-source">${escapeHtml(station.sourceName || "RADIO BROWSER")} // LIVE INTERNET STREAM</span><strong>${escapeHtml(station.name || 'UNKNOWN TRANSMISSION')}</strong><small>${escapeHtml([station.country, station.state, station.tags?.split(',').slice(0,3).join(' / '), station.codec, station.bitrate ? station.bitrate + ' KBPS' : ''].filter(Boolean).join(' // ') || 'METADATA LIMITED')}</small></div>
      <button type="button" class="terminal-button scanner-intercept" data-intercept="${index}">INTERCEPT</button>
    </article>`).join('');
  results.querySelectorAll('[data-intercept]').forEach(button => button.addEventListener('click', () => {
    const station = scannerResults[Number(button.dataset.intercept)];
    if (station) interceptStation(station);
  }));
}


/* TAPES // podcast discovery and direct enclosure playback */
let tapeSearchSequence = 0;
let selectedTape = null;
let tapeEpisodes = [];

function renderTapes() {
  screenContent.innerHTML = `
    <section class="tapes-module">
      <header class="scanner-intro">
        <span class="eyebrow">TAPES // ON-DEMAND AUDIO</span>
        <h2>PODCAST TRANSMISSION ARCHIVE</h2>
        <p>INDEPENDENT VOICES // INVESTIGATIONS // STRANGE STORIES // AUDIO FICTION</p>
      </header>
      <div class="tapes-search">
        <input id="tapes-query" type="search" maxlength="100" placeholder="SEARCH PODCASTS // TITLE OR SUBJECT" autocomplete="off">
        <button type="button" class="terminal-button primary" id="tapes-search-button">SEARCH</button>
      </div>
      <div class="scanner-status" id="tapes-status" role="status">DIRECTORY STANDBY // SEARCH FOR A PODCAST.</div>
      <div class="tapes-layout">
        <div class="tapes-show-list" id="tapes-shows"><div class="scanner-empty">NO PODCASTS ACQUIRED.</div></div>
        <div class="tapes-episodes" id="tapes-episodes">
          <div class="scanner-empty">SELECT A PODCAST TO LOAD ITS EPISODES.</div>
        </div>
      </div>
      <div class="tapes-player-panel">
        <div><span class="readout-label">CURRENT RECORDING</span><strong id="tapes-now-playing">NO EPISODE SELECTED</strong></div>
        <audio id="tapes-player" controls preload="none"></audio>
      </div>
      <footer class="scanner-footnote">PODCAST DISCOVERY: APPLE PODCASTS SEARCH API // EPISODE AUDIO: PUBLISHER ENCLOSURE URLS // STREAMED DIRECTLY</footer>
    </section>`;
  const input = document.querySelector('#tapes-query');
  const button = document.querySelector('#tapes-search-button');
  const runSearch = () => searchTapes(input.value);
  button.addEventListener('click', runSearch);
  input.addEventListener('keydown', event => { if (event.key === 'Enter') runSearch(); });
}

async function searchTapes(term) {
  const query = String(term || '').trim();
  const status = document.querySelector('#tapes-status');
  const results = document.querySelector('#tapes-shows');
  if (!query || !status || !results) return;
  const sequence = ++tapeSearchSequence;
  status.textContent = 'QUERYING PODCAST DIRECTORY…';
  results.innerHTML = '<div class="scanner-empty">SEARCHING PODCAST CATALOGUE…</div>';
  document.querySelector('#tapes-episodes').innerHTML = '<div class="scanner-empty">SELECT A PODCAST TO LOAD ITS EPISODES.</div>';
  selectedTape = null;
  tapeEpisodes = [];
  try {
    const params = new URLSearchParams({ term: query, media: 'podcast', entity: 'podcast', limit: '24' });
    const response = await fetch(`https://itunes.apple.com/search?${params}`, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`Directory returned HTTP ${response.status}`);
    const payload = await response.json();
    if (sequence !== tapeSearchSequence || !document.querySelector('#tapes-shows')) return;
    const shows = (payload.results || []).filter(show => show.feedUrl);
    if (!shows.length) {
      status.textContent = 'NO PODCAST FEEDS FOUND // TRY ANOTHER SEARCH.';
      results.innerHTML = '<div class="scanner-empty">NO MATCHING PODCASTS.</div>';
      return;
    }
    status.textContent = `${shows.length} PODCASTS LOCATED // SELECT A SHOW TO LOAD EPISODES.`;
    results.innerHTML = shows.map((show, index) => `
      <button type="button" class="tapes-show" data-show-index="${index}">
        <img src="${escapeHtml(show.artworkUrl100 || '')}" alt="" loading="lazy">
        <span><strong>${escapeHtml(show.trackName || 'UNKNOWN PODCAST')}</strong><small>${escapeHtml(show.artistName || 'UNKNOWN PUBLISHER')}</small></span>
      </button>`).join('');
    results.querySelectorAll('[data-show-index]').forEach(button => button.addEventListener('click', () => loadTapeEpisodes(shows[Number(button.dataset.showIndex)])));
  } catch (error) {
    if (sequence !== tapeSearchSequence) return;
    status.textContent = 'PODCAST DIRECTORY LINK FAILED // CHECK CONNECTION AND RETRY.';
    results.innerHTML = '<div class="scanner-empty">SEARCH UNAVAILABLE. THE DIRECTORY MAY BE TEMPORARILY BLOCKING THIS REQUEST.</div>';
  }
}

async function loadTapeEpisodes(show) {
  const status = document.querySelector('#tapes-status');
  const container = document.querySelector('#tapes-episodes');
  if (!status || !container) return;
  selectedTape = show;
  status.textContent = `OPENING FEED // ${show.trackName || 'PODCAST'}`;
  container.innerHTML = '<div class="scanner-empty">READING PODCAST RSS FEED…</div>';
  try {
    let response;
    try {
      response = await fetch(show.feedUrl, { signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error('Feed request failed');
    } catch {
      // RSS metadata only: audio files are never sent through this fallback proxy.
      response = await fetch(`https://proxy.cors.dev/${show.feedUrl}`, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error('Feed is not browser-accessible');
    }
    const xml = new DOMParser().parseFromString(await response.text(), 'application/xml');
    if (xml.querySelector('parsererror')) throw new Error('Invalid RSS document');
    tapeEpisodes = [...xml.querySelectorAll('item')].map(item => {
      const enclosure = item.querySelector('enclosure');
      const image = item.getElementsByTagName('itunes:image')[0]?.getAttribute('href');
      return {
        title: item.querySelector('title')?.textContent?.trim() || 'UNTITLED EPISODE',
        description: item.querySelector('description')?.textContent?.trim() || item.getElementsByTagName('content:encoded')[0]?.textContent?.trim() || '',
        date: item.querySelector('pubDate')?.textContent?.trim() || '',
        audioUrl: enclosure?.getAttribute('url') || '',
        type: enclosure?.getAttribute('type') || '',
        duration: item.getElementsByTagName('itunes:duration')[0]?.textContent?.trim() || '',
        image: image || show.artworkUrl600 || show.artworkUrl100 || ''
      };
    }).filter(episode => /^https?:\/\//i.test(episode.audioUrl)).slice(0, 30);
    if (!tapeEpisodes.length) throw new Error('No playable audio enclosures found');
    status.textContent = `${tapeEpisodes.length} EPISODES INDEXED // AUDIO HOSTS WILL BE TESTED ON PLAY.`;
    container.innerHTML = tapeEpisodes.map((episode, index) => `
      <article class="tapes-episode">
        <div><strong>${escapeHtml(episode.title)}</strong><small>${escapeHtml([episode.date ? new Date(episode.date).toLocaleDateString() : '', episode.duration].filter(Boolean).join(' // ') || 'EPISODE METADATA')}</small></div>
        <button type="button" class="terminal-button tapes-play" data-episode-index="${index}">PLAY</button>
      </article>`).join('');
    container.querySelectorAll('[data-episode-index]').forEach(button => button.addEventListener('click', () => playTapeEpisode(Number(button.dataset.episodeIndex))));
  } catch (error) {
    status.textContent = 'FEED ACCESS LIMITED // ' + (error.message || 'UNABLE TO READ RSS');
    container.innerHTML = '<div class="scanner-empty">THIS FEED COULD NOT BE READ IN THE BROWSER OR DID NOT EXPOSE PLAYABLE EPISODE ENCLOSURES.</div>';
  }
}

function playTapeEpisode(index) {
  const episode = tapeEpisodes[index];
  const player = document.querySelector('#tapes-player');
  const title = document.querySelector('#tapes-now-playing');
  const status = document.querySelector('#tapes-status');
  if (!episode || !player) return;
  player.pause();
  player.src = episode.audioUrl;
  player.load();
  title.textContent = episode.title;
  status.textContent = 'OPENING AUDIO STREAM // ' + (episode.type || 'PODCAST ENCLOSURE');
  player.play().then(() => {
    status.textContent = 'PLAYING // AUDIO STREAM CONNECTED';
  }).catch(() => {
    status.textContent = 'PLAYBACK FAILED // HOST MAY BLOCK THIS STREAM OR FORMAT';
  });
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
        <label class="filter-field"><span class="readout-label">STATE / REGION</span><select class="station-select" id="state-filter" disabled><option value="">ALL STATES / REGIONS</option></select></label>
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
  if (candidates.length) {
    const selector = document.querySelector('#station-select');
    selector.innerHTML = candidates.map((station, index) =>
      `<option value="${index}">${escapeHtml(station.name || 'UNKNOWN STATION')}</option>`
    ).join('');
    selector.disabled = false;
    if (activeIndex >= 0) updateStationDisplay();
  }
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
  const stateSelect = document.querySelector('#state-filter');
  if (!countrySelect || !genreSelect) return;
  try {
    const [countries, tags] = await Promise.all([
      fetchDirectory('/json/countries?order=stationcount&reverse=true').then(r => r.json()),
      fetchDirectory('/json/tags?order=stationcount&reverse=true&limit=100').then(r => r.json()),
    ]);
    countrySelect.innerHTML = '<option value="">ALL COUNTRIES</option>' + countries.filter(x => x.iso_3166_1).map(x => `<option value="${escapeHtml(x.iso_3166_1)}">${escapeHtml(x.name)} (${x.stationcount})</option>`).join('');
    genreSelect.innerHTML = '<option value="">ALL GENRES</option>' + tags.filter(x => x.name && x.stationcount > 0).map(x => `<option value="${escapeHtml(x.name)}">${escapeHtml(x.name)} (${x.stationcount})</option>`).join('');
    directoryOptionsLoaded = true;
    countrySelect.addEventListener('change', () => loadStateOptions(countrySelect.value, stateSelect));
    await loadStateOptions(countrySelect.value, stateSelect);
  } catch (error) {
    setReceiverStatus('DIRECTORY LIMITED', 'FILTER LISTS COULD NOT LOAD. YOU CAN STILL SCAN ALL STATIONS.');
  }
}

async function loadStateOptions(countryCode, select) {
  if (!select) return;
  select.innerHTML = '<option value="">ALL STATES / REGIONS</option>';
  select.disabled = true;
  if (!countryCode) return;
  try {
    const query = new URLSearchParams({ countrycode: countryCode, hidebroken: 'true', is_https: 'true', order: 'clickcount', reverse: 'true', limit: '500' });
    const response = await fetchDirectory(`/json/stations/search?${query}`);
    const stations = await response.json();
    const states = [...new Set(stations.map(station => String(station.state || '').trim()).filter(Boolean))].sort((a,b) => a.localeCompare(b));
    select.innerHTML = '<option value="">ALL STATES / REGIONS</option>' + states.map(state => `<option value="${escapeHtml(state)}">${escapeHtml(state)}</option>`).join('');
    select.disabled = states.length === 0;
  } catch (error) {
    select.innerHTML = '<option value="">REGION INDEX UNAVAILABLE</option>';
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

let mapStationMarkers = [];
let lastMapScanAt = 0;
let mapScanSequence = 0;
let mapScanPendingTimer = null;
const COUNTRY_DATA_URL = 'https://raw.githubusercontent.com/pasteq7/world-geo-data/main/countries.json';

async function loadCountryBoundaries(map, statusNode) {
  try {
    const response = await fetch(COUNTRY_DATA_URL, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`Country data HTTP ${response.status}`);
    const records = await response.json();
    const features = records.filter(country => country.id && country.countryGeometry).map(country => ({
      type: 'Feature', properties: { iso2: country.id, name: country.country }, geometry: country.countryGeometry,
    }));
    map.addSource('country-boundaries', { type: 'geojson', data: { type: 'FeatureCollection', features } });
    map.addLayer({ id: 'country-fill', type: 'fill', source: 'country-boundaries', paint: { 'fill-color': '#8fcf8c', 'fill-opacity': 0.025 } });
    map.addLayer({ id: 'country-outline', type: 'line', source: 'country-boundaries', paint: { 'line-color': '#8fcf8c', 'line-width': 0.55, 'line-opacity': 0.30 } });
    map.addLayer({ id: 'selected-country-fill', type: 'fill', source: 'country-boundaries', filter: ['==', ['get', 'iso2'], ''], paint: { 'fill-color': '#c8ffd0', 'fill-opacity': 0.22 } });
    map.on('mouseenter', 'country-fill', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'country-fill', () => { map.getCanvas().style.cursor = ''; });
  } catch (error) {
    if (statusNode) statusNode.innerHTML = '<i></i> COUNTRY DATA UNAVAILABLE';
    const hint = document.querySelector('#map-selection-hint');
    if (hint) hint.textContent = 'COUNTRY BOUNDARIES COULD NOT LOAD // GLOBAL STATIONS REMAIN AVAILABLE';
  }
}

async function loadMapCountryOptions(select) {
  if (!select) return;
  try {
    const response = await fetchDirectory('/json/countries?order=stationcount&reverse=true');
    const countries = await response.json();
    select.innerHTML = '<option value="">SELECT COUNTRY…</option>' + countries
      .filter(country => /^[A-Z]{2}$/.test(country.iso_3166_1 || ''))
      .map(country => `<option value="${escapeHtml(country.iso_3166_1)}">${escapeHtml(country.name)} (${country.stationcount})</option>`)
      .join('');
  } catch (error) {
    select.innerHTML = '<option value="">COUNTRY INDEX UNAVAILABLE</option>';
  }
}

async function loadMapStations(map, statusNode, force = false) {
  const cached = mapScanCache.get('global');
  if (!force && cached && Date.now() - cached.time < MAP_SCAN_CACHE_TTL_MS) {
    renderMapStationMarkers(map, cached.stations); updateMapStationCount(cached.stations.length);
    renderUnlocatedStations(cached.unlocated || []);
    if (statusNode) statusNode.innerHTML = '<i></i> GLOBAL CACHE // READY';
    return;
  }
  await scanMapDirectory(map, statusNode, null);
}

async function scanCountryStations(map, statusNode, country, state = '') {
  const cacheKey = `country:${country.code}::${state}`;
  const cached = mapScanCache.get(cacheKey);
  if (cached && Date.now() - cached.time < MAP_SCAN_CACHE_TTL_MS) {
    renderMapStationMarkers(map, cached.stations); updateMapStationCount(cached.stations.length);
    renderUnlocatedStations(cached.unlocated || []);
    if (statusNode) statusNode.innerHTML = `<i></i> ${country.code} CACHE // READY`;
    return;
  }
  await scanMapDirectory(map, statusNode, country, state);
}

async function scanMapDirectory(map, statusNode, country, state = '') {
  const remaining = MAP_SCAN_MIN_INTERVAL_MS - (Date.now() - lastMapScanAt);
  if (remaining > 0) {
    if (statusNode) statusNode.innerHTML = '<i></i> SCAN COOLDOWN // PLEASE WAIT';
    clearTimeout(mapScanPendingTimer);
    mapScanPendingTimer = setTimeout(() => country ? scanCountryStations(map, statusNode, country, state) : loadMapStations(map, statusNode), remaining);
    return;
  }
  lastMapScanAt = Date.now();
  const requestId = ++mapScanSequence;
  if (statusNode) statusNode.innerHTML = `<i></i> ${country ? `SCANNING ${country.code}` : 'SCANNING GLOBAL DIRECTORY'}…`;
  const query = new URLSearchParams({ hidebroken: 'true', is_https: 'true', order: 'clickcount', reverse: 'true', limit: country ? '500' : '300' });
  if (country) query.set('countrycode', country.code);
  if (state) query.set('state', state);
  try {
    const response = await fetch(`${API_SERVERS[0]}/json/stations/search?${query}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(16000) });
    if (response.status === 429) {
      if (statusNode) statusNode.innerHTML = '<i></i> DIRECTORY RATE LIMIT // PAUSED';
      const retryAfter = Number(response.headers.get('Retry-After'));
      if (Number.isFinite(retryAfter) && retryAfter > 0) lastMapScanAt = Date.now() + Math.min(retryAfter * 1000, 300000) - MAP_SCAN_MIN_INTERVAL_MS;
      return;
    }
    if (!response.ok) throw new Error(`Directory returned HTTP ${response.status}`);
    const stations = await response.json();
    if (requestId !== mapScanSequence || !document.querySelector('#signal-map')) return;
    const valid = stations.filter(station => station.stationuuid && station.url_resolved?.startsWith('https://'));
    const located = valid.filter(station => Number.isFinite(Number(station.geo_lat)) && Number.isFinite(Number(station.geo_long)));
    const unlocated = valid.filter(station => !Number.isFinite(Number(station.geo_lat)) || !Number.isFinite(Number(station.geo_long)));
    mapScanCache.set(country ? `country:${country.code}::${state}` : 'global', { time: Date.now(), stations: located, unlocated });
    if (mapScanCache.size > 80) { const first = mapScanCache.keys().next().value; if (first !== 'global') mapScanCache.delete(first); }
    renderMapStationMarkers(map, located); updateMapStationCount(located.length);
    renderUnlocatedStations(unlocated);
    if (statusNode) statusNode.innerHTML = `<i></i> ${country ? `${country.code} COUNTRY SCAN COMPLETE` : 'GLOBAL SAMPLE READY'}`;
    const hint = document.querySelector('#map-selection-hint');
    if (hint) hint.textContent = country ? `${country.name.toUpperCase()} ${state ? '// ' + state.toUpperCase() + ' ' : '// '}${located.length} MAPPED // ${unlocated.length} UNLOCATED HTTPS STATIONS` : 'GLOBAL POPULAR STATIONS // TAP A COUNTRY TO FILTER';
  } catch (error) { if (statusNode) statusNode.innerHTML = '<i></i> DIRECTORY UNAVAILABLE'; }
}

function renderUnlocatedStations(stations) {
  const list = document.querySelector('#unlocated-list');
  const count = document.querySelector('#unlocated-count');
  if (!list || !count) return;
  count.textContent = `${stations.length} FOUND`;
  if (!stations.length) {
    list.innerHTML = '<span class="unlocated-empty">NO UNLOCATED HTTPS SIGNALS IN THIS SAMPLE</span>';
    return;
  }
  list.innerHTML = stations.slice(0, 40).map((station, index) => `
    <article class="unlocated-item">
      <div><strong>${escapeHtml(station.name || 'UNKNOWN STATION')}</strong><small>${escapeHtml([station.state, station.country, station.codec, station.bitrate ? `${station.bitrate} KBPS` : ''].filter(Boolean).join(' // ') || 'METADATA LIMITED')}</small></div>
      <button type="button" class="terminal-button unlocated-intercept" data-unlocated-index="${index}">INTERCEPT</button>
    </article>`).join('');
  list.querySelectorAll('[data-unlocated-index]').forEach(button => {
    button.addEventListener('click', () => interceptStation(stations[Number(button.dataset.unlocatedIndex)]));
  });
}

function updateMapStationCount(count) {
  const countNode = document.querySelector('#mapped-station-count'), activeNode = document.querySelector('#active-signal-count');
  if (countNode) countNode.textContent = String(count);
  if (activeNode) activeNode.textContent = String(count);
}

function renderMapStationMarkers(map, stations) {
  mapStationMarkers.forEach(marker => marker.remove()); mapStationMarkers = [];
  stations.forEach(station => {
    const markerElement = document.createElement('button'); markerElement.type = 'button'; markerElement.className = 'station-map-marker';
    markerElement.setAttribute('aria-label', `Open ${station.name || 'radio station'}`); markerElement.innerHTML = '<span></span>';
    const popupContent = document.createElement('div'); popupContent.className = 'station-popup';
    const name = document.createElement('strong'); name.textContent = station.name || 'UNKNOWN STATION';
    const meta = document.createElement('small'); meta.textContent = [station.state, station.country, station.tags?.split(',').slice(0, 2).join(' / ')].filter(Boolean).join(' // ') || 'METADATA UNAVAILABLE';
    const intercept = document.createElement('button'); intercept.type = 'button'; intercept.className = 'terminal-button primary'; intercept.textContent = 'INTERCEPT SIGNAL';
    intercept.addEventListener('click', () => interceptStation(station)); popupContent.append(name, meta, intercept);
    const popup = new maplibregl.Popup({ offset: 16, closeButton: true, maxWidth: '260px' }).setDOMContent(popupContent);
    const marker = new maplibregl.Marker({ element: markerElement, anchor: 'center' }).setLngLat([Number(station.geo_long), Number(station.geo_lat)]).setPopup(popup).addTo(map);
    mapStationMarkers.push(marker);
  });
}

function interceptStation(station) {
  candidates = [station];
  activeIndex = -1;
  showSection('RECEIVER');
  selectStation(0, true);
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
  const state = document.querySelector('#state-filter')?.value || '';
  const tag = document.querySelector('#genre-filter')?.value || '';
  const query = new URLSearchParams({
    hidebroken: 'true', is_https: 'true', order: 'clickcount', reverse: 'true', limit: String(RECEIVER_SCAN_LIMIT),
  });
  if (country) query.set('countrycode', country);
  if (state) query.set('state', state);
  if (tag) query.set('tag', tag);
  const cacheKey = `${country || '*'}::${state || '*'}::${tag || '*'}`;
  const cached = receiverScanCache.get(cacheKey);
  if (cached && Date.now() - cached.time < RECEIVER_SCAN_CACHE_TTL_MS) {
    candidates = cached.stations;
    scanButton.disabled = false;
    const selector = document.querySelector('#station-select');
    selector.innerHTML = candidates.map((station, index) =>
      `<option value="${index}">${escapeHtml(station.name || 'UNKNOWN STATION')}</option>`
    ).join('');
    selector.disabled = !candidates.length;
    if (candidates.length) {
      selectStation(0);
      setReceiverStatus('CACHE ACQUIRED', `${candidates.length} HTTPS STATIONS LOADED FROM LOCAL CACHE. SELECT A TRANSMISSION.`);
    } else {
      selector.innerHTML = '<option value="">NO STATIONS FOUND</option>';
      setReceiverStatus('NO SIGNAL', 'NO HTTPS STATIONS WERE FOUND IN THE CACHED DIRECTORY RESULT.');
    }
    const footnote = document.querySelector('.receiver-footnote');
    if (footnote) footnote.textContent = `DIRECTORY: RADIO BROWSER // HTTPS STREAMS // ${candidates.length} TARGETS // CACHED`;
    return;
  }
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
      if (candidates.length) {
        receiverScanCache.set(cacheKey, { time: Date.now(), stations: candidates });
        break;
      }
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
  if (footnote) footnote.textContent = `DIRECTORY: RADIO BROWSER // HTTPS STREAMS // ${candidates.length} / ${RECEIVER_SCAN_LIMIT} MAX TARGETS`;
}


let analyzerFrame = 0;
let analyzerMonitorFrame = 0;
let analyzerHasSignal = false;
let analyzerProbeStarted = 0;

function setAnalyzerState(mode, detail) {
  const modeNode = document.querySelector('#analyzer-mode');
  const detailNode = document.querySelector('#analyzer-detail');
  if (modeNode) modeNode.textContent = mode;
  if (detailNode) detailNode.textContent = detail;
}

function initializeAudioAnalyzer() {
  // Visualizer disabled: leave stream playback entirely untouched.
  analyzerHasSignal = false;
}

function startVisualizer() {
  // Disabled pending native-app implementation.
  return;
  if (analyzerFrame) cancelAnimationFrame(analyzerFrame);
  const canvas = document.querySelector('#signal-visualizer');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const bars = 48;
  const draw = () => {
    const currentCanvas = document.querySelector('#signal-visualizer');
    if (!currentCanvas) { analyzerFrame = 0; return; }
    if (currentCanvas !== canvas) { analyzerFrame = 0; startVisualizer(); return; }
    const width = canvas.width, height = canvas.height;
    ctx.fillStyle = '#020803';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(90,170,100,.13)';
    ctx.lineWidth = 1;
    for (let y = 30; y < height; y += 30) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(width,y); ctx.stroke(); }
    const gap = 4, barWidth = (width - gap * (bars - 1)) / bars;
    for (let i = 0; i < bars; i++) {
      let level;
      level = audio.paused ? 0.025 : (0.12 + Math.abs(Math.sin(Date.now()/430 + i*.42)) * .34 + Math.abs(Math.sin(Date.now()/970 + i*.17)) * .18);
      const barHeight = Math.max(3, level * (height - 18));
      const x = i * (barWidth + gap);
      ctx.fillStyle = '#397a43';
      ctx.shadowColor = '#58d96c';
      ctx.shadowBlur = 3;
      ctx.fillRect(x, height - barHeight, barWidth, barHeight);
    }
    ctx.shadowBlur = 0;
    if (!audio.paused) setAnalyzerState('VISUALIZER ACTIVE', 'DECORATIVE DISPLAY // AUDIO ANALYSIS NOT CONNECTED');
    analyzerFrame = requestAnimationFrame(draw);
  };
  analyzerProbeStarted = Date.now();
  draw();
}

function startAnalyzerMonitor() {
  analyzerProbeStarted = Date.now();
  if (!analyzerFrame) startVisualizer();
}

function stopAnalyzerMonitor() {
  if (analyzerMonitorFrame) cancelAnimationFrame(analyzerMonitorFrame);
  analyzerMonitorFrame = 0;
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
  setReceiverStatus('INTERCEPTING', 'ESTABLISHING CONNECTION TO TRANSMISSION…');
  setAnalyzerState('CONNECTING', 'WAITING FOR AUDIO DATA');
  initializeAudioAnalyzer();

  if (!String(station.stationuuid || '').startsWith('online-radios:')) {
    const clickUrl = `${API_SERVERS[0]}/json/url/${encodeURIComponent(station.stationuuid)}`;
    fetch(clickUrl).catch(() => {});
  }
  audio.pause();
  audio.src = station.url_resolved || station.stream_url;
  try {
    await audio.play();
    stopButton.disabled = false;
    if (audioContext?.state === 'suspended') await audioContext.resume();
    startAnalyzerMonitor();
  } catch (error) {
    // Some streams reject the play() promise while the media element subsequently
    // begins playback. Never report a failed intercept if audio is already playing.
    if (!audio.paused && !audio.error) {
      setReceiverStatus('SIGNAL ACQUIRED', 'RECEIVING TRANSMISSION');
      stopButton.disabled = false;
    } else {
      const denied = /403|401|forbidden|access denied/i.test(String(error?.message || ''));
      setReceiverStatus(denied ? 'INTERCEPT BLOCKED' : 'INTERCEPTION FAILED',
        denied ? 'ICE COUNTERMEASURES DETECTED // TERMINATING INTERCEPT.' : 'CONNECTION REFUSED // TRY ANOTHER TRANSMISSION.');
      setAnalyzerState('INTERCEPT ABORTED', denied ? 'REMOTE ACCESS DENIED' : 'NO AUDIO CARRIER');
      stopButton.disabled = true;
    }
  } finally {
    playButton.disabled = false;
  }
}

function stopStation() {
  audio.pause();
  stopAnalyzerMonitor();
  setAnalyzerState('ANALYZER STANDBY', 'AWAITING AUDIO INPUT');
  audio.removeAttribute('src');
  audio.load();
  const stopButton = document.querySelector('#stop-button');
  if (stopButton) stopButton.disabled = true;
  setReceiverStatus('TRANSMISSION TERMINATED', 'INTERCEPTION ENDED');
}

audio.addEventListener('playing', () => {
  setReceiverStatus('SIGNAL ACQUIRED', 'RECEIVING TRANSMISSION');
  setAnalyzerState('ANALYZER LOCKING', 'MEASURING INCOMING AUDIO');
  const stopButton = document.querySelector('#stop-button');
  if (stopButton) stopButton.disabled = false;
});
audio.addEventListener('waiting', () => { setReceiverStatus('BUFFERING', 'WAITING FOR AUDIO DATA'); setAnalyzerState('CARRIER INTERRUPTED', 'BUFFERING // HOLDING'); });
audio.addEventListener('stalled', () => { setReceiverStatus('BUFFERING', 'STREAM STALLED — WAITING'); setAnalyzerState('SIGNAL STALLED', 'WAITING FOR CARRIER'); });
audio.addEventListener('error', () => {
  // Ignore stale/late error events while a stream is still audibly playing.
  if (activeIndex >= 0 && audio.paused) {
    const code = audio.error?.code;
    const unsupported = code === 4;
    setReceiverStatus(unsupported ? 'DECODER FAILURE' : 'SIGNAL LOST',
      unsupported ? 'UNSUPPORTED STREAM FORMAT // INTERCEPT ABORTED.' : 'TRANSMISSION FAILED // CONNECTION LOST.');
    setAnalyzerState(unsupported ? 'DECODER FAILURE' : 'SIGNAL LOST', unsupported ? 'AUDIO FORMAT UNSUPPORTED' : 'CARRIER DISCONNECTED');
    const stopButton = document.querySelector('#stop-button');
    if (stopButton) stopButton.disabled = true;
  }
});
audio.addEventListener('pause', () => {
  const status = document.querySelector('#receiver-status');
  if (status && status.textContent === 'RECEIVING') setReceiverStatus('PAUSED', 'TRANSMISSION PAUSED');
});

navButtons.forEach((button) => button.addEventListener('click', () => showSection(button.dataset.section)));
showSection('MAP');
