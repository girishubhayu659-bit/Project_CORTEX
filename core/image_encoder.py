import numpy as np
import cv2

# ── Feature family indices ─────────────────────────────────────────────────────
# NSL-KDD 41-feature layout
VOLUME_IDX   = [0, 4, 5, 9, 10, 11, 12, 13, 16, 17, 18, 19, 22, 23]
TIMING_IDX   = [14, 15, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34]
PROTOCOL_IDX = [1, 2, 3, 6, 7, 8, 20, 21, 35, 36, 37, 38, 39, 40]

TARGET_SIZE = (224, 224)
EPSILON = 1e-8  # prevent div-by-zero
# ── Normalization ──────────────────────────────────────────────────────────────
def normalize_vector(v: np.ndarray) -> np.ndarray:
    """Min-max normalize to [0, 1]. Fit scaler on training set; save & reuse."""
    v_min, v_max = v.min(), v.max()
    return (v - v_min) / (v_max - v_min + EPSILON)

# ── Core encoding primitive ────────────────────────────────────────────────────
def outer_product_channel(feature_subset: np.ndarray) -> np.ndarray:
    """
    Compute outer product interaction matrix for one semantic family.
    M[i][j] = feature_i * feature_j
    Attack traffic creates distinct high-intensity clusters here.
    """
    v = normalize_vector(feature_subset)
    matrix = np.outer(v, v)                                   # (n x n) float64
    matrix_uint8 = (matrix * 255).astype(np.uint8)
    channel = cv2.resize(matrix_uint8, TARGET_SIZE,
                         interpolation=cv2.INTER_LINEAR)      # (224, 224)
    return channel

# ── Main encoder ──────────────────────────────────────────────────────────────
def encode_flow(feature_vector: np.ndarray) -> np.ndarray:
    """
    Args:
        feature_vector: 1D numpy array of ~41 normalized flow statistics.
    """
    assert len(feature_vector) >= 41, f"Expected >=41 features, got {len(feature_vector)}"

    r = outer_product_channel(feature_vector[VOLUME_IDX])    # Volume
    g = outer_product_channel(feature_vector[TIMING_IDX])    # Timing
    b = outer_product_channel(feature_vector[PROTOCOL_IDX])  # Protocol

    # Stack as BGR (OpenCV native), convert to RGB for PyTorch/ONNX
    bgr = cv2.merge([b, g, r])
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    
    return rgb  # shape: (224, 224, 3), dtype: uint8

# ── Inference-ready tensor ─────────────────────────────────────────────────────
IMAGENET_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
IMAGENET_STD  = np.array([0.229, 0.224, 0.225], dtype=np.float32)

def to_inference_tensor(rgb_image: np.ndarray) -> np.ndarray:
    """
    Converts (224, 224, 3) uint8 RGB -> (1, 3, 224, 224) float32 ONNX input.
    """
    img = rgb_image.astype(np.float32) / 255.0
    img = (img - IMAGENET_MEAN) / IMAGENET_STD
    img = img.transpose(2, 0, 1)          # HWC -> CHW
    return np.expand_dims(img, axis=0)    # add batch dim -> (1, 3, 224, 224)

# ── Latency test ──────────────────────────────────────────────────────────────
if __name__ == "__main__":
    import time
    
    # Simulate a fake network flow of 80 numbers
    dummy_flow = np.random.rand(80).astype(np.float32)
    
    runs = 200
    start = time.perf_counter()
    
    for _ in range(runs):
        img = encode_flow(dummy_flow)
        tensor = to_inference_tensor(img)
        
    elapsed_ms = (time.perf_counter() - start) / runs * 1000
    
    print(f"Output shape : {img.shape}")
    print(f"Tensor shape : {tensor.shape}")
    print(f"Avg encode   : {elapsed_ms:.2f}ms per flow")
    print(f"Budget check : {'✅ PASS' if elapsed_ms < 10 else '❌ EXCEEDS 10ms target'}")