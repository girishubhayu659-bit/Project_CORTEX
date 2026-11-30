# 🛡️ PROJECT CORTEX — SYSTEM ARCHITECTURE FLOWCHARTS

This document outlines the complete architectural progression of **Project CORTEX**, detailing the transition from the baseline real-time detection pipeline (**CORTEX v1**) to the dual-engine predictive world model pipeline (**CORTEX v2**).

---

## 1. CORTEX v1: Baseline Real-Time Detection Architecture (Nowcasting)

> **Core Objective:** *"Is an attack happening RIGHT NOW?"*  
> **Mechanism:** Real-time kernel packet capture $\to$ 2D Flow Fingerprint Matrix (FFM) visual encoding $\to$ MobileNetV3 CNN inference $\to$ Asynchronous WebSocket streaming to a 60 FPS WebGL Dashboard.

```
                       ┌────────────────────────────────────────┐
                       │       LIVE NETWORK / WI-FI CARD        │
                       └───────────────────┬────────────────────┘
                                           │ (Raw Packets)
                                           ▼
                       ┌────────────────────────────────────────┐
                       │      PILLAR A: TShark / PyShark        │
                       │     (Background Sniffing Thread)       │
                       └───────────────────┬────────────────────┘
                                           │ (5-Tuple: IPs, Ports, Proto)
                                           ▼
                       ┌────────────────────────────────────────┐
                       │     Flow Feature Encoder (OpenCV)      │
                       │          `image_encoder.py`            │
                       │    (Outer-Product Interaction Math)    │
                       └───────────────────┬────────────────────┘
                                           │ (224×224×3 RGB "FFM" Image)
                                           ▼
                       ┌────────────────────────────────────────┐
                       │     PILLAR B: MobileNetV3 (ONNX)       │
                       │           `ML/registry.py`             │
                       │       (Edge Computer Vision AI)        │
                       └───────────────────┬────────────────────┘
                                           │ (Verdict: Benign vs Neptune/Smurf)
                                           ▼
                       ┌────────────────────────────────────────┐
                       │     PILLAR C: FastAPI Web Server       │
                       │              `Api/main.py`             │
                       └───┬────────────────────────────────┬───┘
                           │                                │
            (Log Threats)  │                                │ (Real-Time WebSockets)
                           ▼                                ▼
       ┌───────────────────────────────┐   ┌───────────────────────────────┐
       │   PILLAR D: Evidence Ledger   │   │  PILLAR E: 3D WebGL Dashboard │
       │     `cortex.db` (SQLite)      │   │  (Three.js + GSAP + Canvas)   │
       └───────────────────────────────┘   └───────────────────────────────┘
```

### Pillar Summary (v1 Baseline):
* **Pillar A (The Senses):** Asynchronous live packet wiretapping via `TShark`/`PyShark` on Windows Npcap.
* **Pillar B (The Vision Brain):** Converts 1D heterogeneous packet metrics into a $224 \times 224 \times 3$ RGB spatial interaction matrix (FFM) and runs sub-50ms inference with MobileNetV3 ONNX.
* **Pillar C (Central Command):** High-concurrency `FastAPI` server managing thread-isolated packet queues and WebSocket broadcasting.
* **Pillar D (Evidence Ledger):** Asynchronous non-blocking SQLite database running in Write-Ahead Logging (WAL) mode.
* **Pillar E (Command Center UI):** 60 FPS WebGL/Three.js spatial interface with live particle topology, IP-to-node attack flares, and magnetic glassmorphism.

---

## 2. CORTEX v2: Dual-Engine World Model & Attack Forecasting Architecture

> **Core Objective:** *"Where is this host heading in the kill-chain over the next 2 to 10 minutes BEFORE compromise occurs?"*  
> **Mechanism:** Parallel execution of **Engine 1** (Instant Computer Vision Reflex) and **Engine 2** (State-Space Kalman Filter + Markov Kill-Chain Dynamics + GBDT Readout Head) delivering actionable Lead-Time alerts.

```
                               ┌────────────────────────────────────────┐
                               │       LIVE NETWORK / WI-FI CARD        │
                               └───────────────────┬────────────────────┘
                                                   │
                                                   ▼
                               ┌────────────────────────────────────────┐
                               │      PILLAR A: TShark / PyShark        │
                               │           (Network Capture)            │
                               └───────────────────┬────────────────────┘
                                                   │
                   ┌───────────────────────────────┴───────────────────────────────┐
                   │                                                               │
   [ENGINE 1: INSTANT DETECTION]                                   [ENGINE 2: ATTACK FORECASTING]
   (Nowcasting: "What's happening now?")                           (World Model: "What happens next?")
                   │                                                               │
                   ▼                                                               ▼
┌─────────────────────────────────────┐                         ┌─────────────────────────────────────┐
│    Flow Feature Encoder (OpenCV)    │                         │    12-Feature Host Aggregation      │
│  Outer Product 224x224 RGB Matrix   │                         │  (Connections, Port Entropy, Flags) │
└──────────────────┬──────────────────┘                         └──────────────────┬──────────────────┘
                   │                                                               │
                   ▼                                                               ▼
┌─────────────────────────────────────┐                         ┌─────────────────────────────────────┐
│      MobileNetV3 ONNX Model         │                         │ Kalman Filter (State-Space Trend)   │
│   (Instant Threat Classification)   │                         │ + Markov Kill-Chain Dynamics        │
└──────────────────┬──────────────────┘                         └──────────────────┬──────────────────┘
                   │                                                               │
                   │                                                               ▼
                   │                                            ┌─────────────────────────────────────┐
                   │                                            │ GBDT Readout & Forecast Blending    │
                   │                                            │  (Stage Probabilities + Lead Time)  │
                   │                                            └──────────────────┬──────────────────┘
                   │                                                               │
                   └───────────────────────────────┬───────────────────────────────┘
                                                   │
                                                   ▼
                               ┌────────────────────────────────────────┐
                               │     PILLAR C: FastAPI Web Server       │
                               │  Combines: Real-time Threat Alerts     │
                               │  + Future Kill-Chain Forecast Vectors  │
                               └───┬────────────────────────────────┬───┘
                                   │                                │
                    (Log Incidents)│                                │ (WebSocket Firehose)
                                   ▼                                ▼
               ┌───────────────────────────────┐   ┌───────────────────────────────┐
               │   PILLAR D: Evidence Ledger   │   │  PILLAR E: Upgraded Dashboard │
               │     `cortex.db` (SQLite)      │   │ • Live 3D Network Topology    │
               │  (Records Actual + Forecast)  │   │ • Real-time Threat Alerts     │
               └───────────────────────────────┘   │ • Kill-Chain Radar & Lead Time│
                                                   │ • Explainable Top-Driver Chips│
                                                   └───────────────────────────────┘
```

### Dual-Engine Breakdown (v2 Upgrade):
1. **Engine 1 — Reflex Engine (Nowcasting):**
   * Computes outer-product interaction matrices for immediate packet anomaly classification.
   * Execution budget: $\approx 1.6\text{ ms}$ on CPU.
2. **Engine 2 — Oracle World Model (Forecasting):**
   * **Kalman Local-Linear-Trend Filter:** Tracks continuous $[level, trend]$ per feature and projects state $k$-steps ahead without new observations.
   * **Markov Transition Model:** Applies belief propagation ($b_{t+k} = b_t \cdot T^k$) over the 7-stage cyber kill chain ($\text{Recon} \to \text{Initial Access} \to \text{Lateral Movement} \to \text{C2} \to \text{Exfiltration}$).
   * **GBDT Readout Head:** Blends predictions ($65\%$ Markov prior $+ 35\%$ Kalman trend) to calculate **Forecast Lead Time** and $z$-scored **Top-Driver Explainability Chips**.

---

## 3. Comparison Matrix: CORTEX v1 vs. CORTEX v2

| Feature Dimension | CORTEX v1 (Baseline) | CORTEX v2 (With World Model) |
| :--- | :--- | :--- |
| **Operational Role** | Reactive Intrusion Detection (IDS) | Proactive Threat Forecasting & Prevention |
| **Core Question** | *"Is this packet hostile right now?"* | *"Where is this host heading in the kill-chain over the next 2–10 mins?"* |
| **AI / Statistical Models**| MobileNetV3 CNN (ONNX) | MobileNetV3 CNN + Kalman State-Space + Markov Chain + GBDT Readout |
| **Kill-Chain Tracking** | Independent flow evaluation | Multi-stage kill-chain trajectory modeling |
| **Headline Metric** | Latency ($<50\text{ ms}$) & Accuracy | **Forecast Lead Time** (*"Warned 3.5 minutes before compromise"*) |
| **Explainability** | Visual FFM Heatmap | Visual FFM Heatmap + $z$-scored statistical root-cause chips |
