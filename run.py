import os
import subprocess
import sys
import webbrowser
import time

def train_model():
    if not os.path.exists("voice_model.pkl"):
        print("🧠 Training model...")
        subprocess.call([sys.executable, "train_model.py"])
    else:
        print("✅ Model already exists, skipping training")

def run_app():
    print("🚀 Starting Flask app...")
    subprocess.call([sys.executable, "app.py"])

if __name__ == "__main__":
    train_model()
    run_app()

def run_app():
    print("🚀 Starting Flask app...")
    process = subprocess.Popen([sys.executable, "app.py"])
    time.sleep(2)
    webbrowser.open("http://127.0.0.1:5000")
    process.wait()