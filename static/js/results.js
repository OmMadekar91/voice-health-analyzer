/* ═══════════════════════════════════════════════
   VoiceHealth — results.js
   ═══════════════════════════════════════════════ */
"use strict";

const CIRCUMFERENCE = 2 * Math.PI * 66;   // r=66 from SVG

// ── Boot ──────────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  const raw = sessionStorage.getItem("vhResults");
  if (!raw) {
    // Try fetching demo as fallback
    fetch("/api/sample")
      .then(r => r.json())
      .then(d => renderResults(d))
      .catch(() => { document.getElementById("loading-msg").textContent = "No results found. Go back and upload audio."; });
    return;
  }
  // Brief artificial delay so loading animation shows
  setTimeout(() => renderResults(JSON.parse(raw)), 800);
});

// ── Render ────────────────────────────────────────────────────────────────────
function renderResults(data) {
  renderScore(data.overall_score);
  renderCondition("stress",   data.stress,      "stress-label",  "stress-badge",  "stress-bars",  "stress-conf");
  renderCondition("depress",  data.depression,  "depress-label", "depress-badge", "depress-bars", "depress-conf");
  renderCondition("resp",     data.respiratory, "resp-label",    "resp-badge",    "resp-bars",    "resp-conf");
  renderMetrics(data.voice_metrics);
  renderRadar(data.radar_data);
  renderRecs(data.recommendations);

  // Show results, hide loading
  document.getElementById("loading-state").style.display  = "none";
  document.getElementById("results-main").classList.remove("hidden");
}

// ── Score ring ────────────────────────────────────────────────────────────────
function renderScore(score) {
  document.getElementById("score-val").textContent = score;

  const fill   = document.getElementById("ring-fill");
  const offset = CIRCUMFERENCE * (1 - score / 100);
  setTimeout(() => { fill.style.strokeDashoffset = offset; }, 100);

  // Colour ring by score
  if (score >= 70)      fill.style.stroke = "var(--low)";
  else if (score >= 50) fill.style.stroke = "var(--medium)";
  else                  fill.style.stroke = "var(--high)";

  const tag  = document.getElementById("score-tag");
  const desc = document.getElementById("score-desc");
  if (score >= 70) {
    tag.textContent  = "Good Health Profile";
    tag.className    = "score-label-tag low";
    desc.textContent = "Your voice patterns suggest a generally healthy profile. Review the details below for personalised insights.";
  } else if (score >= 50) {
    tag.textContent  = "Moderate Indicators";
    tag.className    = "score-label-tag medium";
    desc.textContent = "Some acoustic markers of concern were detected. Review the breakdown and recommendations below.";
  } else {
    tag.textContent  = "Elevated Risk Indicators";
    tag.className    = "score-label-tag high";
    desc.textContent = "Several elevated indicators were found. Please review the recommendations and consider consulting a health professional.";
  }
}

// ── Condition card ────────────────────────────────────────────────────────────
function renderCondition(prefix, data, labelId, badgeId, barsId, confId) {
  document.getElementById(labelId).textContent = data.predicted_label;

  const badge       = document.getElementById(badgeId);
  badge.textContent = data.risk_level.charAt(0).toUpperCase() + data.risk_level.slice(1);
  badge.className   = "risk-badge " + data.risk_level;

  document.getElementById(confId).textContent = data.confidence + "%";

  const container = document.getElementById(barsId);
  container.innerHTML = "";
  const probs = data.probabilities;
  const maxP  = Math.max(...Object.values(probs));

  Object.entries(probs).forEach(([label, pct]) => {
    const row = document.createElement("div");
    row.className = "prob-row";
    row.innerHTML = `
      <div class="prob-meta"><span>${label}</span><span>${pct}%</span></div>
      <div class="prob-track">
        <div class="prob-bar ${pct === maxP ? 'top' : ''}" style="width:0%" data-target="${pct}"></div>
      </div>`;
    container.appendChild(row);
  });

  // Animate bars
  requestAnimationFrame(() => {
    container.querySelectorAll(".prob-bar").forEach(bar => {
      bar.style.width = bar.dataset.target + "%";
    });
  });
}

// ── Metrics table ─────────────────────────────────────────────────────────────
function renderMetrics(metrics) {
  const tbody = document.querySelector("#metrics-table tbody");
  tbody.innerHTML = "";
  Object.entries(metrics).forEach(([key, val]) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${key}</td><td>${val}</td>`;
    tbody.appendChild(tr);
  });
}

// ── Radar chart ───────────────────────────────────────────────────────────────
function renderRadar(radarData) {
  const ctx = document.getElementById("radar-chart").getContext("2d");
  new Chart(ctx, {
    type: "radar",
    data: {
      labels: Object.keys(radarData),
      datasets: [{
        label: "Voice Profile",
        data:  Object.values(radarData),
        backgroundColor: "rgba(200,80,42,.12)",
        borderColor:     "rgba(200,80,42,.75)",
        borderWidth: 2,
        pointBackgroundColor: "rgba(200,80,42,.9)",
        pointRadius: 4,
      }],
    },
    options: {
      responsive: true,
      scales: {
        r: {
          min: 0, max: 100,
          ticks: {
            display: false,
            stepSize: 25,
          },
          grid:        { color: "rgba(13,13,13,.08)" },
          angleLines:  { color: "rgba(13,13,13,.08)" },
          pointLabels: {
            font: { family: "'Instrument Sans', sans-serif", size: 11 },
            color: "rgba(13,13,13,.65)",
          },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.raw.toFixed(1)} / 100`
          },
        },
      },
    },
  });
}

// ── Recommendations ───────────────────────────────────────────────────────────
function renderRecs(recs) {
  const ul = document.getElementById("recs-list");
  ul.innerHTML = "";
  recs.forEach((text, i) => {
    const li = document.createElement("li");
    li.textContent = text;
    li.style.transitionDelay = (i * 80) + "ms";
    ul.appendChild(li);
    setTimeout(() => li.classList.add("visible"), 100 + i * 80);
  });
}
