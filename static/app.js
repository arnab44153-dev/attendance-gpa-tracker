const API = "/api";
const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function formatLocalIsoDate(d) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getLocalIsoDate() {
  return formatLocalIsoDate(new Date());
}

function getIsoDateForWeekday(dayIdx, baseDate = new Date()) {
  const todayIdx = (baseDate.getDay() + 6) % 7; // 0=Mon ... 6=Sun
  const diff = dayIdx - todayIdx;
  const target = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() + diff
  );
  return formatLocalIsoDate(target);
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function formatDuration(mins) {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function getFirstName(fullName) {
  const cleaned = String(fullName || "").trim();
  if (!cleaned) return "Student";
  return cleaned.split(/\s+/)[0];
}

function getGreetingPrefix() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatLongDate(d = new Date()) {
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

let selectedDay = (new Date().getDay() + 6) % 7; // 0=Mon ... 6=Sun
let selectedDate = getIsoDateForWeekday(selectedDay);
let timetableViewMode = "day"; // "day" | "weekly"
let lastTodayClasses = [];
let lastDashboardTodayClasses = [];
let lastDashboardFreePeriods = [];
let cachedSubjects = [];
let cachedUser = null;
const pendingAttendance = new Set();

function setActionButtonsDisabled(triggerBtn, disabled, busyLabel = null) {
  if (!triggerBtn) return;
  const group = triggerBtn.closest(".card-actions, .tl-actions");
  const buttons = group ? Array.from(group.querySelectorAll("button")) : [triggerBtn];
  buttons.forEach((btn) => {
    btn.disabled = disabled;
  });
  if (disabled && busyLabel) {
    triggerBtn.dataset.origLabel = triggerBtn.textContent;
    triggerBtn.textContent = busyLabel;
  } else if (!disabled && triggerBtn.dataset.origLabel) {
    triggerBtn.textContent = triggerBtn.dataset.origLabel;
    delete triggerBtn.dataset.origLabel;
  }
}

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || "Request failed");
  return data;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function showToast(message, type = "success") {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.toggle("toast-error", type === "error");
  toast.classList.remove("hidden");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.add("hidden"), 2800);
}

function openModal(title, bodyHtml) {
  const root = document.getElementById("modal-root");
  if (!root) return;
  root.innerHTML = `
    <div class="modal-box">
      <div class="modal-head">
        <h3>${escapeHtml(title)}</h3>
        <button type="button" class="icon-btn" id="modal-close-x" aria-label="Close modal" title="Close">&times;</button>
      </div>
      ${bodyHtml}
    </div>
  `;
  root.classList.remove("hidden");
  document.getElementById("modal-close-x").onclick = closeModal;
  root.onclick = (e) => { if (e.target === root) closeModal(); };
  const firstInput = root.querySelector("input, select, textarea, button");
  if (firstInput && firstInput.id !== "modal-close-x") {
    setTimeout(() => firstInput.focus(), 20);
  }
}

function closeModal() {
  const root = document.getElementById("modal-root");
  if (!root) return;
  root.classList.add("hidden");
  root.innerHTML = "";
}

function switchTab(tabName) {
  const panel = document.getElementById(`tab-${tabName}`);
  if (!panel) return;

  document.querySelectorAll(".tab-btn").forEach((b) => {
    const active = b.dataset.tab === tabName;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", active ? "true" : "false");
  });
  const profileBtn = document.getElementById("hdr-profile-btn");
  if (profileBtn) {
    profileBtn.classList.toggle("active", tabName === "profile");
  }
  document.querySelectorAll(".tab-panel").forEach((p) => {
    p.classList.toggle("active", p.id === `tab-${tabName}`);
  });
  try {
    sessionStorage.setItem("pulsetrack_active_tab", tabName);
  } catch (_) {}
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setupTabs() {
  document.querySelectorAll(".tab-btn, [data-tab='profile']").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.tab) switchTab(btn.dataset.tab);
    });
  });

  document.querySelectorAll("[data-go-tab]").forEach((el) => {
    el.addEventListener("click", () => {
      const target = el.getAttribute("data-go-tab");
      if (target) switchTab(target);
    });
  });

  // Restore active tab within session if valid
  try {
    const saved = sessionStorage.getItem("pulsetrack_active_tab");
    if (saved && document.getElementById(`tab-${saved}`)) {
      switchTab(saved);
    }
  } catch (_) {}

  // Accessible keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const modal = document.getElementById("modal-root");
      if (modal && !modal.classList.contains("hidden")) {
        closeModal();
      }
      return;
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey) {
      const map = {
        "1": "today",
        "2": "timetable",
        "3": "subjects",
        "4": "assignments",
        "5": "gpa",
        "6": "profile",
      };
      if (map[e.key]) {
        e.preventDefault();
        switchTab(map[e.key]);
      }
    }
  });
}

function updateUserIdentityChrome(user) {
  if (!user) return;
  cachedUser = user;
  const firstName = getFirstName(user.name);

  // Header shows ONLY short first name immediately to the left of circular avatar
  const hdrName = document.getElementById("hdr-user-name");
  if (hdrName) hdrName.textContent = firstName;

  const hdrAvatar = document.getElementById("hdr-avatar");
  if (hdrAvatar) {
    const initials = String(user.name || "ST")
      .trim()
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
    if (user.avatar_url) {
      hdrAvatar.innerHTML = `<img src="${escapeHtml(user.avatar_url)}" alt="${escapeHtml(firstName)}" referrerpolicy="no-referrer" />`;
    } else {
      hdrAvatar.textContent = initials || "ST";
    }
  }

  // Greeting header on Today dashboard
  const greetingEl = document.getElementById("greeting-heading");
  if (greetingEl) {
    greetingEl.textContent = `${getGreetingPrefix()}, ${firstName}`;
  }
  const dateEl = document.getElementById("greeting-date-text");
  if (dateEl) {
    dateEl.textContent = formatLongDate(new Date());
  }
}

function renderOverallAttendanceRing(subjects) {
  const wrap = document.getElementById("today-attendance-ring");
  const subEl = document.getElementById("att-ring-subtitle");
  if (!wrap) return;

  const totalAttended = subjects.reduce((sum, s) => sum + Number(s.attended || 0), 0);
  const totalHeld = subjects.reduce((sum, s) => sum + Number(s.total || 0), 0);
  const pct = totalHeld > 0 ? (totalAttended / totalHeld) * 100 : null;

  const avgTarget =
    subjects.length > 0
      ? subjects.reduce((sum, s) => sum + Number(s.target_pct || 75), 0) / subjects.length
      : 75;

  const safeCount = subjects.filter((s) => s.status === "safe").length;
  const warnCount = subjects.filter((s) => s.status === "warning").length;
  const riskCount = subjects.filter((s) => s.status === "danger").length;

  let statusKey = "neutral";
  let statusText = "No Logs Yet";
  if (pct !== null) {
    if (pct + 1e-6 >= avgTarget) {
      const hasRisk = riskCount > 0;
      statusKey = hasRisk ? "warning" : "safe";
      statusText = hasRisk ? "Mostly On Track" : "On Track";
    } else {
      statusKey = "danger";
      statusText = "At Risk";
    }
  }

  if (subEl) {
    subEl.textContent =
      subjects.length === 0
        ? "Add subjects to start tracking attendance"
        : `Avg target: ${avgTarget.toFixed(0)}% across ${subjects.length} subject${subjects.length === 1 ? "" : "s"}`;
  }

  const radius = 74;
  const circumference = 2 * Math.PI * radius;
  const clampedPct = pct !== null ? Math.min(100, Math.max(0, pct)) : 0;
  const dashOffset = circumference * (1 - clampedPct / 100);

  // Target tick position on ring (circle starts at 12 o'clock after -90deg rotate)
  const targetAngle = (Math.min(100, Math.max(0, avgTarget)) / 100) * 2 * Math.PI;
  const rInner = radius - 7.5;
  const rOuter = radius + 7.5;
  const tx1 = 90 + rInner * Math.cos(targetAngle);
  const ty1 = 90 + rInner * Math.sin(targetAngle);
  const tx2 = 90 + rOuter * Math.cos(targetAngle);
  const ty2 = 90 + rOuter * Math.sin(targetAngle);

  wrap.innerHTML = `
    <div class="att-ring-wrap">
      <svg class="att-ring-svg" viewBox="0 0 180 180" role="img" aria-label="Overall attendance ${pct !== null ? pct.toFixed(1) + ' percent' : 'no data'}">
        <circle class="att-ring-track" cx="90" cy="90" r="${radius}"></circle>
        <circle
          class="att-ring-progress status-${statusKey}"
          cx="90"
          cy="90"
          r="${radius}"
          stroke-dasharray="${circumference.toFixed(2)}"
          stroke-dashoffset="${dashOffset.toFixed(2)}"
        ></circle>
        ${
          subjects.length > 0
            ? `<line class="att-ring-target-tick" x1="${tx1.toFixed(1)}" y1="${ty1.toFixed(1)}" x2="${tx2.toFixed(1)}" y2="${ty2.toFixed(1)}"></line>`
            : ""
        }
      </svg>
      <div class="att-ring-center">
        <span class="att-ring-value" id="hdr-attendance">${pct !== null ? `${pct.toFixed(1)}%` : "--%"}</span>
        <span class="att-ring-status status-${statusKey}">${statusText}</span>
      </div>
    </div>
    ${
      subjects.length > 0
        ? `
        <div class="att-ring-meta-row">
          <span class="att-mini-chip">Safe: <strong>${safeCount}</strong></span>
          <span class="att-mini-chip">Edge: <strong>${warnCount}</strong></span>
          <span class="att-mini-chip">At Risk: <strong>${riskCount}</strong></span>
        </div>
      `
        : ""
    }
    <div class="att-total-capsule">
      <strong>${totalAttended} / ${totalHeld}</strong> classes attended
    </div>
  `;
}

async function refreshHeaderMetrics() {
  try {
    const subjects = await apiFetch("/subjects");
    cachedSubjects = subjects;
    renderOverallAttendanceRing(subjects);
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function refreshIdentity() {
  try {
    const me = await apiFetch("/auth/me");
    if (me && me.user) {
      updateUserIdentityChrome(me.user);
    }
  } catch (_) {
    // Profile view handles auth errors cleanly
  }
}

function buildUpcomingReminderHtml(classes, isToday) {
  if (!isToday || classes.length === 0) return "";
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();

  const live = classes.find((c) => {
    const start = toMinutes(c.start_time);
    const end = c.end_time ? toMinutes(c.end_time) : start + c.class_weight * 60;
    return nowMins >= start && nowMins < end;
  });

  if (live) {
    const end = live.end_time ? toMinutes(live.end_time) : toMinutes(live.start_time) + live.class_weight * 60;
    const left = Math.max(1, end - nowMins);
    return `
      <div class="smart-banner live">
        <span class="badge safe">In Progress</span>
        <span><strong>${escapeHtml(live.subject.name)}</strong> (${escapeHtml(live.start_time)}–${escapeHtml(live.end_time || "")}) &middot; ${formatDuration(left)} remaining</span>
      </div>
    `;
  }

  const upcoming = classes.find((c) => toMinutes(c.start_time) > nowMins);
  if (upcoming) {
    const waitMins = toMinutes(upcoming.start_time) - nowMins;
    const urgent = waitMins <= 30 ? "warning" : "info";
    return `
      <div class="smart-banner ${waitMins <= 30 ? "soon" : ""}">
        <span class="badge ${urgent}">Starts in ${formatDuration(waitMins)}</span>
        <span><strong>${escapeHtml(upcoming.subject.name)}</strong> at ${escapeHtml(upcoming.start_time)}</span>
      </div>
    `;
  }

  return `
    <div class="smart-banner done">
      <span class="badge neutral">Day Complete</span>
      <span>No more scheduled classes remaining today.</span>
    </div>
  `;
}

function buildFreePeriodsHtml(freePeriods) {
  if (!freePeriods || freePeriods.length === 0) return "";
  const chips = freePeriods
    .map(
      (fp) =>
        `<span class="free-chip">${escapeHtml(fp.start_time)}–${escapeHtml(fp.end_time)} (${formatDuration(fp.duration_minutes)})</span>`
    )
    .join("");
  return `
    <div class="free-periods-bar">
      <span class="mono muted" style="font-size:11px;">Free periods</span>
      ${chips}
    </div>
  `;
}

function renderTodayTimelineContent(classes, freePeriods, todayIso) {
  const timelineEl = document.getElementById("today-timeline-list");
  const bannerEl = document.getElementById("today-smart-banner");
  const subEl = document.getElementById("today-timeline-sub");
  const sumClasses = document.getElementById("sum-classes-today");
  const sumClassesHint = document.getElementById("sum-classes-hint");
  const sumFree = document.getElementById("sum-free-periods");
  const sumFreeHint = document.getElementById("sum-free-hint");

  if (sumClasses) sumClasses.textContent = String(classes.length);
  if (sumClassesHint) {
    const loggedCount = classes.filter((c) => Boolean(c.logged_today)).length;
    sumClassesHint.textContent =
      classes.length === 0
        ? "No classes scheduled"
        : `${loggedCount}/${classes.length} logged today`;
  }
  if (sumFree) sumFree.textContent = String((freePeriods || []).length);
  if (sumFreeHint) {
    const totalFreeMins = (freePeriods || []).reduce((s, f) => s + Number(f.duration_minutes || 0), 0);
    sumFreeHint.textContent =
      totalFreeMins > 0 ? `${formatDuration(totalFreeMins)} total gap` : "Back-to-back or open";
  }

  if (subEl) {
    const dayName = DAY_FULL[(new Date().getDay() + 6) % 7];
    subEl.textContent = `${dayName} · ${classes.length} class${classes.length === 1 ? "" : "es"} · ${todayIso}`;
  }

  if (bannerEl) {
    bannerEl.innerHTML = buildUpcomingReminderHtml(classes, true);
  }

  if (!timelineEl) return;

  if (classes.length === 0) {
    timelineEl.innerHTML = `
      <div class="empty-box-compact">
        <span>No classes scheduled for today yet.</span>
        <button type="button" class="btn btn-secondary btn-sm" onclick="openAddTimetableModal()">+ Add Timetable Slot</button>
      </div>
    `;
    return;
  }

  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();

  // Interleave real classes and real free periods chronologically
  const entries = [
    ...classes.map((c) => ({ type: "class", start: toMinutes(c.start_time), data: c })),
    ...(freePeriods || []).map((f) => ({ type: "free", start: toMinutes(f.start_time), data: f })),
  ].sort((a, b) => a.start - b.start || (a.type === "class" ? -1 : 1));

  timelineEl.innerHTML = entries
    .map((entry) => {
      if (entry.type === "free") {
        const fp = entry.data;
        return `
          <div class="timeline-item is-free">
            <div class="tl-time">${escapeHtml(fp.start_time)}–${escapeHtml(fp.end_time)}</div>
            <div class="tl-rail" aria-hidden="true"><span class="tl-dot"></span></div>
            <div class="tl-card">
              <div class="tl-row-top">
                <span class="muted" style="font-size:14px;">Free Period &middot; ${formatDuration(fp.duration_minutes)}</span>
                <span class="badge info">Break</span>
              </div>
            </div>
          </div>
        `;
      }

      const item = entry.data;
      const s = item.subject;
      const startMins = toMinutes(item.start_time);
      const endMins = item.end_time ? toMinutes(item.end_time) : startMins + item.class_weight * 60;
      const isLive = nowMins >= startMins && nowMins < endMins;
      const isPast = nowMins >= endMins;
      const pct = s.percentage !== null ? `${s.percentage.toFixed(1)}%` : "--%";
      const weightTag = item.class_weight > 1 ? `${item.class_weight}x Lab` : "Lecture";

      let stateClass = "is-upcoming";
      let stateBadge = `<span class="badge neutral">Upcoming</span>`;
      if (item.logged_today === "attended") {
        stateClass = "is-completed";
        stateBadge = `<span class="badge safe">Attended</span>`;
      } else if (item.logged_today === "missed") {
        stateClass = "is-completed";
        stateBadge = `<span class="badge danger">Missed</span>`;
      } else if (isLive) {
        stateClass = "is-live";
        stateBadge = `<span class="badge primary">In Progress</span>`;
      } else if (isPast) {
        stateClass = "is-upcoming";
        stateBadge = `<span class="badge warning">Unlogged</span>`;
      }

      return `
        <div class="timeline-item ${stateClass}" data-subject-id="${s.id}">
          <div class="tl-time">${escapeHtml(item.start_time)}<br />${escapeHtml(item.end_time || "")}</div>
          <div class="tl-rail" aria-hidden="true"><span class="tl-dot"></span></div>
          <div class="tl-card">
            <div class="tl-row-top">
              <div style="min-width:0;">
                <div class="tl-subject">${escapeHtml(s.name)}</div>
                <div class="tl-submeta">
                  <span>${weightTag}</span>
                  <span>&middot;</span>
                  <span>${pct} (${s.attended}/${s.total})</span>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                ${stateBadge}
                <button type="button" class="icon-btn" title="Remove slot" aria-label="Remove slot" onclick="deleteTimetableSlot(${item.slot_id})">&times;</button>
              </div>
            </div>
            <div class="tl-actions">
              <button type="button" class="btn btn-safe btn-sm" onclick="quickLog(${s.id}, 'attended', ${item.class_weight}, '${todayIso}', this)">+ Attended</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="quickLog(${s.id}, 'missed', ${item.class_weight}, '${todayIso}', this)">+ Missed</button>
              <button type="button" class="btn btn-ghost btn-sm" onclick="undoLog(${s.id}, '${todayIso}', this)">Undo</button>
            </div>
          </div>
        </div>
      `;
    })
    .join("");
}

async function loadDashboardToday() {
  const realTodayIdx = (new Date().getDay() + 6) % 7;
  const todayIso = getLocalIsoDate();
  try {
    const data = await apiFetch(
      `/today?day_of_week=${realTodayIdx}&client_date=${encodeURIComponent(todayIso)}`
    );
    lastDashboardTodayClasses = data.classes || [];
    lastDashboardFreePeriods = data.free_periods || [];
    renderTodayTimelineContent(lastDashboardTodayClasses, lastDashboardFreePeriods, todayIso);
    if (typeof renderScheduleExceptions === "function") {
      await renderScheduleExceptions(todayIso, "schedule-exceptions-bar");
    }
  } catch (err) {
    const timelineEl = document.getElementById("today-timeline-list");
    if (timelineEl) {
      timelineEl.innerHTML = `<div class="empty-box-compact">Could not load today's timeline: ${escapeHtml(err.message)}</div>`;
    }
  }
}

function ensureSmartTimetableContainers() {
  const todayList = document.getElementById("today-list");
  const parent = todayList.parentNode;

  let modeBar = document.getElementById("timetable-mode-bar");
  if (!modeBar) {
    modeBar = document.createElement("div");
    modeBar.id = "timetable-mode-bar";
    modeBar.className = "timetable-mode-bar";
    parent.insertBefore(modeBar, todayList);
  }

  let strip = document.getElementById("day-strip");
  if (!strip) {
    strip = document.createElement("div");
    strip.id = "day-strip";
    strip.className = "day-strip";
    parent.insertBefore(strip, todayList);
  }

  let smartPanel = document.getElementById("smart-timetable-panel");
  if (!smartPanel) {
    smartPanel = document.createElement("div");
    smartPanel.id = "smart-timetable-panel";
    parent.insertBefore(smartPanel, todayList);
  }

  return { modeBar, strip, smartPanel };
}

function renderModeBar() {
  const { modeBar } = ensureSmartTimetableContainers();
  modeBar.innerHTML = `
    <button type="button" class="day-pill ${timetableViewMode === "day" ? "active" : ""}" data-mode="day">
      Day View
    </button>
    <button type="button" class="day-pill ${timetableViewMode === "weekly" ? "active" : ""}" data-mode="weekly">
      Weekly Schedule
    </button>
  `;
  modeBar.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      timetableViewMode = btn.dataset.mode;
      loadTodayView();
    });
  });
}

function renderDayStrip() {
  const { strip } = ensureSmartTimetableContainers();
  if (timetableViewMode === "weekly") {
    strip.classList.add("hidden");
    return;
  }
  strip.classList.remove("hidden");
  strip.innerHTML = DAY_SHORT.map(
    (label, idx) => `
      <button type="button" class="day-pill ${idx === selectedDay ? "active" : ""}" data-day="${idx}">
        ${label}
      </button>
    `
  ).join("");

  strip.querySelectorAll(".day-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      selectedDay = Number(btn.dataset.day);
      selectedDate = getIsoDateForWeekday(selectedDay);
      loadTodayView();
    });
  });
}

async function loadWeeklyTimetableView() {
  const { smartPanel } = ensureSmartTimetableContainers();
  smartPanel.innerHTML = "";
  const excBar = document.getElementById("timetable-exceptions-bar");
  if (excBar) excBar.innerHTML = "";
  const container = document.getElementById("today-list");
  container.classList.remove("day-is-holiday");
  container.classList.remove("card-grid");
  container.classList.add("weekly-grid");

  try {
    const data = await apiFetch("/timetable/weekly");
    const totalSlots = data.days.reduce((sum, d) => sum + d.slots.length, 0);
    document.getElementById("today-heading").textContent = "Weekly Class Schedule";
    document.getElementById("today-subtitle").textContent =
      `${totalSlots} total slot${totalSlots === 1 ? "" : "s"} across Monday–Sunday`;

    container.innerHTML = data.days
      .map((day) => {
        const slotsHtml =
          day.slots.length === 0
            ? `<div class="muted" style="font-size:13px;">No classes scheduled.</div>`
            : day.slots
                .map((slot) => {
                  const weightTag = slot.class_weight > 1 ? ` · ${slot.class_weight}x` : "";
                  return `
                    <div class="weekly-slot-row">
                      <div style="min-width:0;">
                        <div class="mono muted" style="font-size:11px;">${escapeHtml(slot.start_time)}–${escapeHtml(slot.end_time)}${weightTag}</div>
                        <div style="font-family:var(--font-heading);font-weight:600;font-size:14px;">${escapeHtml(slot.subject_name)}</div>
                      </div>
                      <button type="button" class="icon-btn" title="Remove slot" aria-label="Remove slot" onclick="deleteTimetableSlot(${slot.id})">&times;</button>
                    </div>
                  `;
                })
                .join("");

        const freeHtml =
          day.free_periods.length > 0
            ? `<div class="weekly-free-note">Free: ${day.free_periods
                .map((f) => `${f.start_time}–${f.end_time}`)
                .join(", ")}</div>`
            : "";

        return `
          <div class="card">
            <div class="card-top">
              <div class="card-title">${escapeHtml(day.day_name)}</div>
              <span class="badge neutral">${day.slots.length} class${day.slots.length === 1 ? "" : "es"}</span>
            </div>
            <div class="weekly-slot-list">${slotsHtml}</div>
            ${freeHtml}
          </div>
        `;
      })
      .join("");
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function loadTodayView() {
  renderModeBar();
  renderDayStrip();
  if (timetableViewMode === "weekly") {
    await loadWeeklyTimetableView();
    return;
  }

  const { smartPanel } = ensureSmartTimetableContainers();
  const container = document.getElementById("today-list");
  container.classList.remove("weekly-grid");
  container.classList.add("card-grid");

  try {
    const data = await apiFetch(
      `/today?day_of_week=${selectedDay}&client_date=${encodeURIComponent(selectedDate)}`
    );
    const isToday = selectedDate === getLocalIsoDate();
    lastTodayClasses = isToday ? data.classes : [];

    document.getElementById("today-heading").textContent = `${data.day_name}'s Schedule`;
    document.getElementById("today-subtitle").textContent =
      `${data.classes.length} scheduled · ${data.date}${isToday ? " (Today)" : ""}`;

    smartPanel.innerHTML =
      buildUpcomingReminderHtml(data.classes, isToday) +
      buildFreePeriodsHtml(data.free_periods);

    if (data.classes.length === 0) {
      container.innerHTML = `
        <div class="empty-box">
          <span>No classes scheduled for ${escapeHtml(data.day_name)}.</span>
          <button type="button" class="btn btn-primary btn-sm" onclick="openAddTimetableModal()">+ Add Timetable Slot</button>
        </div>
      `;
    } else {
      container.innerHTML = data.classes
        .map((item) => {
          const s = item.subject;
          const pct = s.percentage !== null ? `${s.percentage.toFixed(1)}%` : "--%";
          const timeRange = item.end_time ? `${item.start_time}–${item.end_time}` : item.start_time;
          const weightTag = item.class_weight > 1 ? ` · ${item.class_weight}x Lab` : "";
          const loggedTag = item.logged_today
            ? `<span class="badge ${item.logged_today === "attended" ? "safe" : "danger"}">Logged: ${escapeHtml(item.logged_today)}</span>`
            : "";

          return `
            <div class="card ${s.status}" data-subject-id="${s.id}">
              <div class="card-top">
                <div style="min-width:0;">
                  <div class="card-meta">${escapeHtml(timeRange)}${weightTag}</div>
                  <div class="card-title">${escapeHtml(s.name)}</div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                  <span class="badge ${s.status}">${escapeHtml(s.status)}</span>
                  <button type="button" class="icon-btn" title="Remove slot" aria-label="Remove slot" onclick="deleteTimetableSlot(${item.slot_id})">&times;</button>
                </div>
              </div>

              <div class="card-top" style="align-items:baseline;">
                <div class="card-pct">${pct}</div>
                <div class="card-meta" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
                  <span>${s.attended}/${s.total} classes</span>
                  ${loggedTag}
                </div>
              </div>

              <div class="card-msg">${escapeHtml(s.message)}</div>

              <div class="card-actions">
                <button type="button" class="btn btn-safe" onclick="quickLog(${s.id}, 'attended', ${item.class_weight}, '${selectedDate}', this)">+ Attended</button>
                <button type="button" class="btn btn-danger" onclick="quickLog(${s.id}, 'missed', ${item.class_weight}, '${selectedDate}', this)">+ Missed</button>
                <button type="button" class="btn btn-ghost" onclick="undoLog(${s.id}, '${selectedDate}', this)">Undo</button>
              </div>
            </div>
          `;
        })
        .join("");
    }

    if (typeof renderScheduleExceptions === "function") {
      await renderScheduleExceptions(selectedDate, "timetable-exceptions-bar");
    }
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function quickLog(
  subjectId,
  status,
  weight = 1,
  logDate = getLocalIsoDate(),
  triggerBtn = null
) {
  if (pendingAttendance.has(subjectId)) return;
  pendingAttendance.add(subjectId);
  setActionButtonsDisabled(triggerBtn, true, "Saving...");
  try {
    await apiFetch("/attendance", {
      method: "POST",
      body: JSON.stringify({ subject_id: subjectId, status, weight, log_date: logDate }),
    });
    const dateNote = logDate !== getLocalIsoDate() ? ` for ${logDate}` : "";
    showToast(`Marked ${status} (${weight}x)${dateNote}`);
    await refreshAll();
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    pendingAttendance.delete(subjectId);
    setActionButtonsDisabled(triggerBtn, false);
  }
}

async function undoLog(subjectId, logDate = getLocalIsoDate(), triggerBtn = null) {
  if (pendingAttendance.has(subjectId)) return;
  pendingAttendance.add(subjectId);
  setActionButtonsDisabled(triggerBtn, true, "Undoing...");
  try {
    await apiFetch(
      `/attendance/undo/${subjectId}?log_date=${encodeURIComponent(logDate)}`,
      { method: "DELETE" }
    );
    const dateNote = logDate !== getLocalIsoDate() ? ` for ${logDate}` : "";
    showToast(`Attendance entry undone${dateNote}`);
    await refreshAll();
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    pendingAttendance.delete(subjectId);
    setActionButtonsDisabled(triggerBtn, false);
  }
}

async function deleteTimetableSlot(slotId) {
  try {
    await apiFetch(`/timetable/${slotId}`, { method: "DELETE" });
    showToast("Timetable slot removed");
    await Promise.all([loadDashboardToday(), loadTodayView()]);
  } catch (err) {
    showToast(err.message, "error");
  }
}

function openAddTimetableModal() {
  if (cachedSubjects.length === 0) {
    showToast("Add a subject first before creating a timetable slot.", "error");
    return;
  }

  const subjectOpts = cachedSubjects
    .map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`)
    .join("");
  const dayOpts = DAY_FULL.map(
    (d, i) => `<option value="${i}" ${i === selectedDay ? "selected" : ""}>${d}</option>`
  ).join("");

  openModal(
    "Add Timetable Slot",
    `
    <form id="timetable-form">
      <div class="field">
        <label>Subject</label>
        <select name="subject_id" required>${subjectOpts}</select>
      </div>
      <div class="field">
        <label>Day of week</label>
        <select name="day_of_week" required>${dayOpts}</select>
      </div>
      <div class="field">
        <label>Start time (24h, e.g. 09:00)</label>
        <input type="time" name="start_time" value="09:00" required />
      </div>
      <div class="field">
        <label>Class weight (1 = Lecture, 2 = Double Lab)</label>
        <input type="number" name="class_weight" min="1" max="6" value="1" required />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Save Slot</button>
      </div>
    </form>
    `
  );

  document.getElementById("timetable-form").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await apiFetch("/timetable", {
        method: "POST",
        body: JSON.stringify({
          subject_id: Number(fd.get("subject_id")),
          day_of_week: Number(fd.get("day_of_week")),
          start_time: fd.get("start_time"),
          class_weight: Number(fd.get("class_weight")),
        }),
      });
      selectedDay = Number(fd.get("day_of_week"));
      selectedDate = getIsoDateForWeekday(selectedDay);
      closeModal();
      showToast("Timetable slot added");
      await Promise.all([loadDashboardToday(), loadTodayView()]);
    } catch (err) {
      showToast(err.message, "error");
    }
  };
}

async function refreshAll() {
  await Promise.all([refreshHeaderMetrics(), refreshIdentity()]);
  await Promise.all([
    loadDashboardToday(),
    loadTodayView(),
    typeof renderSubjectsView === "function" ? renderSubjectsView() : Promise.resolve(),
    typeof renderGpaView === "function" ? renderGpaView() : Promise.resolve(),
    typeof renderProfileView === "function" ? renderProfileView() : Promise.resolve(),
    typeof renderAssignmentsView === "function" ? renderAssignmentsView() : Promise.resolve(),
    typeof renderHeatmapSection === "function" ? renderHeatmapSection() : Promise.resolve(),
  ]);
}

document.addEventListener("DOMContentLoaded", () => {
  const dateEl = document.getElementById("greeting-date-text");
  if (dateEl) dateEl.textContent = formatLongDate(new Date());
  const greetingEl = document.getElementById("greeting-heading");
  if (greetingEl) greetingEl.textContent = `${getGreetingPrefix()}, Student`;

  setupTabs();

  const manageBtn = document.getElementById("btn-manage-timetable");
  if (manageBtn) manageBtn.addEventListener("click", openAddTimetableModal);

  const todayAddSlot = document.getElementById("btn-today-add-slot");
  if (todayAddSlot) todayAddSlot.addEventListener("click", openAddTimetableModal);

  const todayAddSubj = document.getElementById("btn-today-add-subject");
  if (todayAddSubj) {
    todayAddSubj.addEventListener("click", () => {
      if (typeof openSubjectModal === "function") openSubjectModal(null);
    });
  }

  refreshAll();

  // Keep upcoming/in-progress reminders live every minute
  setInterval(() => {
    const todayIso = getLocalIsoDate();
    if (lastDashboardTodayClasses.length > 0) {
      renderTodayTimelineContent(lastDashboardTodayClasses, lastDashboardFreePeriods, todayIso);
    }
    if (timetableViewMode === "day" && selectedDate === todayIso && lastTodayClasses.length > 0) {
      const smartPanel = document.getElementById("smart-timetable-panel");
      if (smartPanel) {
        const freeBar = smartPanel.querySelector(".free-periods-bar");
        const freeHtml = freeBar ? freeBar.outerHTML : "";
        smartPanel.innerHTML = buildUpcomingReminderHtml(lastTodayClasses, true) + freeHtml;
      }
    }
  }, 60000);
});
