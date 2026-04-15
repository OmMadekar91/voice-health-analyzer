"""
Feature Extractor — Speech-Based Health Detection System
Extracts acoustic features from audio files using librosa.
"""

import numpy as np
import librosa
import warnings
warnings.filterwarnings("ignore")


class FeatureExtractor:
    """Extracts a rich set of acoustic features from an audio file."""

    SR = 22050          # target sample rate
    DURATION = 30       # seconds to analyse (truncate/pad)
    N_MFCC = 13
    N_MELS = 128
    HOP_LENGTH = 512
    N_FFT = 2048

    # ── Public interface ──────────────────────────────────────────────────────

    def extract(self, audio_path: str) -> dict:
        """
        Load audio and return a dict with:
          - 'features': flat numpy array suitable for sklearn models
          - 'voice_metrics': human-readable metrics for the UI
          - 'radar_data': six normalised radar axes (0-100)
        """
        y, sr = self._load(audio_path)
        raw   = self._extract_raw(y, sr)
        return {
            "features":     self._build_feature_vector(raw),
            "voice_metrics": self._build_voice_metrics(raw),
            "radar_data":    self._build_radar_data(raw),
        }

    # ── Private helpers ───────────────────────────────────────────────────────

    def _load(self, path: str):
        y, sr = librosa.load(path, sr=self.SR, mono=True,
                             duration=self.DURATION)
        # Pad if shorter than DURATION
        target = self.SR * self.DURATION
        if len(y) < target:
            y = np.pad(y, (0, target - len(y)))
        return y, sr

    def _extract_raw(self, y: np.ndarray, sr: int) -> dict:
        raw = {}

        # MFCCs
        mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=self.N_MFCC,
                                     n_fft=self.N_FFT, hop_length=self.HOP_LENGTH)
        raw["mfcc_mean"] = np.mean(mfcc, axis=1)
        raw["mfcc_std"]  = np.std(mfcc,  axis=1)
        raw["mfcc_delta_mean"] = np.mean(librosa.feature.delta(mfcc), axis=1)

        # Pitch (F0) via YIN
        f0 = librosa.yin(y, fmin=50, fmax=500, sr=sr, hop_length=self.HOP_LENGTH)
        voiced = f0[f0 > 0]
        raw["pitch_mean"] = float(np.mean(voiced)) if len(voiced) else 0.0
        raw["pitch_std"]  = float(np.std(voiced))  if len(voiced) else 0.0
        raw["pitch_range"] = float(np.ptp(voiced)) if len(voiced) else 0.0

        # Energy / RMS
        rms = librosa.feature.rms(y=y, hop_length=self.HOP_LENGTH)[0]
        raw["rms_mean"] = float(np.mean(rms))
        raw["rms_std"]  = float(np.std(rms))

        # Jitter (frame-to-frame F0 deviation)
        if len(voiced) > 1:
            raw["jitter"] = float(np.mean(np.abs(np.diff(voiced))) / (np.mean(voiced) + 1e-9))
        else:
            raw["jitter"] = 0.0

        # Shimmer (frame-to-frame RMS amplitude deviation)
        raw["shimmer"] = float(np.mean(np.abs(np.diff(rms))) / (np.mean(rms) + 1e-9))

        # Zero-Crossing Rate
        zcr = librosa.feature.zero_crossing_rate(y, hop_length=self.HOP_LENGTH)[0]
        raw["zcr_mean"] = float(np.mean(zcr))
        raw["zcr_std"]  = float(np.std(zcr))

        # Spectral features
        sc  = librosa.feature.spectral_centroid(y=y, sr=sr, hop_length=self.HOP_LENGTH)[0]
        sb  = librosa.feature.spectral_bandwidth(y=y, sr=sr, hop_length=self.HOP_LENGTH)[0]
        sr_ = librosa.feature.spectral_rolloff(y=y, sr=sr, hop_length=self.HOP_LENGTH)[0]
        sf  = librosa.feature.spectral_flatness(y=y, hop_length=self.HOP_LENGTH)[0]

        raw["spectral_centroid_mean"] = float(np.mean(sc))
        raw["spectral_centroid_std"]  = float(np.std(sc))
        raw["spectral_bandwidth_mean"]= float(np.mean(sb))
        raw["spectral_rolloff_mean"]  = float(np.mean(sr_))
        raw["spectral_flatness_mean"] = float(np.mean(sf))

        # HNR (approximated via spectral flatness)
        # HNR ≈ -10 * log10(flatness)  — higher flatness → lower HNR
        flatness_clipped = np.clip(np.mean(sf), 1e-10, 1.0)
        raw["hnr"] = float(-10 * np.log10(flatness_clipped))

        # Mel spectrogram statistics
        mel = librosa.feature.melspectrogram(y=y, sr=sr, n_mels=self.N_MELS,
                                              n_fft=self.N_FFT, hop_length=self.HOP_LENGTH)
        mel_db = librosa.power_to_db(mel, ref=np.max)
        raw["mel_mean"] = float(np.mean(mel_db))
        raw["mel_std"]  = float(np.std(mel_db))

        # Chroma
        chroma = librosa.feature.chroma_stft(y=y, sr=sr, hop_length=self.HOP_LENGTH)
        raw["chroma_mean"] = float(np.mean(chroma))
        raw["chroma_std"]  = float(np.std(chroma))

        # Speech rate (crude: voiced frames / total frames)
        voiced_frames = np.sum(f0 > 0)
        total_frames  = len(f0)
        raw["voiced_ratio"] = float(voiced_frames / (total_frames + 1e-9))
        # Approx syllables/sec (voiced bursts ÷ duration)
        raw["speech_rate"] = float(raw["voiced_ratio"] * 10)   # heuristic scale

        # Tempo
        tempo, _ = librosa.beat.beat_track(y=y, sr=sr, hop_length=self.HOP_LENGTH)
        raw["tempo"] = float(tempo) if np.isscalar(tempo) else float(tempo[0])

        return raw

    def _build_feature_vector(self, raw: dict) -> np.ndarray:
        parts = [
            raw["mfcc_mean"],
            raw["mfcc_std"],
            raw["mfcc_delta_mean"],
            [raw["pitch_mean"], raw["pitch_std"], raw["pitch_range"]],
            [raw["rms_mean"],   raw["rms_std"]],
            [raw["jitter"],     raw["shimmer"]],
            [raw["zcr_mean"],   raw["zcr_std"]],
            [raw["spectral_centroid_mean"], raw["spectral_centroid_std"],
             raw["spectral_bandwidth_mean"],raw["spectral_rolloff_mean"],
             raw["spectral_flatness_mean"]],
            [raw["hnr"]],
            [raw["mel_mean"], raw["mel_std"]],
            [raw["chroma_mean"], raw["chroma_std"]],
            [raw["voiced_ratio"], raw["speech_rate"], raw["tempo"]],
        ]
        return np.concatenate([np.atleast_1d(p) for p in parts])

    def _build_voice_metrics(self, raw: dict) -> dict:
        return {
            "Pitch (Hz)":          round(raw["pitch_mean"], 1),
            "Pitch Variability":   round(raw["pitch_std"],  1),
            "Jitter":              round(raw["jitter"],     4),
            "Energy (RMS)":        round(raw["rms_mean"],   4),
            "Zero-Crossing Rate":  round(raw["zcr_mean"],   4),
            "Spectral Centroid":   round(raw["spectral_centroid_mean"], 1),
            "Shimmer":             round(raw["shimmer"],    4),
            "HNR (dB)":            round(raw["hnr"],        1),
            "Speech Rate (syl/s)": round(raw["speech_rate"],1),
        }

    def _build_radar_data(self, raw: dict) -> dict:
        """Normalise key metrics to 0-100 for the radar chart."""
        def clip(v, lo, hi):
            return float(np.clip((v - lo) / (hi - lo) * 100, 0, 100))

        return {
            "Pitch":           clip(raw["pitch_mean"],           80,  350),
            "Pitch Stability": clip(100 - raw["pitch_std"],       0,  100),
            "Energy":          clip(raw["rms_mean"],              0,    0.2),
            "Voice Quality":   clip(raw["hnr"],                  -5,   30),
            "Speech Rhythm":   clip(raw["voiced_ratio"],          0,    1),
            "Breathiness":     clip(1 - raw["spectral_flatness_mean"], 0, 1),
        }
