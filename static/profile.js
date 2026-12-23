/*
  PulseTrack v3.1 — Student Profile & Data Export
  Keeps top-right header strictly short first name + avatar via updateUserIdentityChrome.
*/
async function renderProfileView() {
  const container = document.getElementById("profile-workspace");
  if (!container) return;

  try {
    const [me, subjects, gpa] = await Promise.all([
      apiFetch("/auth/me"),
      apiFetch("/subjects"),
      apiFetch("/gpa"),
    ]);

    const u = me.user;
    if (typeof updateUserIdentityChrome === "function") {
      updateUserIdentityChrome(u);
    }

    const totalAttended = subjects.reduce((sum, s) => sum + s.attended, 0);
    const totalHeld = subjects.reduce((sum, s) => sum + s.total, 0);
    const overallAtt = totalHeld > 0 ? `${((totalAttended / totalHeld) * 100).toFixed(1)}%` : "--%";

    let cgpaWeighted = me.past_semesters.reduce(
      (sum, sem) => sum + Number(sem.credits) * Number(sem.sgpa),
      0
    );
    let cgpaCredits = me.past_semesters.reduce((sum, sem) => sum + Number(sem.credits), 0);
    if (gpa.sgpa !== null && gpa.graded_credits > 0) {
      cgpaWeighted += gpa.sgpa * gpa.graded_credits;
      cgpaCredits += gpa.graded_credits;
    }
    const cumulativeCgpa = cgpaCredits > 0 ? (cgpaWeighted / cgpaCredits).toFixed(2) : "--";

    const initials = String(u.name || "ST")
      .trim()
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    const avatarHtml = u.avatar_url
      ? `<img class="avatar-img" src="${escapeHtml(u.avatar_url)}" alt="${escapeHtml(u.name)}" referrerpolicy="no-referrer" />`
      : `<div class="avatar-fallback">${escapeHtml(initials)}</div>`;

    const semRows =
      me.past_semesters.length === 0
        ? `<tr><td colspan="4" class="muted" style="text-align:center;padding:18px;">No past semesters added yet.</td></tr>`
        : me.past_semesters
            .map(
              (sem) => `
              <tr>
                <td><strong>${escapeHtml(sem.semester_name)}</strong></td>
                <td class="mono">${sem.credits}</td>
                <td class="mono">${Number(sem.sgpa).toFixed(2)}</td>
                <td style="text-align:right;">
                  <button type="button" class="icon-btn" onclick="deletePastSemester(${sem.id})" title="Delete semester" aria-label="Delete semester">&times;</button>
                </td>
              </tr>
            `
            )
            .join("");

    const currentTheme = (window.PulseTrackTheme && window.PulseTrackTheme.get()) || "dark";

    container.innerHTML = `
      <div class="profile-hero">
        <div class="profile-identity">
          ${avatarHtml}
          <div style="min-width:0;">
            <h3 style="font-size:22px;">${escapeHtml(u.name)}</h3>
            <div class="muted mono" style="font-size:12px;">${escapeHtml(u.email)}</div>
            <div class="muted" style="margin-top:4px;">
              ${escapeHtml([u.college, u.department, u.semester].filter(Boolean).join(" · ") || "Complete your academic details below")}
            </div>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <button type="button" class="btn btn-secondary" id="btn-profile-theme">
            Theme: ${currentTheme === "light" ? "Nordic Mist (Light)" : "Espresso & Sand (Dark)"}
          </button>
          <button type="button" class="btn btn-danger" id="btn-logout">Sign Out</button>
        </div>
      </div>

      <div class="profile-stats">
        <div class="summary-card">
          <div class="metric-label">Subjects</div>
          <div class="summary-value">${subjects.length}</div>
        </div>
        <div class="summary-card">
          <div class="metric-label">Overall Attendance</div>
          <div class="summary-value">${overallAtt}</div>
        </div>
        <div class="summary-card">
          <div class="metric-label">Current SGPA</div>
          <div class="summary-value">${gpa.sgpa !== null ? gpa.sgpa.toFixed(2) : "--"}</div>
        </div>
        <div class="summary-card accent-border">
          <div class="metric-label">Cumulative CGPA</div>
          <div class="summary-value accent">${cumulativeCgpa}</div>
        </div>
      </div>

      <div class="profile-grid">
        <div class="card">
          <div class="bento-head">
            <div>
              <h3 class="bento-title">Student Details</h3>
              <p class="bento-sub">Update your institution, department, and current semester</p>
            </div>
          </div>
          <form id="profile-form">
            <div class="field">
              <label>Full Name</label>
              <input type="text" name="name" value="${escapeHtml(u.name)}" required />
            </div>
            <div class="field">
              <label>College / University</label>
              <input type="text" name="college" value="${escapeHtml(u.college || "")}" placeholder="e.g. Heritage Institute of Technology" />
            </div>
            <div class="field">
              <label>Department / Branch</label>
              <input type="text" name="department" value="${escapeHtml(u.department || "")}" placeholder="e.g. Computer Science & Engineering" />
            </div>
            <div class="profile-two-col">
              <div class="field">
                <label>Semester</label>
                <input type="text" name="semester" value="${escapeHtml(u.semester || "")}" placeholder="e.g. Sem 3" />
              </div>
              <div class="field">
                <label>Roll Number</label>
                <input type="text" name="roll_number" value="${escapeHtml(u.roll_number || "")}" placeholder="e.g. 2026CSE042" />
              </div>
            </div>
            <button type="submit" class="btn btn-primary">Save Profile</button>
          </form>
        </div>

        <div class="card">
          <div class="bento-head">
            <div>
              <h3 class="bento-title">Past Semesters (CGPA History)</h3>
              <p class="bento-sub">Used alongside current graded subjects for cumulative CGPA</p>
            </div>
          </div>
          <div class="table-wrap" style="box-shadow:none;">
            <table class="gpa-table">
              <thead>
                <tr>
                  <th>Semester</th>
                  <th>Credits</th>
                  <th>SGPA</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>${semRows}</tbody>
            </table>
          </div>
          <form id="past-sem-form" class="past-sem-form">
            <input type="text" name="semester_name" placeholder="Sem 1" required />
            <input type="number" name="credits" step="0.5" min="1" placeholder="Credits" required />
            <input type="number" name="sgpa" step="0.01" min="0" max="10" placeholder="SGPA" required />
            <button type="submit" class="btn btn-secondary">+ Add</button>
          </form>
        </div>
      </div>

      <div class="card export-card">
        <div>
          <h3 class="bento-title">Data Backup &amp; Export</h3>
          <p class="bento-sub">Download your actual PulseTrack records as a full JSON backup or attendance CSV summary.</p>
        </div>
        <div class="export-actions">
          <a class="btn btn-secondary" href="/api/export/csv" style="text-decoration:none;">Export CSV</a>
          <a class="btn btn-primary" href="/api/export/json" style="text-decoration:none;">Export JSON</a>
        </div>
      </div>
    `;

    const themeBtn = document.getElementById("btn-profile-theme");
    if (themeBtn && window.PulseTrackTheme) {
      themeBtn.onclick = () => window.PulseTrackTheme.toggle();
    }

    const logoutBtn = document.getElementById("btn-logout");
    logoutBtn.onclick = async () => {
      if (logoutBtn.disabled) return;
      logoutBtn.disabled = true;
      logoutBtn.textContent = "Signing Out...";
      try {
        await apiFetch("/auth/logout", { method: "POST" });
        window.location.href = "/login";
      } catch (err) {
        showToast(err.message || "Could not sign out. Check your connection and try again.", "error");
        logoutBtn.disabled = false;
        logoutBtn.textContent = "Sign Out";
      }
    };

    document.getElementById("profile-form").onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await apiFetch("/profile", {
          method: "PUT",
          body: JSON.stringify({
            name: fd.get("name"),
            college: fd.get("college"),
            department: fd.get("department"),
            semester: fd.get("semester"),
            roll_number: fd.get("roll_number"),
          }),
        });
        showToast("Profile saved");
        await renderProfileView();
      } catch (err) {
        showToast(err.message, "error");
      }
    };

    document.getElementById("past-sem-form").onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await apiFetch("/profile/semesters", {
          method: "POST",
          body: JSON.stringify({
            semester_name: fd.get("semester_name"),
            credits: Number(fd.get("credits")),
            sgpa: Number(fd.get("sgpa")),
          }),
        });
        showToast("Past semester added");
        await Promise.all([
          renderProfileView(),
          typeof renderGpaView === "function" ? renderGpaView() : Promise.resolve(),
        ]);
      } catch (err) {
        showToast(err.message, "error");
      }
    };
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function deletePastSemester(semId) {
  try {
    await apiFetch(`/profile/semesters/${semId}`, { method: "DELETE" });
    showToast("Semester removed");
    await Promise.all([
      renderProfileView(),
      typeof renderGpaView === "function" ? renderGpaView() : Promise.resolve(),
    ]);
  } catch (err) {
    showToast(err.message, "error");
  }
}

window.addEventListener("pulsetrack:themechange", (e) => {
  const themeBtn = document.getElementById("btn-profile-theme");
  if (!themeBtn) return;
  const theme = (e && e.detail && e.detail.theme) || "dark";
  themeBtn.textContent =
    theme === "light"
      ? "Theme: Nordic Mist (Light)"
      : "Theme: Espresso & Sand (Dark)";
});
