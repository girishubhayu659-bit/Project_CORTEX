# verify_system.py
import numpy as np
import onnxruntime as ort
import os

def check_cortex_pipeline():
    print("=" * 50)
    print("       CORTEX PIPELINE DIAGNOSTIC SYSTEM       ")
    print("=" * 50)
    
    model_path = os.path.join("ML", "cortex_model.onnx")
    print(f"[STATUS] Locating ONNX file at: {model_path}")
    
    if not os.path.exists(model_path):
        print("[ERROR] ONNX file missing from ML folder!")
        return

    try:
        session = ort.InferenceSession(model_path)
        print("[SUCCESS] ONNX Runtime successfully opened model.")
    except Exception as e:
        print(f"\n[CRITICAL FAILURE] Engine Validation Error: {e}")
        print("\n[DIAGNOSIS] The .onnx file structure is corrupted or was broken during save/export.")
        print("[ACTION] Your backend fallback is keeping the server alive, but inference is dead.")

if __name__ == "__main__":
    check_cortex_pipeline()