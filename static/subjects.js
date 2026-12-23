/*
  PulseTrack v3.1 — Subjects Workspace
  Preserves full CRUD, quick-logging, undo, and attendance history modal.
  Adds real summary ribbon above the subject card grid.
*/
async function renderSubjectsView() {
  const container = document.getElementById("subjects-list");
  const ribbon = document.getElementById("subjects-ribbon");
  if (!container) return;

  if (ribbon) {
    const total = cachedSubjects.length;
    const totalAtt = cachedSubjects.reduce((s, x) => s + Number(x.attended || 0), 0);
    const totalHeld = cachedSubjects.reduce((s, x) => s + Number(x.total || 0), 0);
    const avgPct = totalHeld > 0 ? `${((totalAtt / totalHeld) * 100).toFixed(1)}%` : "--%";
    const safeCount = cachedSubjects.filter((x) => x.status === "safe").length;
    const riskCount = cachedSubjects.filter((x) => x.status === "danger").length;

    ribbon.innerHTML = total === 0
      ? ""
      : `
        <div class="summary-card">
          <div class="metric-label">Total Subjects</div>
          <div class="summary-value">${total}</div>
        </div>
        <div class="summary-card">
          <div class="metric-label">Overall Attendance</div>
          <div class="summary-value">${avgPct}</div>
        </div>
        <div class="summary-card">
          <div class="metric-label">On Track</div>
          <div class="summary-value safe">${safeCount}</div>
        </div>
        <div class="summary-card">
          <div class="metric-label">Below Target</div>
          <div class="summary-value ${riskCount > 0 ? "danger" : ""}">${riskCount}</div>
        </div>
      `;
  }

  if (cachedSubjects.length === 0) {
    container.innerHTML = `
      <div class="empty-box">
        <span>No subjects yet. Add your first subject to track attendance and credits.</span>
        <button type="button" class="btn btn-primary btn-sm" onclick="openSubjectModal(null)">+ Add Subject</button>
      </div>
    `;
    return;
  }

  container.innerHTML = cachedSubjects
    .map((s) => {
      const pct = s.percentage !== null ? `${s.percentage.toFixed(1)}%` : "--%";
      const barWidth = s.percentage !== null ? Math.min(100, s.percentage) : 0;
      const gradePill = s.expected_grade
        ? `<span class="badge neutral">Grade ${escapeHtml(s.expected_grade)}</span>`
        : "";

      return `
        <div class="card ${s.status}">
          <div class="card-top">
            <div style="min-width:0;">
              <div class="card-title">${escapeHtml(s.name)}</div>
              <div class="card-meta">${s.credits} credit${s.credits === 1 ? "" : "s"} &middot; Target ${s.target_pct}%</div>
            </div>
            <span class="badge ${s.status}">${escapeHtml(s.status)}</span>
          </div>

          <div class="card-top" style="align-items:baseline;">
            <div class="card-pct">${pct}</div>
            <div class="card-meta" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
              <span>${s.attended}/${s.total} classes</span>
              ${gradePill}
            </div>
          </div>

          <div class="progress-track">
            <div class="progress-fill ${s.status}" style="width:${barWidth}%"></div>
            <div class="progress-target" style="left:${Math.min(100, s.target_pct)}%" title="Target ${s.target_pct}%"></div>
          </div>

          <div class="card-msg">${escapeHtml(s.message)}</div>

          <div class="card-actions">
            <button type="button" class="btn btn-safe" onclick="quickLog(${s.id}, 'attended', 1, getLocalIsoDate(), this)">+ Attended</button>
            <button type="button" class="btn btn-danger" onclick="quickLog(${s.id}, 'missed', 1, getLocalIsoDate(), this)">+ Missed</button>
            <button type="button" class="btn btn-ghost" onclick="undoLog(${s.id}, getLocalIsoDate(), this)">Undo</button>
          </div>

          <div class="card-footer-links">
            <button type="button" class="link-btn" onclick="openHistoryModal(${s.id})">History</button>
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
  let grades = [];
  try {
    grades = await apiFetch("/grade-scale");
  } catch (_) {}

  const gradeOptions = [
    `<option value="">Not set yet</option>`,
    ...grades.map(
      (g) =>
        `<option value="${escapeHtml(g.label)}" ${
          existing && existing.expected_grade === g.label ? "selected" : ""
        }>${escapeHtml(g.label)} (${g.points} pts)</option>`
    ),
  ].join("");

  openModal(
    existing ? "Edit Subject" : "Add Subject",
    `
    <form id="subject-form">
      <div class="field">
        <label>Subject Name</label>
        <input type="text" name="name" value="${existing ? escapeHtml(existing.name) : ""}" placeholder="e.g. Operating Systems" required />
      </div>
      <div class="asg-modal-row">
        <div class="field">
          <label>Credits</label>
          <input type="number" name="credits" step="0.5" min="0.5" max="20" value="${existing ? existing.credits : 3}" required />
        </div>
        <div class="field">
          <label>Target Attendance (%)</label>
          <input type="number" name="target_pct" step="1" min="1" max="100" value="${existing ? existing.target_pct : 75}" required />
        </div>
      </div>
      <div class="field">
        <label>Expected Grade (optional)</label>
        <select name="expected_grade">${gradeOptions}</select>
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
      credits: Number(fd.get("credits")),
      target_pct: Number(fd.get("target_pct")),
      expected_grade: fd.get("expected_grade") || null,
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
