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
    const hdrUser = document.getElementById("hdr-user-name");
    if (hdrUser) hdrUser.textContent = u.name;

    const totalAttended = subjects.reduce((sum, s) => sum + s.attended, 0);
    const totalHeld = subjects.reduce((sum, s) => sum + s.total, 0);
    const overallAtt = totalHeld > 0 ? `${((totalAttended / totalHeld) * 100).toFixed(1)}%` : "--%";

    // Combine past semesters + current semester graded credits for Cumulative CGPA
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

    const initials = u.name
      .split(" ")
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    const avatarHtml = u.avatar_url
      ? `<img class="avatar-img" src="${escapeHtml(u.avatar_url)}" alt="Avatar" referrerpolicy="no-referrer" />`
      : `<div class="avatar-fallback">${escapeHtml(initials)}</div>`;

    const semRows =
      me.past_semesters.length === 0
        ? `<tr><td colspan="4" class="muted" style="text-align:center;">No past semesters added yet.</td></tr>`
        : me.past_semesters
            .map(
              (sem) => `
              <tr>
                <td>${escapeHtml(sem.semester_name)}</td>
                <td class="mono">${sem.credits}</td>
                <td class="mono">${Number(sem.sgpa).toFixed(2)}</td>
                <td style="text-align:right;">
                  <button class="icon-btn" onclick="deletePastSemester(${sem.id})" title="Delete">&times;</button>
                </td>
              </tr>
            `
            )
            .join("");

    container.innerHTML = `
      <div class="profile-hero">
        <div class="profile-identity">
          ${avatarHtml}
          <div>
            <h3 style="font-size:20px;">${escapeHtml(u.name)}</h3>
            <div class="muted mono">${escapeHtml(u.email)}</div>
            <div class="muted" style="margin-top:4px;">
              ${escapeHtml([u.college, u.department, u.semester].filter(Boolean).join(" • ") || "Complete your academic profile below")}
            </div>
          </div>
        </div>
        <button class="btn btn-danger" id="btn-logout">Sign Out</button>
      </div>

      <div class="profile-stats">
        <div class="summary-card">
          <div class="metric-label">SUBJECTS</div>
          <div class="summary-value">${subjects.length}</div>
        </div>
        <div class="summary-card">
          <div class="metric-label">OVERALL ATT.</div>
          <div class="summary-value">${overallAtt}</div>
        </div>
        <div class="summary-card">
          <div class="metric-label">CURRENT SGPA</div>
          <div class="summary-value">${gpa.sgpa !== null ? gpa.sgpa.toFixed(2) : "--"}</div>
        </div>
        <div class="summary-card accent-border">
          <div class="metric-label">CUMULATIVE CGPA</div>
          <div class="summary-value accent">${cumulativeCgpa}</div>
        </div>
      </div>

      <div class="profile-grid">
        <div class="card">
          <h3>Student Details</h3>
          <form id="profile-form">
            <div class="field">
              <label>FULL NAME</label>
              <input type="text" name="name" value="${escapeHtml(u.name)}" required />
            </div>
            <div class="field">
              <label>COLLEGE / UNIVERSITY</label>
              <input type="text" name="college" value="${escapeHtml(u.college || "")}" placeholder="e.g. Heritage Institute of Technology" />
            </div>
            <div class="field">
              <label>DEPARTMENT / BRANCH</label>
              <input type="text" name="department" value="${escapeHtml(u.department || "")}" placeholder="e.g. Computer Science & Engineering" />
            </div>
            <div class="profile-two-col">
              <div class="field">
                <label>SEMESTER</label>
                <input type="text" name="semester" value="${escapeHtml(u.semester || "")}" placeholder="e.g. Sem 3" />
              </div>
              <div class="field">
                <label>ROLL NUMBER</label>
                <input type="text" name="roll_number" value="${escapeHtml(u.roll_number || "")}" placeholder="e.g. 2026CSE042" />
              </div>
            </div>
            <button type="submit" class="btn btn-primary">Save Profile</button>
          </form>
        </div>

        <div class="card">
          <h3>Past Semesters (For CGPA)</h3>
          <div class="table-wrap">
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
    `;

    const logoutBtn = document.getElementById("btn-logout");
    logoutBtn.onclick = async () => {
      if (logoutBtn.disabled) return;
      logoutBtn.disabled = true;
      logoutBtn.textContent = "Signing Out...";
      try {
        await apiFetch("/auth/logout", { method: "POST" });
        window.location.href = "/login";
      } catch (err) {
        showToast(err.message || "Could not sign out. Check your connection and try again.");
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
        showToast("Profile saved!");
        await renderProfileView();
      } catch (err) {
        showToast(err.message);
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
        showToast("Past semester added!");
        await renderProfileView();
      } catch (err) {
        showToast(err.message);
      }
    };
  } catch (err) {
    showToast(err.message);
  }
  if (typeof renderHeatmapSection === "function") await renderHeatmapSection();
}

async function deletePastSemester(semId) {
  try {
    await apiFetch(`/profile/semesters/${semId}`, { method: "DELETE" });
    showToast("Semester removed");
    await renderProfileView();
  } catch (err) {
    showToast(err.message);
  }
}