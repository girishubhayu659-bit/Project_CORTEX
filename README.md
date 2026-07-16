# 🧠 CORTEX: Advanced Network Intrusion Detection System (IDS)

[![Frontend React](https://img.shields.io/badge/Frontend-React.js-20232A?style=flat-square&logo=react)](#) [![Backend FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?style=flat-square&logo=fastapi)](#) [![AI ONNX](https://img.shields.io/badge/AI-ONNX_Runtime-005CED?style=flat-square&logo=onnx)](#) [![Capture PyShark](https://img.shields.io/badge/Capture-PyShark-3776AB?style=flat-square&logo=python)](#) [![Math NumPy](https://img.shields.io/badge/Data-NumPy-013243?style=flat-square&logo=numpy)](#)

Security analysts often rely on passive network monitoring tools that either lag under high traffic volumes or rely on outdated signature-based rules. 

To solve this, I built **Project CORTEX**, an AI-powered Intrusion Detection System (IDS). This system intercepts live network traffic, mathematically transforms chaotic packet flows into structured visual matrices, and utilizes an Edge AI model to instantly classify cyber threats. 

---

### 🔥 WHAT IT CAN DO

**1. Real-Time Packet Capture & Aggregation**
- Intercepts live network traffic (TCP/UDP) at the OSI Network/Transport layers without blocking the main server loop.
- Organizes chaotic packet streams into structured **Network Flows** using the **5-Tuple** (Source IP, Dest IP, Source Port, Dest Port, Protocol).
- Implements **Sliding Time Windows** to analyze continuous data streams dynamically.

**2. Mathematical Flow Transformation**
- Extracts statistical behaviors (e.g., packet velocity, TCP flag density) from raw network flows using **NumPy**.
- Maps these metrics into a **Flow Fingerprint Matrix (FFM)**—translating network behavior into 2D/3D mathematical image tensors.

**3. Edge AI Threat Inference**
- Feeds the generated Flow Matrices into a highly optimized **ONNX Runtime** neural network.
- Visually "recognizes" the mathematical footprint of threats, instantly classifying attacks like `Neptune` (SYN Floods) and `Portsweeps` in milliseconds.

**4. High-Performance Telemetry Streaming**
- Broadcasts real-time threat telemetry (Confidence Scores, Threat Labels, IP details) via persistent **WebSockets** using **FastAPI**.
- Drives a dynamic **React.js** dashboard for visual forensics and anomaly tracking.

**5. Fault-Tolerant Architecture (The Safety Net)**
- Designed with enterprise-grade graceful degradation. If the AI model crashes or is corrupted, the system safely bypasses the inference step. The packet capture, database, and React UI remain 100% online under extreme load.

---

### 🏗️ SYSTEM ARCHITECTURE & MODULES

The project is built using a decoupled structure containing two primary modules:

**1. cortex-ui (Frontend)**
* **Framework:** React.js | Tailwind CSS
* **Responsibility:** Handles WebSocket ingestion, state management, and real-time 60fps rendering of dynamic threat alerts and the 3D Matrix Hologram.

**2. cortex-backend (AI API & Capture)**
* **Framework:** FastAPI (Python) | PyShark | ONNX Runtime
* **Responsibility:** Receives raw Wi-Fi packets via background threads, batches data into Sliding Time Windows, runs the ONNX inference, and broadcasts telemetry.

**The Data Pipeline:**
`Wi-Fi Interface` ➔ `PyShark Sniffer` ➔ `5-Tuple Grouping` ➔ `NumPy FFM Matrix` ➔ `ONNX Inference` ➔ `FastAPI WebSockets` ➔ `React Dashboard`

---

### 📸 Application Preview

**1. The Command Center: Live Telemetry & Feature Matrix**

<div align="center">
  <img width="42%" alt="CORTEX Telemetry Panel" src="https://github.com/user-attachments/assets/6dffac5a-0142-4c5b-962c-50adb963148d" />
  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
  <img width="49%" alt="CORTEX Matrix Panel" src="https://github.com/user-attachments/assets/82c994ce-9c36-4c12-b6d6-14a7ffbe5890" />
</div>
<p align="center"><i>Live WebSocket streaming of network flows (left) alongside the 3D Feature Matrix Hologram (right).</i></p>
<br>

**2. 3D Flow Fingerprint Matrix & Edge Classification**

<div align="center">
  <img width="100%" alt="CORTEX Full Dashboard" src="https://github.com/user-attachments/assets/629a2cae-93c3-4345-98b9-d008dd26f489" />
</div>
<p align="center"><i>Translating raw 5-Tuple network data into mathematical image tensors for instantaneous ONNX inference.</i></p>
<br>

**3. Asynchronous Packet Capture & Red Team Diagnostics**

<div align="center">
  <img width="100%" alt="CORTEX Terminal Log" src="https://github.com/user-attachments/assets/a00f5f47-41f9-486f-9871-c234b97f0b80" />
</div>
<p align="center"><i>The PyShark backend safely intercepting and classifying a simulated 1,000-packet SYN Flood attack.</i></p>

---

### 💡 KEY LEARNINGS & EXPERIENCE
Building this project gave me valuable hands-on experience with:
- **Low-Level Network Engineering:** OSI Layer protocol analysis and packet dissection.
- **High-Concurrency Systems:** Advanced asynchronous Python (`asyncio`) and multi-threading for non-blocking I/O.
- **Edge Machine Learning:** Deploying models using optimized edge-inference engines (ONNX) instead of heavy training frameworks.
- **Real-Time Data Streaming:** Maintaining bidirectional, low-latency WebSocket pipelines.
- **Resilient Architecture:** Designing decoupled, fault-tolerant systems that survive dependency crashes.

---

### 🚀 INSTALLATION & SETUP

**Prerequisites:**
- Python 3.10+
- Node.js & npm 
- Wireshark / TShark installed on the host machine and added to system `PATH`.

**1. Clone & Backend Setup**
```bash
git clone [https://github.com/YourUsername/Project_CORTEX.git](https://github.com/YourUsername/Project_CORTEX.git)
cd Project_CORTEX
python -m venv venv
.\venv\Scripts\activate  # Windows
pip install -r requirements.txt
