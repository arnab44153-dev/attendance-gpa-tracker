let whatIfOverrides = {};
let cachedGradeScale = [];

async function renderGpaView() {
  const container = document.getElementById("gpa-workspace");
  if (!container) return;

  try {
    const [scale, gpa] = await Promise.all([
      apiFetch("/grade-scale"),
      apiFetch("/gpa/what-if", {
        method: "POST",
        body: JSON.stringify({ overrides: whatIfOverrides }),
      }),
    ]);
    cachedGradeScale = scale;

    if (gpa.subjects.length === 0) {
      container.innerHTML = `
        <div class="empty-box">
          No subjects yet. Add subjects in the <strong>All Subjects</strong> tab to calculate SGPA.
        </div>
      `;
      return;
    }

    const hasOverrides = Object.keys(whatIfOverrides).length > 0;
    const deltaHtml =
      gpa.delta !== null && hasOverrides
        ? `<span class="badge ${gpa.delta >= 0 ? "safe" : "danger"}">${gpa.delta >= 0 ? "+" : ""}${gpa.delta.toFixed(2)}</span>`
        : "";

    const rowsHtml = gpa.subjects
      .map((s) => {
        const currentLabel = s.grade || "";
        const isChanged = Object.prototype.hasOwnProperty.call(whatIfOverrides, s.id);
        const options = [
          `<option value="">— Unset —</option>`,
          ...scale.map(
            (g) =>
              `<option value="${escapeHtml(g.label)}" ${
                currentLabel === g.label ? "selected" : ""
              }>${escapeHtml(g.label)} (${g.points})</option>`
          ),
        ].join("");

        return `
          <tr class="${isChanged ? "row-changed" : ""}">
            <td>${escapeHtml(s.name)}</td>
            <td class="mono">${s.credits}</td>
            <td>
              <select class="grade-select" data-subject-id="${s.id}">
                ${options}
              </select>
            </td>
            <td class="mono">${s.points !== null ? s.points : "--"}</td>
            <td class="mono">${s.weighted_points !== null ? s.weighted_points.toFixed(2) : "--"}</td>
          </tr>
        `;
      })
      .join("");

    container.innerHTML = `
      <div class="gpa-summary">
        <div class="summary-card">
          <div class="metric-label">SAVED SGPA</div>
          <div class="summary-value">${gpa.current_sgpa !== null ? gpa.current_sgpa.toFixed(2) : "--"}</div>
          <div class="muted">Out of ${gpa.max_points}</div>
        </div>
        <div class="summary-card accent-border">
          <div class="metric-label">WHAT-IF PREVIEW ${deltaHtml}</div>
          <div class="summary-value accent">${gpa.simulated_sgpa !== null ? gpa.simulated_sgpa.toFixed(2) : "--"}</div>
          <div class="muted">${gpa.graded_credits} / ${gpa.total_credits} credits graded</div>
        </div>
      </div>

      ${
        hasOverrides
          ? `
          <div class="whatif-bar">
            <span>You have unsaved What-If grade changes.</span>
            <div style="display:flex;gap:8px;">
              <button class="btn btn-ghost" id="btn-reset-whatif">Reset</button>
              <button class="btn btn-primary" id="btn-save-whatif">Save Grades</button>
            </div>
          </div>
          `
          : ""
      }

      <div class="table-wrap">
        <table class="gpa-table">
          <thead>
            <tr>
              <th>Subject</th>
              <th>Credits</th>
              <th>Grade (What-If)</th>
              <th>Points</th>
              <th>Weighted</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;

    container.querySelectorAll(".grade-select").forEach((sel) => {
      sel.addEventListener("change", () => {
        const sid = Number(sel.dataset.subjectId);
        whatIfOverrides[sid] = sel.value || null;
        renderGpaView();
      });
    });

    const resetBtn = document.getElementById("btn-reset-whatif");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        whatIfOverrides = {};
        renderGpaView();
      });
    }

    const saveBtn = document.getElementById("btn-save-whatif");
    if (saveBtn) {
      saveBtn.addEventListener("click", saveWhatIfGrades);
    }
  } catch (err) {
    showToast(err.message);
  }
}

async function saveWhatIfGrades() {
  const entries = Object.entries(whatIfOverrides);
  try {
    await Promise.all(
      entries.map(([sid, grade]) =>
        apiFetch(`/subjects/${sid}`, {
          method: "PUT",
          body: JSON.stringify({ expected_grade: grade }),
        })
      )
    );
    whatIfOverrides = {};
    showToast("Saved grades to database");
    await refreshAll();
  } catch (err) {
    showToast(err.message);
  }
}

async function openGradeScaleModal() {
  let scale = cachedGradeScale;
  if (scale.length === 0) {
    try {
      scale = await apiFetch("/grade-scale");
      cachedGradeScale = scale;
    } catch (err) {
      showToast(err.message);
      return;
    }
  }

  const rowTemplate = (label = "", points = "") => `
    <div class="scale-row">
      <input type="text" class="scale-label" value="${escapeHtml(label)}" placeholder="A+" required />
      <input type="number" class="scale-points" step="0.1" min="0" max="100" value="${points}" placeholder="9.0" required />
      <button type="button" class="icon-btn" onclick="this.parentElement.remove()">&times;</button>
    </div>
  `;

  openModal(
    "Edit Custom Grade Scale",
    `
    <form id="scale-form">
      <div class="scale-header">
        <span>GRADE</span>
        <span>POINTS</span>
        <span></span>
      </div>
      <div id="scale-rows">
        ${scale.map((g) => rowTemplate(g.label, g.points)).join("")}
      </div>
      <div style="display:flex;justify-content:space-between;margin-top:12px;">
        <button type="button" class="btn btn-ghost" id="btn-add-grade-row">+ Add Row</button>
        <button type="button" class="btn btn-ghost" id="btn-reset-scale">Reset Default 10-pt</button>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Save Scale</button>
      </div>
    </form>
    `
  );

  document.getElementById("btn-add-grade-row").onclick = () => {
    document.getElementById("scale-rows").insertAdjacentHTML("beforeend", rowTemplate());
  };

  document.getElementById("btn-reset-scale").onclick = async () => {
    try {
      cachedGradeScale = await apiFetch("/grade-scale/reset", { method: "POST" });
      closeModal();
      showToast("Reset to default 10-point scale");
      await refreshAll();
    } catch (err) {
      showToast(err.message);
    }
  };

  document.getElementById("scale-form").onsubmit = async (e) => {
    e.preventDefault();
    const rows = [...document.querySelectorAll("#scale-rows .scale-row")];
    const grades = rows.map((row) => ({
      label: row.querySelector(".scale-label").value.trim(),
      points: Number(row.querySelector(".scale-points").value),
    }));

    try {
      cachedGradeScale = await apiFetch("/grade-scale", {
        method: "PUT",
        body: JSON.stringify({ grades }),
      });
      closeModal();
      showToast("Custom grade scale saved");
      await refreshAll();
    } catch (err) {
      showToast(err.message);
    }
  };
}

document.addEventListener("DOMContentLoaded", () => {
  const btn = document.getElementById("btn-edit-scale");
  if (btn) btn.addEventListener("click", openGradeScaleModal);
});