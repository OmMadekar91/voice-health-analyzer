class HealthAnalyzer:
    def generate_report(self, features, prediction):
        return {
            "prediction": prediction["prediction"],
            "confidence": prediction["confidence"],
            "advice": "Take vocal rest" if prediction["prediction"] == "At Risk" else "All good"
        }