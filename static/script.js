/* ============================================
   VoiceVital — Frontend Logic
   ============================================ */

// ─── State ───
let recorder = null;
let chunks = [];
let isRecording = false;
let timerInterval = null;
let seconds = 0;
let audioContext = null;
let analyserNode = null;
let animationId = null;
let currentChart = null;
let currentMfccChart = null;
let currentChartType = 'bar';
let lastFeatures = null;

// ─── Tab Switching ───
function switchTab(tab) {
    document.getElementById('tab-record').classList.toggle('active', tab === 'record');
    document.getElementById('tab-upload').classList.toggle('active', tab === 'upload');
    document.getElementById('panel-record').classList.toggle('active', tab === 'record');
    document.getElementById('panel-upload').classList.toggle('active', tab === 'upload');
}

// ─── Recording ───
async function toggleRecording() {
    if (isRecording) {
        stopRecording();
    } else {
        await startRecording();
    }
}

async function startRecording() {
    try {
        chunks = [];
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        recorder = new MediaRecorder(stream);
        
        recorder.ondataavailable = e => chunks.push(e.data);
        recorder.start();
        
        isRecording = true;
        seconds = 0;
        
        // UI Updates
        const micContainer = document.getElementById('mic-container');
        micContainer.classList.add('recording');
        document.getElementById('mic-icon').classList.add('hidden');
        document.getElementById('stop-icon').classList.remove('hidden');
        document.getElementById('record-status').textContent = 'Recording... Tap to stop';
        document.getElementById('record-timer').classList.remove('hidden');
        document.getElementById('live-waveform').classList.remove('hidden');
        
        // Start timer
        timerInterval = setInterval(() => {
            seconds++;
            const m = String(Math.floor(seconds / 60)).padStart(2, '0');
            const s = String(seconds % 60).padStart(2, '0');
            document.getElementById('record-timer').textContent = `${m}:${s}`;
        }, 1000);
        
        // Start waveform
        startLiveWaveform(stream);
        
    } catch (err) {
        console.error('Microphone access denied:', err);
        document.getElementById('record-status').textContent = '⚠️ Microphone access denied';
    }
}

function stopRecording() {
    if (!recorder) return;
    
    recorder.stop();
    isRecording = false;
    
    // Stop timer
    clearInterval(timerInterval);
    
    // Stop waveform
    cancelAnimationFrame(animationId);
    if (audioContext) {
        audioContext.close();
        audioContext = null;
    }
    
    // UI Reset
    const micContainer = document.getElementById('mic-container');
    micContainer.classList.remove('recording');
    document.getElementById('mic-icon').classList.remove('hidden');
    document.getElementById('stop-icon').classList.add('hidden');
    document.getElementById('record-status').textContent = 'Processing...';
    document.getElementById('live-waveform').classList.add('hidden');
    
    // Stop all tracks
    recorder.stream.getTracks().forEach(t => t.stop());
    
    recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const formData = new FormData();
        formData.append('audio', blob, 'recording.webm');
        sendData(formData);
    };
}

// ─── Upload ───
function setupUpload() {
    const uploadArea = document.getElementById('upload-area');
    const fileInput = document.getElementById('audioFile');
    
    uploadArea.addEventListener('click', () => fileInput.click());
    
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });
    
    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('dragover');
    });
    
    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        if (e.dataTransfer.files.length) {
            fileInput.files = e.dataTransfer.files;
            handleFileSelect();
        }
    });
    
    fileInput.addEventListener('change', handleFileSelect);
}

function handleFileSelect() {
    const file = document.getElementById('audioFile').files[0];
    if (!file) return;
    
    const fileName = document.getElementById('file-name');
    fileName.textContent = `📎 ${file.name}`;
    fileName.classList.remove('hidden');
    document.getElementById('upload-analyze-btn').classList.remove('hidden');
}

function uploadAudio() {
    const file = document.getElementById('audioFile').files[0];
    if (!file) return;
    
    const formData = new FormData();
    formData.append('audio', file);
    sendData(formData);
}

// ─── API Call ───
async function sendData(formData) {
    showStatus('Analyzing your voice...');
    
    try {
        const res = await fetch('/api/analyze', {
            method: 'POST',
            body: formData
        });
        
        // Try to parse JSON, handle non-JSON responses gracefully
        let data;
        try {
            data = await res.json();
        } catch (parseErr) {
            showStatus(`Server error: could not parse response (HTTP ${res.status})`);
            return;
        }
        
        if (!res.ok || data.error) {
            showStatus(`Error: ${data.error || 'Unknown server error'}`);
            return;
        }
        
        // Validate response structure before displaying
        if (!data.report || !data.features) {
            showStatus('Error: Invalid response from server — missing report or features');
            return;
        }
        
        hideStatus();
        displayResults(data);
        
    } catch (err) {
        showStatus(`Connection error: ${err.message}`);
    }
}

// ─── Status ───
function showStatus(msg) {
    const status = document.getElementById('analysis-status');
    document.getElementById('status-text').textContent = msg;
    status.classList.remove('hidden');
}

function hideStatus() {
    document.getElementById('analysis-status').classList.add('hidden');
    document.getElementById('record-status').textContent = 'Tap to start recording';
    document.getElementById('record-timer').classList.add('hidden');
}

// ─── Display Results ───
function displayResults(data) {
    const results = document.getElementById('results-section');
    results.classList.remove('hidden');
    results.scrollIntoView({ behavior: 'smooth', block: 'start' });
    
    const report = data.report;
    const features = data.features;
    lastFeatures = features;
    
    // Prediction badge
    const badge = document.getElementById('prediction-badge');
    const isHealthy = report.prediction === 'Healthy';
    badge.textContent = report.prediction;
    badge.className = `card-badge ${isHealthy ? 'healthy' : 'at-risk'}`;
    
    // Prediction card styling
    const card = document.getElementById('prediction-card');
    card.style.borderColor = isHealthy ? 'rgba(52, 211, 153, 0.2)' : 'rgba(248, 113, 113, 0.2)';
    
    // Confidence ring
    const confidence = report.confidence;
    const circumference = 2 * Math.PI * 52; // r=52
    const offset = circumference * (1 - confidence);
    
    // Add gradient definition for the ring
    const svg = document.querySelector('.confidence-ring svg');
    let defs = svg.querySelector('defs');
    if (!defs) {
        defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        const grad = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
        grad.id = 'ringGradient';
        grad.innerHTML = `
            <stop offset="0%" stop-color="${isHealthy ? '#34d399' : '#f87171'}"/>
            <stop offset="100%" stop-color="${isHealthy ? '#06b6d4' : '#fbbf24'}"/>
        `;
        defs.appendChild(grad);
        svg.prepend(defs);
    } else {
        const grad = defs.querySelector('linearGradient');
        grad.innerHTML = `
            <stop offset="0%" stop-color="${isHealthy ? '#34d399' : '#f87171'}"/>
            <stop offset="100%" stop-color="${isHealthy ? '#06b6d4' : '#fbbf24'}"/>
        `;
    }
    
    setTimeout(() => {
        document.getElementById('ring-fill').style.strokeDashoffset = offset;
    }, 100);
    
    document.getElementById('confidence-value').textContent = `${Math.round(confidence * 100)}%`;
    
    // Advice
    document.getElementById('advice-text').textContent = report.advice;
    
    // Metrics
    const metricsGrid = document.getElementById('metrics-grid');
    const metrics = [
        { label: 'Pitch Mean', value: features.pitch_mean?.toFixed(2) || '—', color: 'purple', unit: 'Hz' },
        { label: 'Energy Mean', value: features.energy_mean?.toFixed(4) || '—', color: 'cyan', unit: '' },
        { label: 'Zero Cross Rate', value: features.zcr_mean?.toFixed(4) || '—', color: 'pink', unit: '' },
        { label: 'Jitter', value: features.jitter?.toFixed(4) || '—', color: 'amber', unit: '' },
        { label: 'Shimmer', value: features.shimmer?.toFixed(4) || '—', color: 'green', unit: '' },
        { label: 'HNR', value: features.hnr?.toFixed(2) || '—', color: 'red', unit: 'dB' },
        { label: 'Speech Rate', value: features.speech_rate?.toFixed(2) || '—', color: 'purple', unit: 'syl/s' },
    ];
    
    metricsGrid.innerHTML = metrics.map(m => `
        <div class="metric-item">
            <div class="metric-label">${m.label}</div>
            <div class="metric-value ${m.color}">${m.value} <span style="font-size:0.7rem;opacity:0.7">${m.unit}</span></div>
        </div>
    `).join('');
    
    // Charts
    drawFeatureChart(features, currentChartType);
    drawMfccChart(features);
}

// ─── Charts ───
function drawFeatureChart(features, type) {
    const ctx = document.getElementById('featureChart').getContext('2d');
    
    if (currentChart) currentChart.destroy();
    
    const labels = ['Pitch', 'Energy', 'ZCR', 'Jitter', 'Shimmer', 'HNR', 'Speech Rate'];
    const values = [
        features.pitch_mean,
        features.energy_mean,
        features.zcr_mean,
        features.jitter,
        features.shimmer,
        features.hnr,
        features.speech_rate
    ];
    
    // Normalize for radar
    const maxVals = type === 'radar' ? values.map(v => Math.max(v, 1)) : values;
    const normalizedValues = type === 'radar' 
        ? values.map((v, i) => v / Math.max(...values) * 100)
        : values;
    
    const colors = [
        'rgba(167, 139, 250, 0.8)',
        'rgba(6, 182, 212, 0.8)',
        'rgba(244, 114, 182, 0.8)',
        'rgba(251, 191, 36, 0.8)',
        'rgba(52, 211, 153, 0.8)',
        'rgba(248, 113, 113, 0.8)',
        'rgba(167, 139, 250, 0.8)'
    ];
    
    const bgColors = colors.map(c => c.replace('0.8', '0.15'));
    
    const config = {
        type: type,
        data: {
            labels: labels,
            datasets: [{
                label: 'Voice Features',
                data: type === 'radar' ? normalizedValues : values,
                backgroundColor: type === 'radar' ? 'rgba(167, 139, 250, 0.15)' : bgColors,
                borderColor: type === 'radar' ? 'rgba(167, 139, 250, 0.8)' : colors,
                borderWidth: 2,
                pointBackgroundColor: colors,
                pointBorderColor: '#fff',
                pointBorderWidth: 1,
                borderRadius: type === 'bar' ? 8 : 0,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(17, 24, 39, 0.9)',
                    titleColor: '#f1f5f9',
                    bodyColor: '#94a3b8',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1,
                    cornerRadius: 8,
                    padding: 12,
                    callbacks: {
                        label: (ctx) => {
                            return `Value: ${values[ctx.dataIndex]?.toFixed(4)}`;
                        }
                    }
                }
            },
            scales: type === 'bar' ? {
                x: {
                    grid: { color: 'rgba(255,255,255,0.03)' },
                    ticks: { color: '#64748b', font: { family: 'Inter' } }
                },
                y: {
                    grid: { color: 'rgba(255,255,255,0.03)' },
                    ticks: { color: '#64748b', font: { family: 'Inter' } }
                }
            } : {
                r: {
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    angleLines: { color: 'rgba(255,255,255,0.05)' },
                    pointLabels: { color: '#94a3b8', font: { family: 'Inter', size: 11 } },
                    ticks: { display: false }
                }
            }
        }
    };
    
    currentChart = new Chart(ctx, config);
}

function drawMfccChart(features) {
    const ctx = document.getElementById('mfccChart').getContext('2d');
    
    if (currentMfccChart) currentMfccChart.destroy();
    
    const mfcc = features.mfcc || [];
    const labels = mfcc.map((_, i) => `C${i + 1}`);
    
    currentMfccChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'MFCC',
                data: mfcc,
                backgroundColor: mfcc.map((_, i) => {
                    const hue = 260 + (i / mfcc.length) * 120;
                    return `hsla(${hue}, 70%, 65%, 0.25)`;
                }),
                borderColor: mfcc.map((_, i) => {
                    const hue = 260 + (i / mfcc.length) * 120;
                    return `hsla(${hue}, 70%, 65%, 0.8)`;
                }),
                borderWidth: 2,
                borderRadius: 6,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(17, 24, 39, 0.9)',
                    titleColor: '#f1f5f9',
                    bodyColor: '#94a3b8',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderWidth: 1,
                    cornerRadius: 8,
                    padding: 12,
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255,255,255,0.03)' },
                    ticks: { color: '#64748b', font: { family: 'Inter', size: 10 } }
                },
                y: {
                    grid: { color: 'rgba(255,255,255,0.03)' },
                    ticks: { color: '#64748b', font: { family: 'Inter' } }
                }
            }
        }
    });
}

function switchChartType(type) {
    currentChartType = type;
    document.getElementById('btn-bar').classList.toggle('active', type === 'bar');
    document.getElementById('btn-radar').classList.toggle('active', type === 'radar');
    
    if (lastFeatures) {
        drawFeatureChart(lastFeatures, type);
    }
}

// ─── Live Waveform ───
function startLiveWaveform(stream) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const source = audioContext.createMediaStreamSource(stream);
    analyserNode = audioContext.createAnalyser();
    analyserNode.fftSize = 256;
    source.connect(analyserNode);
    
    const canvas = document.getElementById('liveWaveformCanvas');
    const ctx = canvas.getContext('2d');
    const bufferLength = analyserNode.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    
    function draw() {
        animationId = requestAnimationFrame(draw);
        analyserNode.getByteTimeDomainData(dataArray);
        
        const w = canvas.width;
        const h = canvas.height;
        
        ctx.clearRect(0, 0, w, h);
        
        // Create gradient
        const gradient = ctx.createLinearGradient(0, 0, w, 0);
        gradient.addColorStop(0, '#a78bfa');
        gradient.addColorStop(0.5, '#06b6d4');
        gradient.addColorStop(1, '#f472b6');
        
        ctx.lineWidth = 2;
        ctx.strokeStyle = gradient;
        ctx.beginPath();
        
        const sliceWidth = w / bufferLength;
        let x = 0;
        
        for (let i = 0; i < bufferLength; i++) {
            const v = dataArray[i] / 128.0;
            const y = (v * h) / 2;
            
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
            
            x += sliceWidth;
        }
        
        ctx.lineTo(w, h / 2);
        ctx.stroke();
    }
    
    draw();
}

// ─── Hero Waveform Animation ───
function drawHeroWaveform() {
    const canvas = document.getElementById('waveformCanvas');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    
    canvas.width = canvas.offsetWidth * dpr;
    canvas.height = canvas.offsetHeight * dpr;
    ctx.scale(dpr, dpr);
    
    const w = canvas.offsetWidth;
    const h = canvas.offsetHeight;
    
    let t = 0;
    
    function animate() {
        requestAnimationFrame(animate);
        t += 0.02;
        
        ctx.clearRect(0, 0, w, h);
        
        // Draw multiple waves
        const waves = [
            { amp: 30, freq: 0.03, speed: 1, color: 'rgba(167, 139, 250, 0.5)', width: 2.5 },
            { amp: 20, freq: 0.04, speed: 1.3, color: 'rgba(6, 182, 212, 0.4)', width: 2 },
            { amp: 15, freq: 0.05, speed: 0.8, color: 'rgba(244, 114, 182, 0.3)', width: 1.5 },
        ];
        
        waves.forEach(wave => {
            ctx.beginPath();
            ctx.strokeStyle = wave.color;
            ctx.lineWidth = wave.width;
            
            for (let x = 0; x < w; x++) {
                const y = h / 2 + 
                    Math.sin(x * wave.freq + t * wave.speed) * wave.amp * 
                    Math.sin(x * 0.005 + t * 0.5) + 
                    Math.sin(x * wave.freq * 2 + t * wave.speed * 1.5) * wave.amp * 0.3;
                
                if (x === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            
            ctx.stroke();
        });
        
        // Draw center glow
        const grd = ctx.createRadialGradient(w/2, h/2, 0, w/2, h/2, w/3);
        grd.addColorStop(0, 'rgba(167, 139, 250, 0.06)');
        grd.addColorStop(1, 'rgba(167, 139, 250, 0)');
        ctx.fillStyle = grd;
        ctx.fillRect(0, 0, w, h);
    }
    
    animate();
}

// ─── Counter Animation ───
function animateCounters() {
    const counters = document.querySelectorAll('.stat-number[data-count]');
    
    counters.forEach(counter => {
        const target = parseInt(counter.dataset.count);
        const duration = 2000;
        const start = performance.now();
        
        function update(now) {
            const elapsed = now - start;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            
            counter.textContent = Math.round(target * eased);
            
            if (progress < 1) requestAnimationFrame(update);
        }
        
        requestAnimationFrame(update);
    });
}

// ─── Intersection Observer ───
function setupScrollAnimations() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.animationPlayState = 'running';
            }
        });
    }, { threshold: 0.1 });
    
    document.querySelectorAll('.info-card, .result-card').forEach(el => {
        observer.observe(el);
    });
}

// ─── Reset ───
function resetAnalyzer() {
    document.getElementById('results-section').classList.add('hidden');
    document.getElementById('analyzer').scrollIntoView({ behavior: 'smooth' });
    
    // Reset file input
    document.getElementById('audioFile').value = '';
    document.getElementById('file-name').classList.add('hidden');
    document.getElementById('upload-analyze-btn').classList.add('hidden');
    
    // Reset confidence ring
    document.getElementById('ring-fill').style.strokeDashoffset = 326.73;
    
    // Destroy charts
    if (currentChart) { currentChart.destroy(); currentChart = null; }
    if (currentMfccChart) { currentMfccChart.destroy(); currentMfccChart = null; }
    
    lastFeatures = null;
}

// ─── Init ───
document.addEventListener('DOMContentLoaded', () => {
    setupUpload();
    drawHeroWaveform();
    animateCounters();
    setupScrollAnimations();
    
    // Smooth navbar background on scroll
    window.addEventListener('scroll', () => {
        const nav = document.getElementById('navbar');
        if (window.scrollY > 50) {
            nav.style.background = 'rgba(10, 14, 26, 0.9)';
        } else {
            nav.style.background = 'rgba(10, 14, 26, 0.7)';
        }
    });
});