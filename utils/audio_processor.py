import os
import subprocess
import imageio_ffmpeg

import librosa
import soundfile as sf
import numpy as np
import logging

logger = logging.getLogger(__name__)

class AudioProcessor:
    def load_and_preprocess(self, filepath):
        """Load audio file, converting from webm/other formats to wav if needed."""
        ext = os.path.splitext(filepath)[1].lower()
        
        # For formats that librosa/soundfile can handle natively
        if ext in ('.wav', '.flac'):
            try:
                audio, sr = librosa.load(filepath, sr=None)
                # If audio is very short or parsing fails silently, we'll validate it below
            except Exception as librosa_err:
                logger.warning(f"Native load failed for {filepath} ({librosa_err}). Trying fallback converter...")
                ext = '.webm' # Force fallback branch to execute
                
        if ext not in ('.wav', '.flac'):
            wav_path = filepath + '.converted.wav'
            try:
                # Use imageio_ffmpeg directly with subprocess to decode WebM to WAV.
                # This bypasses pydub, which requires ffprobe (missing in imageio-ffmpeg).
                ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
                subprocess.run(
                    [ffmpeg_exe, '-y', '-i', filepath, wav_path], 
                    check=True, 
                    stdout=subprocess.DEVNULL, 
                    stderr=subprocess.DEVNULL
                )
                audio, sr = librosa.load(wav_path, sr=None)
            except Exception as e:
                logger.warning(f"pydub conversion failed ({e}), trying librosa directly...")
                # Fallback: try librosa directly (works if audioread/ffmpeg are available)
                try:
                    audio, sr = librosa.load(filepath, sr=None)
                except Exception as e2:
                    raise RuntimeError(
                        f"Cannot load audio file '{os.path.basename(filepath)}' (format: {ext}). "
                        f"Please install ffmpeg or upload a WAV file. Error: {e2}"
                    )
            finally:
                if os.path.exists(wav_path):
                    os.remove(wav_path)
        
        # Validate audio
        if len(audio) == 0:
            raise ValueError("Audio file is empty or could not be decoded")
        
        if len(audio) < 1000:
            raise ValueError("Audio is too short — please record at least 1 second")
        
        logger.info(f"Loaded audio: {len(audio)} samples, sr={sr}, duration={len(audio)/sr:.2f}s")
        return audio, sr