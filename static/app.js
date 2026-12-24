const API = "/api";
const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// Inline hand-drawn v4.0 spot illustrations so CSS theme variables react live to Light/Dark wipe
window.PT_EMPTY_SVGS = {
  subjects: `<svg class="empty-spot-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 88" fill="none" aria-hidden="true">
    <ellipse cx="60" cy="76" rx="44" ry="7" fill="var(--text)" opacity="0.08"/>
    <g transform="rotate(-4 60 44)">
      <path d="M18,22 Q38,16 58,24 V66 Q38,58 18,64 Z" fill="var(--surface-2)" stroke="var(--text)" stroke-opacity="0.65" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M102,22 Q82,16 62,24 V66 Q82,58 102,64 Z" fill="var(--surface)" stroke="var(--text)" stroke-opacity="0.65" stroke-width="1.6" stroke-linejoin="round"/>
      <line x1="60" y1="22" x2="60" y2="66" stroke="var(--primary)" stroke-width="1.8" stroke-linecap="round"/>
      <line x1="27" y1="34" x2="49" y2="36" stroke="var(--muted)" stroke-opacity="0.55" stroke-width="1.4" stroke-linecap="round"/>
      <line x1="27" y1="44" x2="47" y2="46" stroke="var(--muted)" stroke-opacity="0.45" stroke-width="1.4" stroke-linecap="round"/>
      <line x1="71" y1="36" x2="92" y2="33" stroke="var(--safe)" stroke-width="1.5" stroke-linecap="round"/>
      <line x1="71" y1="46" x2="88" y2="43" stroke="var(--muted)" stroke-opacity="0.45" stroke-width="1.4" stroke-linecap="round"/>
    </g>
  </svg>`,
  assignments: `<svg class="empty-spot-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 88" fill="none" aria-hidden="true">
    <ellipse cx="60" cy="76" rx="44" ry="7" fill="var(--text)" opacity="0.08"/>
    <rect x="28" y="16" width="54" height="58" rx="6" fill="var(--surface)" stroke="var(--text)" stroke-opacity="0.65" stroke-width="1.6"/>
    <rect x="44" y="11" width="22" height="9" rx="3" fill="var(--primary)" fill-opacity="0.72" stroke="var(--text)" stroke-opacity="0.55" stroke-width="1.4"/>
    <rect x="37" y="30" width="8" height="8" rx="2" fill="var(--safe-soft)" stroke="var(--safe)" stroke-width="1.4"/>
    <line x1="50" y1="34" x2="72" y2="34" stroke="var(--muted)" stroke-opacity="0.6" stroke-width="1.5" stroke-linecap="round"/>
    <rect x="37" y="45" width="8" height="8" rx="2" fill="none" stroke="var(--muted)" stroke-width="1.4"/>
    <line x1="50" y1="49" x2="68" y2="49" stroke="var(--muted)" stroke-opacity="0.5" stroke-width="1.5" stroke-linecap="round"/>
    <rect x="37" y="60" width="8" height="8" rx="2" fill="none" stroke="var(--muted)" stroke-width="1.4"/>
    <line x1="50" y1="64" x2="64" y2="64" stroke="var(--muted)" stroke-opacity="0.4" stroke-width="1.5" stroke-linecap="round"/>
    <g transform="translate(76, 46) rotate(-32)">
      <path d="M0,6 L28,6 L34,9 L28,12 L0,12 Z" fill="var(--surface-2)" stroke="var(--text)" stroke-opacity="0.7" stroke-width="1.4" stroke-linejoin="round"/>
      <line x1="8" y1="6" x2="8" y2="12" stroke="var(--primary)" stroke-width="1.8"/>
    </g>
  </svg>`,
  timeline: `<svg class="empty-spot-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 88" fill="none" aria-hidden="true">
    <ellipse cx="60" cy="76" rx="44" ry="7" fill="var(--text)" opacity="0.08"/>
    <g transform="rotate(3 60 44)">
      <rect x="26" y="20" width="68" height="52" rx="7" fill="var(--surface)" stroke="var(--text)" stroke-opacity="0.65" stroke-width="1.6"/>
      <path d="M26,27 A7,7 0 0 1 33,20 H87 A7,7 0 0 1 94,27 V34 H26 Z" fill="var(--primary)" fill-opacity="0.3"/>
      <line x1="26" y1="34" x2="94" y2="34" stroke="var(--text)" stroke-opacity="0.4" stroke-width="1.4"/>
      <rect x="40" y="14" width="6" height="12" rx="3" fill="var(--surface-2)" stroke="var(--text)" stroke-opacity="0.65" stroke-width="1.4"/>
      <rect x="74" y="14" width="6" height="12" rx="3" fill="var(--surface-2)" stroke="var(--text)" stroke-opacity="0.65" stroke-width="1.4"/>
      <circle cx="42" cy="46" r="2.5" fill="var(--muted)" opacity="0.5"/>
      <circle cx="54" cy="46" r="2.5" fill="var(--muted)" opacity="0.5"/>
      <circle cx="66" cy="46" r="4" fill="var(--safe)"/>
      <circle cx="78" cy="46" r="2.5" fill="var(--muted)" opacity="0.5"/>
      <circle cx="42" cy="58" r="2.5" fill="var(--muted)" opacity="0.5"/>
      <circle cx="54" cy="58" r="2.5" fill="var(--muted)" opacity="0.5"/>
      <circle cx="66" cy="58" r="2.5" fill="var(--muted)" opacity="0.5"/>
      <circle cx="78" cy="58" r="2.5" fill="var(--primary)" opacity="0.72"/>
    </g>
  </svg>`,
};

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

function formatStatusLabel(status) {
  if (status === "safe") return "Safe";
  if (status === "warning") return "Warning";
  if (status === "danger") return "At Risk";
  return "No Records";
}

let selectedDay = (new Date().getDay() + 6) % 7; // 0=Mon ... 6=Sun
let selectedDate = getIsoDateForWeekday(selectedDay);
let timetableViewMode = "day"; // "day" | "weekly"
let timetableLoadSeq = 0;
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

  try {
    const saved = sessionStorage.getItem("pulsetrack_active_tab");
    if (saved && document.getElementById(`tab-${saved}`)) {
      switchTab(saved);
    }
  } catch (_) {}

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
        "5": "profile",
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

  const greetingEl = document.getElementById("greeting-heading");
  if (greetingEl) {
    greetingEl.textContent = `${getGreetingPrefix()}, ${firstName}`;
  }
  const dateEl = document.getElementById("greeting-date-text");
  if (dateEl) {
    dateEl.textContent = formatLongDate(new Date());
  }
}

function renderSubjectAttendanceCard(subjects) {
  const listEl = document.getElementById("today-subject-attendance-list");
  const subEl = document.getElementById("subj-att-subtitle");
  if (!listEl) return;

  if (subEl) {
    subEl.textContent =
      subjects.length === 0
        ? "Add subjects to track attendance per course"
        : `${subjects.length} subject${subjects.length === 1 ? "" : "s"} tracked independently`;
  }

  if (subjects.length === 0) {
    listEl.innerHTML = `
      <div class="empty-box-compact">
        ${window.PT_EMPTY_SVGS.subjects}
        <span>No subjects added yet.</span>
        <button type="button" class="btn btn-primary btn-sm" onclick="openSubjectModal(null)">+ Add Subject</button>
      </div>
    `;
    return;
  }

  listEl.innerHTML = subjects
    .map((s) => {
      const hasRecords = s.total > 0 && s.percentage !== null;
      const pctText = hasRecords ? `${s.percentage.toFixed(1)}%` : "No records yet";
      const barWidth = hasRecords ? Math.min(100, Math.max(0, s.percentage)) : 0;
      const statusLabel = formatStatusLabel(s.status);
      const countText = hasRecords ? `${s.attended}/${s.total} classes` : "0 conducted";

      return `
        <div class="subject-att-row status-${escapeHtml(s.status)}">
          <div class="subject-att-top">
            <div class="subject-att-name-wrap">
              <span class="subject-att-name">${escapeHtml(s.name)}</span>
              <span class="subject-att-meta">${escapeHtml(countText)} &middot; Target ${s.target_pct}%</span>
            </div>
            <div class="subject-att-right">
              <span class="${hasRecords ? "subject-att-pct" : "subject-att-empty"}">${escapeHtml(pctText)}</span>
              <span class="badge ${escapeHtml(s.status)}">${escapeHtml(statusLabel)}</span>
            </div>
          </div>
          <div class="progress-track progress-track-sm">
            <div class="progress-fill ${escapeHtml(s.status)}" style="width:${barWidth}%"></div>
            <div class="progress-target" style="left:${Math.min(100, s.target_pct)}%" title="Target ${s.target_pct}%"></div>
          </div>
        </div>
      `;
    })
    .join("");
}

async function refreshHeaderMetrics() {
  try {
    const subjects = await apiFetch("/subjects");
    cachedSubjects = subjects;
    renderSubjectAttendanceCard(subjects);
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
  } catch (_) {}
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

  if (sumClasses) sumClasses.textContent = String(classes.length);
  if (sumClassesHint) {
    const loggedCount = classes.filter((c) => Boolean(c.logged_today)).length;
    sumClassesHint.textContent =
      classes.length === 0
        ? "No classes scheduled"
        : `${loggedCount}/${classes.length} logged today`;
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
        ${window.PT_EMPTY_SVGS.timeline}
        <span>No classes scheduled for this day.</span>
        <button type="button" class="btn btn-secondary btn-sm" onclick="openAddTimetableModal()">+ Add Timetable Slot</button>
      </div>
    `;
    return;
  }

  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();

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
      const pct = s.percentage !== null ? `${s.percentage.toFixed(1)}%` : "No records";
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
      Weekly View
    </button>
  `;
  modeBar.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (timetableViewMode === btn.dataset.mode) return;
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

async function loadWeeklyTimetableView(seq) {
  const { smartPanel } = ensureSmartTimetableContainers();
  smartPanel.innerHTML = "";
  const excBar = document.getElementById("timetable-exceptions-bar");
  if (excBar) excBar.innerHTML = "";
  const container = document.getElementById("today-list");
  container.classList.remove("day-is-holiday", "card-grid");
  container.classList.add("weekly-grid");
  container.innerHTML = "";

  try {
    const data = await apiFetch("/timetable/weekly");
    if (seq !== timetableLoadSeq || timetableViewMode !== "weekly") return;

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
    if (seq === timetableLoadSeq) showToast(err.message, "error");
  }
}

async function loadTodayView() {
  const seq = ++timetableLoadSeq;
  renderModeBar();
  renderDayStrip();
  if (timetableViewMode === "weekly") {
    await loadWeeklyTimetableView(seq);
    return;
  }

  const { smartPanel } = ensureSmartTimetableContainers();
  const container = document.getElementById("today-list");
  container.classList.remove("weekly-grid", "day-is-holiday");
  container.classList.add("card-grid");
  container.innerHTML = "";
  smartPanel.innerHTML = "";

  try {
    const data = await apiFetch(
      `/today?day_of_week=${selectedDay}&client_date=${encodeURIComponent(selectedDate)}`
    );
    if (seq !== timetableLoadSeq || timetableViewMode !== "day") return;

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
          ${window.PT_EMPTY_SVGS.timeline}
          <span>No classes scheduled for this day.</span>
          <button type="button" class="btn btn-primary btn-sm" onclick="openAddTimetableModal()">+ Add Timetable Slot</button>
        </div>
      `;
    } else {
      container.innerHTML = data.classes
        .map((item) => {
          const s = item.subject;
          const pct = s.percentage !== null ? `${s.percentage.toFixed(1)}%` : "No records";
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
                  <span class="badge ${s.status}">${escapeHtml(formatStatusLabel(s.status))}</span>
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
    if (seq === timetableLoadSeq) showToast(err.message, "error");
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
    const subjObj = (cachedSubjects || []).find((x) => x.id === subjectId);
    window.dispatchEvent(new CustomEvent("pulsetrack:attendance-logged", {
      detail: {
        subjectId,
        subjectName: subjObj ? subjObj.name : "Class",
        status,
        weight,
        logDate,
        originEl: triggerBtn || null,
      },
    }));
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
