# VoiceHealth — Speech-Based Health Detection System

A Flask web application that analyses short voice recordings to detect indicators of **stress**, **depression risk**, and **respiratory pattern anomalies** using machine-learning models trained on acoustic features.

---

## Project Structure

```
speech_health/
├── app.py                      # Flask application (main entry point)
├── requirements.txt
├── README.md
│
├── ml/
│   ├── __init__.py
│   ├── feature_extractor.py    # Acoustic feature extraction (librosa)
│   ├── model_trainer.py        # Train & save models
│   └── predictor.py            # Load models & run inference
│   └── models/                 # Saved .joblib model files (auto-created)
│
├── templates/
│   ├── index.html              # Upload / recording page
│   └── results.html            # Analysis results page
│
├── static/
│   ├── css/
│   │   ├── style.css           # Global styles
│   │   └── results.css         # Results page styles
│   └── js/
│       ├── main.js             # Upload / recording logic
│       ├── results.js          # Results rendering & charts
│       └── canvas-bg.js        # Animated waveform background
│
├── data/
│   └── samples/                # Optional: place sample.wav here
│
└── uploads/                    # Temporary upload directory (auto-created)
```

---

## Quick Start

### 1. Install dependencies

```bash
pip install -r requirements.txt
```

### 2. Train the models

```bash
python ml/model_trainer.py
```

This generates three trained RandomForest classifiers:
- `ml/models/stress_model.joblib`
- `ml/models/depression_model.joblib`
- `ml/models/respiratory_model.joblib`

> **Note:** The trainer uses **synthetic data** by default, so models work immediately for demo purposes. To use real labelled data, modify `model_trainer.py` to load your dataset.

### 3. Run the application

```bash
python app.py
```

Open [http://localhost:5000](http://localhost:5000) in your browser.

---

## Features

| Feature | Details |
|---|---|
| **File Upload** | WAV, MP3, OGG, WEBM, M4A, FLAC (up to 50 MB) |
| **Browser Recording** | Record directly from your microphone |
| **Demo Mode** | Try with synthetic example data |
| **Stress Detection** | Normal / Mild Stress / High Stress |
| **Mood Indicators** | Normal / Depression Risk |
| **Respiratory Patterns** | Normal / Asthma-like / COPD-like |
| **Voice Metrics** | Pitch, Jitter, Shimmer, HNR, ZCR, Spectral Centroid, etc. |
| **Radar Chart** | 6-axis voice profile visualisation |
| **Recommendations** | Personalised health tips |

---

## Acoustic Features Extracted

- **MFCCs** (13 coefficients + deltas + statistics)
- **Pitch (F0)** — mean, std, range, jitter
- **Energy (RMS)** — mean, std, shimmer
- **Zero-Crossing Rate**
- **Spectral** — centroid, bandwidth, rolloff, flatness
- **HNR** (Harmonic-to-Noise Ratio approximation)
- **Mel spectrogram** statistics
- **Chroma** features
- **Voiced ratio** & speech rate estimate
- **Tempo**

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Liveness probe + model status |
| `POST` | `/api/analyze` | Upload audio file for analysis |
| `GET` | `/api/sample` | Run analysis on built-in sample / demo |

---

## Disclaimer

VoiceHealth is a research-grade demonstration tool. The models are trained on synthetic data and **should not be used for clinical diagnosis**. Consult a qualified healthcare professional for any health concerns.
