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
const MAP_SCAN_DEBOUNCE_MS = 1800;
const MAP_SCAN_MIN_INTERVAL_MS = 12000;
const MAP_SCAN_CACHE_TTL_MS = 600000;
const mapScanCache = new Map();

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
      <div class="coordinate-console">
        <div class="coordinate-readout">
          <span class="readout-label">TARGET COORDINATES // WGS84</span>
          <strong id="target-coordinates">NO TARGET SELECTED</strong>
          <small id="target-location-hint">SELECT A POINT ON THE MAP</small>
        </div>
        <div class="coordinate-actions">
          <button class="terminal-button" id="clear-coordinate" type="button" disabled>CLEAR</button>
          <button class="terminal-button primary" id="confirm-coordinate" type="button" disabled>CONFIRM LOCATION</button>
        </div>
      </div>
      <div class="map-data-row">
        <div class="map-data-cell"><span>STATIONS MAPPED</span><strong id="mapped-station-count">—</strong><small>GEO-LOCATED TARGETS</small></div>
        <div class="map-data-cell"><span>ACTIVE SIGNALS</span><strong id="active-signal-count">—</strong><small>DIRECTORY SNAPSHOT</small></div>
        <div class="map-data-cell"><span>MAP STATUS</span><strong id="map-status-value">ONLINE</strong><small>OPEN STREET MAP DATA</small></div>
      </div>
      <div class="map-legend"><span><i class="legend-ring"></i> SELECTED COORDINATE</span><span class="legend-note">MAP DATA © OPENSTREETMAP CONTRIBUTORS</span></div>
    </div>`;
  const mapElement = document.querySelector('#signal-map');
  const status = document.querySelector('#map-link-status');
  const targetReadout = document.querySelector('#target-coordinates');
  const targetHint = document.querySelector('#target-location-hint');
  const confirmButton = document.querySelector('#confirm-coordinate');
  const clearButton = document.querySelector('#clear-coordinate');
  const hint = document.querySelector('#map-selection-hint');
  let selectedCoordinate = null;
  let selectedMarker = null;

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

  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
  const formatCoordinate = (value, positive, negative) =>
    `${Math.abs(value).toFixed(5)}° ${value >= 0 ? positive : negative}`;

  const clearSelection = () => {
    selectedCoordinate = null;
    if (selectedMarker) selectedMarker.remove();
    selectedMarker = null;
    targetReadout.textContent = 'NO TARGET SELECTED';
    targetHint.textContent = 'SELECT A POINT ON THE MAP';
    confirmButton.disabled = true;
    clearButton.disabled = true;
  };

  const setSelection = (lngLat) => {
    selectedCoordinate = { latitude: lngLat.lat, longitude: lngLat.lng };
    if (selectedMarker) selectedMarker.remove();
    const markerElement = document.createElement('div');
    markerElement.className = 'coordinate-marker';
    selectedMarker = new maplibregl.Marker({ element: markerElement, anchor: 'center' })
      .setLngLat([lngLat.lng, lngLat.lat]).addTo(map);
    targetReadout.textContent = `${formatCoordinate(lngLat.lat, 'N', 'S')} // ${formatCoordinate(lngLat.lng, 'E', 'W')}`;
    targetHint.textContent = 'COORDINATE LOCKED // TAP MAP TO REPOSITION';
    confirmButton.disabled = false;
    clearButton.disabled = false;
    hint.textContent = 'COORDINATE LOCKED // TAP ANYWHERE TO REPOSITION';
  };

  map.on('load', () => {
    status.innerHTML = '<i></i> CARTOGRAPHIC LINK ACTIVE';
    map.resize();
    loadMapStations(map, status);
  });
  map.on('zoom', () => {
    document.querySelector('#map-zoom-readout').textContent = `ZOOM ${map.getZoom().toFixed(1)}X`;
  });
  map.on('moveend', () => scheduleMapStationScan(map, status));
  map.on('click', event => {
    if (map.getZoom() < 4.5) {
      map.flyTo({ center: event.lngLat, zoom: 5.2, duration: 1100, essential: true });
      hint.textContent = 'REGION ACQUIRED // REFINING POSITION…';
      return;
    }
    setSelection(event.lngLat);
  });

  document.querySelector('#map-zoom-in').addEventListener('click', () =>
    map.zoomTo(Math.min(16, map.getZoom() + 1), { duration: 450 }));
  document.querySelector('#map-zoom-out').addEventListener('click', () =>
    map.zoomTo(Math.max(1, map.getZoom() - 1), { duration: 450 }));
  document.querySelector('#map-zoom-reset').addEventListener('click', () => {
    clearSelection();
    map.flyTo({ center: [15, 18], zoom: 1.45, duration: 800 });
    hint.textContent = 'TAP A REGION TO APPROACH // TAP AGAIN TO FIX COORDINATES';
  });
  clearButton.addEventListener('click', clearSelection);
  confirmButton.addEventListener('click', () => {
    if (!selectedCoordinate) return;
    const { latitude, longitude } = selectedCoordinate;
    targetHint.textContent = 'LOCATION CONFIRMED // READY FOR STATION SEARCH';
    hint.textContent = 'TARGET COORDINATES CONFIRMED';
    confirmButton.textContent = 'LOCATION CONFIRMED';
    confirmButton.disabled = true;
    screenName.textContent = 'SYS://MAP/TARGET';
    console.info('SIGNAL//LOST selected coordinates', { latitude, longitude });
  });
  map.on('error', event => {
    if (event?.error) {
      status.innerHTML = '<i></i> TILE SOURCE DEGRADED';
      targetHint.textContent = 'SOME MAP TILES COULD NOT BE LOADED.';
    }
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

let mapStationMarkers = [];
let mapScanTimer = null;
let lastMapScanAt = 0;
let mapScanSequence = 0;

async function loadMapStations(map, statusNode) {
  await scanMapViewport(map, statusNode, true);
}

function scheduleMapStationScan(map, statusNode) {
  clearTimeout(mapScanTimer);
  mapScanTimer = setTimeout(() => {
    const delay = Math.max(0, MAP_SCAN_MIN_INTERVAL_MS - (Date.now() - lastMapScanAt));
    mapScanTimer = setTimeout(() => scanMapViewport(map, statusNode), delay);
  }, MAP_SCAN_DEBOUNCE_MS);
}

function getMapSearchRegion(bounds) {
  const center = bounds.getCenter();
  const rad = n => n * Math.PI / 180;
  const distance = (lng, lat) => {
    const dLat = rad(lat - center.lat), dLng = rad(lng - center.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(center.lat)) * Math.cos(rad(lat)) * Math.sin(dLng / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  };
  const radius = Math.min(20000, Math.max(100, Math.ceil(Math.max(distance(bounds.getWest(), bounds.getSouth()), distance(bounds.getWest(), bounds.getNorth()), distance(bounds.getEast(), bounds.getSouth()), distance(bounds.getEast(), bounds.getNorth())) / 100) * 100));
  return { lat: center.lat, lng: center.lng, radius };
}

async function scanMapViewport(map, statusNode, initial = false) {
  const countNode = document.querySelector('#mapped-station-count');
  const activeNode = document.querySelector('#active-signal-count');
  const bounds = map.getBounds(), region = getMapSearchRegion(bounds);
  const worldView = map.getZoom() < 3;
  const key = worldView ? 'global-sample' : [region.lat.toFixed(1), region.lng.toFixed(1), Math.round(region.radius / 100)].join(':');
  const cached = mapScanCache.get(key);
  if (cached && Date.now() - cached.time < MAP_SCAN_CACHE_TTL_MS) {
    renderMapStationMarkers(map, cached.stations);
    if (countNode) countNode.textContent = String(cached.stations.length);
    if (activeNode) activeNode.textContent = String(cached.stations.length);
    if (statusNode) statusNode.innerHTML = '<i></i> REGION CACHE // READY';
    return;
  }
  if (!initial && Date.now() - lastMapScanAt < MAP_SCAN_MIN_INTERVAL_MS) return;
  lastMapScanAt = Date.now();
  const requestId = ++mapScanSequence;
  if (statusNode) statusNode.innerHTML = '<i></i> SCANNING REGION…';
  if (countNode) countNode.textContent = '…';
  const query = new URLSearchParams({ hidebroken: 'true', is_https: 'true', has_geo_info: 'true', order: 'clickcount', reverse: 'true', limit: worldView ? '300' : '500' });
  if (!worldView) { query.set('geo_lat', region.lat.toFixed(5)); query.set('geo_long', region.lng.toFixed(5)); query.set('geo_distance', String(region.radius)); query.set('geo_distance_radius', 'km'); }
  try {
    // Do not fail over after a rate limit: one host and one request per scan.
    const response = await fetch(`${API_SERVERS[0]}/json/stations/search?${query}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(16000) });
    if (response.status === 429) { if (statusNode) statusNode.innerHTML = '<i></i> DIRECTORY RATE LIMIT // PAUSED'; return; }
    if (!response.ok) throw new Error(`Directory returned HTTP ${response.status}`);
    const stations = await response.json();
    if (requestId !== mapScanSequence || !document.querySelector('#signal-map')) return;
    const west = bounds.getWest(), east = bounds.getEast(), south = bounds.getSouth(), north = bounds.getNorth();
    const located = stations.filter(s => { const lat = Number(s.geo_lat), lng = Number(s.geo_long); return s.stationuuid && s.url_resolved?.startsWith('https://') && Number.isFinite(lat) && Number.isFinite(lng) && (worldView || (lat >= south && lat <= north && lng >= west && lng <= east)); });
    mapScanCache.set(key, { time: Date.now(), stations: located });
    if (mapScanCache.size > 24) mapScanCache.delete(mapScanCache.keys().next().value);
    renderMapStationMarkers(map, located);
    if (countNode) countNode.textContent = String(located.length);
    if (activeNode) activeNode.textContent = String(located.length);
    if (statusNode) statusNode.innerHTML = `<i></i> ${worldView ? 'GLOBAL SAMPLE' : 'REGION SCAN COMPLETE'}`;
  } catch (error) { if (statusNode) statusNode.innerHTML = '<i></i> DIRECTORY UNAVAILABLE'; }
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
  setReceiverStatus('INTERCEPTING', 'ESTABLISHING CONNECTION TO TRANSMISSION…');

  const clickUrl = `${API_SERVERS[0]}/json/url/${encodeURIComponent(station.stationuuid)}`;
  fetch(clickUrl).catch(() => {});
  audio.pause();
  audio.src = station.url_resolved;
  try {
    await audio.play();
    stopButton.disabled = false;
  } catch (error) {
    setReceiverStatus('INTERCEPTION FAILED', 'THIS STREAM COULD NOT BE OPENED. TRY ANOTHER TARGET.');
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
  setReceiverStatus('TRANSMISSION TERMINATED', 'INTERCEPTION ENDED');
}

audio.addEventListener('playing', () => {
  setReceiverStatus('SIGNAL ACQUIRED', 'RECEIVING TRANSMISSION');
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
showSection('MAP');
