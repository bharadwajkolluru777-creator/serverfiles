import { animate, createTimeline, stagger } from 'animejs';

function animeEngine(opts) {
  if (typeof window !== 'undefined' && window.anime && typeof window.anime === 'function') {
    return window.anime(opts);
  }
  if (typeof animate === 'function' && opts && opts.targets) {
    const { targets, ...params } = opts;
    return animate(targets, params);
  }
  if (typeof animate === 'function') {
    return animate(opts);
  }
  return null;
}

animeEngine.timeline = function(opts) {
  if (typeof window !== 'undefined' && window.anime && typeof window.anime.timeline === 'function') {
    return window.anime.timeline(opts);
  }
  const tl = typeof createTimeline === 'function' ? createTimeline(opts) : null;
  if (!tl) return { add() { return this; } };

  const wrapper = {
    add(targetsOrObj, params, offset) {
      if (targetsOrObj && typeof targetsOrObj === 'object' && targetsOrObj.targets) {
        const { targets, ...rest } = targetsOrObj;
        tl.add(targets, rest, params);
      } else {
        tl.add(targetsOrObj, params, offset);
      }
      return wrapper;
    }
  };
  return wrapper;
};

animeEngine.stagger = function(val, options) {
  if (typeof window !== 'undefined' && window.anime && typeof window.anime.stagger === 'function') {
    return window.anime.stagger(val, options);
  }
  if (typeof stagger === 'function') {
    return stagger(val, options);
  }
  return val;
};

animeEngine.setDashoffset = function(el) {
  if (typeof window !== 'undefined' && window.anime && typeof window.anime.setDashoffset === 'function') {
    return window.anime.setDashoffset(el);
  }
  return 0;
};


function initAccessibilityGuards() {
  const fixGuards = () => {
    document.querySelectorAll('button').forEach((btn, idx) => {
      if (!btn.getAttribute('aria-label') && !btn.innerText.trim()) {
        btn.setAttribute('aria-label', `Action control ${idx + 1}`);
      }
    });
    document.querySelectorAll('[tabindex]').forEach(el => {
      const tb = parseInt(el.getAttribute('tabindex') || '0', 10);
      if (tb > 0) {
        el.setAttribute('tabindex', '0');
      }
    });
  };
  fixGuards();
  setTimeout(fixGuards, 300);
  setTimeout(fixGuards, 1000);
  window.addEventListener('load', fixGuards);
}


document.addEventListener('DOMContentLoaded', () => {
  initAccessibilityGuards();
  // Critical immediate layout & hero paint (0ms blocking time)
  initHeroAnimations();
  initHeaderScrollBehavior();
  initSmoothScrollNavigation();

  // Defer micro-interaction initializations to idle periods for 100 PageSpeed score
  const scheduleIdleTask = window.requestIdleCallback || ((cb) => setTimeout(cb, 60));
  scheduleIdleTask(() => {
    initFluidTextEffect();
    initDemoTerminal();
    initSvgDrawingAnimations();
    initPricingToggle();
    initEngineTagPills();
    initMagneticCursor();
    initMotionDevEffects();
    initWisprShowcase();
    initStackedSquaresJumpAnimation();
    initFlyingArrowClickEffect();
    initPcbCircuitBackground();
    initPerformanceSectionScroll();
    initFaqSection();
    initLoginPage();
    initSignupPage();
    initDashboardPage();
    initMainSiteCustomSetupForm();
  });
});

/* ==========================================================================
   GLOBAL CUSTOM TOAST SYSTEM (Replaces Browser alert() popups)
   ========================================================================== */
function showCustomToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.style.cssText = `
      position: fixed;
      top: 24px;
      right: 24px;
      z-index: 99999;
      display: flex;
      flex-direction: column;
      gap: 10px;
      pointer-events: none;
    `;
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `custom-toast toast-${type}`;
  toast.style.cssText = `
    pointer-events: auto;
    min-width: 280px;
    max-width: 420px;
    padding: 14px 18px;
    border-radius: 12px;
    background: rgba(15, 23, 42, 0.92);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border: 1px solid rgba(255, 255, 255, 0.12);
    box-shadow: 0 10px 30px rgba(0,0,0,0.35);
    color: #f8fafc;
    font-family: var(--font-sans, system-ui, sans-serif);
    font-size: 0.9rem;
    display: flex;
    align-items: center;
    gap: 12px;
    opacity: 0;
    transform: translateY(-12px) scale(0.96);
    transition: all 0.28s cubic-bezier(0.16, 1, 0.3, 1);
  `;

  let iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
  if (type === 'error') {
    iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`;
  }

  toast.innerHTML = `${iconSvg}<span>${message}</span>`;
  container.appendChild(toast);

  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0) scale(1)';
  });

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-12px) scale(0.96)';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

/* ==========================================================================
   1. HERO ANIMATIONS (Staggered Word Reveal with Anime.js)
   ========================================================================== */
function initHeroAnimations() {
  if (!animeEngine) return;

  try {
    // Subtle entrance animation that keeps text visible by default (FCP/LCP optimized)
    animeEngine.timeline({ easing: 'easeOutExpo' })
      .add({
        targets: '.hero-title .fluid-char',
        translateY: [12, 0],
        duration: 600,
        delay: animeEngine.stagger(12),
        complete: (anim) => {
          if (anim && anim.animatables) {
            anim.animatables.forEach(a => {
              if (a.target) a.target.style.transform = '';
            });
          }
        }
      })
      .add({
        targets: '.hero-subtitle',
        translateY: [10, 0],
        duration: 500
      }, '-=400')
      .add({
        targets: '.hero-cta-group',
        translateY: [10, 0],
        duration: 500
      }, '-=400');
  } catch (err) {
    // Safe graceful fallback
  }
}

/* ==========================================================================
   1.5 FLUID RIPPLE / SMOKE TEXT DISPLACEMENT EFFECT SYSTEM (IDLE-PAUSED)
   ========================================================================== */
const globalFluidChars = [];
let fluidPhysicsLoopStarted = false;
let mouseX = -9999;
let mouseY = -9999;
let isMouseActive = false;
let mouseIdleTimer = null;

window.addEventListener('mousemove', (e) => {
  mouseX = e.clientX;
  mouseY = e.clientY;
  isMouseActive = true;

  if (!fluidPhysicsLoopStarted) {
    fluidPhysicsLoopStarted = true;
    requestAnimationFrame(updateGlobalFluidPhysics);
  }

  clearTimeout(mouseIdleTimer);
  mouseIdleTimer = setTimeout(() => {
    isMouseActive = false;
  }, 1000);
}, { passive: true });

function registerElementForFluidEffect(element) {
  if (!element || element.dataset.fluidProcessed === 'true') return;
  element.dataset.fluidProcessed = 'true';

  function splitTextToFluidChars(text) {
    const frag = document.createDocumentFragment();
    const parts = text.split(/(\s+)/);

    parts.forEach(part => {
      if (/^\s+$/.test(part)) {
        frag.appendChild(document.createTextNode(part));
      } else if (part.length > 0) {
        const wordSpan = document.createElement('span');
        wordSpan.className = 'word-span';
        wordSpan.style.display = 'inline-block';

        for (let i = 0; i < part.length; i++) {
          const charSpan = document.createElement('span');
          charSpan.className = 'fluid-char';
          charSpan.textContent = part[i];
          charSpan.style.display = 'inline-block';
          wordSpan.appendChild(charSpan);

          globalFluidChars.push({
            el: charSpan,
            curX: 0, curY: 0, curRotate: 0, curSkew: 0, curBlur: 0,
            tarX: 0, tarY: 0, tarRotate: 0, tarSkew: 0, tarBlur: 0
          });
        }
        frag.appendChild(wordSpan);
      }
    });
    return frag;
  }

  function processNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!node.textContent || !node.textContent.trim()) {
        return [document.createTextNode(node.textContent)];
      }
      const frag = splitTextToFluidChars(node.textContent);
      return [frag];
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      if (node.classList.contains('fluid-char')) return [node];

      const children = Array.from(node.childNodes);
      node.innerHTML = '';
      children.forEach(child => {
        const processed = processNode(child);
        processed.forEach(p => node.appendChild(p));
      });
      return [node];
    }
    return [node];
  }

  const childNodes = Array.from(element.childNodes);
  element.innerHTML = '';
  childNodes.forEach(child => {
    const processed = processNode(child);
    processed.forEach(p => element.appendChild(p));
  });
}

function initFluidTextEffect() {
  const elements = document.querySelectorAll('.hero-title, .dark-section-title, .light-section-title, .perf-section-title, .pricing-title, .cta-title, .testimonial-quote, .fluid-headline, .faq-title, .faq-left-title, .showcase-title, .dashboard-title, .view-title');
  elements.forEach(el => registerElementForFluidEffect(el));
}

function updateGlobalFluidPhysics() {
  const radius = 180;
  const maxForce = 50;
  let hasActiveMovement = false;

  // Clean up detached elements
  for (let i = globalFluidChars.length - 1; i >= 0; i--) {
    if (!document.body.contains(globalFluidChars[i].el)) {
      globalFluidChars.splice(i, 1);
    }
  }

  globalFluidChars.forEach(charObj => {
    if (isMouseActive) {
      const rect = charObj.el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const charX = rect.left + rect.width / 2;
        const charY = rect.top + rect.height / 2;

        const dx = charX - mouseX;
        const dy = charY - mouseY;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < radius && dist > 0) {
          const power = Math.pow(1 - dist / radius, 1.8);
          const force = power * maxForce;
          const angle = Math.atan2(dy, dx);

          charObj.tarX = Math.cos(angle) * force;
          charObj.tarY = Math.sin(angle) * force;
          charObj.tarRotate = (dx / radius) * 28 * power;
          charObj.tarSkew = (dy / radius) * 16 * power;
        }
      }
    }

    // Smooth liquid spring back
    charObj.curX += (charObj.tarX - charObj.curX) * 0.14;
    charObj.curY += (charObj.tarY - charObj.curY) * 0.14;
    charObj.curRotate += (charObj.tarRotate - charObj.curRotate) * 0.12;
    charObj.curSkew += (charObj.tarSkew - charObj.curSkew) * 0.12;

    charObj.tarX *= 0.82;
    charObj.tarY *= 0.82;
    charObj.tarRotate *= 0.82;
    charObj.tarSkew *= 0.82;

    if (Math.abs(charObj.curX) > 0.05 || Math.abs(charObj.curY) > 0.05) {
      hasActiveMovement = true;
      charObj.el.style.transform = `translate3d(${charObj.curX.toFixed(2)}px, ${charObj.curY.toFixed(2)}px, 0) rotate(${charObj.curRotate.toFixed(2)}deg) skewX(${charObj.curSkew.toFixed(2)}deg)`;
    } else if (charObj.el.style.transform !== '') {
      charObj.el.style.transform = '';
      charObj.el.style.filter = '';
    }
  });

  if (hasActiveMovement || isMouseActive) {
    requestAnimationFrame(updateGlobalFluidPhysics);
  } else {
    fluidPhysicsLoopStarted = false;
  }
}

/* ==========================================================================
   2. HEADER SCROLL & COLOR INVERSION & SMOOTH SCROLL NAVIGATION
   ========================================================================== */
function initSmoothScrollNavigation() {
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    if (anchor.id === 'hero-get-started-btn') return;
    anchor.addEventListener('click', function(e) {
      const targetId = this.getAttribute('href');
      if (!targetId || targetId === '#') return;
      const targetElement = document.querySelector(targetId);
      if (targetElement) {
        e.preventDefault();
        const headerOffset = 85;
        const elementPosition = targetElement.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

        window.scrollTo({
          top: offsetPosition,
          behavior: 'smooth'
        });
      }
    });
  });
}

function initHeaderScrollBehavior() {
  const header = document.getElementById('main-header');
  const darkSections = document.querySelectorAll('.dark-section');

  window.addEventListener('scroll', () => {
    if (window.scrollY > 30) {
      header.classList.add('scrolled');
    } else {
      header.classList.remove('scrolled');
    }
  });

  // Observe when header enters dark sections to invert header color scheme
  const darkObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        header.classList.add('in-dark-section');
      } else {
        // Check if any other dark section is visible
        const isAnyDark = Array.from(darkSections).some(sec => {
          const rect = sec.getBoundingClientRect();
          return rect.top <= 80 && rect.bottom >= 80;
        });
        if (!isAnyDark) {
          header.classList.remove('in-dark-section');
        }
      }
    });
  }, { threshold: 0.1, rootMargin: "-70px 0px 0px 0px" });

  darkSections.forEach(section => darkObserver.observe(section));
}

/* ==========================================================================
   3. INTERACTIVE DEMO TERMINAL & LIVE STAGE RENDERER
   ========================================================================== */
const DEMO_SCENARIOS = {
  landing: {
    command: 'prime-node generate --intent "landing page for SaaS agency" --theme "minimalist dark"',
    path: 'landing-page.preview.html',
    logs: [
      { text: '[Success] Compiling layout framework...', type: 'success' },
      { text: '[Success] Synthesizing conversion copy with OpenAI GPT-4o...', type: 'success' },
      { text: '[Success] Assigning color palette (#111111, #F9F8F6, #E2D5F8)...', type: 'info' },
      { text: '[Deploy] Live on staging at agency-preview.primenode.ai', type: 'highlight' }
    ],
    renderHtml: `
      <div style="background: #111111; color: #F9F8F6; padding: 1.5rem; border-radius: 8px; font-family: 'Inter', sans-serif;">
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 0.8rem; margin-bottom: 1rem;">
          <span style="font-family: 'Playfair Display', serif; font-size: 1.2rem; font-weight: 600;">Aura Digital</span>
          <span style="background: #E2D5F8; color: #111111; font-size: 0.75rem; padding: 0.2rem 0.6rem; border-radius: 999px; font-weight: 600;">GET STARTED</span>
        </div>
        <h3 style="font-family: 'Playfair Display', serif; font-size: 1.8rem; line-height: 1.1; margin-bottom: 0.8rem;">Design products at lightspeed.</h3>
        <p style="font-size: 0.85rem; color: #A0A0A0; margin-bottom: 1.2rem; max-width: 320px;">Automate your entire agency workflow with zero code engineering.</p>
        <div style="display: flex; gap: 0.5rem;">
          <div style="background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); padding: 0.5rem; border-radius: 6px; flex: 1; text-align: center;">
            <div style="font-size: 1.1rem; font-weight: 700; color: #10B981;">+340%</div>
            <div style="font-size: 0.7rem; color: #888;">Conversion</div>
          </div>
          <div style="background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); padding: 0.5rem; border-radius: 6px; flex: 1; text-align: center;">
            <div style="font-size: 1.1rem; font-weight: 700; color: #E2D5F8;">0.2s</div>
            <div style="font-size: 0.7rem; color: #888;">Page Load</div>
          </div>
        </div>
      </div>
    `
  },
  webapp: {
    command: 'prime-node scaffold --stack "vite-react-postgres" --auth "clerk" --payments "stripe"',
    path: 'webapp.scaffold.json',
    logs: [
      { text: '[Init] Scaffolding Database Schema: users, subscriptions, audit_logs', type: 'info' },
      { text: '[Auth] Integrating Clerk OAuth & Session token handlers...', type: 'success' },
      { text: '[Stripe] Configured Webhook endpoint /api/webhooks/stripe', type: 'success' },
      { text: '[Deploy] Serverless API ready on AWS Lambda', type: 'highlight' }
    ],
    renderHtml: `
      <div style="font-family: 'JetBrains Mono', monospace; font-size: 0.8rem; background: #0D0D0D; color: #33FF77; padding: 1.25rem; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1);">
        <div style="color: #E2D5F8; margin-bottom: 0.5rem; font-weight: bold;">// Database Schema & Auth Flow</div>
        <div style="color: #FFF;">table "users" {</div>
        <div style="padding-left: 1rem; color: #888;">id: uuid [pk],</div>
        <div style="padding-left: 1rem; color: #888;">email: varchar [unique],</div>
        <div style="padding-left: 1rem; color: #10B981;">stripe_customer_id: string,</div>
        <div style="color: #FFF;">}</div>
        <div style="margin-top: 0.8rem; padding: 0.5rem; background: rgba(16,185,129,0.15); border-left: 3px solid #10B981; color: #10B981;">
          ✓ Auth middleware injected. Live route: /api/v1/user/me
        </div>
      </div>
    `
  },
  automation: {
    command: 'prime-node workflow --trigger "gmail.new_invoice" --action "notion.add_row"',
    path: 'workflow.engine.dag',
    logs: [
      { text: '[Trigger] Listening to Gmail webhook event (filter: invoice/pdf)', type: 'info' },
      { text: '[AI Engine] Parsing unstructured PDF data (total, line items, vendor)', type: 'success' },
      { text: '[Notion] Appending row to "Expenses 2026" Database', type: 'success' },
      { text: '[Status] DAG Workflow Active. Executed 142 jobs today.', type: 'highlight' }
    ],
    renderHtml: `
      <div style="display: flex; flex-direction: column; gap: 0.6rem; font-family: 'Inter', sans-serif;">
        <div style="display: flex; align-items: center; gap: 0.8rem; background: #F4F3EF; padding: 0.75rem 1rem; border-radius: 8px; border: 1px solid #E5E4DF;">
          <div style="background: #EA4335; color: white; width: 28px; height: 28px; border-radius: 6px; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 0.8rem;">M</div>
          <div>
            <div style="font-size: 0.85rem; font-weight: 600;">Gmail Trigger</div>
            <div style="font-size: 0.75rem; color: #666;">Incoming email with attachment</div>
          </div>
        </div>
        <div style="text-align: center; color: #888; font-size: 0.8rem;">↓ AI Parsing & Token Extraction</div>
        <div style="display: flex; align-items: center; gap: 0.8rem; background: #F4F3EF; padding: 0.75rem 1rem; border-radius: 8px; border: 1px solid #E5E4DF;">
          <div style="background: #000; color: white; width: 28px; height: 28px; border-radius: 6px; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 0.8rem;">N</div>
          <div>
            <div style="font-size: 0.85rem; font-weight: 600;">Notion Database Row</div>
            <div style="font-size: 0.75rem; color: #10B981;">Added: $1,420.00 to Finance DB</div>
          </div>
        </div>
      </div>
    `
  },
  resume: {
    command: 'prime-node resume --optimize "Staff Engineer" --format "ats-recruiter"',
    path: 'resume.ats.pdf',
    logs: [
      { text: '[Parser] Extracted experience from LinkedIn URL...', type: 'info' },
      { text: '[AI Optimizer] Rewriting 14 bullet points for quantifiable metrics...', type: 'success' },
      { text: '[ATS Meter] Keyword match score recalculated...', type: 'success' },
      { text: '[Result] ATS Score: 98% (Ranked Top 1.2% of Applicants)', type: 'highlight' }
    ],
    renderHtml: `
      <div style="font-family: 'Inter', sans-serif;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.8rem;">
          <span style="font-size: 0.85rem; font-weight: 600; color: #111;">ATS Resume Score</span>
          <span style="font-size: 1.2rem; font-weight: 700; color: #10B981;">98 / 100</span>
        </div>
        <div style="height: 8px; background: #E5E4DF; border-radius: 999px; overflow: hidden; margin-bottom: 1rem;">
          <div style="height: 100%; width: 98%; background: #10B981; border-radius: 999px;"></div>
        </div>
        <div style="font-size: 0.8rem; color: #444; background: #F9F8F6; padding: 0.8rem; border-radius: 6px; border-left: 3px solid #E2D5F8;">
          <strong>AI Optimized Bullet:</strong> "Architected distributed event stream handling 2.4M req/sec, reducing p99 latency by 42%."
        </div>
      </div>
    `
  }
};

let currentTab = 'landing';
let typingTimeout = null;

function initDemoTerminal() {
  const tabs = document.querySelectorAll('.demo-tab');
  const runBtn = document.getElementById('run-demo-btn');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentTab = tab.dataset.tab;
      runDemoSimulation(currentTab);
    });
  });

  if (runBtn) {
    runBtn.addEventListener('click', () => {
      runDemoSimulation(currentTab);
    });
  }

  // Initial Run
  runDemoSimulation('landing');
}

function runDemoSimulation(tabKey) {
  const scenario = DEMO_SCENARIOS[tabKey];
  const typedEl = document.getElementById('typed-command');
  const logsEl = document.getElementById('terminal-logs');
  const stagePathEl = document.getElementById('stage-active-path');
  const renderBoxEl = document.getElementById('visual-render-box');
  const badgeEl = document.getElementById('assembly-badge');

  if (!scenario || !typedEl || !logsEl) return;

  if (typingTimeout) clearTimeout(typingTimeout);

  // Reset states
  typedEl.textContent = '';
  logsEl.innerHTML = '';
  stagePathEl.textContent = scenario.path;
  badgeEl.textContent = 'Compiling...';
  badgeEl.style.background = 'rgba(226, 213, 248, 0.2)';
  badgeEl.style.color = '#111111';

  let charIdx = 0;
  const fullText = scenario.command;

  function typeChar() {
    if (charIdx < fullText.length) {
      typedEl.textContent += fullText.charAt(charIdx);
      charIdx++;
      typingTimeout = setTimeout(typeChar, 25);
    } else {
      // Finished typing, print logs sequentially
      scenario.logs.forEach((log, index) => {
        setTimeout(() => {
          const logDiv = document.createElement('div');
          logDiv.className = `log-item ${log.type}`;
          logDiv.innerHTML = `<span class="log-bullet">›</span> <span>${log.text}</span>`;
          logsEl.appendChild(logDiv);

          if (index === scenario.logs.length - 1) {
            // Render final live stage output
            renderBoxEl.innerHTML = scenario.renderHtml;
            badgeEl.textContent = 'Active & Live';
            badgeEl.style.background = 'rgba(16, 185, 129, 0.15)';
            badgeEl.style.color = '#054A29';

            // Animate render box
            if (animeEngine) {
              animeEngine({
                targets: renderBoxEl.children,
                opacity: [0, 1],
                translateY: [10, 0],
                duration: 500,
                easing: 'easeOutExpo'
              });
            }
          }
        }, (index + 1) * 200);
      });
    }
  }

  typeChar();
}

/* ==========================================================================
   4. SVG LINE DRAWING ANIMATIONS ON SCROLL
   ========================================================================== */
function initSvgDrawingAnimations() {
  const serviceCards = document.querySelectorAll('.service-card');

  const cardObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const svgPaths = entry.target.querySelectorAll('.draw-path');
        if (animeEngine && svgPaths.length > 0) {
          animeEngine({
            targets: svgPaths,
            strokeDashoffset: [animeEngine.setDashoffset, 0],
            easing: 'easeInOutSine',
            duration: 1200,
            delay: animeEngine.stagger(100)
          });
        }
      }
    });
  }, { threshold: 0.2 });

  serviceCards.forEach(card => cardObserver.observe(card));
}

/* ==========================================================================
   5. PRICING MONTHLY / ANNUAL TOGGLE
   ========================================================================== */
function initPricingToggle() {
  const toggleBtn = document.getElementById('pricing-toggle-btn');
  const labelMonthly = document.getElementById('label-monthly');
  const labelAnnual = document.getElementById('label-annual');
  const priceVals = document.querySelectorAll('.price-val');

  if (!toggleBtn) return;

  let isAnnual = false;

  const updatePrices = () => {
    priceVals.forEach(el => {
      const targetVal = isAnnual ? el.dataset.annual : el.dataset.monthly;
      if (animeEngine) {
        animeEngine({
          targets: el,
          innerHTML: [el.innerHTML, targetVal],
          round: 1,
          duration: 400,
          easing: 'easeOutExpo'
        });
      } else {
        el.textContent = targetVal;
      }
    });
  };

  toggleBtn.addEventListener('click', () => {
    isAnnual = !isAnnual;
    toggleBtn.classList.toggle('annual', isAnnual);
    labelMonthly.classList.toggle('active', !isAnnual);
    labelAnnual.classList.toggle('active', isAnnual);
    updatePrices();
  });
}



/* ==========================================================================
   7. HERO ENGINE TAG PILLS HANDLER
   ========================================================================== */
function initEngineTagPills() {
  const tags = document.querySelectorAll('.engine-tag');
  tags.forEach(tag => {
    tag.addEventListener('click', () => {
      tags.forEach(t => t.classList.remove('active'));
      tag.classList.add('active');
      const engine = tag.dataset.engine;
      const targetTab = document.querySelector(`.demo-tab[data-tab="${engine}"]`);
      if (targetTab) {
        targetTab.click();
        const demoSec = document.getElementById('demo-section');
        if (demoSec) {
          demoSec.scrollIntoView({ behavior: 'smooth' });
        }
      }
    });
  });
}

/* ==========================================================================
   8. CUSTOM MAGNETIC CURSOR (BALL -> ENVELOPE ONLY ON CLICKABLE BUTTONS)
   ========================================================================== */
function initMagneticCursor() {
  const cursor = document.getElementById('magnetic-cursor');
  if (!cursor) return;

  const isDashboard = document.body.classList.contains('dashboard-body') || window.location.pathname.includes('dashboard');

  if (isDashboard) {
    cursor.innerHTML = `<svg width="22" height="26" viewBox="0 0 24 28" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M3 2v21.2l5.8-5.8 4.2 8.4 3.8-1.9-4.2-8.3h7.2L3 2z" fill="#000000" stroke="#FFFFFF" stroke-width="1.5" stroke-linejoin="round"/>
    </svg>`;
  }

  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight / 2;
  let cursorX = mouseX;
  let cursorY = mouseY;

  let hoveredButton = null;
  let cachedRect = null;
  let cachedRadius = '12px';
  let isEnveloped = false;

  document.addEventListener('mouseleave', () => {
    cursor.style.opacity = '0';
  });

  document.addEventListener('mouseenter', () => {
    cursor.style.opacity = '1';
  });

  window.addEventListener('scroll', () => {
    if (hoveredButton) {
      cachedRect = hoveredButton.getBoundingClientRect();
      if (
        mouseX < cachedRect.left ||
        mouseX > cachedRect.right ||
        mouseY < cachedRect.top ||
        mouseY > cachedRect.bottom
      ) {
        hoveredButton.style.transform = '';
        hoveredButton = null;
        cachedRect = null;
      }
    }
  }, { passive: true });

  window.addEventListener('mousemove', (e) => {
    cursor.style.opacity = '1';
    mouseX = e.clientX;
    mouseY = e.clientY;

    const target = e.target.closest(
      'button, a, .btn-primary, .btn-secondary, .btn-hero, .btn-tier-primary, .btn-tier-outline, .demo-tab, .engine-tag, .btn-terminal-run, .login-tab-btn, .btn-oauth, .dashboard-user-pill'
    );

    if (target && !target.closest('.no-cursor-envelope, .wispr-brand-giant-block, .logo-group')) {
      if (hoveredButton !== target) {
        hoveredButton = target;
        cachedRect = target.getBoundingClientRect();
        const r = window.getComputedStyle(target).borderRadius;
        cachedRadius = r && r !== '0px' ? r : '12px';
      }
    } else {
      if (hoveredButton) {
        hoveredButton.style.transform = '';
        hoveredButton = null;
        cachedRect = null;
      }
    }
  }, { passive: true });

  function animateCursor() {
    cursorX += (mouseX - cursorX) * 0.25;
    cursorY += (mouseY - cursorY) * 0.25;

    if (isDashboard) {
      // Normal pointer arrow shape for Dashboard (after login)
      cursor.style.left = `${(cursorX - 3).toFixed(1)}px`;
      cursor.style.top = `${(cursorY - 2).toFixed(1)}px`;
      cursor.style.width = '22px';
      cursor.style.height = '26px';

      if (hoveredButton) {
        if (!isEnveloped) {
          cursor.classList.add('enveloped');
          isEnveloped = true;
        }
      } else {
        if (isEnveloped) {
          cursor.classList.remove('enveloped');
          isEnveloped = false;
        }
      }
    } else if (hoveredButton) {
      cachedRect = hoveredButton.getBoundingClientRect();

      // Check if mouse pointer is still inside the target bounding rect
      if (
        mouseX < cachedRect.left ||
        mouseX > cachedRect.right ||
        mouseY < cachedRect.top ||
        mouseY > cachedRect.bottom
      ) {
        hoveredButton.style.transform = '';
        hoveredButton = null;
        cachedRect = null;

        cursor.style.left = `${cursorX.toFixed(1)}px`;
        cursor.style.top = `${cursorY.toFixed(1)}px`;
        cursor.style.width = '14px';
        cursor.style.height = '14px';
        cursor.style.borderRadius = '50%';

        if (isEnveloped) {
          cursor.classList.remove('enveloped');
          isEnveloped = false;
        }
      } else {
        const targetCenterX = cachedRect.left + cachedRect.width / 2;
        const targetCenterY = cachedRect.top + cachedRect.height / 2;

        cursor.style.left = `${targetCenterX.toFixed(1)}px`;
        cursor.style.top = `${targetCenterY.toFixed(1)}px`;
        cursor.style.width = `${(cachedRect.width + 8).toFixed(1)}px`;
        cursor.style.height = `${(cachedRect.height + 8).toFixed(1)}px`;
        cursor.style.borderRadius = cachedRadius;

        if (!isEnveloped) {
          cursor.classList.add('enveloped');
          isEnveloped = true;
        }
      }
    } else {
      cursor.style.left = `${cursorX.toFixed(1)}px`;
      cursor.style.top = `${cursorY.toFixed(1)}px`;
      cursor.style.width = '14px';
      cursor.style.height = '14px';
      cursor.style.borderRadius = '50%';

      if (isEnveloped) {
        cursor.classList.remove('enveloped');
        isEnveloped = false;
      }
    }

    requestAnimationFrame(animateCursor);
  }

  requestAnimationFrame(animateCursor);
}

/* ==========================================================================
   9. MOTION DEV EXTRA MOTION EFFECTS
   ========================================================================== */
function initMotionDevEffects() {
  let lastScrollY = window.scrollY;
  let scrollVelocity = 0;
  const cards = document.querySelectorAll('.service-card, .pricing-card, .terminal-card');
  if (!cards.length) return;

  window.addEventListener('scroll', () => {
    const delta = window.scrollY - lastScrollY;
    scrollVelocity += (delta - scrollVelocity) * 0.3;
    lastScrollY = window.scrollY;

    const tiltAmount = Math.max(-3, Math.min(3, scrollVelocity * 0.08));

    cards.forEach(card => {
      card.style.transform = `perspective(1000px) rotateX(${-tiltAmount.toFixed(1)}deg)`;
    });
  }, { passive: true });
}

/* ==========================================================================
   10. WISPR FLOW 3-STEP SHOWCASE CONTROLLER (AUTO SCROLL SWITCHING)
   ========================================================================== */
function initWisprShowcase() {
  const stepItems = document.querySelectorAll('.wispr-step-item');
  const indicatorBar = document.getElementById('step-indicator-bar');
  const textPane = document.getElementById('wispr-text-pane');

  if (!stepItems.length || !indicatorBar || !textPane) return;

  const WISPR_DATA = {
    1: {
      heading: '1. Sign up & <em class="highlight-italic">register</em>',
      sub: 'Create your free Prime Node Automations account in seconds. Access your multi-engine workspace with zero setup required, instant API keys, and production credentials ready to build.'
    },
    2: {
      heading: '2. Describe your <em class="highlight-italic">project vision</em>',
      sub: 'Describe your idea in plain English. Specify whether you want an ATS-optimized Student Resume Website, a high-converting Business Landing Page, or a full-stack Web Application. Our AI engine parses your prompt, color preferences, and functional logic automatically.'
    },
    3: {
      heading: '3. Review preview & <em class="highlight-italic">get hosted</em>',
      sub: 'Review your interactive compiled preview in real-time. Inspect the responsive layout, database schema, and conversion copy, then click launch to deploy your project live on global edge CDN servers with SSL security.'
    }
  };

  let activeStep = 1;

  function updateWisprStep(stepNum) {
    if (!WISPR_DATA[stepNum]) return;
    activeStep = stepNum;

    stepItems.forEach(item => {
      const itemStep = parseInt(item.dataset.wisprStep);
      item.classList.toggle('active', itemStep === stepNum);
    });

    const activeItem = document.querySelector(`.wispr-step-item[data-wispr-step="${stepNum}"]`);
    if (activeItem) {
      const offsetTop = activeItem.offsetTop;
      indicatorBar.style.transform = `translateY(${offsetTop}px)`;
    }

    const data = WISPR_DATA[stepNum];
    textPane.innerHTML = `
      <h3 class="wispr-step-heading font-serif fluid-headline" style="font-size: clamp(2.2rem, 4vw, 3.2rem); line-height: 1.1; margin-bottom: 1.25rem;">${data.heading}</h3>
      <p class="wispr-step-sub font-sans" style="font-size: 1.15rem; line-height: 1.7; color: var(--text-dark-muted); max-width: 580px;">${data.sub}</p>
    `;

    const newHeading = textPane.querySelector('.wispr-step-heading');
    if (newHeading) {
      registerElementForFluidEffect(newHeading);
    }

    if (animeEngine) {
      try {
        animeEngine({
          targets: textPane,
          opacity: [0.3, 1],
          translateY: [12, 0],
          duration: 400,
          easing: 'easeOutExpo'
        });
      } catch (e) {}
    }
  }

  stepItems.forEach(item => {
    item.addEventListener('click', () => {
      const stepNum = parseInt(item.dataset.wisprStep);
      if (stepNum) updateWisprStep(stepNum);
    });
  });

  const sectionEl = document.getElementById('how-it-works');
  if (sectionEl) {
    window.addEventListener('scroll', () => {
      const rect = sectionEl.getBoundingClientRect();
      const windowHeight = window.innerHeight;
      const totalScrollable = rect.height - windowHeight;

      if (totalScrollable <= 0) return;

      const scrolled = -rect.top;
      const progress = Math.max(0, Math.min(1, scrolled / totalScrollable));

      let targetStep = 1;
      if (progress > 0.64) {
        targetStep = 3;
      } else if (progress > 0.28) {
        targetStep = 2;
      }

      if (targetStep !== activeStep) {
        updateWisprStep(targetStep);
      }
    });
  }

  setTimeout(() => updateWisprStep(1), 100);
}

/* ==========================================================================
   11. STACKED ISOMETRIC LAYERS ANIMATED SCROLL FORMATION ENGINE
   ========================================================================== */
function initStackedSquaresJumpAnimation() {
  const logoGroup = document.getElementById('footer-giant-logo');
  const layer1 = document.querySelector('#stacked-squares-icon .layer-1');
  const layer2 = document.querySelector('#stacked-squares-icon .layer-2');
  const layer3 = document.querySelector('#stacked-squares-icon .layer-3');

  if (!logoGroup || !layer1 || !layer2 || !layer3) return;

  let hasFormed = false;

  function updateLogoFormOnScroll() {
    const rect = logoGroup.getBoundingClientRect();
    const windowHeight = window.innerHeight;

    const startPoint = windowHeight;
    const endPoint = windowHeight * 0.4;

    let progress = (startPoint - rect.top) / (startPoint - endPoint);
    progress = Math.max(0, Math.min(1, progress));

    const easeProgress = Math.sin((progress * Math.PI) / 2);

    // As user scrolls down, layers assemble into place:
    // Layer 3 (Top diamond) translates from -32px to 0px
    // Layer 2 (Middle chevron) translates from -16px to 0px
    // Layer 1 (Bottom chevron) grounds at 0px
    const l3Offset = (1 - easeProgress) * -32;
    const l2Offset = (1 - easeProgress) * -16;
    const opacityVal = 0.2 + easeProgress * 0.8;

    layer3.style.transform = `translate3d(0, ${l3Offset.toFixed(2)}px, 0)`;
    layer2.style.transform = `translate3d(0, ${l2Offset.toFixed(2)}px, 0)`;
    layer1.style.transform = `translate3d(0, 0, 0)`;

    layer3.style.opacity = opacityVal.toFixed(2);
    layer2.style.opacity = opacityVal.toFixed(2);
    layer1.style.opacity = opacityVal.toFixed(2);

    if (progress >= 0.96 && !hasFormed) {
      hasFormed = true;
      if (animeEngine) {
        animeEngine({
          targets: [layer1, layer2, layer3],
          scale: [1, 1.15, 1],
          duration: 500,
          easing: 'easeOutElastic(1, 0.45)',
          delay: animeEngine.stagger(60)
        });
      }
    } else if (progress < 0.6) {
      hasFormed = false;
    }
  }

  window.addEventListener('scroll', updateLogoFormOnScroll, { passive: true });
  updateLogoFormOnScroll();
}

/* ==========================================================================
   12. FLYING ARROW MICRO-INTERACTION (HERO GET STARTED -> TOP SIGN UP BUTTON)
   ========================================================================== */
function initFlyingArrowClickEffect() {
  const heroBtn = document.getElementById('hero-get-started-btn');
  const navSignupBtn = document.getElementById('nav-signup-btn');
  const heroArrow = document.getElementById('hero-btn-arrow');

  if (!heroBtn || !navSignupBtn) return;

  let isFlying = false;

  heroBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (isFlying) return;
    isFlying = true;

    // Get starting & ending coordinates in real-time
    const startRect = heroArrow ? heroArrow.getBoundingClientRect() : heroBtn.getBoundingClientRect();
    const targetRect = navSignupBtn.getBoundingClientRect();

    const p0x = startRect.left + startRect.width / 2;
    const p0y = startRect.top + startRect.height / 2;

    const p2x = targetRect.left + targetRect.width / 2;
    const p2y = targetRect.top + targetRect.height / 2;

    // Elevated Parabolic Arc Control Point P1
    const p1x = p0x + (p2x - p0x) * 0.32;
    const p1y = Math.min(p0y, p2y) - 130;

    // Initial angle pointing towards the initial parabolic trajectory
    const initialDx = (p1x - p0x);
    const initialDy = (p1y - p0y);
    const initialTargetAngle = Math.atan2(initialDy, initialDx) * (180 / Math.PI);

    // Create flying arrow particle
    const particle = document.createElement('div');
    particle.className = 'flying-arrow-particle';
    particle.style.left = '0px';
    particle.style.top = '0px';
    particle.style.transform = `translate3d(${p0x}px, ${p0y}px, 0) translate(-50%, -50%) rotate(0deg) scale(0)`;
    particle.innerHTML = `
      <div class="arrow-glow-trail"></div>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2563EB" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <path d="M5 12h14M12 5l7 7-7 7"/>
      </svg>
    `;
    document.body.appendChild(particle);

    // Dim original hero button arrow during flight
    if (heroArrow) heroArrow.style.opacity = '0.1';

    const popDuration = 140; // 140ms emerge & angle alignment phase
    const flightDuration = 650; // 650ms parabolic flight duration
    const totalDuration = popDuration + flightDuration;
    const startTime = performance.now();

    function animateFlight(now) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / totalDuration);

      let x, y, angle, scale;

      if (elapsed < popDuration) {
        // PHASE 1: Emergence & Alignment towards the parabolic path
        const popT = elapsed / popDuration;
        const easePop = Math.sin((popT * Math.PI) / 2);

        x = p0x;
        y = p0y;
        scale = 0.2 + easePop * 1.1;
        angle = easePop * initialTargetAngle;
      } else {
        // PHASE 2: Parabolic Flight
        const flightT = (elapsed - popDuration) / flightDuration;
        const t = flightT < 0.5 
          ? 2 * flightT * flightT 
          : 1 - Math.pow(-2 * flightT + 2, 2) / 2;

        // Quadratic Bezier Parabolic Position
        const oneMinusT = 1 - t;
        x = oneMinusT * oneMinusT * p0x + 2 * oneMinusT * t * p1x + t * t * p2x;
        y = oneMinusT * oneMinusT * p0y + 2 * oneMinusT * t * p1y + t * t * p2y;

        // Parabolic Flight Velocity Tangent Angle
        const vx = 2 * oneMinusT * (p1x - p0x) + 2 * t * (p2x - p1x);
        const vy = 2 * oneMinusT * (p1y - p0y) + 2 * t * (p2y - p1y);
        angle = Math.atan2(vy, vx) * (180 / Math.PI);

        // Smooth scale arc pulse during mid-flight
        scale = 1.3 - Math.sin(t * Math.PI) * 0.25;
      }

      particle.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${angle.toFixed(1)}deg) scale(${scale.toFixed(2)})`;

      if (progress < 1) {
        requestAnimationFrame(animateFlight);
      } else {
        // PHASE 3: Arrival & Impact
        if (document.body.contains(particle)) {
          document.body.removeChild(particle);
        }
        if (heroArrow) heroArrow.style.opacity = '1';

        // Impact pulse on Top Sign Up Button upon arrival & navigate to sign up page
        if (animeEngine) {
          animeEngine({
            targets: navSignupBtn,
            scale: [1, 1.14, 1],
            boxShadow: [
              '0 0 0px rgba(59,130,246,0)',
              '0 0 25px rgba(59,130,246,0.8)',
              '0 0 0px rgba(59,130,246,0)'
            ],
            duration: 450,
            easing: 'easeOutQuad',
            complete: () => {
              isFlying = false;
              window.location.href = '/signup.html';
            }
          });
        } else {
          isFlying = false;
          window.location.href = '/signup.html';
        }
      }
    }

    requestAnimationFrame(animateFlight);
  });
}

/* ==========================================================================
   13. ELEGANT SECTION-BORDER PCB CIRCUIT BACKGROUND ENGINE
   ========================================================================== */
function initPcbCircuitBackground() {
  const canvas = document.getElementById('pcb-canvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  let width, height, dpr;

  let darkRanges = [];
  function updateDarkRanges() {
    const darkEls = document.querySelectorAll('.dark-section');
    darkRanges = Array.from(darkEls).map(el => {
      const rect = el.getBoundingClientRect();
      return {
        top: rect.top + window.scrollY,
        bottom: rect.bottom + window.scrollY
      };
    });
  }

  // Helper drawing functions for schematic components
  function drawVia(x, y, color) {
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  function drawResistor(x, y, isHorizontal, color) {
    ctx.save();
    ctx.translate(x, y);
    if (!isHorizontal) ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-6, -4);
    ctx.lineTo(-2, 4);
    ctx.lineTo(2, -4);
    ctx.lineTo(6, 4);
    ctx.lineTo(8, 0);
    ctx.lineTo(12, 0);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  function drawCapacitor(x, y, isHorizontal, color) {
    ctx.save();
    ctx.translate(x, y);
    if (!isHorizontal) ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(-3, 0);
    ctx.moveTo(3, 0);
    ctx.lineTo(10, 0);
    ctx.moveTo(-3, -6);
    ctx.lineTo(-3, 6);
    ctx.moveTo(3, -6);
    ctx.lineTo(3, 6);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  function drawICChip(x, y, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-10, -12, 20, 24);
    for (let i = -8; i <= 8; i += 8) {
      ctx.beginPath(); ctx.moveTo(-14, i); ctx.lineTo(-10, i); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(10, i); ctx.lineTo(14, i); ctx.stroke();
    }
    ctx.restore();
  }

  let traces = [];

  function getSectionBounds(selector) {
    const el = document.querySelector(selector);
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const top = rect.top + window.scrollY;
    return {
      top: top,
      bottom: top + rect.height,
      height: rect.height
    };
  }

  function rebuildClusters() {
    traces = [];
    const w = width;

    // Content exclusion channel (traces stay strictly within outer side margins)
    const contentMaxW = 920;
    const marginL = Math.max(90, (w - contentMaxW) / 2 - 35);
    const marginR = Math.min(w - 90, (w + contentMaxW) / 2 + 35);

    const hero = getSectionBounds('#hero');
    const wispr = getSectionBounds('#how-it-works');
    const engines = getSectionBounds('#engines-section');
    const tech = getSectionBounds('#tech-stack-section');
    const pricing = getSectionBounds('#pricing');
    const footer = getSectionBounds('footer.site-footer');

    // Helper to add trace
    const addTrace = (t) => traces.push(t);

    /* ======================================================================
       1. HERO SECTION SCHEMATICS (Following Hero top, side, and bottom borders)
       ====================================================================== */
    if (hero) {
      // Top Border Trace (Left)
      addTrace({
        points: [{ x: 0, y: hero.top + 50 }, { x: marginL * 0.65, y: hero.top + 50 }, { x: marginL * 0.92, y: hero.top + 130 }, { x: marginL * 0.92, y: hero.top + 290 }],
        vias: [{ x: marginL * 0.92, y: hero.top + 290 }],
        resistor: { x: marginL * 0.32, y: hero.top + 50, horiz: true }
      });
      // Top Secondary Branch (Left)
      addTrace({
        points: [{ x: 0, y: hero.top + 95 }, { x: marginL * 0.40, y: hero.top + 95 }, { x: marginL * 0.72, y: hero.top + 170 }, { x: marginL * 0.72, y: hero.top + 380 }],
        vias: [{ x: marginL * 0.72, y: hero.top + 380 }],
        icChip: { x: marginL * 0.40, y: hero.top + 95 }
      });

      // Bottom Border Trace (Left - Tracing border between Hero & How-It-Works)
      addTrace({
        points: [{ x: 0, y: hero.bottom - 15 }, { x: marginL * 0.78, y: hero.bottom - 15 }, { x: marginL * 0.95, y: hero.bottom - 80 }, { x: marginL * 0.95, y: hero.bottom - 220 }],
        vias: [{ x: marginL * 0.95, y: hero.bottom - 220 }],
        capacitor: { x: marginL * 0.42, y: hero.bottom - 15, horiz: true }
      });

      // Right Side Traces (Completely Asymmetrical Layout)
      addTrace({
        points: [{ x: w, y: hero.top + 75 }, { x: w - (w - marginR) * 0.75, y: hero.top + 75 }, { x: w - (w - marginR) * 0.75, y: hero.top + 240 }, { x: w - (w - marginR) * 0.45, y: hero.top + 320 }],
        vias: [{ x: w - (w - marginR) * 0.45, y: hero.top + 320 }],
        icChip: { x: w - (w - marginR) * 0.75, y: hero.top + 165 }
      });
      // Right Bottom Border Trace
      addTrace({
        points: [{ x: w, y: hero.bottom - 25 }, { x: w - (w - marginR) * 0.82, y: hero.bottom - 25 }, { x: w - (w - marginR) * 0.82, y: hero.bottom + 120 }],
        vias: [{ x: w - (w - marginR) * 0.82, y: hero.bottom + 120 }],
        resistor: { x: w - (w - marginR) * 0.45, y: hero.bottom - 25, horiz: true }
      });
    }

    /* ======================================================================
       2. WISPR SHOWCASE SECTION (Tracing section boundary & step nav area)
       ====================================================================== */
    if (wispr) {
      // Left Section Border & Vertical Step Track Accent
      addTrace({
        points: [{ x: 0, y: wispr.top + 60 }, { x: marginL * 0.60, y: wispr.top + 60 }, { x: marginL * 0.88, y: wispr.top + 140 }, { x: marginL * 0.88, y: wispr.top + 450 }],
        vias: [{ x: marginL * 0.88, y: wispr.top + 250 }, { x: marginL * 0.88, y: wispr.top + 450 }],
        resistor: { x: marginL * 0.30, y: wispr.top + 60, horiz: true }
      });
      addTrace({
        points: [{ x: 0, y: wispr.top + 520 }, { x: marginL * 0.45, y: wispr.top + 520 }, { x: marginL * 0.76, y: wispr.top + 610 }, { x: marginL * 0.76, y: wispr.top + 920 }],
        vias: [{ x: marginL * 0.76, y: wispr.top + 920 }],
        icChip: { x: marginL * 0.45, y: wispr.top + 520 }
      });

      // Bottom Border Wire (Left - Tracing boundary between Wispr & Dark Engines Section)
      addTrace({
        points: [{ x: 0, y: wispr.bottom - 10 }, { x: marginL * 0.82, y: wispr.bottom - 10 }, { x: marginL * 0.95, y: wispr.bottom + 70 }],
        vias: [{ x: marginL * 0.95, y: wispr.bottom + 70 }],
        capacitor: { x: marginL * 0.40, y: wispr.bottom - 10, horiz: true }
      });

      // Right Side (Asymmetrical)
      addTrace({
        points: [{ x: w, y: wispr.top + 150 }, { x: w - (w - marginR) * 0.85, y: wispr.top + 150 }, { x: w - (w - marginR) * 0.85, y: wispr.top + 380 }],
        vias: [{ x: w - (w - marginR) * 0.85, y: wispr.top + 380 }],
        capacitor: { x: w - (w - marginR) * 0.42, y: wispr.top + 150, horiz: true }
      });
      addTrace({
        points: [{ x: w, y: wispr.top + 480 }, { x: w - (w - marginR) * 0.55, y: wispr.top + 480 }, { x: w - (w - marginR) * 0.90, y: wispr.top + 570 }, { x: w - (w - marginR) * 0.90, y: wispr.top + 850 }],
        vias: [{ x: w - (w - marginR) * 0.90, y: wispr.top + 850 }]
      });
    }

    /* ======================================================================
       3. CORE ENGINES DARK SECTION (Tracing top dark transition & cards grid)
       ====================================================================== */
    if (engines) {
      // Top Border Wire (Left - Tracing top of dark section boundary!)
      addTrace({
        points: [{ x: 0, y: engines.top + 20 }, { x: marginL * 0.70, y: engines.top + 20 }, { x: marginL * 0.92, y: engines.top + 110 }, { x: marginL * 0.92, y: engines.top + 340 }],
        vias: [{ x: marginL * 0.92, y: engines.top + 340 }],
        icChip: { x: marginL * 0.35, y: engines.top + 20 }
      });

      // Bottom Border Wire (Left - Tracing bottom boundary of Engines section)
      addTrace({
        points: [{ x: 0, y: engines.bottom - 20 }, { x: marginL * 0.55, y: engines.bottom - 20 }, { x: marginL * 0.84, y: engines.bottom - 110 }, { x: marginL * 0.84, y: engines.bottom - 280 }],
        vias: [{ x: marginL * 0.84, y: engines.bottom - 280 }]
      });

      // Right Side Top & Bottom Border Traces (Asymmetrical)
      addTrace({
        points: [{ x: w, y: engines.top + 35 }, { x: w - (w - marginR) * 0.80, y: engines.top + 35 }, { x: w - (w - marginR) * 0.80, y: engines.top + 260 }],
        vias: [{ x: w - (w - marginR) * 0.80, y: engines.top + 260 }],
        resistor: { x: w - (w - marginR) * 0.40, y: engines.top + 35, horiz: true }
      });
      addTrace({
        points: [{ x: w, y: engines.bottom - 15 }, { x: w - (w - marginR) * 0.75, y: engines.bottom - 15 }, { x: w - (w - marginR) * 0.92, y: engines.bottom - 100 }, { x: w - (w - marginR) * 0.92, y: engines.bottom - 320 }],
        vias: [{ x: w - (w - marginR) * 0.92, y: engines.bottom - 320 }],
        capacitor: { x: w - (w - marginR) * 0.35, y: engines.bottom - 15, horiz: true }
      });
    }


    /* ======================================================================
       5. PRICING & FOOTER SECTIONS (Tracing top of pricing & footer brand block)
       ====================================================================== */
    if (pricing) {
      // Top Pricing Border Wire
      addTrace({
        points: [{ x: 0, y: pricing.top + 20 }, { x: marginL * 0.68, y: pricing.top + 20 }, { x: marginL * 0.88, y: pricing.top + 120 }, { x: marginL * 0.88, y: pricing.top + 340 }],
        vias: [{ x: marginL * 0.88, y: pricing.top + 340 }],
        icChip: { x: marginL * 0.32, y: pricing.top + 20 }
      });
      // Bottom Pricing Border Wire
      addTrace({
        points: [{ x: 0, y: pricing.bottom - 15 }, { x: marginL * 0.42, y: pricing.bottom - 15 }, { x: marginL * 0.74, y: pricing.bottom - 100 }, { x: marginL * 0.74, y: pricing.bottom - 260 }],
        vias: [{ x: marginL * 0.74, y: pricing.bottom - 260 }],
        capacitor: { x: marginL * 0.22, y: pricing.bottom - 15, horiz: true }
      });

      // Right Side (Asymmetrical)
      addTrace({
        points: [{ x: w, y: pricing.top + 50 }, { x: w - (w - marginR) * 0.78, y: pricing.top + 50 }, { x: w - (w - marginR) * 0.78, y: pricing.top + 280 }],
        vias: [{ x: w - (w - marginR) * 0.78, y: pricing.top + 280 }],
        resistor: { x: w - (w - marginR) * 0.38, y: pricing.top + 50, horiz: true }
      });
      addTrace({
        points: [{ x: w, y: pricing.bottom - 20 }, { x: w - (w - marginR) * 0.60, y: pricing.bottom - 20 }, { x: w - (w - marginR) * 0.90, y: pricing.bottom - 110 }, { x: w - (w - marginR) * 0.90, y: pricing.bottom - 310 }],
        vias: [{ x: w - (w - marginR) * 0.90, y: pricing.bottom - 310 }]
      });
    }

    if (footer) {
      // Footer Top Border Wire (Tracing top boundary of footer)
      addTrace({
        points: [{ x: 0, y: footer.top + 15 }, { x: marginL * 0.78, y: footer.top + 15 }, { x: marginL * 0.95, y: footer.top + 110 }, { x: marginL * 0.95, y: footer.top + 320 }],
        vias: [{ x: marginL * 0.95, y: footer.top + 320 }]
      });
      // Right Side Footer Wire
      addTrace({
        points: [{ x: w, y: footer.top + 40 }, { x: w - (w - marginR) * 0.85, y: footer.top + 40 }, { x: w - (w - marginR) * 0.85, y: footer.top + 260 }],
        vias: [{ x: w - (w - marginR) * 0.85, y: footer.top + 260 }],
        icChip: { x: w - (w - marginR) * 0.45, y: footer.top + 40 }
      });
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    updateDarkRanges();
    rebuildClusters();
  }

  resize();
  window.addEventListener('resize', resize);

  let scrollY = window.scrollY;
  window.addEventListener('scroll', () => {
    scrollY = window.scrollY;
  }, { passive: true });

  function renderPCB() {
    ctx.clearRect(0, 0, width, height);

    const screenYOffset = -scrollY;

    traces.forEach(trace => {
      const firstP = trace.points[0];
      const screenY = firstP.y + screenYOffset;

      // Visibility bounds check
      if (screenY < -400 || screenY > height + 400) return;

      // Determine if trace is currently over dark section
      const absoluteY = firstP.y;
      const isDark = darkRanges.some(r => absoluteY >= r.top - 60 && absoluteY <= r.bottom + 60);

      // Subtle, high contrast stroke colors
      const traceColor = isDark ? 'rgba(52, 211, 153, 0.28)' : 'rgba(7, 37, 28, 0.20)';
      const accentColor = isDark ? 'rgba(96, 165, 250, 0.40)' : 'rgba(37, 99, 235, 0.30)';

      ctx.save();

      // Draw Trace Lines
      ctx.beginPath();
      trace.points.forEach((p, idx) => {
        const px = Math.floor(p.x) + 0.5;
        const py = Math.floor(p.y + screenYOffset) + 0.5;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = traceColor;
      ctx.lineWidth = 1.3;
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'miter';
      ctx.stroke();

      // Draw Via Nodes
      if (trace.vias) {
        trace.vias.forEach(v => {
          const vx = Math.floor(v.x) + 0.5;
          const vy = Math.floor(v.y + screenYOffset) + 0.5;
          drawVia(vx, vy, traceColor);
        });
      }

      // Draw Resistors
      if (trace.resistor) {
        const rx = Math.floor(trace.resistor.x) + 0.5;
        const ry = Math.floor(trace.resistor.y + screenYOffset) + 0.5;
        drawResistor(rx, ry, trace.resistor.horiz, traceColor);
      }

      // Draw Capacitors
      if (trace.capacitor) {
        const cx = Math.floor(trace.capacitor.x) + 0.5;
        const cy = Math.floor(trace.capacitor.y + screenYOffset) + 0.5;
        drawCapacitor(cx, cy, trace.capacitor.horiz, traceColor);
      }

      // Draw IC Chips
      if (trace.icChip) {
        const ix = Math.floor(trace.icChip.x) + 0.5;
        const iy = Math.floor(trace.icChip.y + screenYOffset) + 0.5;
        drawICChip(ix, iy, accentColor);
      }

      ctx.restore();
    });

    requestAnimationFrame(renderPCB);
  }

  requestAnimationFrame(renderPCB);
}

/* ==========================================================================
   14. PERFORMANCE FOCUSED HORIZONTAL SCROLL CARDS CONTROLLER
   ========================================================================== */
function initPerformanceSectionScroll() {
  const sectionEl = document.getElementById('performance-section');
  const cardsTrack = document.getElementById('perf-cards-track');
  const perfCards = document.querySelectorAll('.perf-card');
  const fillBar = document.getElementById('perf-scroll-fill');
  const dotSteps = document.querySelectorAll('.perf-dot-step');

  if (!sectionEl || !cardsTrack || !perfCards.length) return;

  let currentStepIndex = -1;

  function updatePerfCardsScroll() {
    const rect = sectionEl.getBoundingClientRect();
    const windowHeight = window.innerHeight;
    const totalScrollable = rect.height - windowHeight;

    if (totalScrollable <= 0) return;

    const scrolled = -rect.top;
    const progress = Math.max(0, Math.min(1, scrolled / totalScrollable));

    // Determine discrete step index (0, 1, or 2) based on scroll progress thresholds
    let stepIndex = 0;
    if (progress > 0.64) {
      stepIndex = 2;
    } else if (progress > 0.28) {
      stepIndex = 1;
    } else {
      stepIndex = 0;
    }

    // Update horizontal snap position & card states when step threshold is crossed
    if (stepIndex !== currentStepIndex) {
      currentStepIndex = stepIndex;

      const cardWidth = perfCards[0].offsetWidth;
      const trackStyle = window.getComputedStyle(cardsTrack);
      const gapStr = trackStyle.getPropertyValue('gap') || '64px';
      const gap = parseFloat(gapStr) || 64;

      const stepDistance = cardWidth + gap;
      const targetTranslateX = -stepIndex * stepDistance;

      // Translate track to discrete step offset
      cardsTrack.style.transform = `translateX(${targetTranslateX.toFixed(1)}px)`;

      // Toggle active glow class & visibility for cards
      perfCards.forEach((card, idx) => {
        const isActive = idx === stepIndex;
        card.classList.toggle('active-glow-card', isActive);
      });

      // Update dot step indicators
      dotSteps.forEach((dot, idx) => {
        dot.classList.toggle('active', idx === stepIndex);
      });
    }

    // Smooth progress bar fill
    if (fillBar) {
      fillBar.style.transform = `scaleX(${progress.toFixed(3)})`;
    }
  }

  window.addEventListener('scroll', updatePerfCardsScroll, { passive: true });
  window.addEventListener('resize', () => {
    currentStepIndex = -1; // Reset on resize to recalculate offsets
    updatePerfCardsScroll();
  }, { passive: true });
  setTimeout(updatePerfCardsScroll, 100);
}

/* ==========================================================================
   15. WISPR FLOW STYLE INTERACTIVE FAQ CONTROLLER
   ========================================================================== */
function initFaqSection() {
  const questionItems = document.querySelectorAll('.faq-question-item');
  const answerPane = document.getElementById('faq-answer-pane');

  if (!questionItems.length || !answerPane) return;

  const FAQ_DATA = {
    1: {
      question: 'How fast can you build and deploy my website or web app?',
      answerTitle: 'Rapid turnaround with zero quality compromise.',
      desc: 'We deliver completed digital landing pages and personal resume sites in as little as 3 to 7 days, and full-stack web applications within 2 to 3 weeks.',
      bullets: [
        '<strong>Day 1–2 (Blueprint & Wireframes):</strong> We generate your layout structure, database schema, and conversion copy for review in under 3 hours.',
        '<strong>Day 3–5 (Build & Staging):</strong> Real-time interactive staging preview link to test responsiveness, form logic, and UI interactions.',
        '<strong>Day 7 (Launch):</strong> Instant SSL security certificate setup, edge CDN routing, and live custom domain deployment.'
      ]
    },
    2: {
      question: 'Do I own 100% of the code, or am I locked into a subscription?',
      answerTitle: 'You own 100% of the full source code forever.',
      desc: 'You receive full ownership of your source code (React, HTML, CSS, Node.js, database schemas) with zero vendor lock-in and no recurring monthly builder fees.',
      bullets: [
        '<strong>Zero Monthly Rent:</strong> Unlike closed platforms like Squarespace or Wix, you never pay monthly proprietary builder fees.',
        '<strong>Full Cloud Freedom:</strong> Deploy freely to Vercel, Netlify, AWS, Cloudflare, or your own dedicated server.',
        '<strong>Exportable Database:</strong> Clean, uncompiled database schemas and API routes that you can backup or transfer anytime.'
      ]
    },
    3: {
      question: 'How does Prime Node ensure 99+ Google Core Web Vitals performance?',
      answerTitle: 'Engineered with clean markup and sub-second edge CDNs.',
      desc: 'Every site is built with hand-crafted semantic code, pre-rendered static routes, WebP/AVIF media compression, and global edge network caching.',
      bullets: [
        '<strong>Sub-second LCP:</strong> Largest Contentful Paint loads in under 0.8 seconds across mobile and desktop devices.',
        '<strong>Zero CLS:</strong> Zero Cumulative Layout Shift guarantees stable, flicker-free page rendering.',
        '<strong>100/100 Lighthouse Rating:</strong> Automated asset optimization and minimal bundle overhead out of the box.'
      ]
    },
    4: {
      question: 'Can you integrate custom databases, payment gateways, and APIs?',
      answerTitle: 'Full-stack production integration for any third-party tool.',
      desc: 'Yes. We engineer production-ready integrations for Stripe, PostgreSQL, Supabase, OAuth, OpenAI neural models, and custom REST/GraphQL APIs.',
      bullets: [
        '<strong>E-Commerce & Payments:</strong> Stripe checkout, subscription webhooks, and automated PDF invoice generation.',
        '<strong>Authentication:</strong> OAuth (Google, GitHub), JWT sessions, and Clerk/Auth0 user management.',
        '<strong>AI & Automation:</strong> GPT-4o / Claude API triggers, document parsing pipelines, and multi-app CRM sync.'
      ]
    },
    5: {
      question: 'What happens after my web app or website goes live?',
      answerTitle: 'Complete deployment handoff and post-launch peace of mind.',
      desc: 'We provide full codebase handoff, custom domain SSL mapping, and post-launch maintenance blueprints to ensure long-term stability.',
      bullets: [
        '<strong>Full Code Handoff:</strong> Clean GitHub repository access with clear technical documentation.',
        '<strong>24/7 Edge Uptime:</strong> Global serverless CDN uptime monitoring and automatic SSL certificate renewal.',
        '<strong>Scalability Guarantee:</strong> Engineered to handle high traffic spikes effortlessly without crashing or slowdowns.'
      ]
    }
  };

  let currentFaqId = 1;

  function updateFaq(faqId) {
    const data = FAQ_DATA[faqId];
    if (!data) return;

    currentFaqId = faqId;

    questionItems.forEach(item => {
      const itemId = parseInt(item.dataset.faqId);
      item.classList.toggle('active', itemId === faqId);
    });

    const bulletsHtml = data.bullets.map(b => `<li>${b}</li>`).join('');

    answerPane.innerHTML = `
      <div class="faq-question-label font-sans">${data.question}</div>
      <div class="faq-answer-card">
        <h4 class="faq-answer-title font-serif">${data.answerTitle}</h4>
        <p class="font-sans">${data.desc}</p>
        <div class="font-sans" style="font-weight: 600; font-size: 0.9rem; color: #111; margin-top: 1.25rem;">What that looks like in practice:</div>
        <ul class="faq-answer-bullets font-sans">
          ${bulletsHtml}
        </ul>
      </div>
    `;

    if (animeEngine) {
      try {
        animeEngine({
          targets: answerPane,
          opacity: [0.3, 1],
          translateY: [10, 0],
          duration: 350,
          easing: 'easeOutExpo'
        });
      } catch (e) {}
    }
  }

  questionItems.forEach(item => {
    item.addEventListener('click', () => {
      const faqId = parseInt(item.dataset.faqId);
      if (faqId) updateFaq(faqId);
    });
  });

  // Cursor follow & subtle 3D tilt tracking for FAQ container
  const faqSection = document.querySelector('#faq-section');
  const faqGrid = document.querySelector('.faq-grid-container');
  if (faqSection && faqGrid) {
    faqSection.addEventListener('mousemove', (e) => {
      const rect = faqSection.getBoundingClientRect();
      const x = e.clientX - rect.left - rect.width / 2;
      const y = e.clientY - rect.top - rect.height / 2;

      const tiltX = (y / (rect.height / 2)) * -4;
      const tiltY = (x / (rect.width / 2)) * 4;

      faqGrid.style.transform = `perspective(1000px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) translateY(-2px)`;
      faqGrid.style.transition = 'transform 0.15s cubic-bezier(0.16, 1, 0.3, 1)';
    });

    faqSection.addEventListener('mouseleave', () => {
      faqGrid.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)';
      faqGrid.style.transition = 'transform 0.5s cubic-bezier(0.16, 1, 0.3, 1)';
    });
  }

  updateFaq(1);
}

/* ==========================================================================
   16. LOGIN PAGE INTERACTIVES & TAB SWITCHER
   ========================================================================== */
function triggerSubmitArrowAnimation(buttonEl, callback) {
  if (!buttonEl) {
    if (callback) callback();
    return;
  }
  const arrowIcon = buttonEl.querySelector('.hero-arrow-icon');
  if (!arrowIcon) {
    if (callback) callback();
    return;
  }

  const rect = arrowIcon.getBoundingClientRect();
  const startX = rect.left + rect.width / 2;
  const startY = rect.top + rect.height / 2;

  const flyingArrow = document.createElement('div');
  flyingArrow.className = 'flying-submit-arrow';
  flyingArrow.style.position = 'fixed';
  flyingArrow.style.left = '0px';
  flyingArrow.style.top = '0px';
  flyingArrow.style.zIndex = '99999';
  flyingArrow.style.pointerEvents = 'none';
  flyingArrow.style.transform = `translate3d(${startX.toFixed(1)}px, ${startY.toFixed(1)}px, 0) translate(-50%, -50%) scale(1)`;

  flyingArrow.innerHTML = `
    <div class="submit-arrow-glow-trail"></div>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2563EB" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 12h14M12 5l7 7-7 7"/>
    </svg>
  `;
  document.body.appendChild(flyingArrow);

  arrowIcon.style.opacity = '0';

  const targetX = window.innerWidth + 350;
  const duration = 650;
  const startTime = performance.now();

  function animate(now) {
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / duration);
    const easeAccel = progress * progress * progress;
    const curX = startX + (targetX - startX) * easeAccel;
    const curScale = 1 + progress * 0.5;

    flyingArrow.style.transform = `translate3d(${curX.toFixed(1)}px, ${startY.toFixed(1)}px, 0) translate(-50%, -50%) scale(${curScale.toFixed(2)})`;

    if (progress < 1) {
      requestAnimationFrame(animate);
    } else {
      if (document.body.contains(flyingArrow)) {
        document.body.removeChild(flyingArrow);
      }
      arrowIcon.style.opacity = '1';
      if (callback) callback();
    }
  }

  requestAnimationFrame(animate);
}

function initLoginPage() {
  const tabSignin = document.getElementById('tab-signin');
  const tabSignup = document.getElementById('tab-signup');
  const submitBtnText = document.getElementById('submit-btn-text');
  const pwdInput = document.getElementById('login-password');
  const confirmPwdInput = document.getElementById('login-confirm-password');
  const confirmGroup = document.getElementById('confirm-password-group');
  const forgotLink = document.getElementById('forgot-password-link');
  const emailInput = document.getElementById('login-email');
  const togglePwdBtn = document.getElementById('toggle-password-btn');
  const toggleConfirmPwdBtn = document.getElementById('toggle-confirm-password-btn');
  const loginForm = document.getElementById('auth-form-panel');
  const loginSubmitBtn = document.getElementById('auth-submit-btn');

  if (tabSignin && tabSignup && submitBtnText) {
    tabSignin.addEventListener('click', () => {
      tabSignin.classList.add('active');
      tabSignin.setAttribute('aria-selected', 'true');
      tabSignup.classList.remove('active');
      tabSignup.setAttribute('aria-selected', 'false');
      submitBtnText.textContent = 'Enter Workspace';

      if (confirmGroup) confirmGroup.style.display = 'none';
      if (forgotLink) forgotLink.style.display = 'inline-block';
    });

    tabSignup.addEventListener('click', () => {
      tabSignup.classList.add('active');
      tabSignup.setAttribute('aria-selected', 'true');
      tabSignin.classList.remove('active');
      tabSignin.setAttribute('aria-selected', 'false');
      submitBtnText.textContent = 'Create Workspace';

      if (confirmGroup) confirmGroup.style.display = 'block';
      if (forgotLink) forgotLink.style.display = 'none';
    });
  }

  if (pwdInput && togglePwdBtn) {
    togglePwdBtn.addEventListener('click', () => {
      const isPwd = pwdInput.type === 'password';
      pwdInput.type = isPwd ? 'text' : 'password';
      togglePwdBtn.setAttribute('aria-label', isPwd ? 'Hide password' : 'Show password');
    });
  }

  if (confirmPwdInput && toggleConfirmPwdBtn) {
    toggleConfirmPwdBtn.addEventListener('click', () => {
      const isPwd = confirmPwdInput.type === 'password';
      confirmPwdInput.type = isPwd ? 'text' : 'password';
      toggleConfirmPwdBtn.setAttribute('aria-label', isPwd ? 'Hide confirm password' : 'Show confirm password');
    });
  }

  [emailInput, pwdInput, confirmPwdInput].forEach(input => {
    if (!input) return;
    input.addEventListener('focus', () => {
      const icon = input.previousElementSibling;
      if (icon && icon.classList.contains('input-icon')) {
        icon.style.color = '#3B82F6';
      }
    });
    input.addEventListener('blur', () => {
      const icon = input.previousElementSibling;
      if (icon && icon.classList.contains('input-icon')) {
        icon.style.color = '';
      }
    });
  });

  // Handle Login Form Validation & Arrow Shooting Micro-interaction
  if (loginForm && loginSubmitBtn) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!loginForm.checkValidity()) {
        loginForm.reportValidity();
        return;
      }

      // If in Sign Up mode on login page, check password match
      if (tabSignup && tabSignup.classList.contains('active') && confirmPwdInput) {
        if (pwdInput.value !== confirmPwdInput.value) {
          confirmPwdInput.setCustomValidity('Passwords do not match');
          confirmPwdInput.reportValidity();
          return;
        } else {
          confirmPwdInput.setCustomValidity('');
        }
      }

      loginSubmitBtn.disabled = true;
      triggerSubmitArrowAnimation(loginSubmitBtn, () => {
        window.location.href = '/dashboard.html#overview';
      });
    });
  }
}

/* ==========================================================================
   17. SIGN UP PAGE INTERACTIVES
   ========================================================================== */
function initSignupPage() {
  const nameInput = document.getElementById('signup-name');
  const emailInput = document.getElementById('signup-email');
  const pwdInput = document.getElementById('signup-password');
  const confirmPwdInput = document.getElementById('signup-confirm-password');
  const togglePwdBtn = document.getElementById('toggle-signup-password-btn');
  const toggleConfirmPwdBtn = document.getElementById('toggle-signup-confirm-password-btn');
  const signupForm = document.getElementById('auth-form-panel');
  const signupSubmitBtn = document.getElementById('signup-submit-btn');

  // OTP Panel Elements (Step 2)
  const otpPanel = document.getElementById('otp-step-panel');
  const otpForm = document.getElementById('otp-form-panel');
  const otpInput = document.getElementById('otp-code-input');
  const otpSubmitBtn = document.getElementById('otp-submit-btn');
  const otpSubmitBtnText = document.getElementById('otp-submit-btn-text');
  const otpUserEmailSpan = document.getElementById('otp-user-email');
  const otpStatusMsg = document.getElementById('otp-status-message');
  const otpTimerDisplay = document.getElementById('otp-timer-display');
  const otpResendBtn = document.getElementById('otp-resend-btn');
  const resendCountdownText = document.getElementById('resend-countdown-text');

  // Password Panel Elements (Step 3)
  const passwordPanel = document.getElementById('password-step-panel');
  const passwordForm = document.getElementById('password-form-panel');
  const passwordSubmitBtn = document.getElementById('password-submit-btn');

  let otpTimerInterval = null;
  let resendTimerInterval = null;
  let otpExpiryTime = 0;

  if (pwdInput && togglePwdBtn) {
    togglePwdBtn.addEventListener('click', () => {
      const isPwd = pwdInput.type === 'password';
      pwdInput.type = isPwd ? 'text' : 'password';
      togglePwdBtn.setAttribute('aria-label', isPwd ? 'Hide password' : 'Show password');
    });
  }

  if (confirmPwdInput && toggleConfirmPwdBtn) {
    toggleConfirmPwdBtn.addEventListener('click', () => {
      const isPwd = confirmPwdInput.type === 'password';
      confirmPwdInput.type = isPwd ? 'text' : 'password';
      toggleConfirmPwdBtn.setAttribute('aria-label', isPwd ? 'Hide confirm password' : 'Show confirm password');
    });
  }

  [nameInput, emailInput, pwdInput, confirmPwdInput, otpInput].forEach(input => {
    if (!input) return;
    input.addEventListener('focus', () => {
      const icon = input.previousElementSibling;
      if (icon && icon.classList.contains('input-icon')) {
        icon.style.color = '#3B82F6';
      }
    });
    input.addEventListener('blur', () => {
      const icon = input.previousElementSibling;
      if (icon && icon.classList.contains('input-icon')) {
        icon.style.color = '';
      }
    });
    input.addEventListener('input', () => {
      if (confirmPwdInput) confirmPwdInput.setCustomValidity('');
    });
  });

  // Start 5-Minute OTP Expiry Timer
  function startOtpTimer() {
    if (otpTimerInterval) clearInterval(otpTimerInterval);
    otpExpiryTime = Date.now() + 5 * 60 * 1000; // 5 minutes

    function updateTimer() {
      const remaining = Math.max(0, Math.floor((otpExpiryTime - Date.now()) / 1000));
      const mins = String(Math.floor(remaining / 60)).padStart(2, '0');
      const secs = String(remaining % 60).padStart(2, '0');
      if (otpTimerDisplay) otpTimerDisplay.textContent = `${mins}:${secs}`;

      if (remaining <= 0) {
        clearInterval(otpTimerInterval);
        if (otpStatusMsg) {
          otpStatusMsg.className = 'otp-status-message error font-sans';
          otpStatusMsg.textContent = 'Verification code has expired (5-minute limit). Please click Resend OTP.';
        }
      }
    }
    updateTimer();
    otpTimerInterval = setInterval(updateTimer, 1000);
  }

  // Start 30-Second Resend Countdown
  function startResendCountdown() {
    if (resendTimerInterval) clearInterval(resendTimerInterval);
    let secondsLeft = 30;
    if (otpResendBtn) otpResendBtn.disabled = true;

    function updateResend() {
      if (resendCountdownText) resendCountdownText.textContent = ` (in ${secondsLeft}s)`;
      if (secondsLeft <= 0) {
        clearInterval(resendTimerInterval);
        if (otpResendBtn) otpResendBtn.disabled = false;
        if (resendCountdownText) resendCountdownText.textContent = '';
      }
      secondsLeft--;
    }
    updateResend();
    resendTimerInterval = setInterval(updateResend, 1000);
  }

  // Send OTP helper function
  async function requestOtpCode(email, name) {
    if (otpStatusMsg) {
      otpStatusMsg.className = 'otp-status-message font-sans';
      otpStatusMsg.textContent = '';
    }
    const response = await fetch('/api/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, name })
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Failed to send verification code.');
    }
    return data;
  }

  // STEP 1: Handle Name & Email Submission -> Send OTP -> Show Step 2
  if (signupForm && signupSubmitBtn) {
    signupForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      if (!signupForm.checkValidity()) {
        signupForm.reportValidity();
        return;
      }

      const email = emailInput ? emailInput.value.trim() : '';
      const name = nameInput ? nameInput.value.trim() : '';

      signupSubmitBtn.disabled = true;
      const btnText = document.getElementById('signup-submit-btn-text');
      if (btnText) btnText.textContent = 'Sending OTP...';

      try {
        await requestOtpCode(email, name);

        // Hide Step 1 Form, OAuth grid, and divider
        signupForm.style.display = 'none';
        const oauthSection = document.querySelector('.oauth-providers-grid');
        const dividerSection = document.querySelector('.login-divider');
        if (oauthSection) oauthSection.style.display = 'none';
        if (dividerSection) dividerSection.style.display = 'none';

        // Show Step 2 OTP Panel
        if (otpPanel) otpPanel.style.display = 'block';
        if (otpUserEmailSpan) otpUserEmailSpan.textContent = email;

        startOtpTimer();
        startResendCountdown();

        if (otpInput) otpInput.focus();
      } catch (err) {
        if (otpStatusMsg) {
          otpStatusMsg.className = 'otp-status-message error font-sans';
          otpStatusMsg.textContent = err.message || 'Error sending verification email. Please check your network connection.';
        } else {
          showCustomToast(err.message || 'Error sending verification email. Please check network connection.', 'error');
        }
      } finally {
        signupSubmitBtn.disabled = false;
        if (btnText) btnText.textContent = 'Next';
      }
    });
  }

  // Handle Resend OTP Button Click
  if (otpResendBtn) {
    otpResendBtn.addEventListener('click', async () => {
      const email = emailInput ? emailInput.value.trim() : '';
      const name = nameInput ? nameInput.value.trim() : '';
      if (!email) return;

      otpResendBtn.disabled = true;
      try {
        await requestOtpCode(email, name);
        if (otpStatusMsg) {
          otpStatusMsg.className = 'otp-status-message success font-sans';
          otpStatusMsg.textContent = 'New 6-digit code sent! Check your Inbox & Spam folder.';
        }
        startOtpTimer();
        startResendCountdown();
      } catch (err) {
        if (otpStatusMsg) {
          otpStatusMsg.className = 'otp-status-message error font-sans';
          otpStatusMsg.textContent = err.message;
        }
        otpResendBtn.disabled = false;
      }
    });
  }

  // STEP 2: Handle OTP Verification -> Show Step 3 (Set Password)
  if (otpForm && otpSubmitBtn) {
    otpForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = emailInput ? emailInput.value.trim() : '';
      const otp = otpInput ? otpInput.value.trim() : '';

      if (otp.length !== 6 || !/^\d{6}$/.test(otp)) {
        if (otpStatusMsg) {
          otpStatusMsg.className = 'otp-status-message error font-sans';
          otpStatusMsg.textContent = 'Please enter a valid 6-digit verification code.';
        }
        return;
      }

      otpSubmitBtn.disabled = true;
      if (otpSubmitBtnText) otpSubmitBtnText.textContent = 'Verifying...';
      if (otpStatusMsg) {
        otpStatusMsg.className = 'otp-status-message font-sans';
        otpStatusMsg.textContent = '';
      }

      try {
        const response = await fetch('/api/verify-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, otp })
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Invalid or expired verification code.');
        }

        // OTP Verified! Hide Step 2 Panel, Show Step 3 Password Panel
        if (otpPanel) otpPanel.style.display = 'none';
        if (passwordPanel) passwordPanel.style.display = 'block';
        if (pwdInput) pwdInput.focus();

        if (otpTimerInterval) clearInterval(otpTimerInterval);
        if (resendTimerInterval) clearInterval(resendTimerInterval);
      } catch (err) {
        if (otpStatusMsg) {
          otpStatusMsg.className = 'otp-status-message error font-sans';
          otpStatusMsg.textContent = err.message;
        }
      } finally {
        otpSubmitBtn.disabled = false;
        if (otpSubmitBtnText) otpSubmitBtnText.textContent = 'Verify OTP';
      }
    });
  }

  // STEP 3: Handle Password Submission -> Complete Registration -> Redirect
  if (passwordForm && passwordSubmitBtn) {
    passwordForm.addEventListener('submit', (e) => {
      e.preventDefault();

      if (pwdInput && confirmPwdInput && pwdInput.value !== confirmPwdInput.value) {
        confirmPwdInput.setCustomValidity('Passwords do not match');
        confirmPwdInput.reportValidity();
        return;
      } else if (confirmPwdInput) {
        confirmPwdInput.setCustomValidity('');
      }

      if (!passwordForm.checkValidity()) {
        passwordForm.reportValidity();
        return;
      }

      const name = nameInput ? nameInput.value.trim() : '';
      const email = emailInput ? emailInput.value.trim() : '';

      if (name) localStorage.setItem('primenode_user_name', name);
      if (email) localStorage.setItem('primenode_user_email', email);

      passwordSubmitBtn.disabled = true;
      triggerSubmitArrowAnimation(passwordSubmitBtn, () => {
        window.location.href = '/dashboard.html#overview';
      });
    });
  }
}

/* ==========================================================================
   18. CLIENT DASHBOARD DYNAMIC USER PERSONALIZATION
   ========================================================================== */
function initDashboardPage() {
  const userNameEl = document.querySelector('.user-pill-info .user-name');
  const userAvatarEl = document.querySelector('.user-pill-info .user-avatar-badge');
  const welcomeTitle = document.querySelector('.dashboard-title');
  const wrapper = document.querySelector('.dashboard-app-wrapper');
  const sidebar = document.getElementById('dashboard-sidebar');
  const toggleBtn = document.getElementById('sidebar-toggle-btn');
  const collapseBtn = document.getElementById('sidebar-collapse-btn');
  const backdrop = document.getElementById('sidebar-backdrop');

  function toggleSidebar() {
    if (window.innerWidth <= 900) {
      if (sidebar) sidebar.classList.toggle('active');
      if (backdrop) backdrop.classList.toggle('active');
    } else {
      if (wrapper) wrapper.classList.toggle('sidebar-collapsed');
    }
  }

  if (toggleBtn) toggleBtn.addEventListener('click', toggleSidebar);
  if (collapseBtn) collapseBtn.addEventListener('click', toggleSidebar);

  if (backdrop) {
    backdrop.addEventListener('click', () => {
      if (sidebar) sidebar.classList.remove('active');
      if (backdrop) backdrop.classList.remove('active');
    });
  }

  const sidebarItems = document.querySelectorAll('.sidebar-item');
  const sections = document.querySelectorAll('.dashboard-view-section');

  let currentActiveHash = '#overview';
  let previousActiveHash = '#projects';

  function generateRandomHashToken(prefix = 'pn_req') {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let token = '';
    for (let i = 0; i < 10; i++) {
      token += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return `${prefix}_${token}`;
  }

  let activeRequestId = '';

  function switchDashboardView(targetHash) {
    const rawHash = (targetHash || window.location.hash || '#overview').replace('#', '');
    const cleanHash = rawHash.split('?')[0].split('&')[0];

    if (cleanHash !== 'create-project' && cleanHash !== 'request-quote' && cleanHash !== currentActiveHash.replace('#', '').split('?')[0]) {
      previousActiveHash = currentActiveHash;
    }
    currentActiveHash = `#${rawHash}`;

    const sectionId = `section-${cleanHash}`;
    let targetSection = document.getElementById(sectionId);
    if (!targetSection) targetSection = document.getElementById('section-overview');

    sections.forEach(sec => {
      sec.style.display = 'none';
      sec.classList.remove('active');
    });

    if (targetSection) {
      targetSection.style.display = 'block';
      targetSection.classList.add('active');
      targetSection.querySelectorAll('.view-title, .showcase-title').forEach(el => {
        if (!el.dataset.fluidProcessed) {
          registerElementForFluidEffect(el);
        }
      });
    }

    sidebarItems.forEach(item => {
      const href = item.getAttribute('href');
      const isMatch = href === `#${cleanHash}` || 
        (href === '#projects' && (cleanHash === 'create-project' || cleanHash === 'request-quote')) ||
        (href === '#custom-setup' && cleanHash === 'custom-setup') ||
        (href === '#overview' && cleanHash === 'overview');
      item.classList.toggle('active', isMatch);
    });

    if (window.innerWidth <= 900 && sidebar && backdrop) {
      sidebar.classList.remove('active');
      backdrop.classList.remove('active');
    }
  }

  // Bind all Create Project triggers across views
  const createProjBtns = document.querySelectorAll('.btn-create-project-empty, .btn-create-project');
  createProjBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const token = generateRandomHashToken('pn_create');
      window.location.hash = `#create-project?session=${token}`;
      switchDashboardView(`#create-project?session=${token}`);
      const inputEl = document.getElementById('project-name-input');
      if (inputEl) {
        setTimeout(() => inputEl.focus(), 100);
      }
    });
  });

  // Bind Back button on Create Project screen
  const backBtn = document.getElementById('btn-back-to-previous');
  if (backBtn) {
    backBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const targetHash = previousActiveHash || '#projects';
      window.location.hash = targetHash;
      switchDashboardView(targetHash);
    });
  }

  // Handle Project Type selection & transition to Request Quote screen with dynamic random token
  const createProjectForm = document.getElementById('create-project-form');
  const projectNameInput = document.getElementById('project-name-input');
  const projectDescInput = document.getElementById('project-description-input');

  const quoteServiceHeading = document.getElementById('quote-service-heading');
  const quoteServiceTitleInput = document.getElementById('quote-service-title-input');
  const quoteContactName = document.getElementById('quote-contact-name');
  const quoteContactEmail = document.getElementById('quote-contact-email');
  const quoteContactPhone = document.getElementById('quote-contact-phone');
  const quoteDetailedDesc = document.getElementById('quote-detailed-description');
  const requestQuoteForm = document.getElementById('request-quote-form');
  const sendQuoteSubmitBtn = document.getElementById('btn-send-quote-email');
  const sendQuoteBtnText = document.getElementById('btn-send-quote-text');

  let activeProjectName = '';
  let activeServiceTitle = '';

  if (createProjectForm) {
    createProjectForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const projName = projectNameInput ? (projectNameInput.value.trim() || 'New Project') : 'New Project';
      const initialDesc = projectDescInput ? projectDescInput.value.trim() : '';
      const selectedType = document.querySelector('input[name="project-type"]:checked');
      const typeVal = selectedType ? selectedType.value : 'webapp';

      let typeLabel = 'Web Application';

      if (typeVal === 'resume') {
        typeLabel = 'ATS Resume Page';
      } else if (typeVal === 'landing') {
        typeLabel = 'Business Landing Page';
      } else if (typeVal === 'webapp') {
        typeLabel = 'Web Application';
      } else if (typeVal === 'custom') {
        typeLabel = 'Custom Setup';
        const customEmailEl = document.getElementById('custom-setup-email');
        const customDescEl = document.getElementById('custom-setup-description');
        const savedEmail = localStorage.getItem('primenode_user_email') || '';
        if (customEmailEl && !customEmailEl.value) customEmailEl.value = savedEmail;
        if (customDescEl && initialDesc) customDescEl.value = initialDesc;

        window.location.hash = '#custom-setup';
        switchDashboardView('#custom-setup');
        return;
      }

      activeProjectName = projName;
      activeServiceTitle = typeLabel;
      activeRequestId = generateRandomHashToken('req_pn');

      if (quoteServiceHeading) {
        quoteServiceHeading.textContent = `Get Quote for: ${typeLabel}`;
      }
      if (quoteServiceTitleInput) {
        quoteServiceTitleInput.value = `${typeLabel} (${projName}) [ID: ${activeRequestId}]`;
      }

      // Prefill contact details from logged-in user state
      const savedName = localStorage.getItem('primenode_user_name') || '';
      const savedEmail = localStorage.getItem('primenode_user_email') || '';

      if (quoteContactName && !quoteContactName.value) quoteContactName.value = savedName;
      if (quoteContactEmail && !quoteContactEmail.value) quoteContactEmail.value = savedEmail;
      if (quoteDetailedDesc && initialDesc && !quoteDetailedDesc.value) {
        quoteDetailedDesc.value = `Project Title: ${projName}\nTracking ID: ${activeRequestId}\nInitial Brief: ${initialDesc}`;
      }

      // Change screen to Request Quote section with dynamic unique hash token
      const targetUrlHash = `#request-quote?id=${activeRequestId}`;
      window.location.hash = targetUrlHash;
      switchDashboardView(targetUrlHash);
    });
  }

  // Handle Request Quote Form submission -> send mail to primenodeautomations@gmail.com
  if (requestQuoteForm) {
    requestQuoteForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      if (!requestQuoteForm.checkValidity()) {
        requestQuoteForm.reportValidity();
        return;
      }

      const cName = quoteContactName ? quoteContactName.value.trim() : '';
      const cEmail = quoteContactEmail ? quoteContactEmail.value.trim() : '';
      const cPhone = quoteContactPhone ? quoteContactPhone.value.trim() : '';
      const cDesc = quoteDetailedDesc ? quoteDetailedDesc.value.trim() : '';

      if (sendQuoteSubmitBtn) sendQuoteSubmitBtn.disabled = true;
      if (sendQuoteBtnText) sendQuoteBtnText.textContent = 'Sending Request...';

      try {
        const reqToken = activeRequestId || generateRandomHashToken('req_pn');
        const response = await fetch('/api/send-quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            service: activeServiceTitle || 'Custom Web Service',
            projectName: activeProjectName || 'New Project',
            contactName: cName,
            contactEmail: cEmail,
            contactPhone: cPhone,
            detailedDescription: cDesc,
            requestId: reqToken
          })
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Failed to submit quote request.');
        }

        // Save project into local database storage
        const newProj = {
          id: reqToken,
          name: activeProjectName || activeServiceTitle || 'New Project',
          service: activeServiceTitle || 'Custom Web Service',
          description: cDesc,
          contactName: cName,
          contactEmail: cEmail,
          contactPhone: cPhone,
          status: 'Developing',
          date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        };

        try {
          const stored = localStorage.getItem('primenode_projects');
          const list = stored ? JSON.parse(stored) : [];
          list.unshift(newProj);
          localStorage.setItem('primenode_projects', JSON.stringify(list));
        } catch (err) {
          console.error('Error saving local project:', err);
        }

        showCustomToast('Project registered & quote request sent to bharadwajkolluru555@gmail.com!', 'success');
        requestQuoteForm.reset();
        
        await loadAndRenderProjects();
        window.location.hash = '#projects';
        switchDashboardView('#projects');
      } catch (err) {
        showCustomToast(err.message || 'Error submitting quote request. Please try again.', 'error');
      } finally {
        if (sendQuoteSubmitBtn) sendQuoteSubmitBtn.disabled = false;
        if (sendQuoteBtnText) sendQuoteBtnText.textContent = 'Get Quote';
      }
    });
  }

  // Handle Custom Setup Form submission -> format details to form & open default mail client
  const customSetupForm = document.getElementById('custom-setup-form');
  const customSetupEmailInput = document.getElementById('custom-setup-email');
  const customSetupDescInput = document.getElementById('custom-setup-description');
  const customSetupSubmitBtn = document.getElementById('btn-custom-setup-submit');

  if (customSetupForm) {
    const savedUserEmail = localStorage.getItem('primenode_user_email') || '';
    if (customSetupEmailInput && !customSetupEmailInput.value) {
      customSetupEmailInput.value = savedUserEmail;
    }

    if (customSetupSubmitBtn) {
      customSetupSubmitBtn.addEventListener('click', () => {
        customSetupSubmitBtn.classList.add('flying-active');
        const icon = customSetupSubmitBtn.querySelector('.flying-arrow-icon');
        if (icon) icon.classList.add('flying-active');
      });
    }

    customSetupForm.addEventListener('submit', (e) => {
      e.preventDefault();

      if (!customSetupForm.checkValidity()) {
        customSetupForm.reportValidity();
        return;
      }

      const emailVal = customSetupEmailInput ? customSetupEmailInput.value.trim() : '';
      const descVal = customSetupDescInput ? customSetupDescInput.value.trim() : '';

      if (!emailVal || !descVal) {
        showCustomToast('Please enter both your email address and setup description.', 'error');
        return;
      }

      // 1. Trigger Flying Arrow Animation immediately
      if (customSetupSubmitBtn) {
        customSetupSubmitBtn.classList.add('flying-active');
        const icon = customSetupSubmitBtn.querySelector('.flying-arrow-icon');
        if (icon) icon.classList.add('flying-active');
      }

      const reqToken = generateRandomHashToken('pn_custom');
      const nowStr = new Date().toLocaleString('en-US', {
        dateStyle: 'full',
        timeStyle: 'short'
      });

      const formattedForm = 
`==================================================
PRIME NODE AUTOMATIONS - CUSTOM SETUP REQUEST FORM
==================================================

CLIENT EMAIL:
${emailVal}

REQUEST DATE & TIME:
${nowStr}

TRACKING REF CODE:
${reqToken}

--------------------------------------------------
CUSTOM SETUP DESCRIPTION & REQUIREMENTS:
--------------------------------------------------
${descVal}

--------------------------------------------------
WORKFLOW ROUTING & SYSTEM DATA:
- Recipient: Prime Node Automations (primenodeautomations@gmail.com)
- Environment: Custom Edge & AI Infrastructure
- Priority: High / Engineering Queue
==================================================`;

      const subjectText = `Custom Setup Request [${reqToken}] - ${emailVal}`;
      const mailtoUrl = `mailto:primenodeautomations@gmail.com?subject=${encodeURIComponent(subjectText)}&body=${encodeURIComponent(formattedForm)}`;

      // 2. Open Mail Application SYNCHRONOUSLY so browsers never block the user action
      const mailLink = document.createElement('a');
      mailLink.href = mailtoUrl;
      mailLink.setAttribute('rel', 'noopener noreferrer');
      document.body.appendChild(mailLink);
      mailLink.click();
      document.body.removeChild(mailLink);

      showCustomToast('Opening mail client with your formatted Custom Setup form...', 'success');

      // 3. Save to local storage project list
      const newProj = {
        id: reqToken,
        name: `Custom Setup (${emailVal.split('@')[0]})`,
        service: 'Custom Setup',
        description: descVal,
        contactEmail: emailVal,
        contactName: emailVal.split('@')[0],
        status: 'Developing',
        date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      };

      try {
        const stored = localStorage.getItem('primenode_projects');
        const list = stored ? JSON.parse(stored) : [];
        list.unshift(newProj);
        localStorage.setItem('primenode_projects', JSON.stringify(list));
      } catch (err) {
        console.error('Error saving local custom setup project:', err);
      }

      // 4. Background sync with backend
      fetch('/api/send-quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service: 'Custom Setup',
          projectName: `Custom Setup (${reqToken})`,
          contactName: emailVal.split('@')[0],
          contactEmail: emailVal,
          contactPhone: 'N/A (Custom Setup)',
          detailedDescription: descVal,
          requestId: reqToken
        })
      }).catch(err => console.error(err));

      loadAndRenderProjects();
    });
  }

/* ==========================================================================
   19. MAIN LANDING PAGE CUSTOM SETUP BLUEPRINT FORM HANDLER
   ========================================================================== */
function initMainSiteCustomSetupForm() {
  const form = document.getElementById('main-site-custom-setup-form');
  const emailInput = document.getElementById('main-custom-email');
  const descInput = document.getElementById('main-custom-desc');
  const submitBtn = document.getElementById('btn-main-custom-setup-submit');

  if (!form) return;

  if (submitBtn) {
    submitBtn.addEventListener('click', () => {
      submitBtn.classList.add('flying-active');
      const icon = submitBtn.querySelector('.flying-arrow-icon');
      if (icon) icon.classList.add('flying-active');
    });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const emailVal = emailInput ? emailInput.value.trim() : '';
    const descVal = descInput ? descInput.value.trim() : '';

    if (!emailVal || !descVal) {
      showCustomToast('Please enter both your work email and project details.', 'error');
      return;
    }

    if (submitBtn) {
      submitBtn.classList.add('flying-active');
      const icon = submitBtn.querySelector('.flying-arrow-icon');
      if (icon) icon.classList.add('flying-active');
    }

    const reqToken = `pn_custom_${Math.random().toString(36).substring(2, 10)}`;
    const nowStr = new Date().toLocaleString('en-US', {
      dateStyle: 'full',
      timeStyle: 'short'
    });

    const formattedForm = 
`==================================================
PRIME NODE AUTOMATIONS - CUSTOM BLUEPRINT INQUIRY
==================================================

CLIENT EMAIL:
${emailVal}

INQUIRY DATE & TIME:
${nowStr}

TRACKING REF CODE:
${reqToken}

--------------------------------------------------
CUSTOM SPECIFICATIONS & KEY INTEGRATIONS:
--------------------------------------------------
${descVal}

--------------------------------------------------
ENGINEERING ROUTING:
- Recipient: Prime Node Automations (primenodeautomations@gmail.com)
- Environment: Custom Plan Blueprint Engine
==================================================`;

    const subjectText = `Custom Setup Blueprint Inquiry [${reqToken}] - ${emailVal}`;
    const mailtoUrl = `mailto:primenodeautomations@gmail.com?subject=${encodeURIComponent(subjectText)}&body=${encodeURIComponent(formattedForm)}`;

    // Open mail application synchronously
    const mailLink = document.createElement('a');
    mailLink.href = mailtoUrl;
    mailLink.setAttribute('rel', 'noopener noreferrer');
    document.body.appendChild(mailLink);
    mailLink.click();
    document.body.removeChild(mailLink);

    showCustomToast('Opening mail application with formatted Custom Blueprint Inquiry...', 'success');

    // Background sync with backend
    fetch('/api/send-quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service: 'Custom Setup Blueprint',
        projectName: `Custom Blueprint (${reqToken})`,
        contactName: emailVal.split('@')[0],
        contactEmail: emailVal,
        contactPhone: 'N/A (Main Landing)',
        detailedDescription: descVal,
        requestId: reqToken
      })
    }).catch(err => console.error(err));
  });
}

  // Persistent Project Database Loader & Renderer
  async function loadAndRenderProjects() {
    let projects = [];

    try {
      const res = await fetch('/api/projects');
      if (res.ok) {
        const data = await res.json();
        if (data.projects && Array.isArray(data.projects)) {
          projects = data.projects;
        }
      }
    } catch (e) {}

    // Auto purge projects for user bharadwajkolluru777
    try {
      await fetch('/api/projects', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userEmail: 'bharadwajkolluru777' })
      });
    } catch (e) {}

    try {
      const localData = localStorage.getItem('primenode_projects');
      if (localData) {
        let parsed = JSON.parse(localData);
        if (Array.isArray(parsed)) {
          parsed = parsed.filter(p => {
            const e = (p.contactEmail || '').toLowerCase();
            const n = (p.contactName || '').toLowerCase();
            return !e.includes('bharadwajkolluru777') && !n.includes('bharadwajkolluru777');
          });
          localStorage.setItem('primenode_projects', JSON.stringify(parsed));
          projects = parsed;
        }
      }
    } catch (e) {}

    const hostedCountEl = document.getElementById('stat-hosted-projects-count');
    const hostedSubEl = document.getElementById('stat-hosted-projects-sub');
    const devCountEl = document.getElementById('stat-developing-projects-count');
    const devSubEl = document.getElementById('stat-developing-projects-sub');

    const totalProjects = projects.length;
    const liveProjects = projects.filter(p => p.status === 'Live').length;
    const developingProjects = totalProjects - liveProjects;

    if (hostedCountEl) hostedCountEl.textContent = liveProjects;
    if (hostedSubEl) hostedSubEl.textContent = liveProjects > 0 ? `${liveProjects} active live deployment(s)` : 'No live deployments yet';

    if (devCountEl) devCountEl.textContent = developingProjects;
    if (devSubEl) devSubEl.textContent = developingProjects > 0 ? `${developingProjects} project(s) in active pipeline` : 'No builds in pipeline';

    const emptyCard = document.getElementById('projects-empty-card');
    const listGrid = document.getElementById('projects-list-grid');

    if (!listGrid) return;

    if (totalProjects === 0) {
      if (emptyCard) emptyCard.style.display = 'block';
      listGrid.style.display = 'none';
      listGrid.innerHTML = '';
    } else {
      if (emptyCard) emptyCard.style.display = 'none';
      listGrid.style.display = 'grid';

      listGrid.innerHTML = projects.map(proj => `
        <div class="project-item-card">
          <div>
            <div class="project-card-header">
              <h3 class="project-card-title font-serif">${escapeHtml(proj.name)}</h3>
              <span class="project-card-badge status-${(proj.status || 'developing').toLowerCase()}">${escapeHtml(proj.status || 'Developing')}</span>
            </div>
            <div class="project-card-service-pill">${escapeHtml(proj.service || 'Web Application')}</div>
            <p class="project-card-desc">${escapeHtml(proj.description || 'Custom project architecture and build in development pipeline.')}</p>
          </div>
          <div class="project-card-footer">
            <span class="project-tracking-code">${escapeHtml(proj.id || 'pn_project')}</span>
            <div>
              <span class="project-date">${escapeHtml(proj.date || 'Sep 2026')}</span>
              <button class="btn-delete-project" data-project-id="${escapeHtml(proj.id)}">Delete</button>
            </div>
          </div>
        </div>
      `).join('');

      listGrid.querySelectorAll('.btn-delete-project').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const pId = btn.getAttribute('data-project-id');
          if (pId) deleteProject(pId);
        });
      });
    }
  }

  async function deleteProject(projectId) {
    try {
      await fetch('/api/projects', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: projectId })
      });
    } catch (e) {}

    try {
      const localData = localStorage.getItem('primenode_projects');
      if (localData) {
        let list = JSON.parse(localData);
        if (Array.isArray(list)) {
          list = list.filter(p => p.id !== projectId);
          localStorage.setItem('primenode_projects', JSON.stringify(list));
        }
      }
    } catch (e) {}

    showCustomToast('Project deleted successfully.', 'info');
    await loadAndRenderProjects();
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  loadAndRenderProjects();

  sidebarItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const href = item.getAttribute('href');
      window.location.hash = href;
      switchDashboardView(href);
    });
  });

  const initialHash = window.location.hash || '#overview';
  switchDashboardView(initialHash);

  const storedName = localStorage.getItem('primenode_user_name');
  if (storedName) {
    if (userNameEl) userNameEl.textContent = storedName;
    if (userAvatarEl) {
      const parts = storedName.trim().split(/\s+/);
      const initials = parts.length > 1 
        ? (parts[0][0] + parts[1][0]).toUpperCase() 
        : storedName.slice(0, 2).toUpperCase();
      userAvatarEl.textContent = initials;
    }
    if (welcomeTitle) {
      welcomeTitle.innerHTML = `Welcome to your <em class="highlight-italic">dashboard, ${storedName}.</em>`;
      delete welcomeTitle.dataset.fluidProcessed;
      registerElementForFluidEffect(welcomeTitle);
    }
  }
}










