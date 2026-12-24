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
    <div class="card profile-hero-centered">
      <div class="profile-avatar-wrap">
        ${avatarHtml}
      </div>
      <h3 class="profile-display-name">${escapeHtml(u.name || "Student")}</h3>
      ${bioHtml}
      <div class="profile-hero-actions">
        <button type="button" class="btn btn-primary" id="btn-open-edit-profile">Edit Profile</button>
      </div>
      ${detailsStripHtml}
    </div>
  `;
}

function _renderSettingsSubTab(u) {
  const currentTheme = (window.PulseTrackTheme && window.PulseTrackTheme.get()) || "dark";
  const isDark = currentTheme !== "light";

  return `
    <div class="settings-stack">
      <div class="card settings-card">
        <div class="bento-head">
          <div>
            <h3 class="bento-title">Appearance</h3>
            <p class="bento-sub">Choose your preferred matte theme. Applied immediately and saved in your browser.</p>
          </div>
        </div>
        <div class="theme-cards-grid" role="radiogroup" aria-label="Theme preference">
          <button
            type="button"
            class="theme-option-card ${isDark ? "is-selected" : ""}"
            data-set-theme="dark"
            role="radio"
            aria-checked="${isDark ? "true" : "false"}"
          >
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
            class="theme-option-card ${!isDark ? "is-selected" : ""}"
            data-set-theme="light"
            role="radio"
            aria-checked="${!isDark ? "true" : "false"}"
          >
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

      <div class="card settings-card">
        <div class="bento-head">
          <div>
            <h3 class="bento-title">Data Backup &amp; Export</h3>
            <p class="bento-sub">Download your real PulseTrack data whenever you want a personal backup.</p>
          </div>
        </div>
        <div class="export-list">
          <div class="export-row">
            <div>
              <div class="export-row-title">Export JSON</div>
              <div class="export-row-desc">Full backup of your subjects, attendance history, timetable, and assignments.</div>
            </div>
            <a class="btn btn-primary btn-sm" href="/api/export/json" style="text-decoration:none;">Export JSON</a>
          </div>
          <div class="export-row">
            <div>
              <div class="export-row-title">Export CSV</div>
              <div class="export-row-desc">Spreadsheet-friendly attendance summary export.</div>
            </div>
            <a class="btn btn-secondary btn-sm" href="/api/export/csv" style="text-decoration:none;">Export CSV</a>
          </div>
        </div>
      </div>

      <div class="card settings-card">
        <div class="bento-head">
          <div>
            <h3 class="bento-title">Account &amp; Sign Out</h3>
            <p class="bento-sub">Manage your active Google session on this device.</p>
          </div>
        </div>
        <div class="account-row">
          <div class="account-info">
            <span class="account-badge" aria-hidden="true">
              <svg class="svg-icon svg-icon-sm" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
            </span>
            <span class="muted">Signed in with Google &bull; <strong style="color:var(--text);font-weight:600;">${escapeHtml(u.email)}</strong></span>
          </div>
          <button type="button" class="btn btn-danger" id="btn-logout">Sign Out</button>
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
    <div class="profile-subtabs" role="tablist" aria-label="Profile and settings">
      <button
        type="button"
        class="profile-subtab ${isProfile ? "active" : ""}"
        data-profile-subtab="profile"
        role="tab"
        aria-selected="${isProfile ? "true" : "false"}"
      >Profile</button>
      <button
        type="button"
        class="profile-subtab ${!isProfile ? "active" : ""}"
        data-profile-subtab="settings"
        role="tab"
        aria-selected="${!isProfile ? "true" : "false"}"
      >Settings</button>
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
