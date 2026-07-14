# Api/main.py
import asyncio
import threading
import nest_asyncio

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from capture.tshark_bridge import CortexSniffer
from ML.registry import CortexModel
from DB.schema import init_db, log_threat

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
    prediction = ai_engine.predict(flow_data)
    label = prediction.get("label", "benign")
    confidence = prediction.get("confidence", 0.99)
    feature_preview = prediction.get("feature_preview", [0.0] * 14) 
    
    if label != "benign":
        severity = "CRITICAL" if label in ["neptune", "smurf"] else "WARNING"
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

    payload = {
        "src_ip": flow_data["src_ip"],
        "dst_ip": flow_data["dst_ip"],
        "protocol": flow_data["protocol"],
        "label": label,
        "confidence": confidence,
        "feature_preview": feature_preview
    }
    
    # --- AUDIT FIX: Safe list iteration and exception logging ---
    dead_clients = []
    for client in list(active_clients):
        try:
            await client.send_json(payload)
        except Exception as e:
            print(f"[CORTEX WARNING] UI disconnected roughly: {e}")
            dead_clients.append(client)
            
    for client in dead_clients:
        if client in active_clients:
            active_clients.remove(client)

@app.on_event("startup")
async def startup_sequence():
    print("\n[CORTEX] Initiating Global Startup Sequence...")
    await init_db()
    
    main_loop = asyncio.get_running_loop()
    
    def thread_safe_process(flow_data):
        asyncio.run_coroutine_threadsafe(process_packet(flow_data), main_loop)

    def background_engine():
        bg_loop = asyncio.new_event_loop()
        asyncio.set_event_loop(bg_loop)
        
        # Override Claude's advice: Force PyShark to behave on Windows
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
            await websocket.receive_text()
    except WebSocketDisconnect:
        if websocket in active_clients:
            active_clients.remove(websocket)
        print("[CORTEX] UI Disconnected safely.")

# Mount the static frontend files last
app.mount("/", StaticFiles(directory="Infra", html=True), name="frontend")