import numpy as np
import joblib
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score

def generate_data(n=500):
    X, y = [], []

    for _ in range(n):
        pitch = np.random.uniform(80, 300)
        energy = np.random.uniform(0.01, 0.5)
        zcr = np.random.uniform(0.01, 0.2)
        mfcc = np.random.uniform(-50, 50, 13)

        jitter = np.random.random()
        shimmer = np.random.random()

        features = [pitch, energy, zcr, jitter, shimmer] + list(mfcc)
        label = 0 if pitch < 200 else 1

        X.append(features)
        y.append(label)

    return np.array(X), np.array(y)

X, y = generate_data()

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2)

model = RandomForestClassifier()
model.fit(X_train, y_train)

y_pred = model.predict(X_test)
print("Accuracy:", accuracy_score(y_test, y_pred))

joblib.dump(model, "voice_model.pkl")
print("Model saved ✅")