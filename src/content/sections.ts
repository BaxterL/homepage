export interface WorkItem {
  id: string;
  year: string;
  title: string;
  category: string;
  summary: string;
  stack: string;
}

export interface LabItem {
  code: string;
  title: string;
  metric: string;
  spec: string;
}

export interface NoteItem {
  date: string;
  index: string;
  title: string;
  readTime: string;
}

const WORKS: WorkItem[] = [
  {
    id: 'W-01',
    year: '2026',
    title: 'Z-CORRIDOR / Constructive Motion Engine',
    category: 'GENERATIVE GRAPHICS',
    summary: 'True 3D Z-axis perspective engine in pure Canvas2D & TypeScript for deterministic 60fps graphic cinema.',
    stack: 'TS · CANVAS2D · WEB AUDIO',
  },
  {
    id: 'W-02',
    year: '2026',
    title: 'SWISS MATRIX / Modular Design System',
    category: 'DESIGN INFRASTRUCTURE',
    summary: 'Bipolar high-contrast UI architecture built on strict 1px typographic grids and physical spring detents.',
    stack: 'DESIGN TOKENS · CSS · MOTION',
  },
  {
    id: 'W-03',
    year: '2025',
    title: 'MONOLITH / Interactive Sound & Light Surface',
    category: 'CREATIVE TECHNOLOGY',
    summary: 'Real-time procedural Web Audio micro-synthesis synchronized with precision vector aperture geometry.',
    stack: 'GLSL · AUDIO WORKLET · VITE',
  },
  {
    id: 'W-04',
    year: '2025',
    title: 'RASTER / Kinetic Editorial Publishing',
    category: 'WEB EXPERIENCE',
    summary: 'Ultra-lightweight editorial reader pairing variable optical typography with zero-asset generative visuals.',
    stack: 'TYPESCRIPT · TYPOGRAPHY · SVG',
  },
];

const LABS: LabItem[] = [
  {
    code: 'L-01',
    title: 'Dashed Z-Space Warp',
    metric: '16 GATES // 60FPS',
    spec: 'Dynamic setLineDash perspective stretching & 1-point vanishing rails.',
  },
  {
    code: 'L-02',
    title: 'Vernier Polarity Clock',
    metric: '360° // 15HZ GRAIN',
    spec: 'Counter-rotating mechanical aperture rings with elastic arc-length breathing.',
  },
  {
    code: 'L-03',
    title: 'Ikeda Micro-Pulse Synth',
    metric: '48KHZ // ZERO ASSET',
    spec: 'Procedural sine detent clicks and harmonic pings synthesized on demand.',
  },
];

const NOTES: NoteItem[] = [
  {
    date: '2026.11',
    index: 'N-08',
    title: '克制与高反差：如何用 1px 虚线构建真实三维纵深',
    readTime: '04 MIN',
  },
  {
    date: '2026.09',
    index: 'N-07',
    title: 'Motion Without Ease-In-Out — 机械卡位与强电瞬闪物理',
    readTime: '06 MIN',
  },
  {
    date: '2026.06',
    index: 'N-06',
    title: 'Bipolar Interfaces: Designing Instant VOID / PAPER Inversion',
    readTime: '05 MIN',
  },
];

/**
 * Renders the below-the-fold Swiss editorial grid sections (01 WORKS -> 04 ABOUT).
 * Strict 1px structural rules, crisp typography, zero blurry glass cards.
 */
export function renderEditorialSections(
  container: HTMLElement,
  onInteractiveHover: () => void
): void {
  container.innerHTML = `
    <div class="editorial-divider">
      <span>Z-AXIS HANDOVER // EDITORIAL ARCHIVE</span>
      <span>tenflake.cn</span>
    </div>

    <!-- 01 WORKS -->
    <section id="works" class="ed-section">
      <div class="ed-head">
        <div class="ed-num">01</div>
        <div class="ed-title-wrap">
          <h2 class="ed-title">WORKS</h2>
          <p class="ed-sub">Selected visual systems, kinetic engines, and interactive web instruments.</p>
        </div>
        <div class="ed-count">04 ENTRIES</div>
      </div>

      <div class="works-table">
        ${WORKS.map(
          (w) => `
          <article class="work-row" tabindex="0">
            <div class="work-id">${w.id}</div>
            <div class="work-main">
              <div class="work-cat">${w.category} &nbsp;//&nbsp; ${w.year}</div>
              <h3 class="work-name">${w.title}</h3>
              <p class="work-summary">${w.summary}</p>
            </div>
            <div class="work-meta">
              <span class="work-stack">${w.stack}</span>
              <span class="work-arrow" aria-hidden="true">↗</span>
            </div>
          </article>
        `
        ).join('')}
      </div>
    </section>

    <!-- 02 LAB -->
    <section id="lab" class="ed-section">
      <div class="ed-head">
        <div class="ed-num">02</div>
        <div class="ed-title-wrap">
          <h2 class="ed-title">LAB</h2>
          <p class="ed-sub">Pure-code motion studies, 3D projection sketches, and procedural sound experiments.</p>
        </div>
        <div class="ed-count">03 STUDIES</div>
      </div>

      <div class="lab-grid">
        ${LABS.map(
          (l) => `
          <article class="lab-cell" tabindex="0">
            <div class="lab-top">
              <span class="lab-code">${l.code}</span>
              <span class="lab-metric">${l.metric}</span>
            </div>
            <h3 class="lab-title">${l.title}</h3>
            <p class="lab-spec">${l.spec}</p>
            <div class="lab-foot">
              <span class="klein-star" aria-hidden="true">✦</span>
              <span>LIVE IN STAGE</span>
            </div>
          </article>
        `
        ).join('')}
      </div>
    </section>

    <!-- 03 NOTES -->
    <section id="notes" class="ed-section">
      <div class="ed-head">
        <div class="ed-num">03</div>
        <div class="ed-title-wrap">
          <h2 class="ed-title">NOTES</h2>
          <p class="ed-sub">Field notes on Swiss grids, optical motion physics, and creative engineering.</p>
        </div>
        <div class="ed-count">03 LOGS</div>
      </div>

      <div class="notes-list">
        ${NOTES.map(
          (n) => `
          <article class="note-row" tabindex="0">
            <span class="note-index">${n.index}</span>
            <span class="note-date">${n.date}</span>
            <h3 class="note-title">${n.title}</h3>
            <span class="note-read">${n.readTime}</span>
            <span class="note-arrow" aria-hidden="true">↗</span>
          </article>
        `
        ).join('')}
      </div>
    </section>

    <!-- 04 ABOUT -->
    <section id="about" class="ed-section ed-about">
      <div class="ed-head">
        <div class="ed-num">04</div>
        <div class="ed-title-wrap">
          <h2 class="ed-title">ABOUT</h2>
          <p class="ed-sub">Independent practice at the intersection of graphic systems and code.</p>
        </div>
        <div class="ed-count">TENFLAKE.CN</div>
      </div>

      <div class="about-grid">
        <div class="about-statement">
          <p>
            <strong>TENFLAKE</strong> explores restrained, high-contrast digital craft — where
            mathematical projection, Swiss typographic precision, and real-time browser code
            converge into tactile visual instruments.
          </p>
          <p class="about-cn">
            专注于克制、高反差的数字工艺与视觉系统设计，以纯代码探索平面构成、三维透视动效与交互体验的边界。
          </p>
        </div>

        <div class="about-specs">
          <div class="spec-row">
            <span class="spec-k">DOMAIN</span>
            <span class="spec-v">tenflake.cn</span>
          </div>
          <div class="spec-row">
            <span class="spec-k">DISCIPLINE</span>
            <span class="spec-v">Digital Craft · Code &amp; Visual Systems</span>
          </div>
          <div class="spec-row">
            <span class="spec-k">ENGINE</span>
            <span class="spec-v">Pure Code · Zero Image/Video Assets · 60fps</span>
          </div>
          <div class="spec-row">
            <span class="spec-k">CONTACT</span>
            <a class="spec-link" href="mailto:hello@tenflake.cn">hello@tenflake.cn ↗</a>
          </div>
        </div>
      </div>

      <footer class="ed-footer">
        <span><span class="klein-star">✦</span> TENFLAKE.CN // CONSTRUCTIVE SPACE</span>
        <a href="#top" class="back-top-link" id="btn-back-top">RETURN TO Z = 0.00 ↑</a>
      </footer>
    </section>
  `;

  // Bind micro hover ticks on interactive cards/rows
  container.querySelectorAll('.work-row, .lab-cell, .note-row, .spec-link, .back-top-link').forEach((el) => {
    el.addEventListener('mouseenter', onInteractiveHover);
  });
}
