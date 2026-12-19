# Three Core Engines Section

This document stores the **Three Core Engines** section content and HTML markup from `index.html`.

---

## Content Breakdown

### Section Header
- **Badge:** THREE CORE ENGINES
- **Title:** Three engines. Zero friction.

---

### Engine 01: Web Applications
- **Number:** `ENGINE 01`
- **Title:** Web Applications
- **Description:** Turn natural language into fully functional web applications. We scaffold the database, handle user authentication, and deploy the UI while you focus entirely on the business logic.
- **Tags:**
  - Database Schema
  - User Auth
  - Visual Logic Flow
- **Interactive Component:** Auth Route → PostgreSQL Schema → Stripe Hook

---

### Engine 02: Digital Landing Pages
- **Number:** `ENGINE 02`
- **Title:** Digital Landing Pages
- **Description:** Stop wrestling with drag-and-drop builders. Describe your product and target audience, and our AI generates the layout, color scheme, and conversion-optimized copy simultaneously.
- **Tags:**
  - 1-Click A/B Variants
  - AI Copywriting
  - High Conversion
- **Interactive Component:**
  - Variant A (Control): Hero: "Build Faster"
  - Variant B (AI Generated): Hero: "Build at the speed of thought." (+42% Conv)

---

### Engine 03: AI Automations
- **Number:** `ENGINE 03`
- **Title:** AI Automations
- **Description:** Connect your fragmented software stack. Describe your manual tasks in plain English, and we automatically build the visual workflows to route your data, parse your PDFs, and update your CRM.
- **Tags:**
  - Natural Language Workflows
  - PDF Data Extractor
  - Multi-App Sync
- **Interactive Component:**
  - Quote: *"When I get an invoice in Gmail, extract the total and save to Notion."*
  - Status Pipeline: Gmail → AI Parser → Notion DB

---

## Raw HTML Markup

```html
<!-- 3. Core Services (Light Section) -->
<section id="engines-section" class="engines-section light-section">
  <div class="container">

    <div class="light-header-group text-center">
      <div class="section-badge badge-light font-sans">THREE CORE ENGINES</div>
      <h2 class="light-section-title font-serif fluid-headline">
        Three engines.<br />
        <em class="highlight-italic">Zero friction.</em>
      </h2>
    </div>

    <div class="services-grid">

      <!-- Engine 1: Web Applications -->
      <div class="service-card" data-engine-id="webapp">
        <div class="service-icon-box">
          <svg class="anime-svg" width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="currentColor"
            stroke-width="1.8">
            <rect x="6" y="8" width="36" height="32" rx="4" class="draw-path" />
            <line x1="6" y1="18" x2="42" y2="18" class="draw-path" />
            <circle cx="12" cy="13" r="1.5" fill="currentColor" />
            <circle cx="17" cy="13" r="1.5" fill="currentColor" />
            <circle cx="22" cy="13" r="1.5" fill="currentColor" />
            <path d="M14 26L20 32L14 38" class="draw-path" />
            <line x1="24" y1="38" x2="34" y2="38" class="draw-path" />
          </svg>
        </div>

        <div class="service-content">
          <span class="engine-num font-mono">ENGINE 01</span>
          <h3 class="service-title font-serif">Web Applications</h3>
          <p class="service-description font-sans">
            Turn natural language into fully functional web applications. We scaffold the database, handle user
            authentication, and deploy the UI while you focus entirely on the business logic.
          </p>
          <div class="service-tags">
            <span>Database Schema</span>
            <span>User Auth</span>
            <span>Visual Logic Flow</span>
          </div>
        </div>

        <!-- Mini Interactive Visual Inside Card -->
        <div class="card-mini-interactive">
          <div class="mini-node-flow font-mono">
            <div class="flow-node active-node">Auth Route</div>
            <div class="flow-arrow">→</div>
            <div class="flow-node">PostgreSQL Schema</div>
            <div class="flow-arrow">→</div>
            <div class="flow-node success-node">Stripe Hook</div>
          </div>
        </div>
      </div>

      <!-- Engine 2: Digital Landing Pages -->
      <div class="service-card" data-engine-id="landing">
        <div class="service-icon-box">
          <svg class="anime-svg" width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="currentColor"
            stroke-width="1.8">
            <rect x="8" y="6" width="32" height="36" rx="3" class="draw-path" />
            <line x1="14" y1="14" x2="34" y2="14" class="draw-path" />
            <line x1="14" y1="20" x2="28" y2="20" class="draw-path" />
            <rect x="14" y="26" width="20" height="10" rx="2" class="draw-path" />
          </svg>
        </div>

        <div class="service-content">
          <span class="engine-num font-mono">ENGINE 02</span>
          <h3 class="service-title font-serif">Digital Landing Pages</h3>
          <p class="service-description font-sans">
            Stop wrestling with drag-and-drop builders. Describe your product and target audience, and our AI
            generates the layout, color scheme, and conversion-optimized copy simultaneously.
          </p>
          <div class="service-tags">
            <span>1-Click A/B Variants</span>
            <span>AI Copywriting</span>
            <span>High Conversion</span>
          </div>
        </div>

        <div class="card-mini-interactive">
          <div class="mini-ab-toggle">
            <span class="ab-label">Variant A (Control)</span>
            <div class="ab-preview-bar v-a">Hero: "Build Faster"</div>
            <span class="ab-label">Variant B (AI Generated)</span>
            <div class="ab-preview-bar v-b active-variant">Hero: "Build at the speed of thought." (+42% Conv)</div>
          </div>
        </div>
      </div>

      <!-- Engine 3: AI Automations -->
      <div class="service-card" data-engine-id="automation">
        <div class="service-icon-box">
          <svg class="anime-svg" width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="currentColor"
            stroke-width="1.8">
            <circle cx="12" cy="12" r="6" class="draw-path" />
            <circle cx="36" cy="12" r="6" class="draw-path" />
            <circle cx="24" cy="36" r="6" class="draw-path" />
            <path d="M17 14L31 14" class="draw-path" />
            <path d="M15 17L21 31" class="draw-path" />
            <path d="M33 17L27 31" class="draw-path" />
          </svg>
        </div>

        <div class="service-content">
          <span class="engine-num font-mono">ENGINE 03</span>
          <h3 class="service-title font-serif">AI Automations</h3>
          <p class="service-description font-sans">
            Connect your fragmented software stack. Describe your manual tasks in plain English, and we
            automatically build the visual workflows to route your data, parse your PDFs, and update your CRM.
          </p>
          <div class="service-tags">
            <span>Natural Language Workflows</span>
            <span>PDF Data Extractor</span>
            <span>Multi-App Sync</span>
          </div>
        </div>

        <div class="card-mini-interactive font-mono">
          <div class="mini-prompt-quote">
            "When I get an invoice in Gmail, extract the total and save to Notion."
          </div>
          <div class="mini-automation-status">
            <span class="status-pill green">Gmail</span> →
            <span class="status-pill green">AI Parser</span> →
            <span class="status-pill green">Notion DB</span>
          </div>
        </div>
      </div>

    </div>
  </div>
</section>
```
