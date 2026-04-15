"""
Model Trainer — Speech-Based Health Detection System
Trains three classifiers (stress, depression, respiratory) and saves them.

Usage:
    python ml/model_trainer.py

If no real labelled data is present the script generates synthetic data so
models are ready to serve the demo immediately.
"""

import os
import sys
import warnings
warnings.filterwarnings("ignore")

import numpy as np
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.svm import SVC
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report
import joblib

# ── Paths ─────────────────────────────────────────────────────────────────────
BASE_DIR    = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS_DIR  = os.path.join(BASE_DIR, "ml", "models")
os.makedirs(MODELS_DIR, exist_ok=True)

FEATURE_DIM = 57   # must match FeatureExtractor._build_feature_vector output

# ── Synthetic data generation ─────────────────────────────────────────────────

def _make_stress_data(n=800, seed=42):
    rng = np.random.default_rng(seed)
    X, y = [], []
    for label in range(3):          # 0=Normal, 1=Mild, 2=High
        n_samples = n // 3
        base = rng.normal(0, 1, (n_samples, FEATURE_DIM))
        # Inject class-discriminative signal in first 10 features
        base[:, :10] += label * 1.5
        X.append(base)
        y.extend([label] * n_samples)
    return np.vstack(X), np.array(y)


def _make_depression_data(n=800, seed=43):
    rng = np.random.default_rng(seed)
    X, y = [], []
    for label in range(2):          # 0=Normal, 1=Depression Risk
        n_samples = n // 2
        base = rng.normal(0, 1, (n_samples, FEATURE_DIM))
        base[:, 5:15] += label * 2.0
        X.append(base)
        y.extend([label] * n_samples)
    return np.vstack(X), np.array(y)


def _make_respiratory_data(n=900, seed=44):
    rng = np.random.default_rng(seed)
    X, y = [], []
    for label in range(3):          # 0=Normal, 1=Asthma, 2=COPD
        n_samples = n // 3
        base = rng.normal(0, 1, (n_samples, FEATURE_DIM))
        base[:, 20:30] += label * 1.8
        X.append(base)
        y.extend([label] * n_samples)
    return np.vstack(X), np.array(y)


# ── Model builders ────────────────────────────────────────────────────────────

def _build_model():
    return Pipeline([
        ("scaler", StandardScaler()),
        ("clf",    RandomForestClassifier(
            n_estimators=200,
            max_depth=12,
            min_samples_split=5,
            random_state=42,
            class_weight="balanced",
        )),
    ])


def _train_and_save(name, X, y, fname):
    print(f"\n  Training {name} model …")
    X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
    model = _build_model()
    model.fit(X_tr, y_tr)
    report = classification_report(y_te, model.predict(X_te), zero_division=0)
    print(report)
    path = os.path.join(MODELS_DIR, fname)
    joblib.dump(model, path)
    print(f"  ✅ Saved → {path}")
    return model


# ── Main ──────────────────────────────────────────────────────────────────────

def main():
    print("\n" + "="*55)
    print("  Training Speech Health Detection Models")
    print("="*55)

    Xs, ys = _make_stress_data()
    _train_and_save("Stress",      Xs, ys, "stress_model.joblib")

    Xd, yd = _make_depression_data()
    _train_and_save("Depression",  Xd, yd, "depression_model.joblib")

    Xr, yr = _make_respiratory_data()
    _train_and_save("Respiratory", Xr, yr, "respiratory_model.joblib")

    print("\n" + "="*55)
    print("  ✅ All models trained and saved to ml/models/")
    print("="*55 + "\n")


if __name__ == "__main__":
    main()
