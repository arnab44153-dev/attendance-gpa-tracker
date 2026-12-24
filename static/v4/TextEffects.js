/*
  PulseTrack v4.0 — Signature Text Effects (Letter Dodge, Outline Fill & Ink Bleed)
  - Letter Dodge: Splits hero Unibody 8 headline into individual chars that playfully
    dodge away from the cursor with damped spring physics & return smoothly.
  - Outline Fill + Ink Bleed: Chapter / Sign-In / Developer headings reveal from crisp
    stroked outlines into solid matte ink through a gentle organic ink-bleed SVG filter
    driven by GSAP ScrollTrigger (with clean IntersectionObserver fallback).
  - Fully respects prefers-reduced-motion.
*/

export function initLetterDodge(selector = ".hero-title", prefersReduced = false) {
  const el = document.querySelector(selector);
  if (!el) return;

  // Split text nodes inside the heading into per-character inline-block spans
  const chars = [];
  const walk = (node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === 3) {
        const text = child.textContent || "";
        const frag = document.createDocumentFragment();
        for (const ch of text) {
          if (ch === " ") {
            frag.appendChild(document.createTextNode(" "));
          } else if (ch === "\n") {
            continue;
          } else {
            const span = document.createElement("span");
            span.className = "dodge-char";
            span.textContent = ch;
            frag.appendChild(span);
            chars.push({ el: span, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 });
          }
        }
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && child.tagName !== "BR") {
        walk(child);
      }
    }
  };
  walk(el);

  if (prefersReduced || chars.length === 0) return;

  let pointerX = -999;
  let pointerY = -999;
  let active = false;

  const onMove = (e) => {
    pointerX = e.clientX;
    pointerY = e.clientY;
    active = true;
  };
  const onLeave = () => {
    active = false;
    pointerX = -999;
    pointerY = -999;
  };

  window.addEventListener("mousemove", onMove, { passive: true });
  document.addEventListener("mouseleave", onLeave);

  const radius = 128;
  const maxPush = 24;

  function step() {
    for (const c of chars) {
      if (active) {
        const rect = c.el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2 - c.x;
        const cy = rect.top + rect.height / 2 - c.y;
        const dx = cx - pointerX;
        const dy = cy - pointerY;
        const dist = Math.hypot(dx, dy);
        if (dist < radius && dist > 0.1) {
          const force = Math.pow(1 - dist / radius, 1.45);
          c.tx = (dx / dist) * force * maxPush;
          c.ty = (dy / dist) * force * maxPush * 0.82;
        } else {
          c.tx = 0;
          c.ty = 0;
        }
      } else {
        c.tx = 0;
        c.ty = 0;
      }

      // Smooth spring return
      c.vx = (c.vx + (c.tx - c.x) * 0.18) * 0.72;
      c.vy = (c.vy + (c.ty - c.y) * 0.18) * 0.72;
      c.x += c.vx;
      c.y += c.vy;

      const rot = c.x * 0.35;
      if (Math.abs(c.x) > 0.05 || Math.abs(c.y) > 0.05) {
        c.el.style.transform = `translate3d(${c.x.toFixed(2)}px, ${c.y.toFixed(2)}px, 0) rotate(${rot.toFixed(1)}deg)`;
      } else {
        c.el.style.transform = "";
      }
    }
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

export function injectInkBleedFilter() {
  if (document.getElementById("pt-ink-bleed-svg")) return;
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.id = "pt-ink-bleed-svg";
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:fixed;width:0;height:0;pointer-events:none;overflow:hidden;";
  svg.innerHTML = `
    <defs>
      <filter id="pt-ink-bleed" x="-8%" y="-20%" width="116%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="noise" />
        <feDisplacementMap id="pt-ink-disp" in="SourceGraphic" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </defs>
  `;
  document.body.appendChild(svg);
}

export function initOutlineFillAndInkBleed(prefersReduced = false) {
  injectInkBleedFilter();
  const headings = Array.from(document.querySelectorAll(".chapter-title, .v4-signin-heading"));
  headings.forEach((h) => {
    const rawText = (h.textContent || "").trim();
    h.classList.add("sig-ink-heading");
    h.setAttribute("data-text", rawText);
    if (prefersReduced) h.classList.add("is-ink-filled");
  });

  if (prefersReduced) return;

  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;

  const animateInk = (h) => {
    if (h.classList.contains("is-ink-filled")) return;
    h.classList.add("is-ink-bleeding");
    // Brief organic ink-spread pulse then crisp ink settle
    setTimeout(() => {
      h.classList.add("is-ink-filled");
      setTimeout(() => h.classList.remove("is-ink-bleeding"), 900);
    }, 80);
  };

  if (gsap && ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    const disp = document.getElementById("pt-ink-disp");
    headings.forEach((h) => {
      ScrollTrigger.create({
        trigger: h,
        start: "top 86%",
        once: true,
        onEnter: () => {
          animateInk(h);
          if (disp) {
            gsap.fromTo(
              disp,
              { attr: { scale: 6 } },
              { attr: { scale: 0 }, duration: 0.95, ease: "power3.out" }
            );
          }
        },
      });
    });
  } else if ("IntersectionObserver" in window) {
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateInk(entry.target);
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.25 }
    );
    headings.forEach((h) => obs.observe(h));
  } else {
    headings.forEach((h) => h.classList.add("is-ink-filled"));
  }
}
