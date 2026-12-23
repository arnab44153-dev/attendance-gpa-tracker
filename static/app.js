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

let selectedDay = (new Date().getDay() + 6) % 7; // 0=Mon ... 6=Sun
let selectedDate = getIsoDateForWeekday(selectedDay);
let timetableViewMode = "day"; // "day" | "weekly"
let lastTodayClasses = [];
let cachedSubjects = [];
const pendingAttendance = new Set();

function setActionButtonsDisabled(triggerBtn, disabled, busyLabel = null) {
  if (!triggerBtn) return;
  const group = triggerBtn.closest(".card-actions");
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
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.remove("hidden");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.add("hidden"), 2800);
}

function openModal(title, bodyHtml) {
  const root = document.getElementById("modal-root");
  root.innerHTML = `
    <div class="modal-box">
      <div class="modal-head">
        <h3>${escapeHtml(title)}</h3>
        <button class="icon-btn" id="modal-close-x" title="Close">&times;</button>
      </div>
      ${bodyHtml}
    </div>
  `;
  root.classList.remove("hidden");
  document.getElementById("modal-close-x").onclick = closeModal;
  root.onclick = (e) => { if (e.target === root) closeModal(); };
}

function closeModal() {
  const root = document.getElementById("modal-root");
  root.classList.add("hidden");
  root.innerHTML = "";
}

function setupTabs() {
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
    });
  });
}

async function refreshHeaderMetrics() {
  try {
    const [subjects, gpa] = await Promise.all([
      apiFetch("/subjects"),
      apiFetch("/gpa"),
    ]);
    cachedSubjects = subjects;

    const totalAttended = subjects.reduce((sum, s) => sum + s.attended, 0);
    const totalHeld = subjects.reduce((sum, s) => sum + s.total, 0);
    document.getElementById("hdr-attendance").textContent =
      totalHeld > 0 ? `${((totalAttended / totalHeld) * 100).toFixed(1)}%` : "--%";

    document.getElementById("hdr-sgpa").textContent =
      gpa.sgpa !== null ? `${gpa.sgpa.toFixed(2)} / ${gpa.max_points}` : "--";
  } catch (err) {
    showToast(err.message);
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
    <button class="day-pill ${timetableViewMode === "day" ? "active" : ""}" data-mode="day">
      Day View
    </button>
    <button class="day-pill ${timetableViewMode === "weekly" ? "active" : ""}" data-mode="weekly">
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
      <button class="day-pill ${idx === selectedDay ? "active" : ""}" data-day="${idx}">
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
        <span class="badge safe">LIVE NOW</span>
        <span><strong>${escapeHtml(live.subject.name)}</strong> (${escapeHtml(live.start_time)}–${escapeHtml(live.end_time || "")}) • ${formatDuration(left)} left</span>
      </div>
    `;
  }

  const upcoming = classes.find((c) => toMinutes(c.start_time) > nowMins);
  if (upcoming) {
    const waitMins = toMinutes(upcoming.start_time) - nowMins;
    const urgent = waitMins <= 30 ? "warning" : "neutral";
    return `
      <div class="smart-banner ${waitMins <= 30 ? "soon" : ""}">
        <span class="badge ${urgent}">UPCOMING IN ${formatDuration(waitMins)}</span>
        <span><strong>${escapeHtml(upcoming.subject.name)}</strong> at ${escapeHtml(upcoming.start_time)}</span>
      </div>
    `;
  }

  return `
    <div class="smart-banner done">
      <span class="badge neutral">ALL DONE</span>
      <span>No more classes remaining for today.</span>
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
      <span class="mono muted" style="font-size:11px;">FREE PERIODS:</span>
      ${chips}
    </div>
  `;
}

async function loadWeeklyTimetableView() {
  const { smartPanel } = ensureSmartTimetableContainers();
  smartPanel.innerHTML = "";
  try {
    const data = await apiFetch("/timetable/weekly");
    const totalSlots = data.days.reduce((sum, d) => sum + d.slots.length, 0);
    document.getElementById("today-heading").textContent = "Weekly Class Schedule";
    document.getElementById("today-subtitle").textContent =
      `${totalSlots} total slots across Mon–Sun`;

    const container = document.getElementById("today-list");
    container.innerHTML = data.days
      .map((day) => {
        const slotsHtml =
          day.slots.length === 0
            ? `<div class="muted" style="font-size:12px;">No classes scheduled.</div>`
            : day.slots
                .map((slot) => {
                  const weightTag = slot.class_weight > 1 ? ` • ${slot.class_weight}x` : "";
                  return `
                    <div class="weekly-slot-row">
                      <div>
                        <div class="mono muted" style="font-size:11px;">${escapeHtml(slot.start_time)}–${escapeHtml(slot.end_time)}${weightTag}</div>
                        <div style="font-weight:600;font-size:13px;">${escapeHtml(slot.subject_name)}</div>
                      </div>
                      <button class="icon-btn" title="Remove slot" onclick="deleteTimetableSlot(${slot.id})">&times;</button>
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
    showToast(err.message);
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
  try {
    const data = await apiFetch(
      `/today?day_of_week=${selectedDay}&client_date=${encodeURIComponent(selectedDate)}`
    );
    const isToday = selectedDate === getLocalIsoDate();
    lastTodayClasses = isToday ? data.classes : [];

    document.getElementById("today-heading").textContent = `${data.day_name}'s Classes`;
    document.getElementById("today-subtitle").textContent =
      `${data.classes.length} scheduled • ${data.date}${isToday ? " (Today)" : ""}`;

    smartPanel.innerHTML =
      buildUpcomingReminderHtml(data.classes, isToday) +
      buildFreePeriodsHtml(data.free_periods);

    const container = document.getElementById("today-list");
    if (data.classes.length === 0) {
      container.innerHTML = `
        <div class="empty-box">
          No classes scheduled for ${data.day_name}. Click <strong>+ Add Timetable Slot</strong> to add one.
        </div>
      `;
      return;
    }

    container.innerHTML = data.classes
      .map((item) => {
        const s = item.subject;
        const pct = s.percentage !== null ? `${s.percentage.toFixed(1)}%` : "--%";
        const timeRange = item.end_time ? `${item.start_time}–${item.end_time}` : item.start_time;
        const weightTag = item.class_weight > 1 ? ` • ${item.class_weight}x Lab` : "";
        const loggedTag = item.logged_today
          ? `<span class="badge ${item.logged_today === "attended" ? "safe" : "danger"}">Logged: ${item.logged_today}</span>`
          : "";

        return `
          <div class="card ${s.status}">
            <div class="card-top">
              <div>
                <div class="card-meta">${escapeHtml(timeRange)}${weightTag}</div>
                <div class="card-title">${escapeHtml(s.name)}</div>
              </div>
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="badge ${s.status}">${s.status}</span>
                <button class="icon-btn" title="Remove slot" onclick="deleteTimetableSlot(${item.slot_id})">&times;</button>
              </div>
            </div>

            <div class="card-top" style="align-items:baseline;">
              <div class="card-pct">${pct}</div>
              <div class="card-meta">${s.attended}/${s.total} classes ${loggedTag}</div>
            </div>

            <div class="card-msg">${escapeHtml(s.message)}</div>

            <div class="card-actions">
              <button class="btn btn-safe" onclick="quickLog(${s.id}, 'attended', ${item.class_weight}, '${selectedDate}', this)">+ Attended</button>
              <button class="btn btn-danger" onclick="quickLog(${s.id}, 'missed', ${item.class_weight}, '${selectedDate}', this)">+ Missed</button>
              <button class="btn btn-ghost" onclick="undoLog(${s.id}, '${selectedDate}', this)">Undo</button>
            </div>
          </div>
        `;
      })
      .join("");
  } catch (err) {
    showToast(err.message);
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
    showToast(err.message);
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
    showToast(err.message);
  } finally {
    pendingAttendance.delete(subjectId);
    setActionButtonsDisabled(triggerBtn, false);
  }
}

async function deleteTimetableSlot(slotId) {
  try {
    await apiFetch(`/timetable/${slotId}`, { method: "DELETE" });
    showToast("Timetable slot removed");
    await loadTodayView();
  } catch (err) {
    showToast(err.message);
  }
}

function openAddTimetableModal() {
  if (cachedSubjects.length === 0) {
    showToast("Add a subject first before creating a timetable slot.");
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
        <label>SUBJECT</label>
        <select name="subject_id" required>${subjectOpts}</select>
      </div>
      <div class="field">
        <label>DAY OF WEEK</label>
        <select name="day_of_week" required>${dayOpts}</select>
      </div>
      <div class="field">
        <label>START TIME (e.g. 09:00 or 14:30)</label>
        <input type="time" name="start_time" value="09:00" required />
      </div>
      <div class="field">
        <label>CLASS WEIGHT (1 = Lecture, 2 = Double Lab)</label>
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
      await loadTodayView();
    } catch (err) {
      showToast(err.message);
    }
  };
}

async function refreshAll() {
  await refreshHeaderMetrics();
  await loadTodayView();
  if (typeof renderSubjectsView === "function") await renderSubjectsView();
  if (typeof renderGpaView === "function") await renderGpaView();
  if (typeof renderProfileView === "function") await renderProfileView();
  if (typeof renderAssignmentsView === "function") await renderAssignmentsView();
}

document.addEventListener("DOMContentLoaded", () => {
  setupTabs();
  document.getElementById("btn-manage-timetable").addEventListener("click", openAddTimetableModal);
  refreshAll();

  // Keep the upcoming class countdown live every minute
  setInterval(() => {
    if (timetableViewMode === "day" && selectedDate === getLocalIsoDate() && lastTodayClasses.length > 0) {
      const smartPanel = document.getElementById("smart-timetable-panel");
      if (smartPanel) {
        const freeBar = smartPanel.querySelector(".free-periods-bar");
        const freeHtml = freeBar ? freeBar.outerHTML : "";
        smartPanel.innerHTML = buildUpcomingReminderHtml(lastTodayClasses, true) + freeHtml;
      }
    }
  }, 60000);
});

document.addEventListener("DOMContentLoaded", () => {
  const demoBtn = document.getElementById("btn-load-demo");
  if (demoBtn) {
    demoBtn.addEventListener("click", async () => {
      if (!confirm("Replace current data with sample demo subjects and timetable?")) return;
      try {
        await apiFetch("/demo/load", { method: "POST" });
        if (typeof whatIfOverrides !== "undefined") whatIfOverrides = {};
        showToast("Demo data loaded!");
        await refreshAll();
      } catch (err) {
        showToast(err.message);
      }
    });
  }
});