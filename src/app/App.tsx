import { useState } from 'react'

type Section = 'MAP' | 'SCANNER' | 'RECEIVER' | 'ARCHIVE' | 'SYSTEM'

const sections: Section[] = ['MAP', 'SCANNER', 'RECEIVER', 'ARCHIVE', 'SYSTEM']

export default function App() {
  const [activeSection, setActiveSection] = useState<Section>('MAP')

  return (
    <main className="terminal">
      <header className="system-header">
        <div className="brand">
          <span className="brand-mark">S//L</span>
          <div>
            <h1>SIGNAL<span>//</span>LOST</h1>
            <p>GLOBAL RADIO INTERCEPTION SYSTEM</p>
          </div>
        </div>
        <div className="system-state">
          <span className="status-led" />
          <span>SYSTEM ONLINE</span>
        </div>
      </header>

      <nav className="primary-nav" aria-label="Primary navigation">
        {sections.map((section) => (
          <button
            className={activeSection === section ? 'nav-item active' : 'nav-item'}
            key={section}
            onClick={() => setActiveSection(section)}
            type="button"
          >
            {section}
          </button>
        ))}
      </nav>

      <section className="screen" aria-live="polite">
        <div className="screen-heading">
          <span>SYS://{activeSection}</span>
          <span className="screen-index">NODE 001 / INITIALIZING</span>
        </div>

        {activeSection === 'MAP' ? (
          <div className="map-placeholder">
            <div className="crosshair crosshair-one" />
            <div className="crosshair crosshair-two" />
            <div className="map-grid" />
            <div className="map-message">
              <span className="eyebrow">GLOBAL NETWORK</span>
              <h2>AWAITING SIGNAL DATA</h2>
              <p>TACTICAL MAP MODULE NOT YET CONNECTED</p>
              <span className="cursor">_</span>
            </div>
            <span className="map-coordinate coordinate-one">00°00&apos;N / 000°00&apos;E</span>
            <span className="map-coordinate coordinate-two">GEO SCAN: STANDBY</span>
          </div>
        ) : (
          <div className="module-placeholder">
            <span className="eyebrow">MODULE NOT INITIALIZED</span>
            <h2>{activeSection}</h2>
            <p>This subsystem is scheduled for a future development milestone.</p>
          </div>
        )}
      </section>

      <footer className="system-footer">
        <span>SIGNAL//LOST <span className="muted">BUILD 0001</span></span>
        <span>NO RF HARDWARE // INTERNET STREAMS ONLY</span>
      </footer>
    </main>
  )
}
