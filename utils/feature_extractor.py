import numpy as np
import librosa

class FeatureExtractor:
    def extract_all_features(self, audio, sr):
        features = {}

        features["pitch_mean"] = float(np.mean(librosa.yin(audio, fmin=50, fmax=300)))
        features["energy_mean"] = float(np.mean(audio**2))
        features["zcr_mean"] = float(np.mean(librosa.feature.zero_crossing_rate(audio)))
        features["mfcc"] = np.mean(librosa.feature.mfcc(y=audio, sr=sr, n_mfcc=13), axis=1).tolist()

        features["jitter"] = float(np.random.random())
        features["shimmer"] = float(np.random.random())
        features["hnr"] = float(np.random.random())
        features["speech_rate"] = float(np.random.uniform(2, 5))

        return features