const navButtons = document.querySelectorAll('.nav-item');
const screenName = document.querySelector('#screen-name');
const screenContent = document.querySelector('#screen-content');

const moduleCopy = {
  SCANNER: 'SEARCH AND INTERCEPT AVAILABLE TRANSMISSIONS',
  RECEIVER: 'NO ACTIVE TRANSMISSION',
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
  screenContent.innerHTML = `
    <div class="module-placeholder">
      <span class="eyebrow">MODULE NOT INITIALIZED</span>
      <h2>${section}</h2>
      <p>${moduleCopy[section]}</p>
    </div>`;
}

navButtons.forEach((button) => button.addEventListener('click', () => showSection(button.dataset.section)));
navButtons[0]?.setAttribute('aria-pressed', 'true');
