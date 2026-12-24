/*
  PulseTrack v4.0 — Zero-Flash 5-Beat Post-Login Calligraphic Reveal
  Paired with the synchronous Frame-0 `html.pt-intro-lock` blocker in index.html.
  Not a single pixel of #dashboard-shell is ever visible before the ink-spot bloom!

  Timeline (~5.6s generous, crisp & readable):
    Beat 1 (0.00s -> 1.15s): Compact Pulse Core logo frame expands open to full viewport.
    Beat 2 (1.15s -> 3.45s): Expressive calligraphic handwriting (Great Vibes / Allura)
                             writes "Welcome, [First Name]" left-to-right with live
                             nib cursor + flourish underline + motivational sub-line.
    Beat 3 (3.45s -> 4.35s): Coalesces into one glossy liquid ink droplet & drips down
                             under realistic gravity with teardrop stretch.
    Beat 4 (4.35s -> 5.05s): Curved Bézier arc launch into the top-right Profile avatar.
    Beat 5 (5.05s -> 5.75s): Radial ink-spot bloom ripples outward from avatar, unlocking
                             #dashboard-shell and clearing pt_post_login_intro.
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
    // Kick off a direct fast /api/auth/me fetch in parallel so we always get the real name quickly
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
      await new Promise((r) => setTimeout(r, 45));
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

    const overlay = document.createElement("div");
    overlay.id = "pt-intro-overlay";
    overlay.className = "pt-intro-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-label", "Welcome to PulseTrack");

    const inkStroke = isLight ? "#1E1B18" : "#EDE8E0";
    const accentHex = isLight ? "#D96B43" : "#E5A95C";
    const accentEndHex = isLight ? "#4D8B6F" : "#7BC09D";

    overlay.innerHTML = `
      <div class="pt-intro-backdrop" id="pt-intro-backdrop" aria-hidden="true"></div>
      <div class="pt-intro-stage" id="pt-intro-stage">
        <div class="pt-intro-logo-box" id="pt-intro-logo">
          <img src="/static/assets/logo_kit/pulse-core-mark-transparent.svg" alt="" />
        </div>

        <div class="pt-intro-copy" id="pt-intro-copy">
          <svg class="pt-intro-handwrite" id="pt-hw-svg" viewBox="0 0 820 170" aria-hidden="true">
            <defs>
              <linearGradient id="pt-ink-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="${inkStroke}" />
                <stop offset="68%" stop-color="${inkStroke}" />
                <stop offset="100%" stop-color="${accentHex}" />
              </linearGradient>
              <clipPath id="pt-hw-clip">
                <rect id="pt-hw-rect" x="0" y="0" width="0" height="170" />
              </clipPath>
              <filter id="pt-hw-ink-soft" x="-5%" y="-10%" width="110%" height="120%">
                <feGaussianBlur in="SourceAlpha" stdDeviation="1.4" result="b" />
                <feOffset in="b" dx="0" dy="1.2" result="ob" />
                <feComponentTransfer in="ob" result="soft">
                  <feFuncA type="linear" slope="0.16" />
                </feComponentTransfer>
                <feMerge>
                  <feMergeNode in="soft" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <text
              id="pt-hw-text"
              x="410" y="106" text-anchor="middle"
              class="pt-hw-text"
              fill="url(#pt-ink-grad)"
              filter="url(#pt-hw-ink-soft)"
              clip-path="url(#pt-hw-clip)"
            >Welcome</text>

            <path
              id="pt-hw-underline"
              d="M170,132 Q370,152 650,126"
              fill="none"
              stroke="${accentHex}"
              stroke-width="3"
              stroke-linecap="round"
              stroke-dasharray="520"
              stroke-dashoffset="520"
            />
            <circle
              id="pt-hw-nib"
              cx="140" cy="96" r="5"
              fill="${accentHex}"
              opacity="0"
            />
            <circle
              id="pt-hw-nib-halo"
              cx="140" cy="96" r="14"
              fill="${accentEndHex}"
              opacity="0"
            />
          </svg>
          <p class="pt-intro-motive" id="pt-intro-motive">${escapeSvgText(line)}</p>
        </div>

        <button type="button" class="pt-intro-skip" id="pt-intro-skip">Skip &rarr;</button>
      </div>

      <!-- Liquid Ink Droplet (Beats 3 & 4) -->
      <div class="pt-ink-drop" id="pt-ink-drop" aria-hidden="true"></div>
      <!-- Expanding Ink-Spot Bloom (Beat 5) -->
      <div class="pt-ink-bloom" id="pt-ink-bloom" aria-hidden="true"></div>
    `;

    document.body.appendChild(overlay);
    document.body.classList.add("is-intro-playing");

    const backdrop = overlay.querySelector("#pt-intro-backdrop");
    const stage = overlay.querySelector("#pt-intro-stage");
    const logo = overlay.querySelector("#pt-intro-logo");
    const copy = overlay.querySelector("#pt-intro-copy");
    const hwText = overlay.querySelector("#pt-hw-text");
    const hwRect = overlay.querySelector("#pt-hw-rect");
    const hwUnder = overlay.querySelector("#pt-hw-underline");
    const hwNib = overlay.querySelector("#pt-hw-nib");
    const hwNibHalo = overlay.querySelector("#pt-hw-nib-halo");
    const motive = overlay.querySelector("#pt-intro-motive");
    const drop = overlay.querySelector("#pt-ink-drop");
    const bloom = overlay.querySelector("#pt-ink-bloom");
    const skipBtn = overlay.querySelector("#pt-intro-skip");

    let cancelled = false;
    const timers = [];
    const trailDots = [];

    const finish = () => {
      if (cancelled) return;
      cancelled = true;
      timers.forEach((t) => clearTimeout(t));
      trailDots.forEach((el) => el.remove());
      if (window.gsap) {
        window.gsap.killTweensOf([stage, logo, copy, hwRect, hwUnder, motive, drop, bloom, backdrop]);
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
      if (!av) return { x: window.innerWidth - 52, y: 34 };
      const r = av.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return { x: window.innerWidth - 52, y: 34 };
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };

    const spawnTrailSpeck = (x, y) => {
      const sp = document.createElement("span");
      sp.className = "pt-arc-speck";
      sp.style.left = `${x.toFixed(1)}px`;
      sp.style.top = `${y.toFixed(1)}px`;
      overlay.appendChild(sp);
      trailDots.push(sp);
      sp.animate(
        [
          { transform: "translate(-50%, -50%) scale(1)", opacity: 0.72 },
          { transform: "translate(-50%, -50%) scale(0.15)", opacity: 0 },
        ],
        { duration: 380, easing: "ease-out" }
      ).onfinish = () => sp.remove();
    };

    // Preload calligraphic cursive font & real user first name during Beat 1
    const fontReady =
      document.fonts && document.fonts.load
        ? Promise.race([
            Promise.all([
              document.fonts.load('400 92px "Great Vibes"'),
              document.fonts.load('400 92px "Allura"'),
            ]),
            new Promise((r) => setTimeout(r, 950)),
          ])
        : Promise.resolve();

    const nameReady = waitForRealFirstName(900);

    // Beat 1 (0 -> 1.15s): Compact Pulse Core frame holds clearly, pulses, then expands open
    timers.push(setTimeout(() => {
      if (cancelled) return;
      logo.classList.add("is-pulse");
    }, 240));

    timers.push(setTimeout(() => {
      if (cancelled) return;
      stage.classList.add("is-expanded");
      logo.classList.add("is-faded");
    }, 800));

    // Beat 2 (1.15s -> 3.45s): Expressive calligraphic handwriting writes live!
    timers.push(setTimeout(async () => {
      if (cancelled) return;
      const [firstName] = await Promise.all([nameReady, fontReady]);
      if (cancelled) return;

      const label = `Welcome, ${firstName}`;
      hwText.textContent = label;
      copy.classList.add("is-visible");

      // Measure real cursive ink bounds so clip-mask & nib hug exact start -> end!
      let xStart = 120;
      let xEnd = 700;
      let baseY = 92;
      try {
        const bb = hwText.getBBox();
        if (bb.width > 10) {
          xStart = bb.x - 16;
          xEnd = bb.x + bb.width + 24;
          baseY = bb.y + bb.height * 0.62;
          const uLeft = Math.max(90, bb.x + 8);
          const uRight = Math.min(730, bb.x + bb.width - 8);
          const uMid = (uLeft + uRight) / 2;
          hwUnder.setAttribute("d", `M${uLeft.toFixed(0)},${(bb.y + bb.height + 6).toFixed(0)} Q${uMid.toFixed(0)},${(bb.y + bb.height + 26).toFixed(0)} ${uRight.toFixed(0)},${(bb.y + bb.height + 2).toFixed(0)}`);
        }
      } catch (_) {}

      const underLen = hwUnder.getTotalLength ? Math.ceil(hwUnder.getTotalLength()) : 520;
      hwUnder.setAttribute("stroke-dasharray", String(underLen));
      hwUnder.setAttribute("stroke-dashoffset", String(underLen));

      hwNib.setAttribute("opacity", "1");
      hwNibHalo.setAttribute("opacity", "0.26");

      const writeStart = performance.now();
      const writeDur = 1580; // Calm, readable live fountain-pen cadence!

      const write = (now) => {
        if (cancelled) return;
        const p = Math.min(1, (now - writeStart) / writeDur);
        // Gentle calligraphic pacing (slightly faster through smooth middle, poised finish)
        const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const curX = xStart + (xEnd - xStart) * eased;
        const bobY = baseY + Math.sin(p * Math.PI * 11) * 14 * (1 - p * 0.25);

        hwRect.setAttribute("width", Math.max(0, curX).toFixed(1));
        hwNib.setAttribute("cx", curX.toFixed(1));
        hwNib.setAttribute("cy", bobY.toFixed(1));
        hwNibHalo.setAttribute("cx", curX.toFixed(1));
        hwNibHalo.setAttribute("cy", bobY.toFixed(1));

        // Underline flourish trails the second half of the pen stroke
        const up = Math.max(0, Math.min(1, (p - 0.52) / 0.48));
        const uEased = 1 - Math.pow(1 - up, 2.2);
        hwUnder.setAttribute("stroke-dashoffset", (underLen * (1 - uEased)).toFixed(1));

        if (p < 1) {
          requestAnimationFrame(write);
        } else {
          hwRect.setAttribute("width", "820");
          hwUnder.setAttribute("stroke-dashoffset", "0");
          hwNib.setAttribute("opacity", "0");
          hwNibHalo.setAttribute("opacity", "0");
        }
      };
      requestAnimationFrame(write);

      // Reveal motivational line smoothly right as name completes middle-to-end
      timers.push(setTimeout(() => {
        if (!cancelled) motive.classList.add("is-visible");
      }, 950));
    }, 1150));

    // Beat 3 (3.55s -> 4.45s): Coalesce welcome + sub-line into glossy ink droplet & drip under gravity
    timers.push(setTimeout(() => {
      if (cancelled) return;
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      const catchY = Math.min(window.innerHeight - 92, cy + 210);

      copy.classList.add("is-coalescing");
      drop.style.left = `${cx}px`;
      drop.style.top = `${cy}px`;
      drop.classList.add("is-visible");

      // Hold a brief liquid swell, then accelerate downward under gravity
      timers.push(setTimeout(() => {
        if (cancelled) return;
        drop.style.transition = "top 460ms cubic-bezier(0.55, 0.06, 0.9, 0.45), transform 460ms ease-in";
        drop.style.top = `${catchY}px`;
        drop.style.transform = "translate(-50%, -50%) scaleX(0.74) scaleY(1.48)";
      }, 280));
    }, 3550));

    // Beat 4 (4.45s -> 5.15s): Launch droplet in curved arc straight to top-right Profile avatar
    timers.push(setTimeout(() => {
      if (cancelled) return;
      // Measure avatar coordinates silently while still invisible (display is block, only visibility:hidden)
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      const catchY = Math.min(window.innerHeight - 92, cy + 210);
      const avatarPt = getAvatarCenter();

      const arcStart = performance.now();
      const arcDur = 640;
      const ctrlX = Math.max(cx + 210, avatarPt.x - 50);
      const ctrlY = Math.min(catchY, avatarPt.y) - 210;
      let lastSpeck = 0;

      drop.style.transition = "none";
      const fly = (now) => {
        if (cancelled) return;
        const p = Math.min(1, (now - arcStart) / arcDur);
        const u = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const x = (1 - u) * (1 - u) * cx + 2 * (1 - u) * u * ctrlX + u * u * avatarPt.x;
        const y = (1 - u) * (1 - u) * catchY + 2 * (1 - u) * u * ctrlY + u * u * avatarPt.y;
        const sc = 1.05 - u * 0.45;
        drop.style.left = `${x.toFixed(1)}px`;
        drop.style.top = `${y.toFixed(1)}px`;
        drop.style.transform = `translate(-50%, -50%) scale(${sc.toFixed(2)})`;
        if (now - lastSpeck > 36 && p < 0.94) {
          lastSpeck = now;
          spawnTrailSpeck(x, y);
        }
        if (p < 1) requestAnimationFrame(fly);
      };
      requestAnimationFrame(fly);
    }, 4420));

    // Beat 5 (5.08s -> 5.75s): Unlock #dashboard-shell strictly on avatar impact + radial ink-spot bloom!
    timers.push(setTimeout(() => {
      if (cancelled) return;
      const avatarPt = getAvatarCenter();
      // Unlock dashboard shell at the exact instant the ink-spot blooms outward!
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
    }, 5080));
  }

  window.PulseTrackIntro = {
    shouldPlay: shouldPlayIntro,
    play: playPostLoginIntro,
  };

  // Start immediately when DOM parses so Frame 0 hands straight into Beat 1 with zero delay
  if (shouldPlayIntro()) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", playPostLoginIntro, { once: true });
    } else {
      playPostLoginIntro();
    }
  }
})();
