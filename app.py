from flask import Flask, request, jsonify, render_template
import os
import logging
import traceback

from utils.audio_processor import AudioProcessor
from utils.feature_extractor import FeatureExtractor
from utils.health_analyzer import HealthAnalyzer
from models.voice_classifier import VoiceClassifier

logging.basicConfig(level=logging.DEBUG)
logger = logging.getLogger(__name__)

app = Flask(__name__)

app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024
app.config["UPLOAD_FOLDER"] = "uploads"
os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

audio_processor = AudioProcessor()
feature_extractor = FeatureExtractor()
health_analyzer = HealthAnalyzer()
classifier = VoiceClassifier()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/analyze', methods=['POST'])
def analyze_voice():
    filepath = None
    try:
        if 'audio' not in request.files:
            return jsonify({'error': 'No audio file provided'}), 400

        audio_file = request.files['audio']
        filename = audio_file.filename or "recording.webm"

        # Ensure a safe extension — browser recordings are usually webm
        if not filename.lower().endswith(('.wav', '.mp3', '.ogg', '.webm', '.flac', '.m4a')):
            filename += '.webm'

        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        audio_file.save(filepath)
        logger.info(f"Saved audio file: {filepath} ({os.path.getsize(filepath)} bytes)")

        # Load & pre-process audio (librosa handles webm if ffmpeg is installed)
        audio, sr = audio_processor.load_and_preprocess(filepath)
        logger.info(f"Audio loaded: {len(audio)} samples, sr={sr}")

        features = feature_extractor.extract_all_features(audio, sr)
        logger.info(f"Features extracted: {list(features.keys())}")

        prediction = classifier.predict(features)
        logger.info(f"Prediction: {prediction}")

        report = health_analyzer.generate_report(features, prediction)
        logger.info(f"Report: {report}")

        return jsonify({
            "status": "success",
            "report": report,
            "features": features
        })

    except Exception as e:
        logger.error(f"Analysis failed: {e}")
        logger.error(traceback.format_exc())
        return jsonify({"error": str(e)}), 500

    finally:
        # Clean up uploaded file
        if filepath and os.path.exists(filepath):
            try:
                os.remove(filepath)
            except Exception:
                pass

if __name__ == '__main__':
    port = int(os.environ.get("PORT", 5000))
    app.run(host='0.0.0.0', port=port)