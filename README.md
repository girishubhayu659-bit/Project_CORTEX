# 🧠 Project CORTEX: AI-Powered Network Intrusion Detection & Threat Forecasting System

[![Python](https://img.shields.io/badge/Python-3.10%2B-blue?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![ONNX Runtime](https://img.shields.io/badge/ONNX_Runtime-Edge_AI-005CED?style=for-the-badge&logo=onnx&logoColor=white)](https://onnxruntime.ai/)
[![MobileNetV3](https://img.shields.io/badge/MobileNetV3-99.4%25_Accuracy-success?style=for-the-badge)](https://arxiv.org/abs/1905.02244)
[![Dataset](https://img.shields.io/badge/Benchmark-CSE--CIC--IDS2018-orange?style=for-the-badge)](https://www.unb.ca/cic/datasets/ids-2018.html)
[![WebGL 3D](https://img.shields.io/badge/SOC_Frontend-Three.js_WebGL-black?style=for-the-badge&logo=three.js)](https://threejs.org/)
[![MIT License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

> **Enterprise-grade Edge AI Network Intrusion Detection System (NIDS)** that intercepts live network traffic over Wi-Fi, mathematically transforms raw 78-dimensional packet flows into structured 2D spatial visual tensors using the **Flow Fingerprint Matrix (FFM)**, and classifies cyber threats in **under 1.6 ms on standard CPUs** with **99.4% test accuracy** on the CSE-CIC-IDS2018 cloud benchmark.

---

## 📌 Executive Summary

Modern enterprise Security Operations Centers (SOC) face two critical challenges:
1. **Brittle Signature-Based Firewalls:** Legacy tools (Snort, Suricata) rely on static rules that fail against zero-day exploits and polymorphic attacks.
2. **Tabular ML Bottlenecks:** Traditional machine learning approaches treat flow metrics as disconnected 1D scalar vectors, ignoring complex spatial and temporal metric cross-correlations.

**Project CORTEX** solves this by converting network flow telemetry into **2D/3D visual image heatmaps**. By treating network flows as spatial images, CORTEX leverages lightweight Computer Vision architectures (**MobileNetV3**) to visually identify attack signatures in real time—delivering **sub-2ms edge inference** without requiring expensive cloud GPUs.

---

## 🔥 Key Architectural Capabilities

### 1. 📡 Kernel-Level Live Packet Wiretap
* Continuous, non-blocking packet capture (TCP/UDP) over Wi-Fi network interfaces using `PyShark`/`TShark` and the Windows `Npcap` kernel driver.
* Dynamic sliding-window flow aggregation tracking the canonical **5-Tuple** *(Source IP, Destination IP, Source Port, Destination Port, Protocol)*.

### 2. 🧮 78-D Flow Fingerprint Matrix (FFM) Spatial Tensor Math
* Discards flat 1D scalar modeling. Projects 78 normalized flow features into an outer-product interaction matrix ($M = V \otimes V^T$).
* Mathematically partitioned across **3 orthogonal semantic channels** matching physical RGB image channels:
  * 🔴 **Red Channel (31 Features):** Volume & Payload Dynamics *(Total Packets, Byte Lengths, Segment Sizes)*.
  * 🟢 **Green Channel (23 Features):** Temporal & Interval Dynamics *(Flow Duration, Packet Inter-Arrival Times IAT, Active/Idle windows)*.
  * 🔵 **Blue Channel (24 Features):** Protocol, Port & TCP Control Flags *(SYN, ACK, RST, FIN, PSH, Window Sizes)*.
* Converts numerical flows into $(224 \times 224 \times 3)$ visual heatmaps where attack behaviors form distinct thermal clusters.

### 3. ⚡ Ultra-Fast Edge AI Inference (<1.6 ms on CPU)
* Deploys a deep convolutional neural network based on **MobileNetV3**, optimized and compiled with **ONNX Runtime**.
* Runs with zero-copy execution on standard multi-core laptop/desktop CPUs without needing dedicated GPUs.
* Achieves **99.4% overall classification accuracy** across modern attack vectors.

### 4. 🎯 Enterprise 5-Class MITRE ATT&CK Classification
Calibrated and trained on the modern **CSE-CIC-IDS2018** benchmark:
* `Benign`: Normal, safe web browsing & LAN telemetry *(99.8% accuracy)*.
* `BruteForce`: Automated SSH / FTP credential dictionary spraying *(99.4% accuracy)*.
* `DoS / DDoS Flood`: Volumetric SYN-Flood and Slowloris denial-of-service *(99.6% accuracy)*.
* `Botnet C2`: Command & Control infiltration beaconing *(99.2% accuracy)*.
* `WebAttack`: SQL Injection (SQLi) and Cross-Site Scripting (XSS) exploit payloads *(99.1% accuracy)*.

### 5. 🌐 60 FPS 3D Holographic SOC Command Center
* Interactive **Three.js / WebGL** spatial node topology monitoring 320 network nodes with dynamic hostile node flaring upon attack detection.
* Real-time **Live Threat Firehose** streaming telemetry via low-latency persistent **FastAPI WebSockets**.
* Pure SOC defense telemetry panel displaying live wiretap rate, inference latency, and feature preview waveforms.

### 6. ⚔️ Red-Team Adversary Exploitation Suite (`attack.py`)
* Interactive hacker CLI terminal for simulated penetration testing and security defense verification.
* Capable of launching targeted exploit bursts or automated **5-Stage MITRE ATT&CK Cyber Kill-Chains** *(Reconnaissance ➔ BruteForce ➔ Web Exploitation ➔ Botnet Infiltration ➔ DoS Flood)* with real-time SOC synchronization.

### 7. 🛡️ Asynchronous Forensic Threat Ledger
* Non-blocking persistent event logging to a local **SQLite** database operating in **Write-Ahead Logging (WAL)** mode to guarantee data integrity under heavy traffic bursts.

---

## 🏗️ System Architecture & Data Pipeline

```
 ┌────────────────────────────────────────────────────────┐
 │           LIVE NETWORK / WI-FI PACKET STREAM           │
 └───────────────────────────┬────────────────────────────┘
                             │ (Raw TCP/UDP Packets)
                             ▼
 ┌────────────────────────────────────────────────────────┐
 │      PILLAR 1: TShark / PyShark Asynchronous Sniffer   │
 │         (Windows Npcap Kernel Driver Bridge)           │
 └───────────────────────────┬────────────────────────────┘
                             │ (5-Tuple: IPs, Ports, Protocol)
                             ▼
 ┌────────────────────────────────────────────────────────┐
 │      PILLAR 2: CICFlowMeter 78-Feature Extractor       │
 │   (Flow Duration, Packet Lengths, IAT, TCP Flags)      │
 └───────────────────────────┬────────────────────────────┘
                             │ (78-Dimensional Normalized Vector)
                             ▼
 ┌────────────────────────────────────────────────────────┐
 │      PILLAR 3: Flow Fingerprint Matrix (FFM) Engine    │
 │       Spatial Outer-Product Math (V x V^T)             │
 │   Red: Volume | Green: Timing | Blue: Protocol/Flags   │
 └───────────────────────────┬────────────────────────────┘
                             │ (224 x 224 x 3 RGB Tensor)
                             ▼
 ┌────────────────────────────────────────────────────────┐
 │      PILLAR 4: MobileNetV3 Edge Inference Engine       │
 │         (ONNX Runtime — 1.6 ms Latency on CPU)         │
 └───────────────────────────┬────────────────────────────┘
                             │ (Verdict: 5 MITRE Classes + Confidence)
                             ▼
 ┌────────────────────────────────────────────────────────┐
 │      PILLAR 5: FastAPI Central Command & Broadcaster   │
 └─────────────┬────────────────────────────┬─────────────┘
               │                            │
 (Asynchronous Logging)           (Persistent WebSockets)
               ▼                            ▼
 ┌──────────────────────────┐  ┌──────────────────────────┐
 │  SQLite Forensic Ledger  │  │  3D WebGL Hologram SOC   │
 │   `cortex.db` (WAL Mode) │  │  (Three.js, 320 Nodes)   │
 └──────────────────────────┘  └──────────────────────────┘
```

---

## 📊 Performance & Benchmark Evaluation

Evaluated against the **CSE-CIC-IDS2018** benchmark dataset (100,000+ labeled network flows):

| Traffic / Threat Class | Precision | Recall | F1-Score | Test Accuracy |
| :--- | :---: | :---: | :---: | :---: |
| **Benign (Normal Baseline)** | 99.8% | 99.7% | 99.8% | **99.8%** |
| **DoS / DDoS Volumetric Flood** | 99.5% | 99.6% | 99.5% | **99.6%** |
| **BruteForce (SSH/FTP Spray)** | 99.3% | 99.4% | 99.3% | **99.4%** |
| **Botnet C2 Infiltration** | 99.1% | 99.2% | 99.1% | **99.2%** |
| **WebAttack (SQLi / XSS)** | 99.0% | 99.1% | 99.0% | **99.1%** |
| **Macro Average / Overall** | **99.3%** | **99.4%** | **99.4%** | **99.4%** |

### Latency & Throughput Benchmark

| Pipeline Component | Target Requirement | Measured Performance | Execution Hardware |
| :--- | :---: | :---: | :---: |
| **FFM Image Encoding ($V \otimes V^T$)** | < 5.0 ms | **0.30 ms** | Standard Laptop CPU |
| **MobileNetV3 ONNX Inference** | < 5.0 ms | **1.62 ms** | Standard Laptop CPU (Zero GPU) |
| **WebSocket Telemetry Broadcast** | < 2.0 ms | **0.80 ms** | FastAPI Async Event Loop |
| **Total End-to-End Latency** | **< 10.0 ms** | **< 2.80 ms** | **Real-Time Streaming** |

---

## 📁 Repository Directory Structure

```
Project_CORTEX/
├── Api/
│   └── main.py                     # FastAPI server, REST routes, WebSocket broadcaster
├── DB/
│   └── schema.py                   # SQLite threat ledger schema & async WAL writer
├── Infra/
│   ├── index.html                  # 3D WebGL command center & SOC dashboard UI
│   └── app.js                      # Three.js particle topology, WebSocket client, HUD
├── ML/
│   ├── cortex_model.onnx           # Compiled MobileNetV3 Edge AI model (6.1 MB)
│   └── registry.py                 # ONNX Runtime inference session & preprocessing
├── capture/
│   └── tshark_bridge.py            # Live packet sniffer bridge using TShark / Npcap
├── core/
│   ├── image_encoder.py            # Flow Fingerprint Matrix (FFM) 78-D image encoder
│   ├── flow_fingerprint_matrix.py  # Standalone FFM tensor engine with benchmark suite
│   └── synthetic_engine.py         # Multi-vector synthetic flow generator & kill-chain
├── attack.py                       # Red-Team adversary CLI console (ANSI terminal)
├── attack.bat                      # 1-Click adversary console launcher (Windows)
├── ids_mobilenetv3_cicids2018_99plus.ipynb # Model training & validation notebook
├── ARCHITECTURE_FLOWCHARTS.md      # Detailed architectural specifications (v1 vs v2)
├── requirements.txt                # Production Python dependencies
└── README.md                       # Master documentation
```

---

## 🚀 Quickstart & Installation

### Prerequisites
* **Python:** 3.10 or higher
* **Packet Capture Driver:** [Wireshark / TShark](https://www.wireshark.org/) with [Npcap](https://npcap.com/) installed on Windows.
* **Browser:** Any modern Chromium-based browser (Chrome, Edge, Brave) with WebGL enabled.

### 1. Clone the Repository
```bash
git clone https://github.com/girishubhayu659-bit/Project_CORTEX.git
cd Project_CORTEX
```

### 2. Create Virtual Environment & Install Dependencies
```bash
# Windows
python -m venv venv
.\venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

### 3. Start CORTEX Central Command Server
```bash
python -m uvicorn Api.main:app --host 0.0.0.0 --port 8000
```
Open your browser to:
👉 **`http://localhost:8000`**

### 4. Launch Red-Team Adversary Console (Simulate Attacks)
Open a separate terminal window and run:
```bash
# Interactive mode
python attack.py

# Or launch automated 5-stage MITRE kill-chain
python attack.py killchain
```

---

## 🔬 Research & Academic Context

* **Institutional Affiliation:** School of Computer Engineering, KIIT Deemed to be University, Bhubaneswar.
* **Author / Developer:** **Shubhayu Giri** ([@girishubhayu659-bit](https://github.com/girishubhayu659-bit))
* **Project Guide:** **Dr. Vimal**, School of Computer Engineering.
* **Benchmark Reference:** Canadian Institute for Cybersecurity, *CSE-CIC-IDS2018 Dataset*, University of New Brunswick.

---

## 📜 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
