"""
Flask Application — Speech-Based Health Detection System
Serves both the UI and the REST API endpoints.
"""

import os
import sys
import uuid
import json
import traceback
import numpy as np

from flask import (Flask, render_template, request,
                   jsonify, send_from_directory)
from werkzeug.utils import secure_filename

# ── Path setup ───────────────────────────────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE_DIR)

# ── Flask app ─────────────────────────────────────────────────────────────────
app = Flask(__name__,
            template_folder=os.path.join(BASE_DIR, "templates"),
            static_folder=os.path.join(BASE_DIR, "static"))

app.config["MAX_CONTENT_LENGTH"] = 50 * 1024 * 1024   # 50 MB upload limit
app.config["SECRET_KEY"] = "speech-health-secret-2024"

UPLOAD_FOLDER = os.path.join(BASE_DIR, "uploads")
ALLOWED_EXTENSIONS = {"wav", "mp3", "ogg", "webm", "m4a", "flac"}
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# ── Lazy-load predictor ───────────────────────────────────────────────────────
_predictor = None


def get_predictor():
    global _predictor
    if _predictor is None:
        from ml.predictor import Predictor
        _predictor = Predictor()
    return _predictor


def allowed_file(filename: str) -> bool:
    return ("." in filename and
            filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS)


def cleanup_upload(path: str):
    """Remove a temporary upload file."""
    try:
        if path and os.path.exists(path):
            os.remove(path)
    except Exception:
        pass


# ── Page routes ───────────────────────────────────────────────────────────────

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/results")
def results():
    return render_template("results.html")


# ── API routes ────────────────────────────────────────────────────────────────

@app.route("/api/health", methods=["GET"])
def health_check():
    """Simple liveness probe."""
    models_dir = os.path.join(BASE_DIR, "ml", "models")
    models_ready = os.path.exists(os.path.join(models_dir, "stress_model.joblib"))
    return jsonify({
        "status":       "ok",
        "models_ready": models_ready,
        "message":      "Speech Health Detection API is running.",
    })


@app.route("/api/analyze", methods=["POST"])
def analyze():
    """
    Accept an audio file upload and return a full health assessment.
    Expects multipart/form-data with field 'audio'.
    """
    uploaded_path = None
    try:
        if "audio" not in request.files:
            return jsonify({"status": "error",
                            "message": "No audio file provided."}), 400

        file = request.files["audio"]
        if file.filename == "":
            return jsonify({"status": "error",
                            "message": "Empty filename."}), 400

        # Save with a unique name to avoid collisions
        ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else "wav"
        unique_name   = f"{uuid.uuid4().hex}.{ext}"
        uploaded_path = os.path.join(UPLOAD_FOLDER, unique_name)
        file.save(uploaded_path)

        predictor = get_predictor()
        result    = predictor.predict(uploaded_path)

        return jsonify(result)

    except FileNotFoundError as exc:
        return jsonify({
            "status":  "error",
            "message": str(exc),
        }), 503

    except Exception as exc:
        traceback.print_exc()
        return jsonify({
            "status":  "error",
            "message": f"Analysis failed: {str(exc)}",
        }), 500

    finally:
        cleanup_upload(uploaded_path)


@app.route("/api/sample", methods=["GET"])
def sample_analyze():
    """
    Analyse the built-in sample audio file (for demo/testing).
    Falls back to synthetic feature generation if no sample exists.
    """
    sample_path = os.path.join(BASE_DIR, "data", "samples", "sample.wav")

    if os.path.exists(sample_path):
        try:
            predictor = get_predictor()
            result    = predictor.predict(sample_path)
            return jsonify(result)
        except Exception as exc:
            traceback.print_exc()
            # Fall through to synthetic demo

    # ── Generate synthetic demo result ────────────────────────────────────────
    demo = _build_demo_result()
    return jsonify(demo)


def _build_demo_result() -> dict:
    """Return a plausible synthetic result for the demo button."""
    return {
        "status": "success",
        "stress": {
            "predicted_class": 1,
            "predicted_label": "Mild Stress",
            "probabilities":   {"Normal": 28.4, "Mild Stress": 55.2, "High Stress": 16.4},
            "confidence":      55.2,
            "risk_level":      "medium",
            "abnormal_prob":   71.6,
        },
        "depression": {
            "predicted_class": 0,
            "predicted_label": "Normal",
            "probabilities":   {"Normal": 74.1, "Depression Risk": 25.9},
            "confidence":      74.1,
            "risk_level":      "low",
            "abnormal_prob":   25.9,
        },
        "respiratory": {
            "predicted_class": 0,
            "predicted_label": "Normal",
            "probabilities":   {"Normal": 82.3, "Asthma-like Pattern": 11.2, "COPD-like Pattern": 6.5},
            "confidence":      82.3,
            "risk_level":      "low",
            "abnormal_prob":   17.7,
        },
        "overall_score": 72,
        "voice_metrics": {
            "Pitch (Hz)":           185.3,
            "Pitch Variability":    28.7,
            "Jitter":               0.0142,
            "Energy (RMS)":         0.0612,
            "Zero-Crossing Rate":   0.0823,
            "Spectral Centroid":    1924.5,
            "Shimmer":              0.0681,
            "HNR (dB)":             15.8,
            "Speech Rate (syl/s)":  4.9,
        },
        "radar_data": {
            "Pitch":           62.0,
            "Pitch Stability": 70.0,
            "Energy":          55.0,
            "Voice Quality":   68.0,
            "Speech Rhythm":   60.0,
            "Breathiness":     78.0,
        },
        "recommendations": [
            "Moderate stress indicators detected. Consider taking short breaks during work.",
            "Try progressive muscle relaxation or a 10-minute walk.",
            "Your mood indicators appear stable. Continue engaging in activities you enjoy.",
            "Respiratory patterns are healthy. Maintain good air quality at home.",
        ],
    }


# ── Static file serving (JS/CSS handled by Flask automatically) ───────────────

@app.route("/uploads/<filename>")
def uploaded_file(filename):
    return send_from_directory(UPLOAD_FOLDER, secure_filename(filename))


# ── Run ───────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    print("\n" + "="*55)
    print("  🎙️  Speech-Based Health Detection System")
    print("  🌐  http://localhost:5000")
    print("="*55 + "\n")

    # Pre-load predictor on startup
    try:
        get_predictor()
        print("  ✅ ML models loaded successfully.\n")
    except FileNotFoundError:
        print("  ⚠️  Models not found — run `python ml/model_trainer.py` first.\n")

    app.run(host="0.0.0.0", port=5000, debug=False)
