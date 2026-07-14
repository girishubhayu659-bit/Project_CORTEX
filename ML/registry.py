# ML/registry.py
import os
import threading
import numpy as np
import onnxruntime as ort

# --- AUDIT FIX: Properly importing your FFM image encoder ---
from core.image_encoder import encode_flow, VOLUME_IDX

class CortexModel:
    def __init__(self, model_name="cortex_model.onnx"):
        self.model_path = os.path.join("ML", model_name)
        self._session = None
        self._input_name = None
        self.lock = threading.Lock()
        self.load()

    def load(self):
        """Loads the ONNX Runtime session safely across threads."""
        with self.lock:
            try:
                self._session = ort.InferenceSession(self.model_path, providers=["CPUExecutionProvider"])
                self._input_name = self._session.get_inputs()[0].name
                print(f"[CORTEX AI] ONNX Model loaded successfully from {self.model_path}")
                return True
            except Exception as e:
                print(f"[CORTEX ERROR] Failed to load model: {e}")
                self._session = None
                return False

    def preprocess(self, flow_data: dict):
        """Converts raw JSON packets into a 3D image tensor for the AI."""
        # 1. Build the baseline 41-feature array (NSL-KDD format)
        raw_vector = np.zeros((41,), dtype=np.float32)
        
        # Safely extract the 3 available fields, padding the rest with 0s for now
        raw_vector[0] = flow_data.get("src_port", 0) / 65535.0
        raw_vector[1] = flow_data.get("dst_port", 0) / 65535.0
        raw_vector[2] = 0.5 if flow_data.get("protocol", "tcp").lower() == "tcp" else 0.8
        
        # 2. AUDIT FIX: Pass data through the Flow Fingerprint Matrix (FFM)
        # This replaces the np.random noise with actual mathematical encoding
        rgb_image = encode_flow(raw_vector)
        
        # 3. Format into a PyTorch-style tensor for ONNX (1, 3, 224, 224)
        tensor = np.transpose(rgb_image, (2, 0, 1)) 
        tensor = np.expand_dims(tensor, axis=0).astype(np.float32)
        
        # 4. Extract the 14 visual preview values for the 3D Hologram UI
        feature_preview = raw_vector[VOLUME_IDX].tolist()
        
        return tensor, feature_preview

    def predict(self, flow_data: dict):
        """Runs the processed packet through the AI Engine."""
        with self.lock:
            # HARD FALLBACK: If the model is corrupted, default to benign to keep the UI alive
            if self._session is None:
                return {
                    "label": "benign",
                    "confidence": 0.0,
                    "feature_preview": [0.0] * 14
                }
            
            try:
                # 1. Preprocess the incoming packet
                tensor, feature_preview = self.preprocess(flow_data)
                
                # 2. Run mathematical inference
                outputs = self._session.run(None, {self._input_name: tensor})
                logits = outputs[0][0]
                
                # 3. Calculate confidence and label
                pred_class = int(np.argmax(logits))
                confidence = float(np.max(logits)) 
                
                # Map the output index to the actual attack name
                class_map = {0: "benign", 1: "neptune", 2: "smurf", 3: "portsweep"}
                label = class_map.get(pred_class, "benign")
                
                return {
                    "label": label,
                    "confidence": confidence,
                    "feature_preview": feature_preview
                }
            except Exception as e:
                print(f"[CORTEX INFERENCE ERROR] Pipeline failure: {e}")
                return {
                    "label": "benign",
                    "confidence": 0.0,
                    "feature_preview": [0.0] * 14
                }
    