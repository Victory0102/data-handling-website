from flask import Flask, request, jsonify
import pandas as pd
import io

app = Flask(__name__)

@app.route("/process-data", methods=["POST"])
def process_data():
    file = request.files["file"]
    name = file.filename.lower()

    if name.endswith(".csv"):
        df = pd.read_csv(file)
    elif name.endswith(".json"):
        df = pd.read_json(file)
    elif name.endswith(".parquet"):
        import io
        df = pd.read_parquet(io.BytesIO(file.read()))

    return jsonify({
        "columns": list(df.columns),
        "rows": len(df),
        "preview": df.head().to_dict(orient="records")
    })