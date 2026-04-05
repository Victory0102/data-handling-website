from flask import Flask, request, jsonify, send_from_directory
import pandas as pd
import pyarrow.parquet as pq
import os
import json
import numpy as np
import math

app = Flask(__name__)

UPLOAD_FOLDER = 'uploads'
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER


class SafeEncoder(json.JSONEncoder):
    """Intercepts every value at serialization — nothing escapes."""
    def iterencode(self, obj, _one_shot=False):
        # Preprocess the whole object before encoding
        return super().iterencode(self._clean(obj), _one_shot)

    def _clean(self, obj):
        if isinstance(obj, dict):
            return {k: self._clean(v) for k, v in obj.items()}
        elif isinstance(obj, list):
            return [self._clean(v) for v in obj]
        elif isinstance(obj, float):
            if math.isnan(obj) or math.isinf(obj):
                return None
            return obj
        elif isinstance(obj, (np.floating,)):
            val = float(obj)
            return None if (math.isnan(val) or math.isinf(val)) else val
        elif isinstance(obj, (np.integer,)):
            return int(obj)
        elif isinstance(obj, np.ndarray):
            return self._clean(obj.tolist())
        elif isinstance(obj, (np.bool_,)):
            return bool(obj)
        return obj


@app.route('/upload', methods=['POST'])
def upload_file():
    if 'file' not in request.files:
        return jsonify({'error': 'No file part'}), 400

    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400

    filename = file.filename
    filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
    file.save(filepath)
    file_ext = filename.split('.')[-1].lower()

    try:
        if file_ext == 'csv':
            df = pd.read_csv(filepath)
        elif file_ext == 'json':
            df = pd.read_json(filepath)
        elif file_ext == 'parquet':
            df = pd.read_parquet(filepath)
        else:
            return jsonify({'error': 'Unsupported file format'}), 400

        # Averages
        numeric_cols = df.select_dtypes(include=[np.number]).columns
        averages = {}
        for col in numeric_cols:
            vals = pd.to_numeric(df[col], errors='coerce').dropna()
            averages[col] = round(float(vals.mean()), 2) if len(vals) > 0 else None

        # Head — use pandas to_json to handle its own types, then reload as plain python
        head_records = json.loads(df.head().to_json(orient='records'))

        info = {
            'filename': filename,
            'shape': list(df.shape),
            'columns': list(df.columns),
            'dtypes': df.dtypes.astype(str).to_dict(),
            'head': head_records,
            'averages': averages,
        }

        # SafeEncoder cleans every value at the moment of serialization
        return app.response_class(
            response=json.dumps(info, cls=SafeEncoder),
            status=200,
            mimetype='application/json'
        )

    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/')
def index():
    with open('index.html', 'r') as f:
        return f.read()


@app.route('/uploadfilepage')
def upload_page():
    with open('uploadfilepage.html', 'r') as f:
        return f.read()


@app.route('/favicon.ico')
def favicon():
    return '', 204


@app.route('/assets/<path:filename>')
def serve_assets(filename):
    return send_from_directory('assets', filename)


@app.route('/images/<path:filename>')
def serve_images(filename):
    return send_from_directory('images', filename)


if __name__ == '__main__':
    app.run(debug=False, host='127.0.0.1', port=5000, use_reloader=False)