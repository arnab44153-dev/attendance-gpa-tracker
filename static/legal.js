/*
  PulseTrack v3.1 — Legal, About & Contact Modals
  Accurate reflections of actual application architecture and data handling.
  No fabricated contact emails or unverified claims.
*/
(function () {
  const CONTENT = {
    about: {
      title: "About PulseTrack v3.1",
      body: `
        <div class="legal-body">
          <p><strong>PulseTrack</strong> is a personal academic productivity application designed for students to manage daily attendance, smart timetables, assignment deadlines, consistency streaks, and semester GPA estimates.</p>
          <ul>
            <li><strong>Stack:</strong> FastAPI backend, SQLite local storage (PostgreSQL when <code>DATABASE_URL</code> is configured), and vanilla HTML/CSS/JavaScript frontend.</li>
            <li><strong>Themes:</strong> Espresso &amp; Sand (Dark default) and Nordic Mist (Light), saved in browser storage under <code>pulsetrack_theme</code>.</li>
            <li><strong>Author:</strong> Arnab Mahato (<a href="https://github.com/arnab44153-dev" target="_blank" rel="noopener noreferrer">@arnab44153-dev</a>).</li>
          </ul>
          <p>All metrics, charts, streaks, and reminders shown inside the dashboard are computed directly from your own logged records.</p>
        </div>
      `,
    },
    privacy: {
      title: "Privacy Policy",
      body: `
        <div class="legal-body">
          <p>PulseTrack stores only the data required to provide your personal academic workspace:</p>
          <ul>
            <li><strong>Google Sign-In Identity:</strong> When you sign in with Google, PulseTrack receives your Google account identifier, email address, display name, and profile photo URL.</li>
            <li><strong>Academic Data:</strong> Subjects, attendance logs, timetable slots, schedule exceptions, assignments, sub-tasks, grading scales, and past semester entries you create are stored in the configured database (SQLite locally or PostgreSQL in hosted deployments) and scoped strictly to your user ID.</li>
            <li><strong>Cookies &amp; Local Storage:</strong> Authentication uses a signed, HTTP-only session cookie (<code>pulsetrack_session</code>, 14-day expiry). Theme preference is stored locally in your browser under <code>pulsetrack_theme</code>.</li>
            <li><strong>Data Portability:</strong> You can export your data at any time in JSON or CSV format from the Profile tab or footer links.</li>
          </ul>
          <p>PulseTrack does not include advertising scripts or sell personal data. External requests include Google Identity Services (for authentication) and Google Fonts (for supporting typefaces).</p>
        </div>
      `,
    },
    terms: {
      title: "Terms & Conditions",
      body: `
        <div class="legal-body">
          <p>By using PulseTrack, you understand and agree to the following:</p>
          <ul>
            <li><strong>Informational Tool:</strong> Attendance buffer calculations, SGPA/CGPA estimates, and deadline alerts are planning aids based on data you enter. Always verify official academic standing with your institution.</li>
            <li><strong>Your Data:</strong> You are responsible for keeping your Google account secure and for the accuracy of records you log. Use the JSON/CSV export tools periodically for personal backups.</li>
            <li><strong>Availability:</strong> PulseTrack is provided &ldquo;as is&rdquo; without warranties of uninterrupted availability or institutional endorsement.</li>
          </ul>
        </div>
      `,
    },
    contact: {
      title: "Contact & Project Links",
      body: `
        <div class="legal-body">
          <p>For bug reports, feature feedback, or source code documentation, use the official project repository:</p>
          <ul>
            <li><strong>Repository:</strong> <a href="https://github.com/arnab44153-dev/attendance-gpa-tracker" target="_blank" rel="noopener noreferrer">github.com/arnab44153-dev/attendance-gpa-tracker</a></li>
            <li><strong>Issue Tracker:</strong> <a href="https://github.com/arnab44153-dev/attendance-gpa-tracker/issues" target="_blank" rel="noopener noreferrer">Open or review an issue on GitHub</a></li>
            <li><strong>Maintainer:</strong> Arnab Mahato (<a href="https://github.com/arnab44153-dev" target="_blank" rel="noopener noreferrer">@arnab44153-dev</a>)</li>
          </ul>
          <p>No direct support email address is published in this repository configuration.</p>
        </div>
      `,
    },
  };

  function openLegalModal(key) {
    const entry = CONTENT[key];
    if (!entry) return;
    if (typeof window.openModal === "function") {
      window.openModal(entry.title, entry.body + `<div class="modal-actions"><button type="button" class="btn btn-primary" onclick="closeModal()">Close</button></div>`);
      return;
    }
    const root = document.getElementById("modal-root");
    if (!root) return;
    root.innerHTML = `
      <div class="modal-box">
        <div class="modal-head">
          <h3>${entry.title}</h3>
          <button type="button" class="icon-btn" id="legal-close-x" aria-label="Close">&times;</button>
        </div>
        ${entry.body}
        <div class="modal-actions">
          <button type="button" class="btn btn-primary" id="legal-close-btn">Close</button>
        </div>
      </div>
    `;
    root.classList.remove("hidden");
    const close = () => {
      root.classList.add("hidden");
      root.innerHTML = "";
    };
    const xBtn = document.getElementById("legal-close-x");
    const okBtn = document.getElementById("legal-close-btn");
    if (xBtn) xBtn.onclick = close;
    if (okBtn) okBtn.onclick = close;
    root.onclick = (e) => { if (e.target === root) close(); };
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-legal]").forEach((el) => {
      el.addEventListener("click", () => openLegalModal(el.getAttribute("data-legal")));
    });
  });
})();
