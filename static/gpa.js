/*
  PulseTrack v3.1 — GPA Calculator, Custom Grade Scale & What-If Simulator
  Strictly confined to the GPA tab (zero GPA charts appear inside Today).
*/
let whatIfOverrides = {};
let cachedGradeScale = [];

function buildSemesterChartHtml(pastSemesters, currentSgpa, maxPoints) {
  const bars = [];
  (pastSemesters || []).forEach((sem) => {
    bars.push({
      label: sem.semester_name,
      sub: `${sem.credits} cr`,
      value: Number(sem.sgpa),
      isCurrent: false,
    });
  });
  if (currentSgpa !== null && currentSgpa !== undefined) {
    bars.push({
      label: "Current",
      sub: "Est. SGPA",
      value: Number(currentSgpa),
      isCurrent: true,
    });
  }

  if (bars.length === 0) return "";

  const scaleMax = Math.max(Number(maxPoints || 10), ...bars.map((b) => b.value), 1);
  const colsHtml = bars
    .map((b) => {
      const heightPct = Math.max(4, Math.min(100, (b.value / scaleMax) * 100));
      return `
        <div class="gpa-bar-col ${b.isCurrent ? "is-current" : ""}">
          <span class="gpa-bar-val">${b.value.toFixed(2)}</span>
          <div class="gpa-bar-track" title="${escapeHtml(b.label)}: ${b.value.toFixed(2)} / ${scaleMax}">
            <div class="gpa-bar-fill" style="height:${heightPct.toFixed(1)}%"></div>
          </div>
          <span class="gpa-bar-label">${escapeHtml(b.label)}<br /><span style="opacity:0.75;">${escapeHtml(b.sub)}</span></span>
        </div>
      `;
    })
    .join("");

  return `
    <div class="gpa-chart-card">
      <div class="bento-head">
        <div>
          <h3 class="bento-title">Semester Performance</h3>
          <p class="bento-sub">Real SGPA trajectory from saved past semesters and current expected grades</p>
        </div>
        <span class="badge neutral">Scale / ${scaleMax}</span>
      </div>
      <div class="gpa-bars">${colsHtml}</div>
    </div>
  `;
}

async function renderGpaView() {
  const container = document.getElementById("gpa-workspace");
  if (!container) return;

  try {
    const [scale, gpa, me] = await Promise.all([
      apiFetch("/grade-scale"),
      apiFetch("/gpa/what-if", {
        method: "POST",
        body: JSON.stringify({ overrides: whatIfOverrides }),
      }),
      apiFetch("/auth/me").catch(() => ({ past_semesters: [] })),
    ]);
    cachedGradeScale = scale;
    const pastSemesters = (me && me.past_semesters) || [];

    // Real cumulative CGPA calculation
    let cgpaWeighted = pastSemesters.reduce(
      (sum, sem) => sum + Number(sem.credits) * Number(sem.sgpa),
      0
    );
    let cgpaCredits = pastSemesters.reduce((sum, sem) => sum + Number(sem.credits), 0);
    if (gpa.current_sgpa !== null && gpa.graded_credits > 0) {
      cgpaWeighted += gpa.current_sgpa * gpa.graded_credits;
      cgpaCredits += gpa.graded_credits;
    }
    const cumulativeCgpa = cgpaCredits > 0 ? (cgpaWeighted / cgpaCredits).toFixed(2) : "--";

    if (gpa.subjects.length === 0) {
      container.innerHTML = `
        ${pastSemesters.length > 0 ? buildSemesterChartHtml(pastSemesters, null, gpa.max_points) : ""}
        <div class="empty-box">
          <span>No subjects yet. Add subjects to calculate your current SGPA and run What-If scenarios.</span>
          <button type="button" class="btn btn-primary btn-sm" onclick="switchTab('subjects')">Go to Subjects</button>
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
          `<option value="">Unset</option>`,
          ...scale.map(
            (g) =>
              `<option value="${escapeHtml(g.label)}" ${
                currentLabel === g.label ? "selected" : ""
              }>${escapeHtml(g.label)} (${g.points})</option>`
          ),
        ].join("");

        return `
          <tr class="${isChanged ? "row-changed" : ""}">
            <td><strong>${escapeHtml(s.name)}</strong></td>
            <td class="mono">${s.credits}</td>
            <td>
              <select class="grade-select" data-subject-id="${s.id}" aria-label="Grade for ${escapeHtml(s.name)}">
                ${options}
              </select>
            </td>
            <td class="mono">${s.points !== null ? s.points : "--"}</td>
            <td class="mono">${s.weighted_points !== null ? s.weighted_points.toFixed(2) : "--"}</td>
          </tr>
        `;
      })
      .join("");

    const gradedPct =
      gpa.total_credits > 0 ? Math.min(100, (gpa.graded_credits / gpa.total_credits) * 100) : 0;

    container.innerHTML = `
      <div class="gpa-summary">
        <div class="summary-card">
          <div class="metric-label">Saved SGPA</div>
          <div class="summary-value">${gpa.current_sgpa !== null ? gpa.current_sgpa.toFixed(2) : "--"}</div>
          <div class="muted">Out of ${gpa.max_points}</div>
        </div>
        <div class="summary-card accent-border">
          <div class="metric-label" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span>What-If Preview</span> ${deltaHtml}
          </div>
          <div class="summary-value accent">${gpa.simulated_sgpa !== null ? gpa.simulated_sgpa.toFixed(2) : "--"}</div>
          <div class="muted">${hasOverrides ? "Live simulation active" : "Adjust any grade below"}</div>
        </div>
        <div class="summary-card">
          <div class="metric-label">Cumulative CGPA</div>
          <div class="summary-value">${cumulativeCgpa}</div>
          <div class="muted">${cgpaCredits > 0 ? `${cgpaCredits} total credits` : "Add past semesters in Profile"}</div>
        </div>
        <div class="summary-card">
          <div class="metric-label">Credits Graded</div>
          <div class="summary-value">${gpa.graded_credits}<span class="muted" style="font-size:15px;"> / ${gpa.total_credits}</span></div>
          <div class="progress-track" style="margin-top:6px;">
            <div class="progress-fill primary" style="width:${gradedPct.toFixed(1)}%"></div>
          </div>
        </div>
      </div>

      ${buildSemesterChartHtml(pastSemesters, gpa.simulated_sgpa, gpa.max_points)}

      ${
        hasOverrides
          ? `
          <div class="whatif-bar">
            <span>You have unsaved What-If grade changes.</span>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-ghost btn-sm" id="btn-reset-whatif">Reset</button>
              <button type="button" class="btn btn-primary btn-sm" id="btn-save-whatif">Save Grades</button>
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
    showToast(err.message, "error");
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
    showToast(err.message, "error");
  }
}

async function openGradeScaleModal() {
  let scale = cachedGradeScale;
  if (scale.length === 0) {
    try {
      scale = await apiFetch("/grade-scale");
      cachedGradeScale = scale;
    } catch (err) {
      showToast(err.message, "error");
      return;
    }
  }

  const rowTemplate = (label = "", points = "") => `
    <div class="scale-row">
      <input type="text" class="scale-label" value="${escapeHtml(label)}" placeholder="A+" required />
      <input type="number" class="scale-points" step="0.1" min="0" max="100" value="${points}" placeholder="9.0" required />
      <button type="button" class="icon-btn" aria-label="Remove grade row" onclick="this.parentElement.remove()">&times;</button>
    </div>
  `;

  openModal(
    "Edit Custom Grade Scale",
    `
    <form id="scale-form">
      <div class="scale-header">
        <span>Grade</span>
        <span>Points</span>
        <span></span>
      </div>
      <div id="scale-rows">
        ${scale.map((g) => rowTemplate(g.label, g.points)).join("")}
      </div>
      <div style="display:flex;justify-content:space-between;margin-top:12px;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-ghost btn-sm" id="btn-add-grade-row">+ Add Row</button>
        <button type="button" class="btn btn-ghost btn-sm" id="btn-reset-scale">Reset Default 10-pt</button>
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
      showToast(err.message, "error");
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
      showToast(err.message, "error");
    }
  };
}

document.addEventListener("DOMContentLoaded", () => {
  const btn = document.getElementById("btn-edit-scale");
  if (btn) btn.addEventListener("click", openGradeScaleModal);
});
