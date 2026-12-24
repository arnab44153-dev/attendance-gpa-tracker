/*
  PulseTrack v3.1 — Assignments & Submissions
  Preserves full CRUD, deadlines, overdue alerts, Closing Soon filter,
  priority tags (High/Medium/Low), weightage %, and sub-task checklists.
  Also renders the compact Today dashboard card and topnav pending count.
*/
let cachedAssignments = [];
let assignmentFilter = "all"; // "all" | "due_soon" | "pending" | "overdue" | "completed"
let assignmentPriorityFilter = "all"; // "all" | "high" | "medium" | "low"

function formatDeadlineBadge(item) {
  if (item.status === "completed") {
    return `<span class="badge safe">Completed</span>`;
  }
  if (item.days_left < 0) {
    const overdueDays = Math.abs(item.days_left);
    return `<span class="badge danger">Overdue ${overdueDays}d</span>`;
  }
  if (item.days_left === 0) {
    return `<span class="badge danger">Due Today</span>`;
  }
  if (item.days_left === 1) {
    return `<span class="badge warning">Due Tomorrow</span>`;
  }
  if (item.days_left <= 3) {
    return `<span class="badge warning">Due in ${item.days_left}d</span>`;
  }
  return `<span class="badge neutral">Due in ${item.days_left}d</span>`;
}

function formatDueShort(item) {
  if (item.status === "completed") return "Done";
  if (item.days_left < 0) return `${Math.abs(item.days_left)}d overdue`;
  if (item.days_left === 0) return "Due today";
  if (item.days_left === 1) return "Due tomorrow";
  if (item.days_left <= 3) return `Due in ${item.days_left}d`;
  return item.due_date;
}

function formatPriorityBadge(priority) {
  const p = (priority || "medium").toLowerCase();
  if (p === "high") return `<span class="badge danger">High</span>`;
  if (p === "low") return `<span class="badge info">Low</span>`;
  return `<span class="badge warning">Medium</span>`;
}

function updateNavPendingBadge(pendingCount) {
  const badge = document.getElementById("nav-pending-count");
  if (!badge) return;
  const count = Number(pendingCount || 0);
  badge.textContent = String(count);
  badge.classList.toggle("hidden", count === 0);
}

function renderTodayAssignmentsCard(assignments, alerts) {
  const listEl = document.getElementById("today-assignments-list");
  const subEl = document.getElementById("today-asg-subtitle");
  if (!listEl) return;

  if (subEl) {
    const pending = alerts.pending || 0;
    const overdue = alerts.overdue || 0;
    if (pending === 0) {
      subEl.textContent =
        assignments.length === 0 ? "No assignments tracked yet" : "All assignments completed";
    } else if (overdue > 0) {
      subEl.textContent = `${pending} pending · ${overdue} overdue`;
    } else {
      subEl.textContent = `${pending} pending assignment${pending === 1 ? "" : "s"}`;
    }
  }

  if (assignments.length === 0) {
    listEl.innerHTML = `
      <div class="empty-box-compact">
        ${window.PT_EMPTY_SVGS ? window.PT_EMPTY_SVGS.assignments : ""}
        <span>No assignments added yet.</span>
        <button type="button" class="btn btn-secondary btn-sm" onclick="openAssignmentModal(null)">+ Add Assignment</button>
      </div>
    `;
    return;
  }

  // Prioritize pending items first, showing up to 5 compact rows on Today
  const slice = assignments.slice(0, 5);
  listEl.innerHTML = slice
    .map((item) => {
      const isDone = item.status === "completed";
      const nextStatus = isDone ? "pending" : "completed";
      const subsTotal = item.subtasks_total ?? (item.subtasks ? item.subtasks.length : 0);
      const subsDone = item.subtasks_done ?? (item.subtasks ? item.subtasks.filter((s) => s.is_done).length : 0);
      const subText = subsTotal > 0 ? `${subsDone}/${subsTotal} sub-tasks` : "";
      const weightText =
        item.weightage !== null && item.weightage !== undefined
          ? `${Number(item.weightage)}% wt`
          : "";
      const dueCls =
        !isDone && item.days_left <= 0
          ? "is-overdue"
          : !isDone && item.days_left <= 3
          ? "is-soon"
          : "";

      const metaParts = [subText, weightText, item.subject_name ? escapeHtml(item.subject_name) : ""]
        .filter(Boolean)
        .join(" &middot; ");

      return `
        <div class="today-asg-row ${isDone ? "is-completed" : ""}">
          <button
            type="button"
            class="asg-check-btn ${isDone ? "checked" : ""}"
            aria-label="${isDone ? "Mark as pending" : "Mark as completed"}: ${escapeHtml(item.title)}"
            onclick="toggleAssignmentStatus(${item.id}, '${nextStatus}', this)"
          >
            ${
              isDone
                ? `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`
                : ""
            }
          </button>
          <div class="today-asg-content">
            <div class="today-asg-title">${escapeHtml(item.title)}</div>
            ${metaParts ? `<div class="today-asg-meta">${metaParts}</div>` : ""}
          </div>
          <div class="today-asg-right">
            ${formatPriorityBadge(item.priority)}
            <span class="today-asg-due ${dueCls}">${escapeHtml(formatDueShort(item))}</span>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderSubtasksHtml(item) {
  const subs = item.subtasks || [];
  const total = subs.length;
  const done = subs.filter((s) => s.is_done).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const progressText = total > 0 ? `${done}/${total} done` : "No sub-tasks";

  const rowsHtml = subs
    .map(
      (st) => `
      <div class="subtask-row">
        <label class="subtask-label ${st.is_done ? "done" : ""}">
          <input
            type="checkbox"
            ${st.is_done ? "checked" : ""}
            onchange="toggleSubtaskDone(${st.id}, this.checked)"
          />
          <span>${escapeHtml(st.title)}</span>
        </label>
        <button
          type="button"
          class="subtask-del"
          title="Delete sub-task"
          aria-label="Delete sub-task"
          onclick="deleteSubtaskById(${st.id})"
        >&times;</button>
      </div>
    `
    )
    .join("");

  return `
    <div class="subtasks-box">
      <div class="subtasks-head">
        <span class="mono muted" style="font-size:11px;">Sub-tasks</span>
        <span class="mono muted" style="font-size:11px;">${progressText}</span>
      </div>
      ${
        total > 0
          ? `<div class="subtasks-progress-track" aria-label="${pct}% sub-tasks complete"><div class="subtasks-progress-fill" style="width:${pct}%"></div></div>`
          : ""
      }
      ${rowsHtml ? `<div class="subtasks-list">${rowsHtml}</div>` : ""}
      <form class="subtask-add-form" onsubmit="addSubtaskSubmit(event, ${item.id})">
        <input
          type="text"
          name="subtask_title"
          class="subtask-input"
          placeholder="+ Add sub-task..."
          maxlength="160"
          required
        />
        <button type="submit" class="btn btn-ghost btn-sm">Add</button>
      </form>
    </div>
  `;
}

async function renderAssignmentsView() {
  const container = document.getElementById("assignments-workspace");

  try {
    const data = await apiFetch(
      `/assignments?client_date=${encodeURIComponent(getLocalIsoDate())}`
    );
    cachedAssignments = data.assignments || [];
    const alerts = data.alerts || { overdue: 0, due_soon: 0, pending: 0, completed: 0 };

    updateNavPendingBadge(alerts.pending);
    renderTodayAssignmentsCard(cachedAssignments, alerts);
    if (window.PulseTrackNotifications && typeof window.PulseTrackNotifications.syncAssignments === "function") {
      window.PulseTrackNotifications.syncAssignments(cachedAssignments);
    }

    if (!container) return;

    const alertBannerHtml =
      alerts.overdue > 0 || alerts.due_soon > 0
        ? `
          <div class="smart-banner ${alerts.overdue > 0 ? "overdue-alert" : "soon"}">
            <span class="badge ${alerts.overdue > 0 ? "danger" : "warning"}">Deadline Alert</span>
            <span>
              ${alerts.overdue > 0 ? `<strong>${alerts.overdue} overdue</strong>` : ""}
              ${alerts.overdue > 0 && alerts.due_soon > 0 ? " &middot; " : ""}
              ${alerts.due_soon > 0 ? `<strong>${alerts.due_soon} due within 3 days</strong>` : ""}
            </span>
          </div>
        `
        : "";

    const dueSoonTotal = alerts.overdue + alerts.due_soon;

    const filtered = cachedAssignments.filter((item) => {
      let statusOk = true;
      if (assignmentFilter === "due_soon") {
        statusOk = item.status === "pending" && item.days_left <= 3;
      } else if (assignmentFilter === "pending") {
        statusOk = item.status === "pending";
      } else if (assignmentFilter === "overdue") {
        statusOk = item.status === "pending" && item.days_left < 0;
      } else if (assignmentFilter === "completed") {
        statusOk = item.status === "completed";
      }

      const priorityOk =
        assignmentPriorityFilter === "all" ||
        (item.priority || "medium").toLowerCase() === assignmentPriorityFilter;

      return statusOk && priorityOk;
    });

    const cardsHtml =
      filtered.length === 0
        ? `
          <div class="empty-box">
            ${window.PT_EMPTY_SVGS ? window.PT_EMPTY_SVGS.assignments : ""}
            <span>No matching assignments found.</span>
            <button type="button" class="btn btn-primary btn-sm" onclick="openAssignmentModal(null)">+ Add Assignment</button>
          </div>
        `
        : filtered
            .map((item) => {
              const cardClass =
                item.urgency === "overdue"
                  ? "danger"
                  : item.urgency === "due_soon"
                  ? "warning"
                  : item.status === "completed"
                  ? "safe"
                  : "neutral";
              const subjMeta = item.subject_name
                ? `${escapeHtml(item.subject_name)} &middot; `
                : "";
              const weightHtml =
                item.weightage !== null && item.weightage !== undefined
                  ? `<span class="badge neutral">${Number(item.weightage)}% weight</span>`
                  : "";
              const notesHtml = item.notes
                ? `<div class="card-msg">${escapeHtml(item.notes)}</div>`
                : "";
              const nextStatus =
                item.status === "completed" ? "pending" : "completed";
              const toggleLabel =
                item.status === "completed" ? "Mark Pending" : "Mark Completed";

              return `
                <div class="card ${cardClass}">
                  <div class="card-top">
                    <div style="min-width:0;">
                      <div class="card-meta">${subjMeta}<span style="white-space:nowrap;">Due ${escapeHtml(item.due_date)}</span></div>
                      <div class="card-title" style="${item.status === "completed" ? "text-decoration:line-through;opacity:0.65;" : ""}">
                        ${escapeHtml(item.title)}
                      </div>
                    </div>
                    ${formatDeadlineBadge(item)}
                  </div>

                  <div class="asg-tags-row">
                    ${formatPriorityBadge(item.priority)}
                    ${weightHtml}
                  </div>

                  ${notesHtml}
                  ${renderSubtasksHtml(item)}

                  <div class="card-actions">
                    <button type="button" class="btn ${item.status === "completed" ? "btn-ghost" : "btn-safe"}" onclick="toggleAssignmentStatus(${item.id}, '${nextStatus}', this)">
                      ${toggleLabel}
                    </button>
                  </div>

                  <div class="card-footer-links">
                    <button type="button" class="link-btn" onclick="openEditAssignmentModal(${item.id})">Edit</button>
                    <button type="button" class="link-btn danger-text" onclick="deleteAssignmentById(${item.id})">Delete</button>
                  </div>
                </div>
              `;
            })
            .join("");

    container.innerHTML = `
      ${alertBannerHtml}
      <div class="asg-toolbar">
        <div class="day-strip" style="margin-bottom:0;">
          <button type="button" class="day-pill ${assignmentFilter === "all" ? "active" : ""}" data-af="all">
            All (${cachedAssignments.length})
          </button>
          <button type="button" class="day-pill ${assignmentFilter === "due_soon" ? "active" : ""}" data-af="due_soon">
            Closing Soon (${dueSoonTotal})
          </button>
          <button type="button" class="day-pill ${assignmentFilter === "pending" ? "active" : ""}" data-af="pending">
            Pending (${alerts.pending})
          </button>
          <button type="button" class="day-pill ${assignmentFilter === "overdue" ? "active" : ""}" data-af="overdue">
            Overdue (${alerts.overdue})
          </button>
          <button type="button" class="day-pill ${assignmentFilter === "completed" ? "active" : ""}" data-af="completed">
            Completed (${alerts.completed})
          </button>
        </div>

        <div class="asg-priority-filter" aria-label="Filter by priority">
          <span class="mono muted" style="font-size:11px;">Priority:</span>
          <button type="button" class="day-pill ${assignmentPriorityFilter === "all" ? "active" : ""}" data-pf="all">Any</button>
          <button type="button" class="day-pill ${assignmentPriorityFilter === "high" ? "active" : ""}" data-pf="high">High</button>
          <button type="button" class="day-pill ${assignmentPriorityFilter === "medium" ? "active" : ""}" data-pf="medium">Medium</button>
          <button type="button" class="day-pill ${assignmentPriorityFilter === "low" ? "active" : ""}" data-pf="low">Low</button>
        </div>
      </div>
      <div class="card-grid">${cardsHtml}</div>
    `;

    container.querySelectorAll("[data-af]").forEach((btn) => {
      btn.addEventListener("click", () => {
        assignmentFilter = btn.dataset.af;
        renderAssignmentsView();
      });
    });

    container.querySelectorAll("[data-pf]").forEach((btn) => {
      btn.addEventListener("click", () => {
        assignmentPriorityFilter = btn.dataset.pf;
        renderAssignmentsView();
      });
    });
  } catch (err) {
    showToast(err.message, "error");
  }
}

function openAssignmentModal(existing = null) {
  const subjectOpts = [
    `<option value="">General / No Subject</option>`,
    ...cachedSubjects.map(
      (s) =>
        `<option value="${s.id}" ${
          existing && existing.subject_id === s.id ? "selected" : ""
        }>${escapeHtml(s.name)}</option>`
    ),
  ].join("");

  const curPriority = (existing && existing.priority) || "medium";
  const curWeight =
    existing && existing.weightage !== null && existing.weightage !== undefined
      ? existing.weightage
      : "";

  openModal(
    existing ? "Edit Assignment" : "Add Assignment",
    `
    <form id="assignment-form">
      <div class="field">
        <label>Assignment Title</label>
        <input type="text" name="title" value="${existing ? escapeHtml(existing.title) : ""}" placeholder="e.g. Operating Systems Lab Report" required />
      </div>
      <div class="field">
        <label>Subject (optional)</label>
        <select name="subject_id">${subjectOpts}</select>
      </div>
      <div class="field">
        <label>Submission Deadline</label>
        <input type="date" name="due_date" value="${existing ? escapeHtml(existing.due_date) : getLocalIsoDate()}" required />
      </div>
      <div class="asg-modal-row">
        <div class="field">
          <label>Priority</label>
          <select name="priority">
            <option value="high" ${curPriority === "high" ? "selected" : ""}>High</option>
            <option value="medium" ${curPriority === "medium" ? "selected" : ""}>Medium</option>
            <option value="low" ${curPriority === "low" ? "selected" : ""}>Low</option>
          </select>
        </div>
        <div class="field">
          <label>Weightage % (optional)</label>
          <input type="number" name="weightage" min="0" max="100" step="0.5" value="${curWeight}" placeholder="e.g. 15" />
        </div>
      </div>
      <div class="field">
        <label>Notes (optional)</label>
        <input type="text" name="notes" value="${existing ? escapeHtml(existing.notes || "") : ""}" placeholder="e.g. Submit PDF on portal" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">${existing ? "Save Changes" : "Add Assignment"}</button>
      </div>
    </form>
    `
  );

  document.getElementById("assignment-form").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const subjRaw = fd.get("subject_id");
    const weightRaw = (fd.get("weightage") || "").trim();
    const payload = {
      title: fd.get("title").trim(),
      subject_id: subjRaw ? Number(subjRaw) : null,
      due_date: fd.get("due_date"),
      priority: fd.get("priority") || "medium",
      weightage: weightRaw !== "" ? Number(weightRaw) : null,
      notes: (fd.get("notes") || "").trim(),
    };

    try {
      if (existing) {
        await apiFetch(`/assignments/${existing.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        showToast("Assignment updated");
      } else {
        await apiFetch("/assignments", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        showToast("Assignment added");
      }
      closeModal();
      await renderAssignmentsView();
      if (typeof renderHeatmapSection === "function") await renderHeatmapSection();
    } catch (err) {
      showToast(err.message, "error");
    }
  };
}

function openEditAssignmentModal(assignmentId) {
  const item = cachedAssignments.find((a) => a.id === assignmentId);
  if (item) openAssignmentModal(item);
}

async function toggleAssignmentStatus(assignmentId, status, triggerBtn = null) {
  if (triggerBtn) triggerBtn.disabled = true;
  try {
    await apiFetch(`/assignments/${assignmentId}`, {
      method: "PUT",
      body: JSON.stringify({
        status,
        completed_at: status === "completed" ? getLocalIsoDate() : null,
      }),
    });
    showToast(status === "completed" ? "Marked completed" : "Moved back to pending");
    await renderAssignmentsView();
    if (typeof renderHeatmapSection === "function") await renderHeatmapSection();
  } catch (err) {
    showToast(err.message, "error");
    if (triggerBtn) triggerBtn.disabled = false;
  }
}

async function deleteAssignmentById(assignmentId) {
  const item = cachedAssignments.find((a) => a.id === assignmentId);
  if (!item) return;
  if (!confirm(`Delete assignment "${item.title}"?`)) return;

  try {
    await apiFetch(`/assignments/${assignmentId}`, { method: "DELETE" });
    showToast("Assignment deleted");
    await renderAssignmentsView();
    if (typeof renderHeatmapSection === "function") await renderHeatmapSection();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function addSubtaskSubmit(event, assignmentId) {
  event.preventDefault();
  const input = event.target.querySelector("input[name='subtask_title']");
  const title = (input ? input.value : "").trim();
  if (!title) return;

  try {
    await apiFetch(`/assignments/${assignmentId}/subtasks`, {
      method: "POST",
      body: JSON.stringify({ title }),
    });
    await renderAssignmentsView();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function toggleSubtaskDone(subtaskId, isDone) {
  try {
    await apiFetch(`/assignments/subtasks/${subtaskId}`, {
      method: "PUT",
      body: JSON.stringify({ is_done: isDone }),
    });
    await renderAssignmentsView();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function deleteSubtaskById(subtaskId) {
  try {
    await apiFetch(`/assignments/subtasks/${subtaskId}`, { method: "DELETE" });
    await renderAssignmentsView();
  } catch (err) {
    showToast(err.message, "error");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const btn = document.getElementById("btn-add-assignment");
  if (btn) btn.addEventListener("click", () => openAssignmentModal(null));
});
