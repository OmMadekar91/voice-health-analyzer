/* ═══════════════════════════════════════════════
   VoiceHealth — canvas-bg.js
   Draws a calm, waveform-inspired animated background
   ═══════════════════════════════════════════════ */
(function () {
  "use strict";
  const canvas = document.getElementById("bg-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  let W, H, raf;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resize);
  resize();

  // ── Wave params ────────────────────────────────────────────────────────────
  const WAVES = [
    { amp: 28, freq: 0.0045, speed: 0.0006, y: 0.35, alpha: 0.07, color: "#c8502a" },
    { amp: 18, freq: 0.007,  speed: 0.0009, y: 0.50, alpha: 0.05, color: "#3b6e8f" },
    { amp: 22, freq: 0.005,  speed: 0.0007, y: 0.65, alpha: 0.06, color: "#7a9e5e" },
    { amp: 14, freq: 0.009,  speed: 0.0012, y: 0.78, alpha: 0.04, color: "#c4922a" },
  ];
  let t = 0;

  function draw() {
    ctx.clearRect(0, 0, W, H);

    WAVES.forEach(w => {
      ctx.beginPath();
      ctx.strokeStyle = w.color;
      ctx.globalAlpha = w.alpha;
      ctx.lineWidth   = 1.5;

      for (let x = 0; x <= W; x += 2) {
        const y = H * w.y + Math.sin(x * w.freq + t * w.speed * 1000) * w.amp
                           + Math.sin(x * w.freq * 1.7 + t * w.speed * 600) * (w.amp * 0.4);
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    });

    ctx.globalAlpha = 1;
    t += 1;
    raf = requestAnimationFrame(draw);
  }

  draw();
})();
