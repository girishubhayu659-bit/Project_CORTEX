<div align="center">
  
# 🧠 Project CORTEX
**Real-Time, AI-Driven Network Intrusion Detection System**

  <img src="https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python" />
  <img src="https://img.shields.io/badge/FastAPI-005571?style=for-the-badge&logo=fastapi" alt="FastAPI" />
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/ONNX_Runtime-005CED?style=for-the-badge&logo=onnx&logoColor=white" alt="ONNX" />

</div>

---

## 🚀 Executive Summary
Project CORTEX is a high-performance, edge-deployed Network Intrusion Detection System (IDS). Built on a highly resilient, decoupled asynchronous architecture, CORTEX intercepts, processes, and classifies raw network telemetry in real-time without bottlenecking host system resources. 

The engine utilizes `pyshark` and `tshark` running in isolated background threads to capture raw Wi-Fi packets seamlessly. This raw data is passed through a NumPy processing pipeline, encoding the telemetry into a 3D mathematical 'Flow Fingerprint Matrix'. An optimized ONNX Runtime inference engine evaluates this matrix on the edge, instantly classifying complex network anomalies such as Neptune or Portsweep attacks. 

Engineered for fault tolerance, the asynchronous FastAPI backend implements a strict fallback protocol. If the AI subsystem experiences downtime, the system fails open—labeling traffic as benign to ensure the 60fps React.js frontend and live WebSocket streams remain fully operational.

## ✨ Core Architecture & Features
* **Decoupled Packet Capture:** Background threading prevents main-thread blocking during high-volume packet surges.
* **Edge AI Inference:** ONNX Runtime allows for lightning-fast mathematical matrix evaluations without requiring external cloud APIs.
* **Resilient Fallback Mode:** `try/except` safety nets guarantee continuous WebSocket streaming to the UI, even during AI model crashes.
* **Live Holographic UI:** A React.js dashboard consuming high-speed WebSockets to render dynamic threat alerts, packet volumes, and a 3D Matrix Hologram at 60fps.
* **Red Team Diagnostic Tools:** Includes custom emitter scripts (`threat_emitter.py`) to fire localized TCP SYN floods for rapid system validation.

## 🛠️ How to Run Locally

### 1. Clone the Repository
```bash
git clone [https://github.com/girishubhayu659-bit/Project_CORTEX.git](https://github.com/girishubhayu659-bit/Project_CORTEX.git)
cd Project_CORTEX