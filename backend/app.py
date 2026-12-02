"""app.py - Flask API.

Run:  python app.py        (starts on http://127.0.0.1:5000)
Endpoints:
  GET  /health   -> {"status": "ok"}
  POST /analyze  -> forecast, category shares, unusual expenses, recommendations
"""
from flask import Flask, jsonify, request
from flask_cors import CORS

import analyzer


def create_app(models_dir=analyzer.MODELS_DIR):
    app = Flask(__name__)
    CORS(app)  # lets the frontend page (another origin) call this API

    models = analyzer.load_models(models_dir)  # loaded once, when the server starts

    @app.get("/health")
    def health():
        return jsonify({"status": "ok"})

    @app.post("/analyze")
    def analyze_expenses():
        data = request.get_json(silent=True)  # None if the body is not valid JSON
        try:
            return jsonify(analyzer.analyze(data, models))
        except ValueError as error:
            return jsonify({"error": str(error)}), 400

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000)
