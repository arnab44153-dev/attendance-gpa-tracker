/*
  PulseTrack v3.3 — Profile & Settings Experience
  - Clean segmented switcher: "Profile" (read-only centered card) and "Settings"
  - Dedicated "Edit Profile" modal with client-side 256x256 canvas avatar resize/crop
  - Strict "show only if available" rule for bio, college, semester, and roll_no
  - Reliable Sign Out with credentials: "same-origin" and window.location.replace("/login")
*/
let profileSubTab = "profile"; // "profile" | "settings"
let currentProfileUser = null;

function _profileInitial(name) {
  const cleaned = String(name || "").trim();
  return cleaned ? cleaned[0].toUpperCase() : "S";
}

function _buildAcademicDetailsStrip(u) {
  const rollVal = String(u.roll_no || u.roll_number || "").trim();
  const items = [
    { label: "College", value: String(u.college || "").trim() },
    { label: "Semester", value: String(u.semester || "").trim() },
    { label: "Roll No", value: rollVal },
  ].filter((item) => item.value.length > 0);

  // Strict rule: hide the entire strip if none of the three fields are filled
  if (items.length === 0) return "";

  const pillsHtml = items
    .map(
      (item) => `
        <div class="profile-meta-pill">
          <span class="profile-meta-label">${escapeHtml(item.label)}</span>
          <span class="profile-meta-value">${escapeHtml(item.value)}</span>
        </div>
      `
    )
    .join("");

  return `<div class="profile-meta-strip">${pillsHtml}</div>`;
}

function _renderProfileSubTab(u) {
  const avatarHtml = u.avatar_url
    ? `<img class="profile-avatar-lg" src="${escapeHtml(u.avatar_url)}" alt="${escapeHtml(u.name)}" referrerpolicy="no-referrer" />`
    : `<div class="profile-avatar-fallback-lg" aria-hidden="true">${escapeHtml(_profileInitial(u.name))}</div>`;

  const bio = String(u.bio || "").trim();
  const bioHtml = bio ? `<p class="profile-bio">${escapeHtml(bio)}</p>` : "";
  const detailsStripHtml = _buildAcademicDetailsStrip(u);

  return `
    <div class="card profile-hero-centered profile-folio-card">
      <div class="profile-hero-ambient" aria-hidden="true"></div>
      <div class="profile-avatar-wrap">
        <div class="profile-avatar-ring">${avatarHtml}</div>
      </div>
      <h3 class="profile-display-name">${escapeHtml(u.name || "Student")}</h3>
      ${bioHtml}
      <div class="profile-hero-actions">
        <button type="button" class="btn btn-primary profile-edit-pill" id="btn-open-edit-profile">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
          <span>Edit Profile</span>
        </button>
      </div>
      ${detailsStripHtml}
    </div>
  `;
}

function _renderSettingsSubTab(u) {
  const currentTheme = (window.PulseTrackTheme && window.PulseTrackTheme.get()) || "dark";
  const isDark = currentTheme !== "light";

  return `
    <div class="settings-stack settings-folio-stack">
      <div class="card settings-card settings-folio-panel">
        <div class="bento-head settings-panel-head">
          <div>
            <span class="bento-eyebrow">01 / Appearance</span>
            <h3 class="bento-title">Studio Theme</h3>
            <p class="bento-sub">Select your matte workspace palette. Transitions with a radial wipe and syncs across all pages.</p>
          </div>
        </div>
        <div class="theme-cards-grid theme-cards-studio" role="radiogroup" aria-label="Theme preference">
          <button
            type="button"
            class="theme-option-card theme-studio-card ${isDark ? "is-selected" : ""}"
            data-set-theme="dark"
            role="radio"
            aria-checked="${isDark ? "true" : "false"}"
          >
            <div class="theme-mini-window theme-mini-dark" aria-hidden="true">
              <div class="tmw-top"><span></span><span></span><span></span></div>
              <div class="tmw-body">
                <div class="tmw-bar" style="width:62%;background:#E5A95C;"></div>
                <div class="tmw-bar" style="width:86%;background:#3A332D;"></div>
                <div class="tmw-bar" style="width:46%;background:#7BC09D;"></div>
              </div>
            </div>
            <div class="theme-option-top">
              <span class="theme-dots" aria-hidden="true">
                <span class="theme-dot" style="background:#181513;"></span>
                <span class="theme-dot" style="background:#241F1C;"></span>
                <span class="theme-dot" style="background:#E5A95C;"></span>
              </span>
              <span class="badge ${isDark ? "primary" : "neutral"}">${isDark ? "Active" : "Dark"}</span>
            </div>
            <div class="theme-option-title">Dark Mode — Night Studio</div>
            <div class="theme-option-desc">Warm espresso surfaces with amber gold and sage mint accents.</div>
          </button>

          <button
            type="button"
            class="theme-option-card theme-studio-card ${!isDark ? "is-selected" : ""}"
            data-set-theme="light"
            role="radio"
            aria-checked="${!isDark ? "true" : "false"}"
          >
            <div class="theme-mini-window theme-mini-light" aria-hidden="true">
              <div class="tmw-top"><span></span><span></span><span></span></div>
              <div class="tmw-body">
                <div class="tmw-bar" style="width:62%;background:#D96B43;"></div>
                <div class="tmw-bar" style="width:86%;background:#DDD2C2;"></div>
                <div class="tmw-bar" style="width:46%;background:#4D8B6F;"></div>
              </div>
            </div>
            <div class="theme-option-top">
              <span class="theme-dots" aria-hidden="true">
                <span class="theme-dot" style="background:#F3ECE1;"></span>
                <span class="theme-dot" style="background:#FAF6EF;"></span>
                <span class="theme-dot" style="background:#D96B43;"></span>
              </span>
              <span class="badge ${!isDark ? "primary" : "neutral"}">${!isDark ? "Active" : "Light"}</span>
            </div>
            <div class="theme-option-title">Light Mode — Warm Parchment</div>
            <div class="theme-option-desc">Soft parchment surfaces with terracotta coral and botanical sage accents.</div>
          </button>
        </div>
      </div>

      <div class="card settings-card settings-folio-panel">
        <div class="bento-head settings-panel-head">
          <div>
            <span class="bento-eyebrow">02 / Data &amp; Backups</span>
            <h3 class="bento-title">Data Backup &amp; Export</h3>
            <p class="bento-sub">Download your real PulseTrack data whenever you want a personal backup.</p>
          </div>
        </div>
        <div class="export-list export-folio-list">
          <div class="export-row export-folio-row">
            <div class="export-row-left">
              <span class="settings-row-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="8" y1="13" x2="16" y2="13"></line><line x1="8" y1="17" x2="13" y2="17"></line></svg>
              </span>
              <div>
                <div class="export-row-title">Export JSON</div>
                <div class="export-row-desc">Full backup of your subjects, attendance history, timetable, and assignments.</div>
              </div>
            </div>
            <a class="btn btn-primary btn-sm settings-pill-btn" href="/api/export/json" style="text-decoration:none;">Export JSON</a>
          </div>
          <div class="export-row export-folio-row">
            <div class="export-row-left">
              <span class="settings-row-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="9" y1="21" x2="9" y2="9"></line></svg>
              </span>
              <div>
                <div class="export-row-title">Export CSV</div>
                <div class="export-row-desc">Spreadsheet-friendly attendance summary export.</div>
              </div>
            </div>
            <a class="btn btn-secondary btn-sm settings-pill-btn" href="/api/export/csv" style="text-decoration:none;">Export CSV</a>
          </div>
        </div>
      </div>

      <div class="card settings-card settings-folio-panel">
        <div class="bento-head settings-panel-head">
          <div>
            <span class="bento-eyebrow">03 / Account &amp; Session</span>
            <h3 class="bento-title">Account &amp; Sign Out</h3>
            <p class="bento-sub">Manage your active Google session on this device.</p>
          </div>
        </div>
        <div class="account-row account-folio-row">
          <div class="account-info">
            <span class="account-badge settings-row-icon is-safe" aria-hidden="true">
              <svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
            </span>
            <div class="account-text-col">
              <span class="export-row-title">Google Sign-In</span>
              <span class="muted" style="font-size:13px;">Signed in as <strong style="color:var(--text);font-weight:600;">${escapeHtml(u.email)}</strong></span>
            </div>
          </div>
          <button type="button" class="btn btn-danger settings-pill-btn" id="btn-logout">Sign Out</button>
        </div>
      </div>
    </div>
  `;
}

function _resizeAvatarToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Selected file is not a valid image."));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        const side = Math.min(img.width, img.height);
        const sx = Math.floor((img.width - side) / 2);
        const sy = Math.floor((img.height - side) / 2);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

        let dataUrl = canvas.toDataURL("image/webp", 0.82);
        if (!dataUrl.startsWith("data:image/webp;base64,")) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        }
        if (dataUrl.length > 150000) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.7);
        }
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function openEditProfileModal(user) {
  const u = user || currentProfileUser;
  if (!u) return;

  let pendingAvatarUrl = u.avatar_url || "";
  const rollVal = String(u.roll_no || u.roll_number || "").trim();
  const bioVal = String(u.bio || "").trim();

  const previewHtml = (url, name) =>
    url
      ? `<img class="edit-avatar-preview" src="${escapeHtml(url)}" alt="Avatar preview" referrerpolicy="no-referrer" />`
      : `<div class="edit-avatar-preview-fallback">${escapeHtml(_profileInitial(name))}</div>`;

  openModal(
    "Edit Profile",
    `
    <form id="edit-profile-form">
      <div class="edit-avatar-row">
        <div id="edit-avatar-preview-box">${previewHtml(pendingAvatarUrl, u.name)}</div>
        <div class="edit-avatar-controls">
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <label class="btn btn-secondary btn-sm" for="edit-avatar-input" style="cursor:pointer;">Upload Photo</label>
            <input type="file" id="edit-avatar-input" accept="image/png,image/jpeg,image/webp" class="sr-only" />
            <button type="button" class="btn btn-ghost btn-sm" id="btn-remove-avatar">Remove Photo</button>
          </div>
          <span class="muted" style="font-size:12px;">PNG, JPEG, or WebP. Automatically cropped to 256&times;256.</span>
        </div>
      </div>

      <div class="field">
        <label for="ep-name">Display Name</label>
        <input id="ep-name" type="text" name="name" value="${escapeHtml(u.name || "")}" maxlength="80" required />
      </div>

      <div class="field">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <label for="ep-bio">Bio</label>
          <span class="mono muted" id="ep-bio-counter" style="font-size:11px;">${bioVal.length} / 160</span>
        </div>
        <textarea id="ep-bio" name="bio" rows="3" maxlength="160" placeholder="Short bio about your course or goals...">${escapeHtml(bioVal)}</textarea>
      </div>

      <div class="field">
        <label for="ep-college">College Name</label>
        <input id="ep-college" type="text" name="college" value="${escapeHtml(u.college || "")}" maxlength="120" placeholder="Optional" />
      </div>

      <div class="profile-two-col">
        <div class="field">
          <label for="ep-semester">Semester</label>
          <input id="ep-semester" type="text" name="semester" value="${escapeHtml(u.semester || "")}" maxlength="40" placeholder="e.g. Sem 4" />
        </div>
        <div class="field">
          <label for="ep-roll">Roll No / Reg No</label>
          <input id="ep-roll" type="text" name="roll_no" value="${escapeHtml(rollVal)}" maxlength="60" placeholder="Optional" />
        </div>
      </div>

      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary" id="btn-save-profile">Save Changes</button>
      </div>
    </form>
    `
  );

  const previewBox = document.getElementById("edit-avatar-preview-box");
  const fileInput = document.getElementById("edit-avatar-input");
  const removeBtn = document.getElementById("btn-remove-avatar");
  const bioInput = document.getElementById("ep-bio");
  const bioCounter = document.getElementById("ep-bio-counter");
  const nameInput = document.getElementById("ep-name");

  if (bioInput && bioCounter) {
    bioInput.addEventListener("input", () => {
      bioCounter.textContent = `${bioInput.value.length} / 160`;
    });
  }

  if (fileInput) {
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
        showToast("Please choose a PNG, JPEG, or WebP image.", "error");
        fileInput.value = "";
        return;
      }
      try {
        pendingAvatarUrl = await _resizeAvatarToDataUrl(file);
        if (previewBox) previewBox.innerHTML = previewHtml(pendingAvatarUrl, nameInput.value);
      } catch (err) {
        showToast(err.message || "Could not process image.", "error");
      }
    });
  }

  if (removeBtn) {
    removeBtn.addEventListener("click", () => {
      pendingAvatarUrl = "";
      if (fileInput) fileInput.value = "";
      if (previewBox) previewBox.innerHTML = previewHtml("", nameInput.value);
    });
  }

  document.getElementById("edit-profile-form").onsubmit = async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById("btn-save-profile");
    const fd = new FormData(e.target);
    const trimmedName = String(fd.get("name") || "").trim();
    if (!trimmedName) {
      showToast("Display name cannot be empty.", "error");
      return;
    }

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving...";
    }

    try {
      const res = await apiFetch("/auth/profile", {
        method: "PUT",
        body: JSON.stringify({
          name: trimmedName,
          bio: String(fd.get("bio") || "").trim(),
          college: String(fd.get("college") || "").trim(),
          semester: String(fd.get("semester") || "").trim(),
          roll_no: String(fd.get("roll_no") || "").trim(),
          avatar_url: pendingAvatarUrl,
        }),
      });
      if (res && res.user) {
        currentProfileUser = res.user;
        if (typeof updateUserIdentityChrome === "function") {
          updateUserIdentityChrome(res.user);
        }
      }
      closeModal();
      showToast("Profile updated");
      await renderProfileView();
    } catch (err) {
      showToast(err.message || "Could not update profile.", "error");
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save Changes";
      }
    }
  };
}

async function _handleSignOut(logoutBtn) {
  if (!logoutBtn || logoutBtn.disabled) return;
  logoutBtn.disabled = true;
  logoutBtn.textContent = "Signing out...";

  try {
    const res = await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || "Could not sign out.");
    }
    try {
      sessionStorage.clear();
    } catch (_) {}
    window.location.replace("/login");
  } catch (err) {
    showToast(err.message || "Could not sign out. Check your connection and try again.", "error");
    logoutBtn.disabled = false;
    logoutBtn.textContent = "Sign Out";
  }
}

function _bindProfileEvents(u) {
  const container = document.getElementById("profile-workspace");
  if (!container) return;

  container.querySelectorAll("[data-profile-subtab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-profile-subtab");
      if (next === profileSubTab) return;
      profileSubTab = next;
      _paintProfileWorkspace(u);
    });
  });

  const editBtn = document.getElementById("btn-open-edit-profile");
  if (editBtn) {
    editBtn.addEventListener("click", () => openEditProfileModal(u));
  }

  container.querySelectorAll("[data-set-theme]").forEach((card) => {
    card.addEventListener("click", () => {
      const theme = card.getAttribute("data-set-theme");
      if (typeof window.PulseTrackThemeWipe === "function") {
        window.PulseTrackThemeWipe(theme, card);
      } else if (window.PulseTrackTheme) {
        window.PulseTrackTheme.set(theme);
      }
      setTimeout(() => _paintProfileWorkspace(u), 240);
    });
  });

  const logoutBtn = document.getElementById("btn-logout");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => _handleSignOut(logoutBtn));
  }
}

function _paintProfileWorkspace(u) {
  const container = document.getElementById("profile-workspace");
  if (!container || !u) return;

  const isProfile = profileSubTab === "profile";
  const bodyHtml = isProfile ? _renderProfileSubTab(u) : _renderSettingsSubTab(u);

  container.innerHTML = `
    <div class="profile-subtabs profile-folio-switcher" role="tablist" aria-label="Profile and settings">
      <button
        type="button"
        class="profile-subtab ${isProfile ? "active" : ""}"
        data-profile-subtab="profile"
        role="tab"
        aria-selected="${isProfile ? "true" : "false"}"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
        <span>Profile</span>
      </button>
      <button
        type="button"
        class="profile-subtab ${!isProfile ? "active" : ""}"
        data-profile-subtab="settings"
        role="tab"
        aria-selected="${!isProfile ? "true" : "false"}"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
        <span>Settings</span>
      </button>
    </div>
    ${bodyHtml}
  `;

  _bindProfileEvents(u);
}

async function renderProfileView() {
  const container = document.getElementById("profile-workspace");
  if (!container) return;

  try {
    const me = await apiFetch("/auth/me");
    const u = me.user;
    currentProfileUser = u;

    if (typeof updateUserIdentityChrome === "function") {
      updateUserIdentityChrome(u);
    }

    _paintProfileWorkspace(u);
  } catch (err) {
    showToast(err.message, "error");
  }
}

window.addEventListener("pulsetrack:themechange", () => {
  if (currentProfileUser && profileSubTab === "settings") {
    _paintProfileWorkspace(currentProfileUser);
  }
});
