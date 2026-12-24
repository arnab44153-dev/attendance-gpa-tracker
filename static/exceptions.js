/*
  PulseTrack v3.1 — Holiday & Cancelled Class Marker
  Supports both the Today Dashboard timeline (#schedule-exceptions-bar)
  and the Timetable Day View (#timetable-exceptions-bar).
  Fixes prior #view-today selector mismatch.
*/
let _currentExceptionsDate = null;

function _excLocalIsoDate() {
  if (typeof getLocalIsoDate === "function") return getLocalIsoDate();
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function _excEscape(str) {
  if (typeof escapeHtml === "function") return escapeHtml(String(str ?? ""));
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function _excToast(msg, type = "success") {
  if (typeof showToast === "function") showToast(msg, type);
}

function _applyExceptionsToContainer(listEl, data) {
  if (!listEl) return;
  listEl.classList.toggle("day-is-holiday", Boolean(data.is_holiday));

  listEl.querySelectorAll(".class-cancelled").forEach((el) => {
    el.classList.remove("class-cancelled");
    el.classList.remove("is-cancelled");
    el.querySelectorAll("button[data-exc-disabled='1']").forEach((btn) => {
      btn.disabled = false;
      btn.removeAttribute("data-exc-disabled");
    });
    const badge = el.querySelector(".exc-inline-cancelled");
    if (badge) badge.remove();
  });

  const cancelledIds = new Set((data.cancelled_subject_ids || []).map(Number));
  if (cancelledIds.size === 0) return;

  listEl.querySelectorAll("[data-subject-id]").forEach((card) => {
    const sid = Number(card.getAttribute("data-subject-id"));
    if (!cancelledIds.has(sid)) return;
    card.classList.add("class-cancelled");
    if (card.classList.contains("timeline-item")) {
      card.classList.add("is-cancelled");
    }
    card.querySelectorAll(".card-actions button, .tl-actions button").forEach((b) => {
      if (!b.disabled) {
        b.disabled = true;
        b.setAttribute("data-exc-disabled", "1");
      }
    });
    const titleWrap = card.querySelector(".tl-row-top, .card-top");
    if (titleWrap && !card.querySelector(".exc-inline-cancelled")) {
      const marker = document.createElement("span");
      marker.className = "badge warning exc-inline-cancelled";
      marker.textContent = "Cancelled";
      const rightSide = titleWrap.lastElementChild;
      if (rightSide && rightSide.tagName === "DIV") {
        rightSide.prepend(marker);
      }
    }
  });
}

async function renderScheduleExceptions(targetDate, targetBarId = null) {
  const barId = targetBarId || "schedule-exceptions-bar";
  const bar = document.getElementById(barId);
  if (!bar) return;

  const isoDate = targetDate || _excLocalIsoDate();
  _currentExceptionsDate = isoDate;

  let data;
  let subjects = [];
  try {
    [data, subjects] = await Promise.all([
      apiFetch(`/schedule/exceptions?exception_date=${encodeURIComponent(isoDate)}`),
      apiFetch("/subjects"),
    ]);
  } catch (_) {
    bar.innerHTML = "";
    return;
  }

  const cancelledIds = new Set((data.cancelled_subject_ids || []).map(Number));
  const availableSubjects = (subjects || []).filter(
    (s) => !cancelledIds.has(Number(s.id))
  );

  if (data.is_holiday && data.holiday) {
    const noteText = data.holiday.note
      ? ` — ${_excEscape(data.holiday.note)}`
      : "";
    bar.innerHTML = `
      <div class="exc-holiday-banner">
        <div>
          <span class="exc-badge exc-badge-holiday">HOLIDAY</span>
          <span class="exc-text"><strong>${_excEscape(isoDate)}</strong>${noteText} &middot; No attendance impact</span>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-exc-remove-id="${data.holiday.id}">
          Remove Holiday
        </button>
      </div>
    `;
    const rmBtn = bar.querySelector("[data-exc-remove-id]");
    if (rmBtn) {
      rmBtn.addEventListener("click", () =>
        removeScheduleException(Number(rmBtn.dataset.excRemoveId), isoDate)
      );
    }
  } else {
    const cancelledChips = (data.cancelled || [])
      .map((item) => {
        const label = _excEscape(item.subject_name || `Subject #${item.subject_id}`);
        const note = item.note ? ` (${_excEscape(item.note)})` : "";
        return `
          <span class="exc-chip">
            <span>Cancelled: <strong>${label}</strong>${note}</span>
            <button type="button" class="exc-chip-undo" data-exc-id="${item.id}" title="Restore class">&times; Restore</button>
          </span>
        `;
      })
      .join("");

    const subjectOptions = availableSubjects
      .map((s) => `<option value="${s.id}">${_excEscape(s.name)}</option>`)
      .join("");

    bar.innerHTML = `
      <div class="exc-controls-row">
        <div class="exc-left">
          <button type="button" class="btn btn-ghost btn-sm" data-exc-action="holiday">
            + Mark ${_excEscape(isoDate)} as Holiday
          </button>
        </div>
        ${
          availableSubjects.length > 0
            ? `
          <div class="exc-cancel-form">
            <select class="exc-select" data-exc-select aria-label="Select subject to cancel">
              <option value="">Cancel a class...</option>
              ${subjectOptions}
            </select>
            <button type="button" class="btn btn-ghost btn-sm" data-exc-action="cancel">
              Mark Cancelled
            </button>
          </div>
        `
            : ""
        }
      </div>
      ${cancelledChips ? `<div class="exc-chips-row">${cancelledChips}</div>` : ""}
    `;

    const holidayBtn = bar.querySelector("[data-exc-action='holiday']");
    if (holidayBtn) {
      holidayBtn.addEventListener("click", async () => {
        const note = prompt(
          "Holiday name or reason (optional, e.g. Festival, Institute Break):",
          ""
        );
        if (note === null) return;
        await addScheduleException("holiday", null, note, isoDate);
      });
    }

    const cancelBtn = bar.querySelector("[data-exc-action='cancel']");
    const cancelSel = bar.querySelector("[data-exc-select]");
    if (cancelBtn && cancelSel) {
      cancelBtn.addEventListener("click", async () => {
        const sid = Number(cancelSel.value);
        if (!sid) {
          _excToast("Pick a subject to mark as cancelled.", "error");
          return;
        }
        const note = prompt("Reason (optional, e.g. Faculty unavailable):", "");
        if (note === null) return;
        await addScheduleException("cancelled", sid, note, isoDate);
      });
    }

    bar.querySelectorAll(".exc-chip-undo").forEach((btn) => {
      btn.addEventListener("click", () => {
        removeScheduleException(Number(btn.dataset.excId), isoDate);
      });
    });
  }

  // Apply styling to the corresponding list container
  if (barId === "schedule-exceptions-bar") {
    _applyExceptionsToContainer(document.getElementById("today-timeline-list"), data);
  } else {
    _applyExceptionsToContainer(document.getElementById("today-list"), data);
  }
}

async function addScheduleException(exceptionType, subjectId, note = "", isoDate = null) {
  const targetDate = isoDate || _currentExceptionsDate || _excLocalIsoDate();
  try {
    await apiFetch("/schedule/exceptions", {
      method: "POST",
      body: JSON.stringify({
        exception_date: targetDate,
        exception_type: exceptionType,
        subject_id: subjectId,
        note: (note || "").trim(),
      }),
    });
    _excToast(
      exceptionType === "holiday"
        ? `Marked ${targetDate} as Holiday`
        : "Class marked as Cancelled (attendance unaffected)"
    );
    window.dispatchEvent(new CustomEvent("pulsetrack:exception-added", {
      detail: { exceptionType, subjectId, note: (note || "").trim(), date: targetDate },
    }));
    await _syncExceptionViews(targetDate);
  } catch (err) {
    _excToast(err.message || "Could not save schedule exception", "error");
  }
}

async function removeScheduleException(exceptionId, isoDate = null) {
  const targetDate = isoDate || _currentExceptionsDate || _excLocalIsoDate();
  try {
    await apiFetch(`/schedule/exceptions/${exceptionId}`, { method: "DELETE" });
    _excToast("Schedule restored");
    await _syncExceptionViews(targetDate);
  } catch (err) {
    _excToast(err.message || "Could not restore schedule", "error");
  }
}

async function _syncExceptionViews(targetDate) {
  const todayIso = _excLocalIsoDate();
  const tasks = [];
  if (targetDate === todayIso) {
    tasks.push(renderScheduleExceptions(todayIso, "schedule-exceptions-bar"));
  }
  if (typeof selectedDate !== "undefined" && typeof timetableViewMode !== "undefined" && timetableViewMode === "day") {
    tasks.push(renderScheduleExceptions(selectedDate, "timetable-exceptions-bar"));
  }
  await Promise.all(tasks);
}
