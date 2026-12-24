/*
  PulseTrack v3.2 — Student Profile & Data Export
  Preserves student identity, academic details, theme toggle, data exports, and logout.
  No GPA/SGPA/CGPA or past semester GPA history.
*/
async function renderProfileView() {
  const container = document.getElementById("profile-workspace");
  if (!container) return;

  try {
    const me = await apiFetch("/auth/me");
    const u = me.user;

    if (typeof updateUserIdentityChrome === "function") {
      updateUserIdentityChrome(u);
    }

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
          <div class="profile-two-col">
            <div class="field">
              <label>College / University</label>
              <input type="text" name="college" value="${escapeHtml(u.college || "")}" placeholder="e.g. Heritage Institute of Technology" />
            </div>
            <div class="field">
              <label>Department / Branch</label>
              <input type="text" name="department" value="${escapeHtml(u.department || "")}" placeholder="e.g. Computer Science & Engineering" />
            </div>
          </div>
          <div class="profile-two-col">
            <div class="field">
              <label>Semester</label>
              <input type="text" name="semester" value="${escapeHtml(u.semester || "")}" placeholder="e.g. Sem 4" />
            </div>
            <div class="field">
              <label>Roll Number</label>
              <input type="text" name="roll_number" value="${escapeHtml(u.roll_number || "")}" placeholder="e.g. 2026CSE042" />
            </div>
          </div>
          <button type="submit" class="btn btn-primary">Save Profile</button>
        </form>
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
