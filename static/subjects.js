/*
  PulseTrack v3.2 — Subject-Centric Attendance Workspace
  Displays each subject independently with its own attendance %, attended/missed/total,
  target %, progress bar, buffer status, recommendation, and history modal.
  No aggregate attendance summary or GPA fields.
*/
async function renderSubjectsView() {
  const container = document.getElementById("subjects-list");
  if (!container) return;

  if (cachedSubjects.length === 0) {
    container.innerHTML = `
      <div class="empty-box">
        ${window.PT_EMPTY_SVGS ? window.PT_EMPTY_SVGS.subjects : ""}
        <span>No subjects yet. Add your first subject to track attendance and target thresholds.</span>
        <button type="button" class="btn btn-primary btn-sm" onclick="openSubjectModal(null)">+ Add Subject</button>
      </div>
    `;
    return;
  }

  container.innerHTML = cachedSubjects
    .map((s) => {
      const hasRecords = s.total > 0 && s.percentage !== null;
      const pctDisplay = hasRecords ? `${s.percentage.toFixed(1)}%` : "No records";
      const barWidth = hasRecords ? Math.min(100, Math.max(0, s.percentage)) : 0;
      const statusText = typeof formatStatusLabel === "function" ? formatStatusLabel(s.status) : s.status;

      return `
        <div class="card ${escapeHtml(s.status)}">
          <div class="card-top">
            <div style="min-width:0;">
              <div class="card-title">${escapeHtml(s.name)}</div>
              <div class="card-meta">Target: ${s.target_pct}%</div>
            </div>
            <span class="badge ${escapeHtml(s.status)}">${escapeHtml(statusText)}</span>
          </div>

          <div class="card-top" style="align-items:baseline;">
            <div class="${hasRecords ? "card-pct" : "card-pct-empty"}">${escapeHtml(pctDisplay)}</div>
            <div class="card-meta">Attendance</div>
          </div>

          <div class="progress-track">
            <div class="progress-fill ${escapeHtml(s.status)}" style="width:${barWidth}%"></div>
            <div class="progress-target" style="left:${Math.min(100, s.target_pct)}%" title="Target ${s.target_pct}%"></div>
          </div>

          <div class="subj-stats-mini">
            <div class="subj-stat-cell">
              <span class="subj-stat-val">${s.attended}</span>
              <span class="subj-stat-lbl">Attended</span>
            </div>
            <div class="subj-stat-cell">
              <span class="subj-stat-val">${s.missed}</span>
              <span class="subj-stat-lbl">Missed</span>
            </div>
            <div class="subj-stat-cell">
              <span class="subj-stat-val">${s.total}</span>
              <span class="subj-stat-lbl">Total</span>
            </div>
          </div>

          <div class="card-msg">${escapeHtml(s.message)}</div>

          <div class="card-actions">
            <button type="button" class="btn btn-safe" onclick="quickLog(${s.id}, 'attended', 1, getLocalIsoDate(), this)">+ Attended</button>
            <button type="button" class="btn btn-danger" onclick="quickLog(${s.id}, 'missed', 1, getLocalIsoDate(), this)">+ Missed</button>
            <button type="button" class="btn btn-ghost" onclick="undoLog(${s.id}, getLocalIsoDate(), this)">Undo</button>
          </div>

          <div class="card-footer-links">
            <button type="button" class="link-btn" onclick="openHistoryModal(${s.id})">View History</button>
            <button type="button" class="link-btn" onclick="openEditSubjectModal(${s.id})">Edit</button>
            <button type="button" class="link-btn danger-text" onclick="deleteSubjectById(${s.id})">Delete</button>
          </div>
        </div>
      `;
    })
    .join("");
}

async function openHistoryModal(subjectId) {
  const subj = cachedSubjects.find((s) => s.id === subjectId);
  if (!subj) return;

  try {
    const logs = await apiFetch(`/attendance/${subjectId}?limit=40`);
    const rowsHtml =
      logs.length === 0
        ? `<div class="muted" style="text-align:center;padding:20px;">No attendance entries logged yet.</div>`
        : logs
            .map(
              (log) => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-bottom:1px solid var(--border);">
                <div style="display:flex;align-items:center;gap:10px;">
                  <span class="mono" style="font-size:13px;">${escapeHtml(log.log_date)}</span>
                  <span class="badge ${log.status === "attended" ? "safe" : "danger"}">${escapeHtml(log.status)}</span>
                  ${log.weight > 1 ? `<span class="mono muted" style="font-size:12px;">${log.weight}x</span>` : ""}
                </div>
                <button type="button" class="icon-btn" title="Delete entry" aria-label="Delete entry" onclick="deleteSpecificLog(${log.id}, ${subjectId})">&times;</button>
              </div>
            `
            )
            .join("");

    openModal(
      `History — ${subj.name}`,
      `
      <form id="past-log-form" style="display:grid;grid-template-columns:1.2fr 1fr 0.6fr auto;gap:8px;margin-bottom:14px;">
        <input type="date" name="log_date" value="${getLocalIsoDate()}" required style="background:var(--bg);color:var(--text);border:1px solid var(--border);border-radius:var(--r-sm);padding:7px 8px;font-size:13px;min-width:0;" />
        <select name="status" style="background:var(--bg);color:var(--text);border:1px solid var(--border);border-radius:var(--r-sm);padding:7px 8px;font-size:13px;min-width:0;">
          <option value="attended">Attended</option>
          <option value="missed">Missed</option>
        </select>
        <input type="number" name="weight" min="1" max="6" value="1" title="Class weight" style="background:var(--bg);color:var(--text);border:1px solid var(--border);border-radius:var(--r-sm);padding:7px 8px;font-size:13px;min-width:0;" />
        <button type="submit" class="btn btn-primary btn-sm">+ Log</button>
      </form>
      <div style="max-height:280px;overflow-y:auto;border:1px solid var(--border);border-radius:var(--r-md);background:var(--bg);">
        ${rowsHtml}
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Close</button>
      </div>
      `
    );

    let submittingPastLog = false;
    document.getElementById("past-log-form").onsubmit = async (e) => {
      e.preventDefault();
      if (submittingPastLog) return;
      submittingPastLog = true;
      const submitBtn = e.target.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Saving...";
      }
      const fd = new FormData(e.target);
      try {
        await apiFetch("/attendance", {
          method: "POST",
          body: JSON.stringify({
            subject_id: subjectId,
            log_date: fd.get("log_date"),
            status: fd.get("status"),
            weight: Number(fd.get("weight")),
          }),
        });
        showToast("Past attendance logged");
        await refreshAll();
        await openHistoryModal(subjectId);
      } catch (err) {
        showToast(err.message, "error");
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "+ Log";
        }
      } finally {
        submittingPastLog = false;
      }
    };
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function deleteSpecificLog(logId, subjectId) {
  try {
    await apiFetch(`/attendance/log/${logId}`, { method: "DELETE" });
    showToast("Entry deleted");
    await refreshAll();
    await openHistoryModal(subjectId);
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function openSubjectModal(existing = null) {
  openModal(
    existing ? "Edit Subject" : "Add Subject",
    `
    <form id="subject-form">
      <div class="field">
        <label>Subject Name</label>
        <input type="text" name="name" value="${existing ? escapeHtml(existing.name) : ""}" placeholder="e.g. Operating Systems" required />
      </div>
      <div class="field">
        <label>Target Attendance (%)</label>
        <input type="number" name="target_pct" step="1" min="1" max="100" value="${existing ? existing.target_pct : 75}" required />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">${existing ? "Save Changes" : "Add Subject"}</button>
      </div>
    </form>
    `
  );

  document.getElementById("subject-form").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      name: fd.get("name").trim(),
      target_pct: Number(fd.get("target_pct")),
    };

    try {
      if (existing) {
        await apiFetch(`/subjects/${existing.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        showToast("Subject updated");
      } else {
        await apiFetch("/subjects", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        showToast("Subject added");
      }
      closeModal();
      await refreshAll();
    } catch (err) {
      showToast(err.message, "error");
    }
  };
}

function openEditSubjectModal(subjectId) {
  const subj = cachedSubjects.find((s) => s.id === subjectId);
  if (subj) openSubjectModal(subj);
}

async function deleteSubjectById(subjectId) {
  const subj = cachedSubjects.find((s) => s.id === subjectId);
  if (!subj) return;
  if (!confirm(`Delete "${subj.name}" and all its attendance logs?`)) return;

  try {
    await apiFetch(`/subjects/${subjectId}`, { method: "DELETE" });
    showToast(`Deleted ${subj.name}`);
    await refreshAll();
  } catch (err) {
    showToast(err.message, "error");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const btn = document.getElementById("btn-add-subject");
  if (btn) btn.addEventListener("click", () => openSubjectModal(null));
});
