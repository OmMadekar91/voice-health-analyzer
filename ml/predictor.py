"""
Predictor — Speech-Based Health Detection System
Loads trained models and runs inference on an audio file.
"""

import os
import numpy as np
import joblib

from ml.feature_extractor import FeatureExtractor

BASE_DIR   = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS_DIR = os.path.join(BASE_DIR, "ml", "models")


class Predictor:
    """Loads all three models and provides a single predict() entry-point."""

    STRESS_LABELS      = ["Normal", "Mild Stress", "High Stress"]
    DEPRESSION_LABELS  = ["Normal", "Depression Risk"]
    RESPIRATORY_LABELS = ["Normal", "Asthma-like Pattern", "COPD-like Pattern"]

    RISK_THRESHOLDS = {"low": 40, "medium": 65}

    def __init__(self):
        self.extractor = FeatureExtractor()
        self._stress      = self._load("stress_model.joblib")
        self._depression  = self._load("depression_model.joblib")
        self._respiratory = self._load("respiratory_model.joblib")

    # ── Public ────────────────────────────────────────────────────────────────

    def predict(self, audio_path: str) -> dict:
        extracted = self.extractor.extract(audio_path)
        feat      = extracted["features"].reshape(1, -1)

        stress_res  = self._predict_single(feat, self._stress,      self.STRESS_LABELS)
        depress_res = self._predict_single(feat, self._depression,   self.DEPRESSION_LABELS)
        resp_res    = self._predict_single(feat, self._respiratory,  self.RESPIRATORY_LABELS)

        overall = self._overall_score(stress_res, depress_res, resp_res)
        recs    = self._recommendations(stress_res, depress_res, resp_res)

        return {
            "status":        "success",
            "stress":        stress_res,
            "depression":    depress_res,
            "respiratory":   resp_res,
            "overall_score": overall,
            "voice_metrics": extracted["voice_metrics"],
            "radar_data":    extracted["radar_data"],
            "recommendations": recs,
        }

    # ── Private ───────────────────────────────────────────────────────────────

    def _load(self, fname: str):
        path = os.path.join(MODELS_DIR, fname)
        if not os.path.exists(path):
            raise FileNotFoundError(
                f"Model not found: {path}. Run `python ml/model_trainer.py` first."
            )
        return joblib.load(path)

    def _predict_single(self, feat: np.ndarray, model, labels: list) -> dict:
        cls   = int(model.predict(feat)[0])
        proba = model.predict_proba(feat)[0]

        conf         = float(proba[cls] * 100)
        abnormal_p   = float((1 - proba[0]) * 100)
        risk_level   = self._risk(abnormal_p)

        return {
            "predicted_class": cls,
            "predicted_label": labels[cls],
            "probabilities":   {lbl: round(float(p * 100), 1)
                                 for lbl, p in zip(labels, proba)},
            "confidence":      round(conf, 1),
            "risk_level":      risk_level,
            "abnormal_prob":   round(abnormal_p, 1),
        }

    def _risk(self, abnormal_prob: float) -> str:
        if abnormal_prob < self.RISK_THRESHOLDS["low"]:
            return "low"
        if abnormal_prob < self.RISK_THRESHOLDS["medium"]:
            return "medium"
        return "high"

    def _overall_score(self, stress, depression, respiratory) -> int:
        penalty = (
            stress["abnormal_prob"]     * 0.4 +
            depression["abnormal_prob"] * 0.35 +
            respiratory["abnormal_prob"]* 0.25
        )
        return max(0, min(100, round(100 - penalty * 0.6)))

    def _recommendations(self, stress, depression, respiratory) -> list:
        recs = []

        # Stress advice
        if stress["risk_level"] == "high":
            recs += [
                "High stress markers detected. Prioritise rest and consider speaking with a professional.",
                "Try diaphragmatic breathing: inhale for 4 s, hold 4 s, exhale 6 s.",
            ]
        elif stress["risk_level"] == "medium":
            recs += [
                "Moderate stress indicators detected. Consider short breaks during work.",
                "Try progressive muscle relaxation or a 10-minute walk.",
            ]
        else:
            recs.append("Stress levels appear normal. Keep up your healthy routines.")

        # Depression advice
        if depression["risk_level"] in ("medium", "high"):
            recs += [
                "Low-mood vocal patterns detected. Social connection and daylight exposure can help.",
                "Consider journalling or speaking with a counsellor if you have been feeling down.",
            ]
        else:
            recs.append("Your mood indicators appear stable. Continue engaging in activities you enjoy.")

        # Respiratory advice
        if respiratory["risk_level"] in ("medium", "high"):
            recs += [
                "Irregular breathing patterns detected. Ensure good indoor air quality.",
                "If you experience shortness of breath regularly, consult a physician.",
            ]
        else:
            recs.append("Respiratory patterns are healthy. Maintain good air quality at home.")

        return recs
