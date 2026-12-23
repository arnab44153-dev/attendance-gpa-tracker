async function renderSubjectsView() {
  const container = document.getElementById("subjects-list");
  if (!container) return;

  if (cachedSubjects.length === 0) {
    container.innerHTML = `
      <div class="empty-box">
        No subjects yet. Click <strong>+ Add Subject</strong> above to get started.
      </div>
    `;
    return;
  }

  container.innerHTML = cachedSubjects
    .map((s) => {
      const pct = s.percentage !== null ? `${s.percentage.toFixed(1)}%` : "--%";
      const barWidth = s.percentage !== null ? Math.min(100, s.percentage) : 0;
      const gradePill = s.expected_grade
        ? `<span class="badge neutral">Grade: ${escapeHtml(s.expected_grade)}</span>`
        : "";

      return `
        <div class="card ${s.status}">
          <div class="card-top">
            <div>
              <div class="card-title">${escapeHtml(s.name)}</div>
              <div class="card-meta">${s.credits} credits • Target ${s.target_pct}%</div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="badge ${s.status}">${s.status}</span>
            </div>
          </div>

          <div class="card-top" style="align-items:baseline;">
            <div class="card-pct">${pct}</div>
            <div class="card-meta">${s.attended}/${s.total} classes ${gradePill}</div>
          </div>

          <div class="progress-track">
            <div class="progress-fill ${s.status}" style="width:${barWidth}%"></div>
            <div class="progress-target" style="left:${Math.min(100, s.target_pct)}%" title="Target ${s.target_pct}%"></div>
          </div>

          <div class="card-msg">${escapeHtml(s.message)}</div>

          <div class="card-actions">
            <button class="btn btn-safe" onclick="quickLog(${s.id}, 'attended', 1, getLocalIsoDate(), this)">+ Attended</button>
            <button class="btn btn-danger" onclick="quickLog(${s.id}, 'missed', 1, getLocalIsoDate(), this)">+ Missed</button>
            <button class="btn btn-ghost" onclick="undoLog(${s.id}, getLocalIsoDate(), this)">Undo</button>
          </div>

          <div class="card-footer-links">
            <button class="link-btn" onclick="openHistoryModal(${s.id})">History</button>
            <button class="link-btn" onclick="openEditSubjectModal(${s.id})">Edit</button>
            <button class="link-btn danger-text" onclick="deleteSubjectById(${s.id})">Delete</button>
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
        ? `<div class="muted" style="text-align:center;padding:16px;">No attendance entries yet.</div>`
        : logs
            .map(
              (log) => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-bottom:1px solid var(--border);">
                <div style="display:flex;align-items:center;gap:10px;">
                  <span class="mono" style="font-size:13px;">${escapeHtml(log.log_date)}</span>
                  <span class="badge ${log.status === "attended" ? "safe" : "danger"}">${log.status}</span>
                  ${log.weight > 1 ? `<span class="mono muted">${log.weight}x</span>` : ""}
                </div>
                <button class="icon-btn" title="Delete entry" onclick="deleteSpecificLog(${log.id}, ${subjectId})">&times;</button>
              </div>
            `
            )
            .join("");

    openModal(
      `History — ${subj.name}`,
      `
      <form id="past-log-form" style="display:grid;grid-template-columns:1.2fr 1fr 0.6fr auto;gap:6px;margin-bottom:14px;">
        <input type="date" name="log_date" value="${getLocalIsoDate()}" required style="background:var(--bg);color:var(--text);border:1px solid var(--border);padding:7px;font-size:12px;" />
        <select name="status" style="background:var(--bg);color:var(--text);border:1px solid var(--border);padding:7px;font-size:12px;">
          <option value="attended">Attended</option>
          <option value="missed">Missed</option>
        </select>
        <input type="number" name="weight" min="1" max="6" value="1" title="Class weight" style="background:var(--bg);color:var(--text);border:1px solid var(--border);padding:7px;font-size:12px;" />
        <button type="submit" class="btn btn-primary">+ Log</button>
      </form>
      <div style="max-height:280px;overflow-y:auto;border:1px solid var(--border);background:var(--bg);">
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
        showToast(err.message);
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "+ Log";
        }
      } finally {
        submittingPastLog = false;
      }
    };
  } catch (err) {
    showToast(err.message);
  }
}

async function deleteSpecificLog(logId, subjectId) {
  try {
    await apiFetch(`/attendance/log/${logId}`, { method: "DELETE" });
    showToast("Entry deleted");
    await refreshAll();
    await openHistoryModal(subjectId);
  } catch (err) {
    showToast(err.message);
  }
}

async function openSubjectModal(existing = null) {
  let grades = [];
  try {
    grades = await apiFetch("/grade-scale");
  } catch (_) {}

  const gradeOptions = [
    `<option value="">— Not set yet —</option>`,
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
        <label>SUBJECT NAME</label>
        <input type="text" name="name" value="${existing ? escapeHtml(existing.name) : ""}" placeholder="e.g. Operating Systems" required />
      </div>
      <div class="field">
        <label>CREDITS</label>
        <input type="number" name="credits" step="0.5" min="0.5" max="20" value="${existing ? existing.credits : 3}" required />
      </div>
      <div class="field">
        <label>TARGET ATTENDANCE (%)</label>
        <input type="number" name="target_pct" step="1" min="1" max="100" value="${existing ? existing.target_pct : 75}" required />
      </div>
      <div class="field">
        <label>EXPECTED GRADE (OPTIONAL)</label>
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
      showToast(err.message);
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
    showToast(err.message);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const btn = document.getElementById("btn-add-subject");
  if (btn) btn.addEventListener("click", () => openSubjectModal(null));
});