import os
from fastapi.responses import FileResponse
# Api/main.py
import asyncio
import threading
import nest_asyncio

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from capture.tshark_bridge import CortexSniffer
from ML.registry import CortexModel
from DB.schema import init_db, log_threat
from core.synthetic_engine import synthetic_engine

app = FastAPI(title="CORTEX Central Command")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ai_engine = CortexModel()
active_clients = []

async def process_packet(flow_data: dict):
    prediction = await asyncio.to_thread(ai_engine.predict, flow_data)
    label = prediction.get("label", "benign")
    confidence = prediction.get("confidence", 0.99)
    feature_preview = prediction.get("feature_preview", [0.0] * 14) 
    
    if label != "benign":
        severity = "CRITICAL" if label in ["dos", "neptune", "smurf"] else ("HIGH" if label in ["botnet", "webattack", "bruteforce"] else "WARNING")
        try:
            await log_threat(
                src_ip=flow_data["src_ip"],
                dst_ip=flow_data["dst_ip"],
                src_port=flow_data["src_port"],
                dst_port=flow_data["dst_port"],
                protocol=flow_data["protocol"],
                attack_type=label,
                severity=severity,
                confidence=confidence
            )
        except Exception as e:
            print(f"[CORTEX THREAT LOG ERROR]: {e}")

    payload = {
        "src_ip": flow_data["src_ip"],
        "dst_ip": flow_data["dst_ip"],
        "protocol": flow_data["protocol"],
        "label": label,
        "confidence": confidence,
        "feature_preview": feature_preview
    }
    
    # Non-blocking broadcast with timeout to avoid dead client locks
    dead_clients = []
    for client in list(active_clients):
        try:
            await asyncio.wait_for(client.send_json(payload), timeout=0.8)
        except Exception:
            dead_clients.append(client)
            
    for client in dead_clients:
        if client in active_clients:
            active_clients.remove(client)

@app.on_event("startup")
async def startup_sequence():
    print("\n[CORTEX] Initiating Global Startup Sequence...")
    await init_db()
    
    main_loop = asyncio.get_running_loop()
    last_sniff_time = 0.0
    
    def thread_safe_process(flow_data):
        nonlocal last_sniff_time
        import time
        now = time.time()
        # Smooth wiretap stream at ~12 pkt/s so asyncio loop stays instantaneous for attack bursts
        if now - last_sniff_time < 0.075:
            return
        last_sniff_time = now
        asyncio.run_coroutine_threadsafe(process_packet(flow_data), main_loop)

    def background_engine():
        bg_loop = asyncio.new_event_loop()
        asyncio.set_event_loop(bg_loop)
        
        nest_asyncio.apply(bg_loop) 
        
        sniffer = CortexSniffer(interface='Wi-Fi')
        bg_loop.run_until_complete(sniffer.start_capture(thread_safe_process))    

    threading.Thread(target=background_engine, daemon=True).start()
    print("[CORTEX] Hardware Sniffer isolated to Background Thread. Web Server online!")

@app.websocket("/ws")
@app.websocket("/ws/threats")
async def threat_firehose(websocket: WebSocket):
    await websocket.accept()
    active_clients.append(websocket)
    print(f"[CORTEX] UI Connected! Active UIs: {len(active_clients)}")
    try:
        while True:
            # Listens for heartbeats/pings from browser
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_text("pong")
    except Exception:
        pass
    finally:
        if websocket in active_clients:
            active_clients.remove(websocket)
        print(f"[CORTEX] UI Disconnected. Active UIs: {len(active_clients)}")

# ── SYNTHETIC ATTACK INJECTION & TESTING API ──────────────────────────────
class SyntheticInjectRequest(BaseModel):
    attack_type: str = "dos"  # "dos" | "bruteforce" | "botnet" | "webattack" | "benign"
    count: int = 10
    delay_ms: int = 100

@app.post("/api/synthetic/inject")
async def api_inject_synthetic(req: SyntheticInjectRequest):
    """Triggers an automated synthetic attack burst into the live CORTEX pipeline."""
    asyncio.create_task(synthetic_engine.inject_burst(
        attack_type=req.attack_type,
        count=req.count,
        delay_ms=req.delay_ms,
        callback=process_packet
    ))
    return {
        "status": "INJECTING",
        "attack_type": req.attack_type,
        "count": req.count,
        "delay_ms": req.delay_ms
    }

@app.post("/api/synthetic/killchain")
async def api_inject_killchain():
    """Triggers a 5-stage Cyber Kill-Chain sequence matching MITRE ATT&CK: Benign -> BruteForce -> WebAttack -> Botnet -> DoS."""
    asyncio.create_task(synthetic_engine.inject_killchain_sequence(callback=process_packet))
    return {
        "status": "KILL_CHAIN_SIMULATION_STARTED",
        "stages": [
            "Stage 1: Normal Baseline Traffic (Benign)",
            "Stage 2: Reconnaissance & Credential Access (BruteForce SSH/FTP)",
            "Stage 3: Application Exploitation (WebAttack / SQLi)",
            "Stage 4: C2 Infiltration (Botnet Beaconing)",
            "Stage 5: Volumetric Denial of Service (DoS-DDoS Flood)"
        ]
    }

@app.get("/api/synthetic/status")
async def api_synthetic_status():
    """Returns real-time synthetic testing statistics."""
    return {
        "status": "ONLINE",
        "stats": synthetic_engine.stats,
        "available_attacks": ["dos", "bruteforce", "botnet", "webattack", "benign"]
    }

INFRA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "Infra")

# Mount the static frontend files last with strict anti-cache headers
@app.get("/")
async def serve_index():
    response = FileResponse(os.path.join(INFRA_DIR, "index.html"))
    response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    response.headers["Pragma"] = "no-cache"
    response.headers["Expires"] = "0"
    return response

@app.get("/{full_path:path}")
async def serve_static(full_path: str):
    if full_path.startswith("api/") or full_path.startswith("ws"):
        return {"error": "Not Found"}
    fp = os.path.join(INFRA_DIR, full_path)
    if os.path.isfile(fp):
        response = FileResponse(fp)
        response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
        return response
    response = FileResponse(os.path.join(INFRA_DIR, "index.html"))
    response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    return response
