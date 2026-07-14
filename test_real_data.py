import numpy as np
import cv2
from core.image_encoder import encode_flow

print("--- CORTEX: REAL CYBERATTACK VISUAL TEST ---")

with open("KDDTrain+.txt", "r") as file:
    for line in file:
        cols = line.strip().split(',')
        if len(cols) < 42:
            continue

        label = cols[41]

        if label.strip() != "normal":
            print(f"\n[!] CYBERATTACK FOUND: {label.upper()}")

            raw_features = []
            dummy_indices = []
            for i in range(41):
                try:
                    raw_features.append(float(cols[i]))
                except ValueError:
                    raw_features.append(float(len(cols[i]) * 10))
                    dummy_indices.append((i, cols[i]))

            print(f"[~] Dummy-encoded {len(dummy_indices)} categoricals: {dummy_indices}")

            feature_vector = np.array(raw_features, dtype=np.float32)
            image_matrix = encode_flow(feature_vector)        # returns RGB

            image_bgr = cv2.cvtColor(image_matrix, cv2.COLOR_RGB2BGR)  # fix colors
            cv2.imwrite("cortex_real_attack.png", image_bgr)

            print(f"[+] Feature vector shape : {feature_vector.shape}")
            print(f"[+] Image matrix shape   : {image_matrix.shape}")
            print(f"[+] Saved → cortex_real_attack.png")
            break