/*
  PulseTrack v4.0 — Vintage Gooseneck Table Lamp (Grounded + Physically Soft Light)
  - Base grounded FLAT on the exact desk plane beside the takeaway cup (y = 604),
    with a soft contact shadow directly underneath the stepped base.
  - Matching hand-drawn ink weight & softened Dark Mode line tones.
  - Volumetric light uses SVG feGaussianBlur + multi-stop inverse-square gradients
    fading continuously to 0% opacity (ZERO hard edges, ZERO cutoff lines!).
  - Fixed non-moving hit-target prevents any hover flicker or buffering.
*/
export function createTableLamp({ svgLayer, manager }) {
  const ns = "http://www.w3.org/2000/svg";
  const group = document.createElementNS(ns, "g");
  group.setAttribute("class", "obj-table-lamp");
  group.setAttribute("data-desk-obj", "table-lamp");

  group.innerHTML = `
    <defs>
      <filter id="pt-lamp-beam-blur" x="-70%" y="-70%" width="240%" height="240%">
        <feGaussianBlur stdDeviation="24" />
      </filter>
      <filter id="pt-lamp-pool-blur" x="-60%" y="-60%" width="220%" height="220%">
        <feGaussianBlur stdDeviation="26" />
      </filter>
      <filter id="pt-lamp-bulb-blur" x="-80%" y="-80%" width="260%" height="260%">
        <feGaussianBlur stdDeviation="7" />
      </filter>

      <!-- Inverse-square feathered cone gradients (always fade smoothly to 0%!) -->
      <linearGradient id="pt-lamp-cone-light" x1="132" y1="348" x2="320" y2="615" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="rgba(255, 214, 138, 0.28)" />
        <stop offset="32%" stop-color="rgba(248, 202, 126, 0.14)" />
        <stop offset="68%" stop-color="rgba(236, 186, 114, 0.04)" />
        <stop offset="100%" stop-color="rgba(236, 186, 114, 0)" />
      </linearGradient>

      <linearGradient id="pt-lamp-cone-dark" x1="132" y1="348" x2="335" y2="625" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="rgba(255, 208, 128, 0.44)" />
        <stop offset="30%" stop-color="rgba(238, 180, 102, 0.22)" />
        <stop offset="66%" stop-color="rgba(218, 158, 86, 0.065)" />
        <stop offset="100%" stop-color="rgba(218, 158, 86, 0)" />
      </linearGradient>

      <!-- Soft tabletop light pools (radial fade cleanly to 0%) -->
      <radialGradient id="pt-lamp-pool-light" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="rgba(255, 216, 140, 0.24)" />
        <stop offset="42%" stop-color="rgba(242, 194, 116, 0.1)" />
        <stop offset="78%" stop-color="rgba(230, 180, 104, 0.025)" />
        <stop offset="100%" stop-color="rgba(230, 180, 104, 0)" />
      </radialGradient>

      <radialGradient id="pt-lamp-pool-dark" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="rgba(255, 208, 126, 0.36)" />
        <stop offset="38%" stop-color="rgba(232, 174, 98, 0.16)" />
        <stop offset="74%" stop-color="rgba(205, 148, 82, 0.04)" />
        <stop offset="100%" stop-color="rgba(205, 148, 82, 0)" />
      </radialGradient>
    </defs>

    <!-- Feathered volumetric cone & flat tabletop light pool (zero hard edges!) -->
    <g class="lamp-beam-group" pointer-events="none" style="transform-origin: 132px 348px;">
      <path class="lamp-beam-cone"
        d="M110,356 Q138,324 166,336 C254,430 356,536 392,612 C280,642 152,638 92,608 C88,520 96,430 110,356 Z"
        fill="url(#pt-lamp-cone-light)"
        filter="url(#pt-lamp-beam-blur)" />
      <ellipse class="lamp-desk-pool"
        cx="236" cy="594" rx="195" ry="64"
        fill="url(#pt-lamp-pool-light)"
        filter="url(#pt-lamp-pool-blur)"
        transform="rotate(-4 236 594)" />
    </g>

    <!-- Grounded soft contact shadow directly beneath stepped base on desk plane (y=604) -->
    <ellipse class="lamp-contact-shadow-wide" cx="34" cy="609" rx="64" ry="12"
      fill="rgba(36, 31, 28, 0.12)" pointer-events="none" />
    <ellipse class="lamp-contact-shadow" cx="34" cy="607" rx="48" ry="8"
      fill="rgba(36, 31, 28, 0.22)" pointer-events="none" />

    <!-- Grounded stepped base + curved gooseneck S-arm -->
    <g class="lamp-stand-visual" pointer-events="none">
      <!-- Graceful S-arm sweeping down to base center (34, 560) -->
      <path class="lamp-stroke-main"
        d="M34,562 C30,502 -12,468 4,394 C18,334 58,318 90,294"
        fill="none" stroke="#4A423B" stroke-width="8" stroke-linecap="round" />
      <path class="lamp-stroke-inner"
        d="M34,562 C30,502 -12,468 4,394 C18,334 58,318 90,294"
        fill="none" stroke="#787067" stroke-width="4" stroke-linecap="round" />
      <path class="lamp-stroke-hi"
        d="M31,554 C27,498 -8,468 6,400"
        fill="none" stroke="rgba(255,250,242,0.42)" stroke-width="1.2" stroke-linecap="round" />

      <!-- Coiled vintage neck bracket -->
      <path class="lamp-stroke-main"
        d="M86,296 Q98,274 114,286" fill="none" stroke="#4A423B" stroke-width="2.6" stroke-linecap="round" />
      <path d="M84,302 L92,307 M88,295 L96,300 M93,289 L101,294"
        stroke="rgba(243,236,225,0.68)" stroke-width="1.2" stroke-linecap="round" />

      <!-- Stepped vintage base grounded flat at y = 606 -->
      <path class="lamp-fill-dark"
        d="M18,564 Q34,556 50,564 L52,578 L16,578 Z"
        fill="#56504A" stroke="#4A423B" stroke-width="1.6" stroke-linejoin="round" />
      <path class="lamp-fill-mid"
        d="M0,582 Q34,574 68,582 L72,592 L-4,592 Z"
        fill="#4A453F" stroke="#4A423B" stroke-width="1.6" stroke-linejoin="round" />
      <path class="lamp-fill-base"
        d="M-8,592 L76,592 L80,606 L-12,606 Z"
        fill="#3F3A35" stroke="#4A423B" stroke-width="1.6" stroke-linejoin="round" />
      <line x1="6" y1="585" x2="62" y2="585" stroke="rgba(255,250,242,0.38)" stroke-width="1.2" stroke-linecap="round" />
      <line x1="-2" y1="598" x2="70" y2="598" stroke="rgba(255,250,242,0.28)" stroke-width="1.2" stroke-linecap="round" />
      <!-- Tactile toggle switch button -->
      <circle class="lamp-switch-btn" cx="48" cy="571" r="2.9" fill="#D96B43" stroke="#4A423B" stroke-width="1" />
    </g>

    <!-- Animated domed lamp shade (pivots smoothly at neck bracket) -->
    <g class="lamp-shade-visual" style="transform-origin: 106px 290px;" pointer-events="none">
      <!-- Socket cap -->
      <path class="lamp-fill-mid"
        d="M94,286 Q110,274 124,286 L128,298 Q112,296 98,302 Z"
        fill="#4A453F" stroke="#4A423B" stroke-width="1.6" stroke-linejoin="round" />
      <!-- Domed vintage shade -->
      <path class="lamp-fill-shade"
        d="M98,302 C88,326 92,350 102,368 L176,318 C164,298 140,284 122,292 Z"
        fill="#56514B" stroke="#4A423B" stroke-width="1.8" stroke-linejoin="round" />
      <path d="M112,312 C124,302 142,304 150,316 C140,322 128,330 118,334 C112,326 110,318 112,312 Z"
        fill="rgba(243,236,225,0.22)" />
      <path d="M134,300 L152,322" stroke="rgba(255,250,242,0.52)" stroke-width="2.2" stroke-linecap="round" />
      <!-- Shade opening rim -->
      <ellipse class="lamp-rim" cx="139" cy="343" rx="44" ry="12" transform="rotate(-34 139 343)"
        fill="#39332E" stroke="#4A423B" stroke-width="1.6" />
      <!-- Soft warm glowing bulb nestled strictly inside shade opening -->
      <ellipse class="lamp-bulb-halo" cx="136" cy="342" rx="26" ry="12" transform="rotate(-34 136 342)"
        fill="#FFD488" filter="url(#pt-lamp-bulb-blur)" opacity="0" />
      <ellipse class="lamp-bulb-core" cx="135" cy="342" rx="14" ry="6.5" transform="rotate(-34 135 342)"
        fill="#FFE2A3" opacity="0.22" />
      <path d="M104,364 L172,318" stroke="rgba(255,248,236,0.58)" stroke-width="1.2" stroke-linecap="round" />
    </g>

    <!-- FIXED Hit-Target Zone (never transforms — prevents hover flicker!) -->
    <polygon class="obj-hit-zone"
      points="-18,270 186,270 186,382 86,382 86,612 -18,612"
      fill="transparent"
      role="button"
      tabindex="0"
      aria-label="Vintage desk lamp — hover for warm light beam, click to toggle ON/OFF" />
  `;

  svgLayer.appendChild(group);

  const hitZone = group.querySelector(".obj-hit-zone");
  const beamGroup = group.querySelector(".lamp-beam-group");
  const bulbHalo = group.querySelector(".lamp-bulb-halo");
  let isLit = false;

  const animateBeam = (show) => {
    const gsap = window.gsap;
    if (gsap && !manager.prefersReduced) {
      gsap.killTweensOf([beamGroup, bulbHalo]);
      gsap.to(beamGroup, {
        opacity: show ? 1 : 0,
        scale: show ? 1 : 0.86,
        duration: show ? 0.55 : 0.42,
        ease: show ? "power2.out" : "power2.inOut",
        overwrite: "auto",
      });
      gsap.to(bulbHalo, {
        opacity: show ? 0.85 : 0,
        duration: show ? 0.38 : 0.32,
        ease: "power2.out",
        overwrite: "auto",
      });
    } else {
      beamGroup.style.opacity = show ? "1" : "0";
      beamGroup.style.transform = show ? "scale(1)" : "scale(0.88)";
      bulbHalo.style.opacity = show ? "0.85" : "0";
    }
  };

  // Start softly tucked out
  animateBeam(false);

  const syncLightState = (hovering) => {
    const beamOn = isLit || hovering;
    group.classList.toggle("is-hover", hovering);
    group.classList.toggle("is-lit", isLit);
    group.classList.toggle("is-beam-on", beamOn);
    document.body.classList.toggle("is-lamp-lit", isLit);
    animateBeam(beamOn);
  };

  const onEnter = () => {
    syncLightState(true);
    manager.setHovered("table-lamp", "interactive");
  };

  const onLeave = () => {
    syncLightState(false);
    manager.clearHovered("table-lamp");
  };

  const toggleLamp = (e) => {
    if (e) e.stopPropagation();
    isLit = !isLit;
    syncLightState(group.classList.contains("is-hover"));
    group.classList.remove("is-switch-bounce");
    void group.offsetWidth;
    group.classList.add("is-switch-bounce");
    setTimeout(() => group.classList.remove("is-switch-bounce"), 360);
    if (isLit) manager.pulseGust(0.25);
  };

  hitZone.addEventListener("pointerenter", onEnter);
  hitZone.addEventListener("pointerleave", onLeave);
  hitZone.addEventListener("pointercancel", onLeave);
  hitZone.addEventListener("click", toggleLamp);
  hitZone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleLamp(e);
    }
  });

  return { group, toggleLamp, isLit: () => isLit };
}
