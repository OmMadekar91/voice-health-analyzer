/* ═══════════════════════════════════════════════
   VoiceHealth — main.js  (index page)
   ═══════════════════════════════════════════════ */
"use strict";

// ── DOM refs ──────────────────────────────────────────────────────────────────
const dropZone    = document.getElementById("drop-zone");
const fileInput   = document.getElementById("file-input");
const uploadTitle = document.getElementById("upload-title");
const uploadSub   = document.getElementById("upload-sub");
const fileInfo    = document.getElementById("file-info");
const fileNameEl  = document.getElementById("file-name");
const clearBtn    = document.getElementById("clear-file");
const analyzeBtn  = document.getElementById("btn-analyze");
const demoBtn     = document.getElementById("btn-demo");
const recordBtn   = document.getElementById("btn-record");
const progressWrap= document.getElementById("progress-wrap");
const progressFill= document.getElementById("progress-fill");
const progressMsg = document.getElementById("progress-msg");
const micRing     = document.getElementById("mic-ring");

// ── State ─────────────────────────────────────────────────────────────────────
let selectedFile  = null;
let mediaRecorder = null;
let recordChunks  = [];
let isRecording   = false;

// ── Drop zone ─────────────────────────────────────────────────────────────────
dropZone.addEventListener("click", (e) => {
  if (e.target.closest("button") || e.target === fileInput) return;
  fileInput.click();
});
dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("drag-over"); });
dropZone.addEventListener("dragleave", ()  => dropZone.classList.remove("drag-over"));
dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("drag-over");
  const f = e.dataTransfer.files[0];
  if (f) setFile(f);
});
fileInput.addEventListener("change", () => {
  if (fileInput.files[0]) setFile(fileInput.files[0]);
});

// ── File helpers ──────────────────────────────────────────────────────────────
function setFile(f) {
  selectedFile = f;
  fileNameEl.textContent = f.name;
  fileInfo.classList.remove("hidden");
  uploadTitle.textContent = "Ready to analyse";
  uploadSub.textContent   = formatSize(f.size);
  analyzeBtn.disabled     = false;
  micRing.style.background = "rgba(200,80,42,.12)";
}

function clearFile() {
  selectedFile    = null;
  fileInput.value = "";
  fileInfo.classList.add("hidden");
  uploadTitle.textContent = "Drop audio here";
  uploadSub.textContent   = "or click to choose a file";
  analyzeBtn.disabled     = true;
  micRing.style.background = "";
}

clearBtn.addEventListener("click", (e) => { e.stopPropagation(); clearFile(); });

function formatSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1024 / 1024).toFixed(1) + " MB";
}

// ── Recording ─────────────────────────────────────────────────────────────────
recordBtn.addEventListener("click", async (e) => {
  e.stopPropagation();
  if (isRecording) stopRecording();
  else             await startRecording();
});

async function startRecording() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaRecorder = new MediaRecorder(stream);
    recordChunks  = [];
    mediaRecorder.ondataavailable = (e) => { if (e.data.size) recordChunks.push(e.data); };
    mediaRecorder.onstop = () => {
      const blob = new Blob(recordChunks, { type: "audio/webm" });
      const file = new File([blob], `recording-${Date.now()}.webm`, { type: "audio/webm" });
      setFile(file);
      stream.getTracks().forEach(t => t.stop());
    };
    mediaRecorder.start(200);
    isRecording = true;
    recordBtn.classList.add("recording");
    recordBtn.innerHTML = '<span class="rec-dot"></span> Stop';
  } catch (err) {
    alert("Microphone access denied. Please allow microphone access and try again.");
  }
}

function stopRecording() {
  if (mediaRecorder && mediaRecorder.state !== "inactive") mediaRecorder.stop();
  isRecording = false;
  recordBtn.classList.remove("recording");
  recordBtn.innerHTML = '<span class="rec-dot"></span> Record';
}

// ── Analyse ───────────────────────────────────────────────────────────────────
analyzeBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  if (selectedFile) submitFile(selectedFile);
});

demoBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  runDemo();
});

async function submitFile(file) {
  showProgress("Uploading…", 10);
  const formData = new FormData();
  formData.append("audio", file);
  try {
    showProgress("Analysing vocal patterns…", 45);
    const res  = await fetch("/api/analyze", { method: "POST", body: formData });
    showProgress("Building your report…", 85);
    const data = await res.json();
    if (data.status === "error") throw new Error(data.message);
    showProgress("Done!", 100);
    storeAndRedirect(data);
  } catch (err) {
    hideProgress();
    alert("Analysis failed: " + err.message);
  }
}

async function runDemo() {
  showProgress("Loading demo analysis…", 30);
  try {
    const res  = await fetch("/api/sample");
    showProgress("Building your report…", 80);
    const data = await res.json();
    if (data.status === "error") throw new Error(data.message);
    showProgress("Done!", 100);
    storeAndRedirect(data);
  } catch (err) {
    hideProgress();
    alert("Demo failed: " + err.message);
  }
}

function storeAndRedirect(data) {
  sessionStorage.setItem("vhResults", JSON.stringify(data));
  window.location.href = "/results";
}

// ── Progress helpers ──────────────────────────────────────────────────────────
function showProgress(msg, pct) {
  progressWrap.classList.remove("hidden");
  progressFill.style.width = pct + "%";
  progressMsg.textContent  = msg;
  analyzeBtn.disabled = true;
  demoBtn.disabled    = true;
}

function hideProgress() {
  progressWrap.classList.add("hidden");
  analyzeBtn.disabled = !selectedFile;
  demoBtn.disabled    = false;
}
