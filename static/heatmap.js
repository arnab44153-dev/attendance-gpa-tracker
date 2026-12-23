function _heatmapLocalIsoDate() {
  if (typeof getLocalIsoDate === "function") {
    return getLocalIsoDate();
  }
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function _formatHeatmapDate(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function _buildHeatmapTooltip(day) {
  const label = _formatHeatmapDate(day.date);
  const parts = [];
  if (day.attended > 0) {
    parts.push(`${day.attended} class${day.attended === 1 ? "" : "es"} attended`);
  }
  if (day.missed > 0) {
    parts.push(`${day.missed} missed`);
  }
  if (day.assignments_done > 0) {
    parts.push(
      `${day.assignments_done} assignment${day.assignments_done === 1 ? "" : "s"} done`
    );
  }
  if (parts.length === 0) {
    return `${label} — No study activity logged`;
  }
  return `${label} — ${parts.join(", ")}`;
}

async function renderHeatmapSection() {
  const statsEl = document.querySelector(".profile-stats");
  const profileView = document.getElementById("view-profile");
  if (!statsEl && !profileView) return;

  let container = document.getElementById("academic-heatmap-section");
  if (!container) {
    container = document.createElement("section");
    container.id = "academic-heatmap-section";
    container.className = "heatmap-card";
    if (statsEl && statsEl.parentNode) {
      statsEl.insertAdjacentElement("afterend", container);
    } else if (profileView) {
      profileView.appendChild(container);
    }
  }

  const todayIso = _heatmapLocalIsoDate();

  let data;
  try {
    data = await apiFetch(
      `/activity/heatmap?days=90&client_date=${encodeURIComponent(todayIso)}`
    );
  } catch (err) {
    container.innerHTML = `
      <div class="heatmap-header">
        <div>
          <h3 class="heatmap-title">ACADEMIC CONSISTENCY HEATMAP</h3>
          <p class="heatmap-subtitle">Could not load activity data right now.</p>
        </div>
      </div>
    `;
    return;
  }

  const days = data.days || [];
  const summary = data.summary || {};
  const leadingSpacers = days.length > 0 ? days[0].weekday : 0;

  let cellsHtml = "";
  for (let i = 0; i < leadingSpacers; i++) {
    cellsHtml += `<span class="hm-cell hm-empty" aria-hidden="true"></span>`;
  }

  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const monthLabels = [];
  let lastMonth = -1;

  days.forEach((day, idx) => {
    const colIndex = Math.floor((leadingSpacers + idx) / 7);
    const monthNum = Number(day.date.slice(5, 7)) - 1;
    if (monthNum !== lastMonth) {
      monthLabels.push({ col: colIndex, label: monthNames[monthNum] });
      lastMonth = monthNum;
    }

    const tooltip = _buildHeatmapTooltip(day);
    const safeTooltip =
      typeof escapeHtml === "function" ? escapeHtml(tooltip) : tooltip;
    const isToday = day.date === todayIso ? " hm-today" : "";

    cellsHtml += `
      <button
        type="button"
        class="hm-cell level-${day.level}${isToday}"
        title="${safeTooltip}"
        data-detail="${safeTooltip}"
        aria-label="${safeTooltip}"
      ></button>
    `;
  });

  const totalCols = Math.ceil((leadingSpacers + days.length) / 7);
  const monthByCol = {};
  monthLabels.forEach((m) => {
    monthByCol[m.col] = m.label;
  });

  let monthsHtml = "";
  for (let c = 0; c < totalCols; c++) {
    monthsHtml += `<span class="hm-month-label">${monthByCol[c] || ""}</span>`;
  }

  container.innerHTML = `
    <div class="heatmap-header">
      <div>
        <h3 class="heatmap-title">ACADEMIC CONSISTENCY HEATMAP</h3>
        <p class="heatmap-subtitle">Last ${summary.total_days || 90} days · Attendance + completed assignments</p>
      </div>
      <div class="heatmap-kpis">
        <div class="hm-kpi">
          <span class="hm-kpi-val">${summary.current_streak ?? 0}d</span>
          <span class="hm-kpi-lbl">CURRENT STREAK</span>
        </div>
        <div class="hm-kpi">
          <span class="hm-kpi-val">${summary.longest_streak ?? 0}d</span>
          <span class="hm-kpi-lbl">BEST STREAK</span>
        </div>
        <div class="hm-kpi">
          <span class="hm-kpi-val">${summary.active_days ?? 0}/${summary.total_days ?? 90}</span>
          <span class="hm-kpi-lbl">ACTIVE DAYS (${summary.consistency_pct ?? 0}%)</span>
        </div>
        <div class="hm-kpi">
          <span class="hm-kpi-val">${summary.total_attended ?? 0} · ${summary.total_assignments_done ?? 0}</span>
          <span class="hm-kpi-lbl">CLASSES · TASKS</span>
        </div>
      </div>
    </div>

    <div class="heatmap-scroll">
      <div class="heatmap-board">
        <div class="hm-weekdays" aria-hidden="true">
          <span>Mon</span>
          <span></span>
          <span>Wed</span>
          <span></span>
          <span>Fri</span>
          <span></span>
          <span>Sun</span>
        </div>
        <div class="hm-grid-wrap">
          <div class="hm-months" style="grid-template-columns: repeat(${totalCols}, 14px);">
            ${monthsHtml}
          </div>
          <div class="heatmap-grid" id="heatmap-grid">
            ${cellsHtml}
          </div>
        </div>
      </div>
    </div>

    <div class="heatmap-footer">
      <span class="heatmap-detail" id="heatmap-detail">Hover or tap any square to inspect daily study activity.</span>
      <div class="heatmap-legend" aria-label="Activity intensity legend">
        <span>Less</span>
        <span class="hm-cell level-0"></span>
        <span class="hm-cell level-1"></span>
        <span class="hm-cell level-2"></span>
        <span class="hm-cell level-3"></span>
        <span class="hm-cell level-4"></span>
        <span>More</span>
      </div>
    </div>
  `;

  const detailEl = container.querySelector("#heatmap-detail");
  const gridEl = container.querySelector("#heatmap-grid");
  if (gridEl && detailEl) {
    const showDetail = (e) => {
      const cell = e.target.closest(".hm-cell[data-detail]");
      if (cell) {
        detailEl.textContent = cell.getAttribute("data-detail");
      }
    };
    gridEl.addEventListener("mouseover", showDetail);
    gridEl.addEventListener("click", showDetail);
    gridEl.addEventListener("focusin", showDetail);
  }
}