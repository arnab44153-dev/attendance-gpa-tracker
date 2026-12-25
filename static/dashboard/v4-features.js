/*
  PulseTrack v4.0 — Grand Dashboard Interactive Systems
  Modular companion to v4-dashboard.js:
    1. Floating Auto-Hide Navbar + Live Running Clock + Scroll Progress Hairline
    2. 7-Day Notification Center (Swipe-Left Actions + Press-and-Hold Red-Fill Delete)
    3. Class Attended Celebration (Hand-Drawn Paper Aeroplane -> Logo Landing + Playable Confetti Pile)
    4. Living Streak Fire Animation (Dynamic 0d..15+d scaling + Flickering Hover Firelight Glow)
    5. Painter's Brush Greeting (Live watercolor/ink brush painting + cursor nib morph)
  Zero demo/fake notifications — all records originate strictly from real workspace activity.
*/
(function () {
  const prefersReduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
  const NOTIF_STORAGE_KEY = "pulsetrack_notifs_v4";

  /* ------------------------------------------------------------
     1. FLOATING AUTO-HIDE NAVBAR + LIVE CLOCK + SCROLL PROGRESS
     ------------------------------------------------------------ */
  function initFloatingNavbar() {
    const nav = document.getElementById("dash-topnav");
    const prog = document.getElementById("nav-scroll-progress");
    const clockEl = document.getElementById("nav-live-clock");
    if (!nav) return;

    // Live always-ticking digital clock (HH:MM:SS AM/PM)
    const updateClock = () => {
      if (!clockEl) return;
      const now = new Date();
      clockEl.textContent = now.toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      });
    };
    updateClock();
    setInterval(updateClock, 1000);

    // Smart auto-hide on scroll down, reveal on scroll up / top hover / open drawer
    let lastY = window.scrollY || 0;
    let hidden = false;

    const showNav = () => {
      if (hidden) {
        hidden = false;
        nav.classList.remove("is-hidden");
      }
    };

    const onScroll = () => {
      const y = Math.max(0, window.scrollY || 0);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      if (prog) {
        prog.style.width = `${Math.min(100, (y / maxScroll) * 100).toFixed(2)}%`;
      }

      const notifOpen = !document.getElementById("notif-panel")?.classList.contains("hidden");
      nav.classList.toggle("is-scrolled", y > 24);
      if (notifOpen || y < 86) {
        showNav();
        lastY = y;
        return;
      }

      const delta = y - lastY;
      if (delta > 6 && !hidden) {
        hidden = true;
        nav.classList.add("is-hidden");
      } else if (delta < -4 && hidden) {
        showNav();
      }
      lastY = y;
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("mousemove", (e) => {
      if (e.clientY <= 46) showNav();
    }, { passive: true });

    // Sync cleanly with Lenis if initialized
    setTimeout(() => {
      if (window.__PT_DASH_LENIS__ && typeof window.__PT_DASH_LENIS__.on === "function") {
        window.__PT_DASH_LENIS__.on("scroll", onScroll);
      }
    }, 300);

    window.__PT_SHOW_NAV__ = showNav;
  }

  /* ------------------------------------------------------------
     2. 7-DAY NOTIFICATION CENTER
        - Real workspace events only (zero fake/demo data)
        - Auto-prunes entries older than 7 days
        - Swipe-left (mouse drag / touch swipe) reveals Mark Read & Delete
        - Press-and-hold Delete (~1.1s) floods crimson fill 0% -> 100%
     ------------------------------------------------------------ */
  function initNotificationCenter() {
    const btn = document.getElementById("nav-notif-btn");
    const dot = document.getElementById("nav-notif-dot");
    const panel = document.getElementById("notif-panel");
    const listEl = document.getElementById("notif-list");
    const closeBtn = document.getElementById("notif-close-btn");
    const markAllBtn = document.getElementById("notif-mark-all-read");
    if (!btn || !panel || !listEl) return;

    const loadItems = () => {
      try {
        const raw = JSON.parse(localStorage.getItem(NOTIF_STORAGE_KEY) || "[]");
        if (!Array.isArray(raw)) return [];
        const cutoff = Date.now() - SEVEN_DAYS_MS;
        const fresh = raw.filter((n) => n && Number(n.ts) >= cutoff);
        if (fresh.length !== raw.length) {
          localStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify(fresh));
        }
        return fresh.sort((a, b) => Number(b.ts) - Number(a.ts));
      } catch (_) {
        return [];
      }
    };

    let items = loadItems();
    let activeFilter = "all"; // "all" | "unread" | "alerts"
    const unreadPill = document.getElementById("notif-unread-pill");
    const clearReadBtn = document.getElementById("notif-clear-read");

    const CATEGORY_ICONS = {
      safe: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
      danger: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`,
      warning: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><polyline points="12 7 12 12 15 14"></polyline></svg>`,
      info: `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>`,
    };

    const EMPTY_BELL_SVG = `<svg class="notif-empty-svg" viewBox="0 0 120 84" fill="none" aria-hidden="true">
      <ellipse cx="60" cy="72" rx="38" ry="6" fill="var(--text)" opacity="0.08"/>
      <path d="M60,16 C45,16 37,27 37,42 V54 L30,61 H90 L83,54 V42 C83,27 75,16 60,16 Z" fill="var(--surface-2)" stroke="var(--text)" stroke-opacity="0.65" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M52,61 A8,8 0 0 0 68,61" stroke="var(--text)" stroke-opacity="0.65" stroke-width="1.6" stroke-linecap="round"/>
      <circle cx="80" cy="24" r="7" fill="var(--safe-soft)" stroke="var(--safe)" stroke-width="1.5"/>
      <polyline points="77 24 79.3 26.2 83.2 21.8" stroke="var(--safe)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;

    const dayBucket = (ts) => {
      const now = new Date();
      const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const startYest = startToday - 86400000;
      if (ts >= startToday) return "Today";
      if (ts >= startYest) return "Yesterday";
      return "Earlier";
    };

    const saveItems = () => {
      const cutoff = Date.now() - SEVEN_DAYS_MS;
      items = items.filter((n) => Number(n.ts) >= cutoff).slice(0, 80);
      try {
        localStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify(items));
      } catch (_) {}
      updateUnreadDot();
    };

    const updateUnreadDot = () => {
      const unreadCount = items.filter((n) => !n.read).length;
      if (dot) dot.classList.toggle("hidden", unreadCount === 0);
      if (unreadPill) {
        unreadPill.textContent = String(unreadCount);
        unreadPill.classList.toggle("hidden", unreadCount === 0);
      }
      if (clearReadBtn) {
        clearReadBtn.classList.toggle("hidden", !items.some((n) => n.read));
      }
    };

    const relTime = (ts) => {
      const diff = Math.max(0, Date.now() - Number(ts));
      const m = Math.floor(diff / 60000);
      if (m < 1) return "Just now";
      if (m < 60) return `${m}m ago`;
      const h = Math.floor(m / 60);
      if (h < 24) return `${h}h ago`;
      const d = Math.floor(h / 24);
      return `${d}d ago`;
    };

    const esc = (s) =>
      String(s ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");

    const push = ({ key, type = "info", title, body = "" }) => {
      if (key && items.some((n) => n.key === key)) return;
      items.unshift({
        id: `n_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        key: key || null,
        type,
        title,
        body,
        ts: Date.now(),
        read: false,
      });
      saveItems();
      if (!panel.classList.contains("hidden")) render();
    };

    const bindRowInteractions = (rowWrap, item) => {
      const front = rowWrap.querySelector(".notif-row-front");
      const readBtn = rowWrap.querySelector(".notif-act-read");
      const delBtn = rowWrap.querySelector(".notif-act-del");
      const delFill = rowWrap.querySelector(".notif-del-fill");
      const hintEl = rowWrap.querySelector(".notif-hold-hint");
      if (!front) return;

      const MAX_SHIFT = -152;
      let startX = 0;
      let curX = 0;
      let dragging = false;
      let open = false;

      const setOpen = (state) => {
        open = state;
        curX = open ? MAX_SHIFT : 0;
        front.style.transition = "transform 260ms cubic-bezier(0.16, 1, 0.3, 1)";
        front.style.transform = `translate3d(${curX}px, 0, 0)`;
        rowWrap.classList.toggle("is-swiped", open);
      };

      // Swipe / Drag left with pointer events (works on mouse & touch!)
      front.addEventListener("pointerdown", (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        if (e.target && e.target.closest && e.target.closest(".notif-reveal-btn")) return;
        startX = e.clientX;
        dragging = true;
        front.style.transition = "none";
        try { front.setPointerCapture(e.pointerId); } catch (_) {}
      });

      front.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        const base = open ? MAX_SHIFT : 0;
        curX = Math.max(MAX_SHIFT - 14, Math.min(0, base + dx));
        front.style.transform = `translate3d(${curX.toFixed(1)}px, 0, 0)`;
      });

      const endDrag = () => {
        if (!dragging) return;
        dragging = false;
        setOpen(curX < MAX_SHIFT * 0.42);
      };
      front.addEventListener("pointerup", endDrag);
      front.addEventListener("pointercancel", endDrag);

      // Subtle hover reveal button so mouse users who prefer clicking can also slide open
      const revealTrigger = rowWrap.querySelector(".notif-reveal-btn");
      if (revealTrigger) {
        revealTrigger.addEventListener("click", (e) => {
          e.stopPropagation();
          setOpen(!open);
        });
      }

      if (readBtn) {
        readBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          item.read = !item.read;
          saveItems();
          render();
        });
      }

      // Signature Press-and-Hold Delete (~1.1s dark-red crimson fill bar)
      if (delBtn && delFill) {
        const HOLD_MS = 1100;
        let holdRaf = null;
        let holdStart = 0;
        let holding = false;
        let completed = false;

        const cancelHold = (showHint = false) => {
          if (completed) return;
          holding = false;
          if (holdRaf) cancelAnimationFrame(holdRaf);
          holdRaf = null;
          delFill.style.transition = "width 240ms cubic-bezier(0.16, 1, 0.3, 1)";
          delFill.style.width = "0%";
          delBtn.classList.remove("is-holding");
          if (showHint && hintEl) {
            hintEl.classList.add("is-visible");
            clearTimeout(cancelHold._t);
            cancelHold._t = setTimeout(() => hintEl.classList.remove("is-visible"), 1400);
          }
        };

        const tickHold = (now) => {
          if (!holding) return;
          const p = Math.min(1, (now - holdStart) / HOLD_MS);
          delFill.style.width = `${(p * 100).toFixed(1)}%`;
          if (p >= 1) {
            completed = true;
            holding = false;
            rowWrap.classList.add("is-removing");
            setTimeout(() => {
              items = items.filter((n) => n.id !== item.id);
              saveItems();
              render();
            }, 300);
          } else {
            holdRaf = requestAnimationFrame(tickHold);
          }
        };

        delBtn.addEventListener("pointerdown", (e) => {
          e.stopPropagation();
          if (e.button !== undefined && e.button !== 0) return;
          completed = false;
          holding = true;
          holdStart = performance.now();
          delBtn.classList.add("is-holding");
          delFill.style.transition = "none";
          if (hintEl) hintEl.classList.remove("is-visible");
          try { delBtn.setPointerCapture(e.pointerId); } catch (_) {}
          holdRaf = requestAnimationFrame(tickHold);
        });

        delBtn.addEventListener("pointerup", () => {
          if (holding && !completed) cancelHold(true);
        });
        delBtn.addEventListener("pointerleave", () => {
          if (holding && !completed) cancelHold(false);
        });
        delBtn.addEventListener("pointercancel", () => cancelHold(false));
        delBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
        });
      }
    };

    const render = () => {
      items = loadItems();
      updateUnreadDot();

      const filtered = items.filter((n) => {
        if (activeFilter === "unread") return !n.read;
        if (activeFilter === "alerts") return n.type === "danger" || n.type === "warning";
        return true;
      });

      if (filtered.length === 0) {
        const emptyTitle =
          activeFilter === "unread"
            ? "All caught up — zero unread."
            : activeFilter === "alerts"
            ? "No active alerts right now."
            : "No notifications from the last 7 days.";
        listEl.innerHTML = `
          <div class="notif-empty">
            ${EMPTY_BELL_SVG}
            <p>${emptyTitle}</p>
            <span>Attendance logs, upcoming classes, and deadlines appear here automatically.</span>
          </div>
        `;
        return;
      }

      const order = ["Today", "Yesterday", "Earlier"];
      const groups = { Today: [], Yesterday: [], Earlier: [] };
      filtered.forEach((n) => groups[dayBucket(Number(n.ts))].push(n));

      listEl.innerHTML = order
        .filter((k) => groups[k].length > 0)
        .map((k) => {
          const rowsHtml = groups[k]
            .map(
              (n) => `
              <div class="notif-row-wrap ${n.read ? "is-read" : "is-unread"}" data-notif-id="${esc(n.id)}">
                <div class="notif-row-actions">
                  <button type="button" class="notif-act-read">${n.read ? "Unread" : "Mark Read"}</button>
                  <button type="button" class="notif-act-del" title="Hold to delete">
                    <span class="notif-del-fill" aria-hidden="true"></span>
                    <span class="notif-del-label">Delete</span>
                  </button>
                </div>
                <div class="notif-row-front">
                  <span class="notif-cat-icon type-${esc(n.type)}" aria-hidden="true">
                    ${CATEGORY_ICONS[n.type] || CATEGORY_ICONS.info}
                  </span>
                  <div class="notif-row-body">
                    <div class="notif-row-title-row">
                      <div class="notif-row-title">${esc(n.title)}</div>
                      ${!n.read ? `<span class="notif-unread-dot-sm" aria-label="Unread"></span>` : ""}
                    </div>
                    ${n.body ? `<div class="notif-row-desc">${esc(n.body)}</div>` : ""}
                    <div class="notif-row-meta">
                      <span>${esc(relTime(n.ts))}</span>
                      <span class="notif-hold-hint">Hold Delete to remove</span>
                    </div>
                  </div>
                  <button type="button" class="notif-reveal-btn" aria-label="Show actions" title="Slide for actions">&lsaquo;</button>
                </div>
              </div>
            `
            )
            .join("");
          return `<div class="notif-group-label">${k}</div>${rowsHtml}`;
        })
        .join("");

      listEl.querySelectorAll(".notif-row-wrap").forEach((wrap) => {
        const id = wrap.getAttribute("data-notif-id");
        const item = items.find((x) => x.id === id);
        if (item) bindRowInteractions(wrap, item);
      });
    };

    panel.querySelectorAll(".notif-filter-btn").forEach((fBtn) => {
      fBtn.addEventListener("click", () => {
        const next = fBtn.getAttribute("data-nf") || "all";
        if (next === activeFilter) return;
        activeFilter = next;
        panel.querySelectorAll(".notif-filter-btn").forEach((b) => {
          const isAct = b.getAttribute("data-nf") === activeFilter;
          b.classList.toggle("active", isAct);
          b.setAttribute("aria-selected", isAct ? "true" : "false");
        });
        render();
      });
    });

    if (clearReadBtn) {
      clearReadBtn.addEventListener("click", () => {
        items = items.filter((n) => !n.read);
        saveItems();
        render();
      });
    }

    const openPanel = () => {
      if (typeof window.__PT_SHOW_NAV__ === "function") window.__PT_SHOW_NAV__();
      panel.classList.remove("hidden");
      btn.setAttribute("aria-expanded", "true");
      render();
    };

    const closePanel = () => {
      panel.classList.add("hidden");
      btn.setAttribute("aria-expanded", "false");
    };

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (panel.classList.contains("hidden")) openPanel();
      else closePanel();
    });

    if (closeBtn) closeBtn.addEventListener("click", closePanel);
    if (markAllBtn) {
      markAllBtn.addEventListener("click", () => {
        items.forEach((n) => (n.read = true));
        saveItems();
        render();
      });
    }

    document.addEventListener("click", (e) => {
      if (panel.classList.contains("hidden")) return;
      if (!panel.contains(e.target) && !btn.contains(e.target)) closePanel();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !panel.classList.contains("hidden")) closePanel();
    });

    // Live workspace event hooks (strictly real user data)
    window.addEventListener("pulsetrack:attendance-logged", (e) => {
      const d = e.detail || {};
      const label = d.status === "attended" ? "Attended" : "Missed";
      push({
        type: d.status === "attended" ? "safe" : "danger",
        title: `${label}: ${d.subjectName || "Class"}`,
        body: `${d.weight > 1 ? `${d.weight}x class · ` : ""}Logged for ${d.logDate || "today"}`,
      });
    });

    window.addEventListener("pulsetrack:exception-added", (e) => {
      const d = e.detail || {};
      push({
        type: "warning",
        title: d.exceptionType === "holiday" ? `Holiday marked (${d.date})` : `Class cancelled (${d.date})`,
        body: d.note || "No attendance penalty recorded.",
      });
    });

    // Live upcoming class reminder checker (every 60s)
    const checkUpcomingClasses = () => {
      if (typeof lastDashboardTodayClasses === "undefined" || !Array.isArray(lastDashboardTodayClasses)) return;
      const now = new Date();
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const todayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
      for (const c of lastDashboardTodayClasses) {
        if (!c.start_time || !c.subject) continue;
        const [hh, mm] = c.start_time.split(":").map(Number);
        const startMins = hh * 60 + mm;
        const wait = startMins - nowMins;
        if (wait > 0 && wait <= 15) {
          push({
            key: `upcoming_${todayKey}_${c.slot_id}`,
            type: "info",
            title: `${wait} minute${wait === 1 ? "" : "s"} to go — ${c.subject.name}`,
            body: `Starts at ${c.start_time}${c.end_time ? `–${c.end_time}` : ""}`,
          });
        }
      }
    };
    setInterval(checkUpcomingClasses, 60000);
    setTimeout(checkUpcomingClasses, 1800);

    const syncAssignments = (assignments) => {
      if (!Array.isArray(assignments)) return;
      const todayKey = new Date().toISOString().slice(0, 10);
      for (const a of assignments) {
        if (a.status === "completed") continue;
        if (a.days_left <= 1) {
          push({
            key: `asg_${todayKey}_${a.id}`,
            type: a.days_left < 0 ? "danger" : "warning",
            title:
              a.days_left < 0
                ? `Overdue: ${a.title}`
                : a.days_left === 0
                ? `Due today: ${a.title}`
                : `Due tomorrow: ${a.title}`,
            body: a.subject_name ? `${a.subject_name} · ${a.due_date}` : `Deadline: ${a.due_date}`,
          });
        }
      }
    };

    updateUnreadDot();
    window.PulseTrackNotifications = { push, syncAssignments, open: openPanel, close: closePanel };
  }

  /* ------------------------------------------------------------
     3. CLASS ATTENDED CELEBRATION
        - Exact hand-drawn Paper Aeroplane from /login!
        - Takeoff bottom -> bank across viewport -> land on top-left logo
        - Scatters colorful matte paper confetti into a PLAYABLE bottom pile!
        - Session-only runtime memory (never persisted).
     ------------------------------------------------------------ */
  function initAttendedCelebration() {
    const confettiCanvas = document.getElementById("dash-confetti-canvas");
    const planeLayer = document.getElementById("dash-plane-layer");
    if (!confettiCanvas || !planeLayer) return;

    const ctx = confettiCanvas.getContext("2d");
    const PALETTE = ["#D96B43", "#E5A95C", "#7BC09D", "#79A9C9", "#F3DFD7", "#E07A5F"];
    let w = window.innerWidth;
    let h = window.innerHeight;
    let pieces = [];
    let rafId = null;
    let mx = -999;
    let my = -999;
    let mvx = 0;
    let mvy = 0;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = window.innerWidth;
      h = window.innerHeight;
      confettiCanvas.width = Math.floor(w * dpr);
      confettiCanvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize, { passive: true });

    // Cursor kicks & swirls the resting confetti pile playfully!
    document.addEventListener("mousemove", (e) => {
      mvx = e.clientX - mx;
      mvy = e.clientY - my;
      mx = e.clientX;
      my = e.clientY;
      if (pieces.length === 0) return;

      const kickRadius = 72;
      for (const p of pieces) {
        const dx = p.x - mx;
        const dy = p.y - my;
        const dist = Math.hypot(dx, dy);
        if (dist < kickRadius && dist > 0.1) {
          const strength = (1 - dist / kickRadius) * (Math.hypot(mvx, mvy) * 0.24 + 2.8);
          p.vx += (dx / dist) * strength + mvx * 0.16;
          p.vy += -Math.abs(strength) * 0.95 + mvy * 0.08 - 1.2;
          p.vr += (Math.random() - 0.5) * 0.35;
          p.resting = false;
        }
      }
    }, { passive: true });

    const startPhysics = () => {
      if (rafId) return;
      const tick = () => {
        ctx.clearRect(0, 0, w, h);
        for (const p of pieces) {
          if (!p.resting) {
            p.vy += 0.19; // gravity
            p.vx += Math.sin(p.wobble) * 0.06; // paper flutter
            p.wobble += 0.11;
            p.vx *= 0.985; // air drag
            p.vy *= 0.992;
            p.x += p.vx;
            p.y += p.vy;
            p.rot += p.vr;
            p.tilt += p.vtilt;

            if (p.x < 8) { p.x = 8; p.vx *= -0.4; }
            if (p.x > w - 8) { p.x = w - 8; p.vx *= -0.4; }

            const floorY = h - 7 - p.stackOffset;
            if (p.y >= floorY) {
              p.y = floorY;
              p.vy = 0;
              p.vx *= 0.35;
              p.vr *= 0.25;
              if (Math.abs(p.vx) < 0.2) {
                p.vx = 0;
                p.vr = 0;
                p.resting = true;
              }
            }
          }

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.scale(1, Math.max(0.28, Math.abs(Math.cos(p.tilt))));
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
        if (pieces.length > 0) rafId = requestAnimationFrame(tick);
        else rafId = null;
      };
      rafId = requestAnimationFrame(tick);
    };

    const spawnConfettiAt = (x, y, count = 4) => {
      for (let i = 0; i < count; i++) {
        if (pieces.length > 220) pieces.shift();
        pieces.push({
          x: x + (Math.random() - 0.5) * 26,
          y: y + (Math.random() - 0.5) * 16,
          vx: (Math.random() - 0.5) * 6.2,
          vy: -2.2 - Math.random() * 3.8,
          w: 7 + Math.random() * 6,
          h: 4 + Math.random() * 4,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.22,
          tilt: Math.random() * Math.PI,
          vtilt: 0.08 + Math.random() * 0.14,
          wobble: Math.random() * Math.PI * 2,
          stackOffset: Math.random() * 14,
          resting: false,
        });
      }
      startPhysics();
    };

    const launchAeroplane = () => {
      if (prefersReduced) return;
      if (typeof window.__PT_SHOW_NAV__ === "function") window.__PT_SHOW_NAV__();

      const logo = document.getElementById("dash-brand-btn") || document.querySelector(".brand-mark");
      const logoRect = logo ? logo.getBoundingClientRect() : { left: 72, top: 34, width: 32, height: 32 };
      const targetX = logoRect.left + logoRect.width / 2;
      const targetY = logoRect.top + logoRect.height / 2;

      const wrap = document.createElement("div");
      wrap.className = "dash-flight-wrap";
      wrap.innerHTML = `
        <svg class="dash-flight-trail-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
          <path class="dash-flight-trail-path" fill="none" stroke="var(--primary)" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="6 8" opacity="0.65"></path>
        </svg>
        <div class="dash-flight-actor">
          <svg viewBox="0 0 120 76" width="76" height="48" fill="none" aria-hidden="true">
            <line x1="14" y1="30" x2="26" y2="54" stroke="var(--text)" stroke-width="1" opacity="0.45" />
            <line x1="10" y1="36" x2="20" y2="56" stroke="var(--text)" stroke-width="0.9" opacity="0.32" />
            <path d="M8,16 L60,54 L66,42 L106,36 Z" fill="#E9CECA" stroke="var(--text)" stroke-width="1.8" stroke-linejoin="round" />
            <path d="M8,16 L36,64 L54,48 Z" fill="#F8E8E4" stroke="var(--text)" stroke-width="1.9" stroke-linejoin="round" />
            <path d="M40,56 L48,49 M44,58 L52,51 M56,49 L64,44 M62,48 L69,43" stroke="var(--text)" stroke-width="0.9" opacity="0.45" />
            <path d="M8,16 L108,32 L64,42 Z" fill="#FBF4F2" stroke="var(--text)" stroke-width="1.9" stroke-linejoin="round" />
            <path d="M8,16 L66,42" stroke="var(--text)" stroke-width="1.5" />
          </svg>
        </div>
      `;
      planeLayer.appendChild(wrap);

      const actor = wrap.querySelector(".dash-flight-actor");
      const trailPath = wrap.querySelector(".dash-flight-trail-path");
      const pts = [];

      // Slow, graceful rounded zigzag S-curve:
      // Bottom-right liftoff -> sweep left -> curve right -> sweep left -> settle gently onto top-left logo
      const waypoints = [
        { x: w + 18, y: h - 38 },
        { x: w * 0.78, y: h * 0.8 },
        { x: w * 0.16, y: h * 0.69 },
        { x: w * 0.84, y: h * 0.44 },
        { x: w * 0.24, y: h * 0.27 },
        { x: Math.max(targetX + 58, w * 0.12), y: Math.max(targetY + 52, h * 0.13) },
        { x: targetX, y: targetY },
      ];

      // Smooth Catmull-Rom spline sampling for natural rounded banking turns
      const sampleSpline = (t) => {
        const n = waypoints.length - 1;
        const scaled = Math.max(0, Math.min(n - 0.0001, t * n));
        const i = Math.floor(scaled);
        const u = scaled - i;
        const p0 = waypoints[Math.max(0, i - 1)];
        const p1 = waypoints[i];
        const p2 = waypoints[Math.min(n, i + 1)];
        const p3 = waypoints[Math.min(n, i + 2)];
        const u2 = u * u;
        const u3 = u2 * u;
        const cr = (a, b, c, d) =>
          0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
        return { x: cr(p0.x, p1.x, p2.x, p3.x), y: cr(p0.y, p1.y, p2.y, p3.y) };
      };

      const dur = 4600; // Unhurried, graceful 4.6s flight!
      const start = performance.now();
      let lastX = waypoints[0].x;
      let lastY = waypoints[0].y;
      let lastAng = -150;
      let lastConfetti = 0;

      const step = (now) => {
        const raw = Math.min(1, (now - start) / dur);
        // Smooth power1.inOut liftoff & gentle landing deceleration
        const t = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
        const pt = sampleSpline(t);
        const x = pt.x;
        const y = pt.y;
        const dx = x - lastX;
        const dy = y - lastY;
        if (Math.hypot(dx, dy) > 0.4) {
          const targetAng = Math.atan2(dy, dx) * (180 / Math.PI);
          let diff = targetAng - lastAng;
          while (diff > 180) diff -= 360;
          while (diff < -180) diff += 360;
          lastAng += diff * 0.18;
        }
        lastX = x;
        lastY = y;

        // Flip nose to always lead forward cleanly along the tangent curve
        const scale = raw > 0.84 ? 1 - (raw - 0.84) * 2.2 : 1;
        actor.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${lastAng.toFixed(1)}deg) scaleX(-1) scale(${Math.max(0.62, scale).toFixed(2)})`;

        pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
        if (pts.length > 72) pts.shift();
        if (pts.length > 1) trailPath.setAttribute("d", `M${pts.join(" L")}`);

        if (now - lastConfetti > 115 && raw > 0.04 && raw < 0.9) {
          lastConfetti = now;
          spawnConfettiAt(x, y, 4);
        }

        if (raw < 1) {
          requestAnimationFrame(step);
        } else {
          // STRICT RULE: Zero animation on the PulseTrack logo itself!
          // Gently rest the aeroplane right on top of the stationary logo, then fade out cleanly.
          spawnConfettiAt(targetX + 36, targetY + 26, 16);
          setTimeout(() => {
            wrap.style.transition = "opacity 560ms ease";
            wrap.style.opacity = "0";
            setTimeout(() => wrap.remove(), 580);
          }, 480);
        }
      };
      requestAnimationFrame(step);
    };

    window.addEventListener("pulsetrack:attendance-logged", (e) => {
      if (e.detail && e.detail.status === "attended") launchAeroplane();
    });

    // Expose helper for testing/inspection without mutating real data
    window.PulseTrackCelebrate = launchAeroplane;
  }

  /* ------------------------------------------------------------
     4. LIVING STREAK FIRE (DYNAMIC SCALING + FIRELIGHT GLOW)
     ------------------------------------------------------------ */
  function initLivingStreakFire() {
    const canvas = document.getElementById("streak-fire-canvas");
    const stage = document.getElementById("streak-fire-stage");
    const numEl = document.getElementById("sum-day-streak");
    if (!canvas || !stage) return;

    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    let streak = parseInt(numEl?.textContent || "0", 10) || 0;
    const embers = [];

    const syncTier = () => {
      streak = parseInt(numEl?.textContent || "0", 10) || 0;
      const tier =
        streak <= 0 ? 0 : streak <= 3 ? 1 : streak <= 7 ? 2 : streak <= 14 ? 3 : 4;
      stage.setAttribute("data-streak-tier", String(tier));
      return tier;
    };

    let tier = syncTier();
    if (numEl) {
      new MutationObserver(() => {
        tier = syncTier();
      }).observe(numEl, { childList: true });
    }

    const drawFlameShape = (cx, baseY, halfW, height, sway, color) => {
      ctx.beginPath();
      ctx.moveTo(cx, baseY);
      ctx.bezierCurveTo(
        cx - halfW * 1.15,
        baseY - height * 0.25,
        cx - halfW * 0.85,
        baseY - height * 0.68,
        cx + sway,
        baseY - height
      );
      ctx.bezierCurveTo(
        cx + halfW * 0.85,
        baseY - height * 0.68,
        cx + halfW * 1.15,
        baseY - height * 0.25,
        cx,
        baseY
      );
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };

    function tick(t) {
      ctx.clearRect(0, 0, W, H);
      const sec = t * 0.001;
      const cx = W / 2;
      const baseY = H - 14;

      if (tier === 0) {
        // Tiny warm glowing ember spark
        const pulse = 0.85 + Math.sin(sec * 3.8) * 0.18;
        const g = ctx.createRadialGradient(cx, baseY - 12, 1, cx, baseY - 12, 16 * pulse);
        g.addColorStop(0, "rgba(255, 206, 130, 0.95)");
        g.addColorStop(0.45, "rgba(224, 122, 95, 0.55)");
        g.addColorStop(1, "rgba(224, 122, 95, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, baseY - 12, 16 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx, baseY - 12 + Math.sin(sec * 2.5) * 1.5, 4.2 * pulse, 0, Math.PI * 2);
        ctx.fillStyle = "#FFD188";
        ctx.fill();
      } else {
        const scale = [0, 0.56, 0.74, 0.9, 1.08][tier];
        const flicker = Math.sin(sec * 7.5) * 3.2 + Math.cos(sec * 11.2) * 1.6;
        const sway = Math.sin(sec * 4.4) * (4 + tier * 1.2);
        const h = 58 * scale + flicker;
        const hw = 22 * scale + Math.sin(sec * 6.2) * 1.4;

        // Soft warm ambient halo behind flame
        const halo = ctx.createRadialGradient(cx, baseY - h * 0.4, 2, cx, baseY - h * 0.4, 42 * scale);
        halo.addColorStop(0, "rgba(229, 169, 92, 0.36)");
        halo.addColorStop(1, "rgba(229, 169, 92, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, baseY - h * 0.4, 42 * scale, 0, Math.PI * 2);
        ctx.fill();

        // Multi-layered flame: terracotta outer -> amber mid -> warm cream core
        drawFlameShape(cx, baseY, hw, h, sway, "#D96B43");
        drawFlameShape(cx, baseY - 2, hw * 0.72, h * 0.78, sway * 0.65, "#E5A95C");
        drawFlameShape(cx, baseY - 4, hw * 0.42, h * 0.5, sway * 0.35, "#FFE6B0");

        // Rising spark embers for streaks >= 4d
        if (tier >= 2 && embers.length < tier * 3 && Math.random() < 0.08 * tier) {
          embers.push({
            x: cx + (Math.random() - 0.5) * hw * 0.9,
            y: baseY - h * 0.65,
            vx: (Math.random() - 0.5) * 0.45,
            vy: -0.6 - Math.random() * 0.85,
            life: 1,
            r: 1.2 + Math.random() * 1.6,
          });
        }
        for (let i = embers.length - 1; i >= 0; i--) {
          const e = embers[i];
          e.x += e.vx + Math.sin(sec * 5 + i) * 0.25;
          e.y += e.vy;
          e.life -= 0.02;
          if (e.life <= 0) {
            embers.splice(i, 1);
            continue;
          }
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r * e.life, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 222, 150, ${(e.life * 0.85).toFixed(2)})`;
          ctx.fill();
        }
      }

      if (!prefersReduced) requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------
     5. PAINTER'S BRUSH GREETING (LIVE WATERCOLOR PIGMENT HOVER)
     ------------------------------------------------------------ */
  function initPaintersBrushGreeting() {
    const fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!fine || prefersReduced) return;

    const heading = document.getElementById("greeting-heading");
    if (!heading) return;

    const PIGMENTS = ["#E5A95C", "#E07A5F", "#7BC09D", "#79A9C9"];
    let pigmentIdx = 0;

    heading.addEventListener("pointerenter", () => {
      document.documentElement.setAttribute("data-pt-brush", "1");
      document.documentElement.style.setProperty("--pt-brush-pigment", PIGMENTS[pigmentIdx % PIGMENTS.length]);
    });

    heading.addEventListener("pointerleave", () => {
      document.documentElement.removeAttribute("data-pt-brush");
      // Let painted letters linger briefly, then softly settle back to ink
      const chars = heading.querySelectorAll(".dash-dodge-char");
      setTimeout(() => {
        if (document.documentElement.getAttribute("data-pt-brush") === "1") return;
        document.documentElement.style.removeProperty("--pt-brush-pigment");
        chars.forEach((ch, idx) => {
          setTimeout(() => {
            ch.style.color = "";
            ch.style.textShadow = "";
          }, idx * 24);
        });
      }, 900);
    });

    const paintCharAt = (x, y) => {
      // Check bounding boxes directly so bristle tip paints accurately even between letter gaps!
      const chars = heading.querySelectorAll(".dash-dodge-char");
      for (const ch of chars) {
        const r = ch.getBoundingClientRect();
        if (x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 12 && y <= r.bottom + 12) {
          if (ch.dataset.paintedTs && Date.now() - Number(ch.dataset.paintedTs) < 260) return;
          const color = PIGMENTS[pigmentIdx % PIGMENTS.length];
          pigmentIdx++;
          ch.dataset.paintedTs = String(Date.now());
          ch.style.color = color;
          ch.style.textShadow = `0 2px 10px ${color}55`;
          document.documentElement.style.setProperty("--pt-brush-pigment", color);
          return;
        }
      }
    };

    heading.addEventListener("pointermove", (e) => {
      document.documentElement.setAttribute("data-pt-brush", "1");
      paintCharAt(e.clientX, e.clientY);
    }, { passive: true });
    window.addEventListener("scroll", () => {
      document.documentElement.removeAttribute("data-pt-brush");
    }, { passive: true });
  }

  /* ------------------------------------------------------------
     6. SLIDE-TO-LOGOUT PROFILE AVATAR GESTURE
        - Quick click on #hdr-profile-btn opens Profile tab normally.
        - Drag circular #hdr-avatar LEFT across the name -> pill turns red
          & shows "Do you want to logout?" floating confirmation popover!
        - Releasing early snaps back cleanly with spring physics.
     ------------------------------------------------------------ */
  function initSlideToLogout() {
    const pill = document.getElementById("hdr-profile-btn");
    const avatar = document.getElementById("hdr-avatar");
    const nameEl = document.getElementById("hdr-user-name");
    if (!pill || !avatar || !nameEl) return;

    pill.classList.add("has-slide-logout");

    // Inject red sweep fill layer inside the profile pill
    let fill = pill.querySelector(".profile-logout-fill");
    if (!fill) {
      fill = document.createElement("span");
      fill.className = "profile-logout-fill";
      fill.setAttribute("aria-hidden", "true");
      pill.insertBefore(fill, pill.firstChild);
    }

    // Floating hover / confirm popover outside header (so overflow:hidden never clips it!)
    const pop = document.createElement("div");
    pop.id = "profile-logout-popover";
    pop.className = "profile-logout-popover hidden";
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", "Confirm logout");
    pop.innerHTML = `
      <span class="plp-text" id="plp-text">Drag left to logout</span>
      <div class="plp-actions" id="plp-actions">
        <button type="button" class="plp-btn plp-btn-cancel" id="plp-cancel">Cancel</button>
        <button type="button" class="plp-btn plp-btn-confirm" id="plp-confirm">Logout</button>
      </div>
    `;
    document.body.appendChild(pop);

    const textEl = pop.querySelector("#plp-text");
    const actionsEl = pop.querySelector("#plp-actions");
    const cancelBtn = pop.querySelector("#plp-cancel");
    const confirmBtn = pop.querySelector("#plp-confirm");

    let dragging = false;
    let locked = false;
    let moved = false;
    let suppressNextClick = false;
    let startX = 0;
    let maxDist = 56;
    let progress = 0;

    const positionPop = () => {
      const r = pill.getBoundingClientRect();
      const top = r.bottom + 10;
      const right = Math.max(12, window.innerWidth - r.right);
      pop.style.top = `${top.toFixed(0)}px`;
      pop.style.right = `${right.toFixed(0)}px`;
    };

    const showHint = (msg, showConfirmBtns = false) => {
      positionPop();
      textEl.textContent = msg;
      pop.classList.remove("hidden");
      pop.classList.toggle("is-confirm", showConfirmBtns);
      actionsEl.style.display = showConfirmBtns ? "inline-flex" : "none";
    };

    const hidePop = () => {
      pop.classList.add("hidden");
      pop.classList.remove("is-confirm");
    };

    const setVisual = (p, instant = false) => {
      progress = Math.max(0, Math.min(1, p));
      const shiftX = -(maxDist * progress);
      avatar.style.transition = instant ? "none" : "transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1)";
      fill.style.transition = instant ? "none" : "width 320ms cubic-bezier(0.16, 1, 0.3, 1), opacity 240ms ease";
      nameEl.style.transition = instant ? "none" : "opacity 240ms ease";

      avatar.style.transform = `translate3d(${shiftX.toFixed(1)}px, 0, 0)`;
      fill.style.width = `${(progress * 100).toFixed(1)}%`;
      fill.style.opacity = progress > 0.02 ? "1" : "0";
      nameEl.style.opacity = String(Math.max(0, 1 - progress * 1.45));
      pill.classList.toggle("is-logout-armed", progress >= 0.85);
      pill.classList.toggle("is-logout-dragging", progress > 0.04);
    };

    const reset = () => {
      locked = false;
      dragging = false;
      setVisual(0, false);
      hidePop();
      confirmBtn.disabled = false;
      confirmBtn.textContent = "Logout";
    };

    // Subtle hover affordance on circular avatar
    avatar.addEventListener("pointerenter", () => {
      if (dragging || locked) return;
      showHint("Drag left to logout", false);
    });
    avatar.addEventListener("pointerleave", () => {
      if (dragging || locked) return;
      hidePop();
    });

    avatar.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (locked) return;
      // Measure real travel distance so avatar glides cleanly to cover the full name!
      const pillRect = pill.getBoundingClientRect();
      const avRect = avatar.getBoundingClientRect();
      maxDist = Math.max(44, Math.round(avRect.left - pillRect.left - 3));
      startX = e.clientX;
      dragging = true;
      moved = false;
      if (typeof window.__PT_SHOW_NAV__ === "function") window.__PT_SHOW_NAV__();
      try { avatar.setPointerCapture(e.pointerId); } catch (_) {}
    });

    avatar.addEventListener("pointermove", (e) => {
      if (!dragging || locked) return;
      const dx = startX - e.clientX; // positive when dragging LEFT
      if (Math.abs(dx) > 5) moved = true;
      if (dx <= 0) {
        setVisual(0, true);
        return;
      }
      const p = dx / maxDist;
      setVisual(p, true);
      if (p >= 0.85) {
        showHint("Do you want to logout?", false);
      } else if (p > 0.12) {
        showHint("Keep sliding left to logout…", false);
      }
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      if (moved) {
        suppressNextClick = true;
        setTimeout(() => (suppressNextClick = false), 80);
      }
      if (progress >= 0.85) {
        locked = true;
        setVisual(1, false);
        showHint("Do you want to logout?", true);
      } else {
        reset();
      }
    };

    avatar.addEventListener("pointerup", endDrag);
    avatar.addEventListener("pointercancel", () => {
      if (!locked) reset();
    });

    // Block accidental Profile tab switch when finishing a drag gesture
    pill.addEventListener("click", (e) => {
      if (suppressNextClick || locked) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, true);

    // Cancel / Escape / Outside click smoothly springs avatar back
    cancelBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      reset();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && locked) reset();
    });
    document.addEventListener("click", (e) => {
      if (!locked) return;
      if (!pop.contains(e.target) && !pill.contains(e.target)) reset();
    });
    window.addEventListener("resize", () => {
      if (!pop.classList.contains("hidden")) positionPop();
    }, { passive: true });

    // Real logout execution (mirrors Settings -> Sign Out reliability!)
    confirmBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      if (confirmBtn.disabled) return;
      confirmBtn.disabled = true;
      confirmBtn.textContent = "Logging out…";
      try {
        const res = await fetch("/api/auth/logout", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
        });
        if (!res.ok) throw new Error("Logout failed");
        try { sessionStorage.clear(); } catch (_) {}
        window.location.replace("/login");
      } catch (err) {
        if (typeof showToast === "function") {
          showToast(err.message || "Could not sign out.", "error");
        }
        reset();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initFloatingNavbar();
    initNotificationCenter();
    initAttendedCelebration();
    initLivingStreakFire();
    initPaintersBrushGreeting();
    initSlideToLogout();
  });
})();
