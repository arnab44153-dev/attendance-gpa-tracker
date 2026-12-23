let cachedAssignments = [];
let assignmentFilter = "all"; // "all" | "pending" | "completed"

function formatDeadlineBadge(item) {
  if (item.status === "completed") {
    return `<span class="badge safe">Completed</span>`;
  }
  if (item.days_left < 0) {
    const overdueDays = Math.abs(item.days_left);
    return `<span class="badge danger">Overdue by ${overdueDays}d</span>`;
  }
  if (item.days_left === 0) {
    return `<span class="badge warning">Due Today</span>`;
  }
  if (item.days_left <= 3) {
    return `<span class="badge warning">Due in ${item.days_left}d</span>`;
  }
  return `<span class="badge neutral">Due in ${item.days_left}d</span>`;
}

async function renderAssignmentsView() {
  const container = document.getElementById("assignments-workspace");
  if (!container) return;

  try {
    const data = await apiFetch(`/assignments?client_date=${encodeURIComponent(getLocalIsoDate())}`);
    cachedAssignments = data.assignments;
    const alerts = data.alerts;

    const alertBannerHtml =
      alerts.overdue > 0 || alerts.due_soon > 0
        ? `
          <div class="smart-banner ${alerts.overdue > 0 ? "overdue-alert" : "soon"}">
            <span class="badge ${alerts.overdue > 0 ? "danger" : "warning"}">DEADLINE ALERT</span>
            <span>
              ${alerts.overdue > 0 ? `<strong>${alerts.overdue} overdue</strong>` : ""}
              ${alerts.overdue > 0 && alerts.due_soon > 0 ? " • " : ""}
              ${alerts.due_soon > 0 ? `<strong>${alerts.due_soon} due within 3 days</strong>` : ""}
            </span>
          </div>
        `
        : "";

    const filtered = cachedAssignments.filter((item) => {
      if (assignmentFilter === "pending") return item.status === "pending";
      if (assignmentFilter === "completed") return item.status === "completed";
      return true;
    });

    const cardsHtml =
      filtered.length === 0
        ? `
          <div class="empty-box">
            No ${assignmentFilter === "all" ? "" : assignmentFilter + " "}assignments yet.
            Click <strong>+ Add Assignment</strong> above to track a deadline.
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
                  : "";
              const subjMeta = item.subject_name ? `${escapeHtml(item.subject_name)} • ` : "";
              const notesHtml = item.notes
                ? `<div class="card-msg">${escapeHtml(item.notes)}</div>`
                : "";
              const nextStatus = item.status === "completed" ? "pending" : "completed";
              const toggleLabel = item.status === "completed" ? "Mark Pending" : "✓ Mark Completed";

              return `
                <div class="card ${cardClass}">
                  <div class="card-top">
                    <div>
                      <div class="card-meta">${subjMeta}Due ${escapeHtml(item.due_date)}</div>
                      <div class="card-title" style="${item.status === "completed" ? "text-decoration:line-through;opacity:0.7;" : ""}">
                        ${escapeHtml(item.title)}
                      </div>
                    </div>
                    ${formatDeadlineBadge(item)}
                  </div>

                  ${notesHtml}

                  <div class="card-actions">
                    <button class="btn ${item.status === "completed" ? "btn-ghost" : "btn-safe"}" onclick="toggleAssignmentStatus(${item.id}, '${nextStatus}', this)">
                      ${toggleLabel}
                    </button>
                  </div>

                  <div class="card-footer-links">
                    <button class="link-btn" onclick="openEditAssignmentModal(${item.id})">Edit</button>
                    <button class="link-btn danger-text" onclick="deleteAssignmentById(${item.id})">Delete</button>
                  </div>
                </div>
              `;
            })
            .join("");

    container.innerHTML = `
      ${alertBannerHtml}
      <div class="day-strip" style="margin-bottom:14px;">
        <button class="day-pill ${assignmentFilter === "all" ? "active" : ""}" data-af="all">
          All (${cachedAssignments.length})
        </button>
        <button class="day-pill ${assignmentFilter === "pending" ? "active" : ""}" data-af="pending">
          Pending (${alerts.pending})
        </button>
        <button class="day-pill ${assignmentFilter === "completed" ? "active" : ""}" data-af="completed">
          Completed (${alerts.completed})
        </button>
      </div>
      <div class="cards-grid">${cardsHtml}</div>
    `;

    container.querySelectorAll("[data-af]").forEach((btn) => {
      btn.addEventListener("click", () => {
        assignmentFilter = btn.dataset.af;
        renderAssignmentsView();
      });
    });
  } catch (err) {
    showToast(err.message);
  }
}

function openAssignmentModal(existing = null) {
  const subjectOpts = [
    `<option value="">— General / No Subject —</option>`,
    ...cachedSubjects.map(
      (s) =>
        `<option value="${s.id}" ${
          existing && existing.subject_id === s.id ? "selected" : ""
        }>${escapeHtml(s.name)}</option>`
    ),
  ].join("");

  openModal(
    existing ? "Edit Assignment" : "Add Assignment",
    `
    <form id="assignment-form">
      <div class="field">
        <label>ASSIGNMENT TITLE</label>
        <input type="text" name="title" value="${existing ? escapeHtml(existing.title) : ""}" placeholder="e.g. OS Lab Report 3" required />
      </div>
      <div class="field">
        <label>SUBJECT (OPTIONAL)</label>
        <select name="subject_id">${subjectOpts}</select>
      </div>
      <div class="field">
        <label>SUBMISSION DEADLINE</label>
        <input type="date" name="due_date" value="${existing ? escapeHtml(existing.due_date) : getLocalIsoDate()}" required />
      </div>
      <div class="field">
        <label>NOTES (OPTIONAL)</label>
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
    const payload = {
      title: fd.get("title").trim(),
      subject_id: subjRaw ? Number(subjRaw) : null,
      due_date: fd.get("due_date"),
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
      showToast(err.message);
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
    showToast(status === "completed" ? "Marked completed!" : "Moved back to pending");
    await renderAssignmentsView();
    if (typeof renderHeatmapSection === "function") await renderHeatmapSection();
  } catch (err) {
    showToast(err.message);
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
    showToast(err.message);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const btn = document.getElementById("btn-add-assignment");
  if (btn) btn.addEventListener("click", () => openAssignmentModal(null));
});