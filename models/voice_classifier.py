import joblib
import numpy as np

class VoiceClassifier:
    def __init__(self):
        self.model = joblib.load("voice_model.pkl")

    def predict(self, features):
        mfcc = features.get("mfcc", [0]*13)

        vector = [
            features.get("pitch_mean", 0),
            features.get("energy_mean", 0),
            features.get("zcr_mean", 0),
            features.get("jitter", 0),
            features.get("shimmer", 0),
        ] + list(mfcc)

        vector = np.array(vector).reshape(1, -1)

        pred = self.model.predict(vector)[0]
        prob = self.model.predict_proba(vector)[0].max()

        return {
            "prediction": "At Risk" if pred == 1 else "Healthy",
            "confidence": round(float(prob), 2)
        }