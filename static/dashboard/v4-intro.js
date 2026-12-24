/*
  PulseTrack v4.0 — Post-Login Expanding Hero Reveal (Italianno Calligraphy Edition)
  - Fixes Beat 1 clipped logo (logo & copy are now fixed-centered independently so
    the Pulse Core icon sits dead-center inside the small expanding frame on Frame 0!).
  - Uses Google Font "Italianno" (graceful connected cursive) with Priestacy &
    Great Vibes fallbacks; keeps Unibody 8 strictly untouched for PulseTrack branding.
  - True dual-layer pen-writing feel:
      Phase 2a: Crisp SVG stroke-dasharray lead trace + organic wavy ink mask reveals
                "Welcome, [First Name]" in solid White (Dark) / Deep Navy-Ink (Light)
                with a subtle royal-blue highlight & moving pen-tip cursor.
      Phase 2b: Colorful editorial wave sweeps left-to-right across the lettering
                alongside a finishing flourish underline & motivational sub-line.
  - Beats 3–5: Coalesce -> glossy colorful ink drop ball -> ground drop, squash,
    ripple & bounce -> curved arc to top-right Profile tab -> radial bloom unlock.
*/
(function () {
  const INTRO_SEEN_KEY = "pulsetrack_v4_intro_seen";
  const INTRO_LOCK_KEY = "pt_post_login_intro";
  const MOTIVATION_LINES = [
    "Small steps today, calmer semesters ahead.",
    "Consistency beats intensity — one class at a time.",
    "Clear schedules make room for deeper focus.",
    "Show up steadily. Your future self will thank you.",
  ];

  function shouldPlayIntro() {
    return document.documentElement.classList.contains("pt-intro-lock");
  }

  function clearIntroLock() {
    document.documentElement.classList.remove("pt-intro-lock");
    try {
      sessionStorage.removeItem(INTRO_LOCK_KEY);
      sessionStorage.setItem(INTRO_SEEN_KEY, "1");
    } catch (_) {}
  }

  function escapeSvgText(str) {
    return String(str || "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  async function waitForRealFirstName(timeoutMs = 900) {
    const start = performance.now();
    let fetchedName = "";
    const mePromise = fetch("/api/auth/me", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const raw = d && d.user && d.user.name ? String(d.user.name).trim() : "";
        if (raw) fetchedName = raw.split(/\s+/)[0];
      })
      .catch(() => {});

    while (performance.now() - start < timeoutMs) {
      if (fetchedName) return fetchedName;
      const domName = (document.getElementById("hdr-user-name")?.textContent || "").trim();
      if (domName && domName !== "Student") return domName.split(/\s+/)[0];
      await new Promise((r) => setTimeout(r, 40));
    }
    await Promise.race([mePromise, new Promise((r) => setTimeout(r, 120))]);
    const domName = (document.getElementById("hdr-user-name")?.textContent || "").trim();
    return fetchedName || (domName && domName !== "Student" ? domName.split(/\s+/)[0] : "Student");
  }

  function playPostLoginIntro() {
    const prefersReduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      clearIntroLock();
      document.body.classList.add("dash-cards-reveal");
      return;
    }

    if (document.getElementById("pt-intro-overlay")) return;

    const line = MOTIVATION_LINES[Math.floor(Math.random() * MOTIVATION_LINES.length)];
    const isLight = document.documentElement.getAttribute("data-theme") === "light";

    // Dark Mode: pure White ink; Light Mode: deep navy-blue ink (inspired by reference!)
    const baseInk = isLight ? "#182342" : "#FFFFFF";
    const strokeLead = isLight ? "#3B62C4" : "#9CC0FF";
    const subInk = isLight ? "#5A4F46" : "#B8AFA4";

    const overlay = document.createElement("div");
    overlay.id = "pt-intro-overlay";
    overlay.className = "pt-intro-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-label", "Welcome to PulseTrack");

    overlay.innerHTML = `
      <div class="pt-intro-backdrop" id="pt-intro-backdrop" aria-hidden="true"></div>
      <div class="pt-intro-stage" id="pt-intro-stage">
        <!-- Beat 1: Dead-center animated Pulse Core Mark (fixed-centered independently!) -->
        <div class="pt-intro-logo-box" id="pt-intro-logo">
          <svg viewBox="0 0 512 512" class="pt-intro-logo-svg" aria-hidden="true">
            <rect id="pt-logo-rect" x="54" y="54" width="404" height="404" rx="91" fill="none" stroke="${isLight ? "#695A49" : "#A69D91"}" stroke-width="14" stroke-dasharray="1500" stroke-dashoffset="1500" />
            <path id="pt-logo-pulse" d="M112 258 H183 L218 185 L258 327 L299 224 L326 258 H400" fill="none" stroke="${isLight ? "#D96B43" : "#E5A95C"}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="560" stroke-dashoffset="560" />
          </svg>
        </div>

        <!-- Beat 2: Italianno Connected Cursive Handwriting (Stroke Lead + Ink Fill + Colorful Wave) -->
        <div class="pt-intro-copy" id="pt-intro-copy">
          <svg class="pt-intro-handwrite" id="pt-hw-svg" viewBox="0 0 1000 220" aria-hidden="true">
            <defs>
              <!-- Organic wavy pen-write mask (Phase 2a) -->
              <clipPath id="pt-hw-write-clip">
                <path id="pt-hw-write-path" d="M-40,0 L-40,220 L-40,220 L-40,0 Z" />
              </clipPath>

              <!-- Slightly leading stroke-trace mask so nib outline leads filled ink -->
              <clipPath id="pt-hw-lead-clip">
                <path id="pt-hw-lead-path" d="M-40,0 L-40,220 L-40,220 L-40,0 Z" />
              </clipPath>

              <!-- Colorful Wave Sweep mask (Phase 2b) -->
              <clipPath id="pt-hw-wave-clip">
                <path id="pt-hw-wave-path" d="M-60,0 L-60,220 L-60,220 L-60,0 Z" />
              </clipPath>

              <!-- Harmonized PulseTrack palette with subtle royal-blue highlight from reference -->
              <linearGradient id="pt-wave-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#E5A95C" />
                <stop offset="26%" stop-color="#E07A5F" />
                <stop offset="52%" stop-color="#5B8FD9" />
                <stop offset="76%" stop-color="#7BC09D" />
                <stop offset="100%" stop-color="#79A9C9" />
              </linearGradient>

              <filter id="pt-hw-soft-shadow" x="-5%" y="-12%" width="110%" height="124%">
                <feGaussianBlur in="SourceAlpha" stdDeviation="2.2" result="blur" />
                <feOffset in="blur" dx="0" dy="2" result="off" />
                <feComponentTransfer in="off" result="soft">
                  <feFuncA type="linear" slope="0.18" />
                </feComponentTransfer>
                <feMerge>
                  <feMergeNode in="soft" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <!-- Layer 0: Subtle calligraphic lead outline running slightly ahead of filled ink -->
            <text
              id="pt-hw-stroke-text"
              x="500" y="142" text-anchor="middle"
              class="pt-hw-text"
              fill="none"
              stroke="${strokeLead}"
              stroke-width="2.2"
              stroke-linejoin="round"
              stroke-linecap="round"
              opacity="0.72"
              clip-path="url(#pt-hw-lead-clip)"
            >Welcome</text>

            <!-- Layer A: Crisp solid White (Dark) / Deep Navy-Blue (Light) Italianno Ink -->
            <text
              id="pt-hw-base-text"
              x="500" y="142" text-anchor="middle"
              class="pt-hw-text"
              fill="${baseInk}"
              filter="url(#pt-hw-soft-shadow)"
              clip-path="url(#pt-hw-write-clip)"
            >Welcome</text>

            <!-- Layer B: Colorful Wave sweeping gracefully across the exact same Italianno strokes -->
            <text
              id="pt-hw-wave-text"
              x="500" y="142" text-anchor="middle"
              class="pt-hw-text"
              fill="url(#pt-wave-grad)"
              clip-path="url(#pt-hw-wave-clip)"
            >Welcome</text>

            <!-- Moving Fountain-Pen Nib Tip + Soft Royal-Blue Halo -->
            <circle id="pt-hw-nib-halo" cx="120" cy="110" r="16" fill="${strokeLead}" opacity="0" />
            <circle id="pt-hw-nib" cx="120" cy="110" r="4.5" fill="${isLight ? "#2E54B8" : "#FFE6B0"}" opacity="0" />

            <!-- Smooth Finishing Flourish Underline -->
            <path
              id="pt-hw-underline"
              d="M200,176 Q500,202 800,168"
              fill="none"
              stroke="url(#pt-wave-grad)"
              stroke-width="3.2"
              stroke-linecap="round"
              stroke-dasharray="680"
              stroke-dashoffset="680"
            />
          </svg>
          <p class="pt-intro-motive" id="pt-intro-motive" style="color:${subInk};">${escapeSvgText(line)}</p>
        </div>

        <button type="button" class="pt-intro-skip" id="pt-intro-skip">Skip &rarr;</button>
      </div>

      <!-- Beat 3 Ground Impact Ripple -->
      <div class="pt-ground-ripple" id="pt-ground-ripple" aria-hidden="true"></div>
      <!-- Beat 3 & 4: Glossy Colorful Ink Drop Ball -->
      <div class="pt-ink-drop" id="pt-ink-drop" aria-hidden="true"></div>
      <!-- Beat 5: Expanding Colorful Ink-Spot Bloom from Profile Tab -->
      <div class="pt-ink-bloom" id="pt-ink-bloom" aria-hidden="true"></div>
    `;

    document.body.appendChild(overlay);
    document.body.classList.add("is-intro-playing");

    const backdrop = overlay.querySelector("#pt-intro-backdrop");
    const stage = overlay.querySelector("#pt-intro-stage");
    const logo = overlay.querySelector("#pt-intro-logo");
    const logoRect = overlay.querySelector("#pt-logo-rect");
    const logoPulse = overlay.querySelector("#pt-logo-pulse");
    const copy = overlay.querySelector("#pt-intro-copy");
    const hwStroke = overlay.querySelector("#pt-hw-stroke-text");
    const hwBase = overlay.querySelector("#pt-hw-base-text");
    const hwWave = overlay.querySelector("#pt-hw-wave-text");
    const hwLeadPath = overlay.querySelector("#pt-hw-lead-path");
    const hwWritePath = overlay.querySelector("#pt-hw-write-path");
    const hwWavePath = overlay.querySelector("#pt-hw-wave-path");
    const hwNib = overlay.querySelector("#pt-hw-nib");
    const hwNibHalo = overlay.querySelector("#pt-hw-nib-halo");
    const hwUnder = overlay.querySelector("#pt-hw-underline");
    const motive = overlay.querySelector("#pt-intro-motive");
    const ripple = overlay.querySelector("#pt-ground-ripple");
    const drop = overlay.querySelector("#pt-ink-drop");
    const bloom = overlay.querySelector("#pt-ink-bloom");
    const skipBtn = overlay.querySelector("#pt-intro-skip");

    let cancelled = false;
    const timers = [];
    const specks = [];

    const finish = () => {
      if (cancelled) return;
      cancelled = true;
      timers.forEach((t) => clearTimeout(t));
      specks.forEach((el) => el.remove());
      if (window.gsap) {
        window.gsap.killTweensOf([stage, logo, copy, motive, drop, bloom, backdrop, ripple]);
      }
      clearIntroLock();
      overlay.remove();
      document.body.classList.remove("is-intro-playing");
      document.body.classList.add("dash-cards-reveal");
    };

    skipBtn.addEventListener("click", finish);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay || e.target === stage) finish();
    });

    const getAvatarCenter = () => {
      const av = document.getElementById("hdr-avatar") || document.getElementById("hdr-profile-btn");
      if (!av) return { x: window.innerWidth - 52, y: 42 };
      const r = av.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return { x: window.innerWidth - 52, y: 42 };
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };

    const SPECK_COLORS = ["#E5A95C", "#E07A5F", "#5B8FD9", "#7BC09D", "#79A9C9"];
    const spawnSpeck = (x, y, vx = 0, vy = 0, size = 8, dur = 420) => {
      const sp = document.createElement("span");
      sp.className = "pt-arc-speck";
      sp.style.left = `${x.toFixed(1)}px`;
      sp.style.top = `${y.toFixed(1)}px`;
      sp.style.width = `${size}px`;
      sp.style.height = `${size}px`;
      sp.style.background = SPECK_COLORS[Math.floor(Math.random() * SPECK_COLORS.length)];
      overlay.appendChild(sp);
      specks.push(sp);
      sp.animate(
        [
          { transform: "translate(-50%, -50%) scale(1)", opacity: 0.85 },
          { transform: `translate(calc(-50% + ${vx.toFixed(1)}px), calc(-50% + ${vy.toFixed(1)}px)) scale(0.1)`, opacity: 0 },
        ],
        { duration: dur, easing: "ease-out" }
      ).onfinish = () => sp.remove();
    };

    const buildWaveEdgePath = (edgeX, phase, amp = 14) => {
      const pts = [];
      for (let y = 0; y <= 220; y += 22) {
        const wx = edgeX + Math.sin(phase + y * 0.04) * amp;
        pts.push(`${wx.toFixed(1)},${y}`);
      }
      return `M-60,0 L${pts.join(" L")} L-60,220 Z`;
    };

    const fontReady =
      document.fonts && document.fonts.load
        ? Promise.race([
            document.fonts.load('400 144px "Italianno"'),
            new Promise((r) => setTimeout(r, 900)),
          ])
        : Promise.resolve();

    const nameReady = waitForRealFirstName(900);

    // Beat 1 (0 -> 1.38s): Crisp Pulse Core stroke-draw DEAD-CENTER in small frame -> expands smoothly!
    const drawLogoStart = performance.now();
    const drawLogo = (now) => {
      if (cancelled) return;
      const p = Math.min(1, (now - drawLogoStart) / 680);
      const eased = 1 - Math.pow(1 - p, 2.4);
      logoRect.setAttribute("stroke-dashoffset", (1500 * (1 - eased)).toFixed(1));
      const pp = Math.max(0, Math.min(1, (p - 0.1) / 0.9));
      logoPulse.setAttribute("stroke-dashoffset", (560 * (1 - pp)).toFixed(1));
      if (p < 1) requestAnimationFrame(drawLogo);
    };
    requestAnimationFrame(drawLogo);

    timers.push(setTimeout(() => {
      if (cancelled) return;
      logo.classList.add("is-pulse");
    }, 620));

    timers.push(setTimeout(() => {
      if (cancelled) return;
      stage.classList.add("is-expanded");
      logo.classList.add("is-faded");
    }, 900));

    // Beat 2 (1.38s -> 4.35s): Italianno pen-writing (White/Navy) -> Colorful Wave -> Flourish!
    timers.push(setTimeout(async () => {
      if (cancelled) return;
      const [firstName] = await Promise.all([nameReady, fontReady]);
      if (cancelled) return;

      const label = `Welcome, ${firstName}`;
      hwStroke.textContent = label;
      hwBase.textContent = label;
      hwWave.textContent = label;
      copy.classList.add("is-visible");

      let xStart = 100;
      let xEnd = 900;
      let midY = 114;
      try {
        const bb = hwBase.getBBox();
        if (bb.width > 12) {
          xStart = Math.max(0, bb.x - 24);
          xEnd = Math.min(1000, bb.x + bb.width + 32);
          midY = bb.y + bb.height * 0.56;
          const uL = Math.max(80, bb.x + 12);
          const uR = Math.min(920, bb.x + bb.width - 12);
          const uM = (uL + uR) / 2;
          hwUnder.setAttribute(
            "d",
            `M${uL.toFixed(0)},${(bb.y + bb.height + 10).toFixed(0)} Q${uM.toFixed(0)},${(bb.y + bb.height + 34).toFixed(0)} ${uR.toFixed(0)},${(bb.y + bb.height + 6).toFixed(0)}`
          );
        }
      } catch (_) {}

      const underLen = hwUnder.getTotalLength ? Math.ceil(hwUnder.getTotalLength()) : 680;
      hwUnder.setAttribute("stroke-dasharray", String(underLen));
      hwUnder.setAttribute("stroke-dashoffset", String(underLen));

      hwNib.setAttribute("opacity", "1");
      hwNibHalo.setAttribute("opacity", "0.28");

      // Phase 2a: Progressive pen-stroke write in White (Dark) / Deep Navy-Blue (Light)
      // with slight natural speed modulation (pen slows on curved joins & loops!)
      const writeStart = performance.now();
      const writeDur = 1480;
      const writeBase = (now) => {
        if (cancelled) return;
        const raw = Math.min(1, (now - writeStart) / writeDur);
        const eased = raw - Math.sin(raw * Math.PI * 2) * 0.035;
        const p = Math.max(0, Math.min(1, eased));
        const fillX = xStart + (xEnd - xStart) * p;
        const leadX = Math.min(1020, fillX + 34 * (1 - raw * 0.6));
        const nibY = midY + Math.sin(raw * Math.PI * 13) * 20 * (1 - raw * 0.25);

        hwLeadPath.setAttribute("d", buildWaveEdgePath(leadX, raw * 9, 10));
        hwWritePath.setAttribute("d", buildWaveEdgePath(fillX, raw * 8, 12));
        hwNib.setAttribute("cx", fillX.toFixed(1));
        hwNib.setAttribute("cy", nibY.toFixed(1));
        hwNibHalo.setAttribute("cx", fillX.toFixed(1));
        hwNibHalo.setAttribute("cy", nibY.toFixed(1));

        if (raw < 1) {
          requestAnimationFrame(writeBase);
        } else {
          hwLeadPath.setAttribute("d", "M-60,0 L1060,0 L1060,220 L-60,220 Z");
          hwWritePath.setAttribute("d", "M-60,0 L1060,0 L1060,220 L-60,220 Z");
          hwNib.setAttribute("opacity", "0");
          hwNibHalo.setAttribute("opacity", "0");
        }
      };
      requestAnimationFrame(writeBase);

      // Phase 2b: Colorful Wave sweeps smoothly across the Italianno lettering + flourish!
      timers.push(setTimeout(() => {
        if (cancelled) return;
        motive.classList.add("is-visible");
        const waveStart = performance.now();
        const waveDur = 1360;
        const runWave = (now) => {
          if (cancelled) return;
          const raw = Math.min(1, (now - waveStart) / waveDur);
          const eased = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
          const edgeX = xStart + (xEnd + 60 - xStart) * eased;
          hwWavePath.setAttribute("d", buildWaveEdgePath(edgeX, raw * Math.PI * 5, 22 * (1 - raw * 0.25)));
          hwUnder.setAttribute("stroke-dashoffset", (underLen * (1 - eased)).toFixed(1));

          if (raw < 1) {
            requestAnimationFrame(runWave);
          } else {
            hwWavePath.setAttribute("d", "M-60,0 L1060,0 L1060,220 L-60,220 Z");
            hwUnder.setAttribute("stroke-dashoffset", "0");
            // Subtle ink-settling micro-settle!
            copy.classList.add("is-settled");
          }
        };
        requestAnimationFrame(runWave);
      }, 1220));
    }, 1380));

    // Beat 3 (4.42s -> 5.56s): Gather all into glossy ink drop ball -> DROP TO GROUND -> Ripple & Bounce!
    timers.push(setTimeout(() => {
      if (cancelled) return;
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      const groundY = window.innerHeight - 28;

      copy.classList.add("is-coalescing");
      drop.style.left = `${cx}px`;
      drop.style.top = `${cy}px`;
      drop.classList.add("is-visible");

      timers.push(setTimeout(() => {
        if (cancelled) return;
        drop.style.transition = "top 500ms cubic-bezier(0.55, 0.06, 0.9, 0.45), transform 500ms ease-in";
        drop.style.top = `${groundY}px`;
        drop.style.transform = "translate(-50%, -50%) scaleX(0.76) scaleY(1.44)";

        timers.push(setTimeout(() => {
          if (cancelled) return;
          drop.style.transition = "transform 130ms ease-out";
          drop.style.transform = "translate(-50%, -50%) scaleX(1.52) scaleY(0.56)";
          ripple.style.left = `${cx}px`;
          ripple.classList.add("is-rippling");
          spawnSpeck(cx - 8, groundY, -44, -36, 7, 460);
          spawnSpeck(cx + 8, groundY, 46, -40, 7, 480);
          spawnSpeck(cx, groundY - 4, -18, -56, 6, 440);
          spawnSpeck(cx + 4, groundY - 4, 22, -52, 5, 420);

          timers.push(setTimeout(() => {
            if (cancelled) return;
            drop.style.transition = "top 210ms cubic-bezier(0.16, 1, 0.3, 1), transform 210ms ease-out";
            drop.style.top = `${groundY - 46}px`;
            drop.style.transform = "translate(-50%, -50%) scale(1.06)";
          }, 120));
        }, 500));
      }, 260));
    }, 4420));

    // Beat 4 (5.56s -> 6.24s): Arc gracefully from floor bounce straight into top-right Profile tab!
    timers.push(setTimeout(() => {
      if (cancelled) return;
      const sx = window.innerWidth / 2;
      const sy = window.innerHeight - 74;
      const avatarPt = getAvatarCenter();
      const ctrlX = Math.max(sx + 220, avatarPt.x - 40);
      const ctrlY = Math.min(sy, avatarPt.y) - 180;
      const arcStart = performance.now();
      const arcDur = 640;
      let lastSpeck = 0;

      drop.style.transition = "none";
      const fly = (now) => {
        if (cancelled) return;
        const p = Math.min(1, (now - arcStart) / arcDur);
        const u = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const x = (1 - u) * (1 - u) * sx + 2 * (1 - u) * u * ctrlX + u * u * avatarPt.x;
        const y = (1 - u) * (1 - u) * sy + 2 * (1 - u) * u * ctrlY + u * u * avatarPt.y;
        const sc = 1.06 - u * 0.42;
        drop.style.left = `${x.toFixed(1)}px`;
        drop.style.top = `${y.toFixed(1)}px`;
        drop.style.transform = `translate(-50%, -50%) scale(${sc.toFixed(2)})`;
        if (now - lastSpeck > 34 && p < 0.94) {
          lastSpeck = now;
          spawnSpeck(x, y, 0, 0, 8, 380);
        }
        if (p < 1) requestAnimationFrame(fly);
      };
      requestAnimationFrame(fly);
    }, 5560));

    // Beat 5 (6.22s -> 6.88s): Ink-spot bloom outward from Profile avatar unveiling dashboard!
    timers.push(setTimeout(() => {
      if (cancelled) return;
      const avatarPt = getAvatarCenter();
      clearIntroLock();
      document.body.classList.add("dash-cards-reveal");

      const av = document.getElementById("hdr-avatar") || document.getElementById("hdr-profile-btn");
      if (av) av.classList.add("is-ink-impact");

      drop.style.opacity = "0";
      bloom.style.setProperty("--bx", `${avatarPt.x}px`);
      bloom.style.setProperty("--by", `${avatarPt.y}px`);
      bloom.classList.add("is-blooming");
      backdrop.style.opacity = "0";
      stage.style.opacity = "0";

      timers.push(setTimeout(() => {
        if (av) av.classList.remove("is-ink-impact");
        finish();
      }, 640));
    }, 6220));
  }

  window.PulseTrackIntro = {
    shouldPlay: shouldPlayIntro,
    play: playPostLoginIntro,
  };

  if (shouldPlayIntro()) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", playPostLoginIntro, { once: true });
    } else {
      playPostLoginIntro();
    }
  }
})();
