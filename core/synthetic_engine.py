# core/synthetic_engine.py
"""
PROJECT CORTEX — SYNTHETIC THREAT GENERATION & TESTING ENGINE
Generates mathematically accurate synthetic network flows and multi-stage
Cyber Kill-Chain attack sequences for automated testing and live evaluation.
Trained & Aligned with CSE-CIC-IDS2018 78-Feature Threat Taxonomy:
[Benign, BruteForce, DoS-DDoS, Infiltration-Bot, WebAttack]
"""

import asyncio
import random
import time
import numpy as np

# CSE-CIC-IDS2018 semantic index families
from core.image_encoder import VOLUME_IDX, TIMING_IDX, PROTOCOL_IDX

class SyntheticThreatEngine:
    def __init__(self):
        self.is_running = False
        self.stats = {
            "total_injected": 0,
            "benign_injected": 0,
            "bruteforce_injected": 0,
            "dos_injected": 0,
            "botnet_injected": 0,
            "webattack_injected": 0,
            "killchain_runs": 0,
            "last_injection_time": None
        }

    def generate_flow_vector(self, attack_type: str = "benign") -> tuple[np.ndarray, dict]:
        """
        Synthesizes a realistic 78-dimensional feature vector
        along with flow metadata (IPs, ports, protocols) corresponding
        to the CSE-CIC-IDS2018 78-feature taxonomy.
        """
        vec = np.zeros(78, dtype=np.float32)
        raw_type = attack_type.lower().strip()

        # Map legacy names / aliases
        if raw_type in ["portsweep"]:
            target_class = "bruteforce"
        elif raw_type in ["neptune", "smurf", "ddos"]:
            target_class = "dos"
        elif raw_type in ["bot", "infiltration"]:
            target_class = "botnet"
        elif raw_type in ["sqli", "xss", "web"]:
            target_class = "webattack"
        else:
            target_class = raw_type
        
        target_ip = "192.168.1.5"
        attacker_ip = f"192.168.1.{random.randint(100, 199)}"

        if target_class == "bruteforce":
            # CSE-CIC-IDS2018 BRUTEFORCE PROFILE (SSH-Bruteforce / FTP-BruteForce):
            # - Repeated authentication attempts on administrative ports 22 (SSH) or 21 (FTP)
            # - Rapid connection resets (RST Flag = 1), small credential upload payloads
            port = random.choice([22, 21, 3389])
            protocol = "tcp"
            
            vec[0] = port / 65535.0                          # Dst Port
            vec[1] = 6.0 / 255.0                             # Protocol: TCP
            vec[3] = random.uniform(0.01, 0.05)              # Flow Duration: short failed auth session
            vec[4] = random.uniform(0.40, 0.70)              # Tot Fwd Pkts: multiple credential packets
            vec[5] = random.uniform(0.30, 0.60)              # Tot Bwd Pkts
            vec[6] = random.uniform(0.15, 0.35)              # TotLen Fwd Pkts: password attempts
            vec[7] = random.uniform(0.10, 0.25)              # TotLen Bwd Pkts: "Auth Failed" banners
            vec[12] = random.uniform(0.30, 0.60)             # Flow Byts/s
            vec[13] = random.uniform(0.60, 0.85)             # Flow Pkts/s: high frequency
            vec[46] = 1.00                                   # SYN Flag Cnt
            vec[47] = 1.00                                   # RST Flag Cnt: server connection reset
            vec[49] = 1.00                                   # ACK Flag Cnt
            vec[65] = 0.50                                   # Init Fwd Win Byts
            vec[66] = 0.50                                   # Init Bwd Win Byts

            metadata = {
                "src_ip": attacker_ip,
                "dst_ip": target_ip,
                "src_port": random.randint(40000, 65000),
                "dst_port": port,
                "protocol": "tcp",
                "synthetic_attack": "bruteforce",
                "confidence": round(random.uniform(0.95, 0.99), 3),
                "features": vec.tolist()
            }

        elif target_class == "dos":
            # CSE-CIC-IDS2018 DOS-DDOS PROFILE (GoldenEye, Hulk, LOIC, Slowloris, HOIC):
            # - Massive packet volumetric flood targeting web ports (80, 443, 8080)
            # - Half-open SYN flood or HTTP resource exhaustion
            # - SYN Flag = 1, ACK Flag = 0 (hallmark of incomplete SYN flood)
            port = random.choice([80, 443, 8080])
            protocol = "tcp"
            
            vec[0] = port / 65535.0                          # Dst Port
            vec[1] = 6.0 / 255.0                             # Protocol: TCP
            vec[3] = random.uniform(0.01, 0.08)              # Flow Duration: burst flooding
            vec[4] = random.uniform(0.90, 1.00)              # Tot Fwd Pkts: saturated forward rate
            vec[5] = 0.00                                    # Tot Bwd Pkts: 0 (server overwhelmed)
            vec[6] = 0.00                                    # TotLen Fwd Pkts: zero-payload SYN flood
            vec[7] = 0.00                                    # TotLen Bwd Pkts: 0
            vec[12] = random.uniform(0.85, 1.00)             # Flow Byts/s: saturated
            vec[13] = random.uniform(0.92, 1.00)             # Flow Pkts/s: MAXIMUM packet rate
            vec[46] = 1.00                                   # SYN Flag Cnt = 1
            vec[47] = 0.00                                   # RST Flag Cnt = 0
            vec[49] = 0.00                                   # ACK Flag Cnt = 0 (Unacknowledged SYN flood)
            vec[65] = 0.90                                   # Init Fwd Win Byts
            vec[66] = 0.00                                   # Init Bwd Win Byts = 0

            metadata = {
                "src_ip": attacker_ip,
                "dst_ip": target_ip,
                "src_port": random.randint(40000, 65000),
                "dst_port": port,
                "protocol": "tcp",
                "synthetic_attack": "dos",
                "confidence": round(random.uniform(0.97, 0.99), 3),
                "features": vec.tolist()
            }

        elif target_class == "botnet":
            # CSE-CIC-IDS2018 INFILTRATION-BOT PROFILE (Ares, Zeus C2 Beaconing):
            # - Periodic beaconing to high unassigned C2 ports (6667, 8000, 5555, 4444)
            # - Persistent flow duration, low Flow IAT Std (steady heartbeat intervals)
            # - Tiny outbound heartbeat request, larger inbound command instruction payload
            c2_port = random.choice([6667, 8000, 5555, 4444, 8443])
            protocol = "tcp"
            
            vec[0] = c2_port / 65535.0                       # Dst Port: C2 service port
            vec[1] = 6.0 / 255.0                             # Protocol: TCP
            vec[3] = random.uniform(0.30, 0.70)              # Flow Duration: persistent C2 session
            vec[4] = random.uniform(0.10, 0.25)              # Tot Fwd Pkts: tiny periodic ping
            vec[5] = random.uniform(0.30, 0.60)              # Tot Bwd Pkts: command response
            vec[6] = random.uniform(0.10, 0.25)              # TotLen Fwd Pkts: heartbeat ping bytes
            vec[7] = random.uniform(0.40, 0.80)              # TotLen Bwd Pkts: instruction payload
            vec[18] = random.uniform(0.30, 0.50)             # Flow IAT Mean: regular intervals
            vec[19] = random.uniform(0.01, 0.05)             # Flow IAT Std: VERY LOW std (clockwork beacon)
            vec[46] = 1.00                                   # SYN Flag Cnt
            vec[47] = 0.00                                   # RST Flag Cnt: 0 (clean persistent connection)
            vec[49] = 1.00                                   # ACK Flag Cnt
            vec[65] = 0.60                                   # Init Fwd Win Byts
            vec[66] = 0.60                                   # Init Bwd Win Byts

            metadata = {
                "src_ip": attacker_ip,
                "dst_ip": f"198.51.100.{random.randint(10, 99)}",
                "src_port": random.randint(49152, 65535),
                "dst_port": c2_port,
                "protocol": "tcp",
                "synthetic_attack": "botnet",
                "confidence": round(random.uniform(0.94, 0.99), 3),
                "features": vec.tolist()
            }

        elif target_class == "webattack":
            # CSE-CIC-IDS2018 WEBATTACK PROFILE (SQL Injection, XSS, Web Brute Force):
            # - Targets standard web ports (80, 443, 8080)
            # - Massive forward upload length (TotLen Fwd Pkts) due to long SQL/XSS exploit payload
            # - RST or WAF 403 Forbidden rejection responses
            port = random.choice([80, 443, 8080])
            protocol = "tcp"
            
            vec[0] = port / 65535.0                          # Dst Port
            vec[1] = 6.0 / 255.0                             # Protocol: TCP
            vec[3] = random.uniform(0.10, 0.40)              # Flow Duration: HTTP processing
            vec[4] = random.uniform(0.50, 0.80)              # Tot Fwd Pkts
            vec[5] = random.uniform(0.40, 0.70)              # Tot Bwd Pkts
            vec[6] = random.uniform(0.70, 0.98)              # TotLen Fwd Pkts: HUGE injected exploit payload!
            vec[7] = random.uniform(0.30, 0.60)              # TotLen Bwd Pkts: WAF error response
            vec[46] = 1.00                                   # SYN Flag Cnt
            vec[47] = 1.00                                   # RST Flag Cnt: WAF/Server rejection
            vec[48] = 1.00                                   # PSH Flag Cnt: push payload
            vec[49] = 1.00                                   # ACK Flag Cnt
            vec[65] = 0.70                                   # Init Fwd Win Byts
            vec[66] = 0.50                                   # Init Bwd Win Byts

            metadata = {
                "src_ip": attacker_ip,
                "dst_ip": target_ip,
                "src_port": random.randint(40000, 65000),
                "dst_port": port,
                "protocol": "tcp",
                "synthetic_attack": "webattack",
                "confidence": round(random.uniform(0.93, 0.98), 3),
                "features": vec.tolist()
            }

        else: # BENIGN NORMAL WEB TRAFFIC
            port = random.choice([80, 443, 53, 22])
            protocol = "tcp" if port != 53 else "udp"
            
            vec[0] = port / 65535.0                          # Dst Port
            vec[1] = (6.0 if protocol == "tcp" else 17.0) / 255.0 # Protocol
            vec[3] = random.uniform(0.10, 0.50)              # Flow Duration: normal session
            vec[4] = random.uniform(0.10, 0.30)              # Tot Fwd Pkts: normal GET request
            vec[5] = random.uniform(0.20, 0.50)              # Tot Bwd Pkts: normal response
            vec[6] = random.uniform(0.10, 0.30)              # TotLen Fwd Pkts: standard HTTP header
            vec[7] = random.uniform(0.30, 0.70)              # TotLen Bwd Pkts: normal webpage content
            vec[12] = random.uniform(0.10, 0.40)             # Flow Byts/s: calm rate
            vec[13] = random.uniform(0.10, 0.30)             # Flow Pkts/s: standard human rate
            vec[46] = 1.00 if protocol == "tcp" else 0.00    # SYN Flag Cnt
            vec[47] = 0.00                                   # RST Flag Cnt = 0 (no connection resets)
            vec[49] = 1.00 if protocol == "tcp" else 0.00    # ACK Flag Cnt = 1 (complete valid handshake)
            vec[65] = 0.50                                   # Init Fwd Win Byts
            vec[66] = 0.50                                   # Init Bwd Win Byts

            metadata = {
                "src_ip": f"192.168.1.{random.randint(10, 45)}",
                "dst_ip": target_ip,
                "src_port": random.randint(49152, 65535),
                "dst_port": port,
                "protocol": protocol,
                "synthetic_attack": "benign",
                "confidence": round(random.uniform(0.97, 0.99), 3),
                "features": vec.tolist()
            }

        return vec, metadata

    async def inject_burst(self, attack_type: str, count: int, delay_ms: int, callback):
        """
        Asynchronously generates and injects a batch of synthetic flows
        into CORTEX's packet processing pipeline.
        """
        self.is_running = True
        self.stats["last_injection_time"] = time.strftime("%Y-%m-%d %H:%M:%S")

        for i in range(count):
            _, flow_data = self.generate_flow_vector(attack_type)
            
            # Update stats
            self.stats["total_injected"] += 1
            attack_key = flow_data.get("synthetic_attack", "benign")
            stat_name = f"{attack_key}_injected"
            if stat_name in self.stats:
                self.stats[stat_name] += 1
            else:
                self.stats["benign_injected"] += 1

            # Dispatch flow to CORTEX packet processor
            await callback(flow_data)

            if delay_ms > 0 and i < count - 1:
                await asyncio.sleep(delay_ms / 1000.0)

        self.is_running = False

    async def inject_killchain_sequence(self, callback):
        """
        Simulates an entire 5-stage Cyber Kill-Chain sequence matching MITRE ATT&CK:
        Stage 1: Normal Baseline (Benign browsing)
        Stage 2: Credential Access (BruteForce SSH/FTP)
        Stage 3: Web Exploitation (SQL Injection / WebAttack)
        Stage 4: C2 Infiltration (Botnet Beaconing)
        Stage 5: Volumetric Denial of Service (DoS / DDoS Flood)
        """
        self.stats["killchain_runs"] += 1
        
        # Stage 1: 2 Benign flows
        await self.inject_burst("benign", count=2, delay_ms=40, callback=callback)
        await asyncio.sleep(0.3)

        # Stage 2: 6 BruteForce flows
        await self.inject_burst("bruteforce", count=6, delay_ms=60, callback=callback)
        await asyncio.sleep(0.4)

        # Stage 3: 6 WebAttack flows
        await self.inject_burst("webattack", count=6, delay_ms=60, callback=callback)
        await asyncio.sleep(0.4)

        # Stage 4: 8 Botnet C2 flows
        await self.inject_burst("botnet", count=8, delay_ms=50, callback=callback)
        await asyncio.sleep(0.4)

        # Stage 5: 12 DoS Flood flows
        await self.inject_burst("dos", count=12, delay_ms=50, callback=callback)

synthetic_engine = SyntheticThreatEngine()
