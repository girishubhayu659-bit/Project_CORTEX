#!/usr/bin/env python3
"""
PROJECT CORTEX — ADVERSARY EXPLOIT CONSOLE (RED TEAM CLI)
Allows manual hacker-style command-line threat injection into CORTEX IDS.
Can be run on the same laptop or from another laptop/device on the network.
"""
import sys
import os
import time
import json
import urllib.request
import urllib.error

# Ensure UTF-8 output on Windows consoles
if sys.platform == 'win32':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

# ANSI Color Codes for Hacker Cyberpunk Terminal Styling
RED     = "\033[91m"
GREEN   = "\033[92m"
YELLOW  = "\033[93m"
CYAN    = "\033[96m"
MAGENTA = "\033[95m"
WHITE   = "\033[97m"
BOLD    = "\033[1m"
DIM     = "\033[2m"
RESET   = "\033[0m"

# Enable ANSI colors on Windows console
if os.name == 'nt':
    os.system('color')

BANNER = f"""{RED}{BOLD}
 ██████╗ ██████╗ ██████╗ ████████╗███████╗██╗  ██╗
██╔════╝██╔═══██╗██╔══██╗╚══██╔══╝██╔════╝╚██╗██╔╝
██║     ██║   ██║██████╔╝   ██║   █████╗   ╚███╔╝ 
██║     ██║   ██║██╔══██╗   ██║   ██╔══╝   ██╔██╗ 
╚██████╗╚██████╔╝██║  ██║   ██║   ███████╗██╔╝ ██╗
 ╚═════╝ ╚═════╝ ╚═╝  ╚═╝   ╚═╝   ╚══════╝╚═╝  ╚═╝{RESET}
{CYAN}{BOLD} [ PROJECT CORTEX // ADVERSARY RED-TEAM CLI // CSE-CIC-IDS2018 ]{RESET}
{DIM} Simulated Penetration Testing & Telemetry Injection Suite{RESET}
"""

DEFAULT_TARGET = "http://127.0.0.1:8000"

def inject_threat(target_url, attack_type, count=12, delay_ms=80):
    endpoint = f"{target_url.rstrip('/')}/api/synthetic/inject"
    payload = {
        "attack_type": attack_type,
        "count": int(count),
        "delay_ms": int(delay_ms)
    }
    
    print(f"\n{YELLOW}[*] INITIATING EXPLOIT VECTOR: {BOLD}{attack_type.upper()}{RESET}")
    print(f"{DIM}[+] Target Endpoint: {endpoint}{RESET}")
    print(f"{DIM}[+] Payload Size: {count} Flow Vectors (78-Features CSE-CIC-IDS2018){RESET}")
    
    # Simulate high-tech exploit staging animation
    time.sleep(0.12)
    print(f"{CYAN}[~] Synthesizing TCP/IP flow headers & FFM spatial matrices...{RESET}")
    time.sleep(0.12)
    print(f"{MAGENTA}[~] Transmitting attack bursts across wiretap pipeline...{RESET}")
    
    try:
        req = urllib.request.Request(
            endpoint,
            data=json.dumps(payload).encode('utf-8'),
            headers={'Content-Type': 'application/json'}
        )
        with urllib.request.urlopen(req, timeout=4.0) as resp:
            data = json.loads(resp.read().decode('utf-8'))
            print(f"{GREEN}{BOLD}[OK] EXPLOIT INJECTED SUCCESSFULLY!{RESET}")
            print(f"{GREEN}[+] Status: {data.get('status')} | Attack: {data.get('attack_type')} | Packets: {data.get('count')}{RESET}")
            print(f"{RED}{BOLD}[!] CHECK YOUR CORTEX DASHBOARD — THREAT ALARMS SHOULD BE ACTIVE!{RESET}\n")
            return True
    except urllib.error.URLError as e:
        print(f"{RED}{BOLD}[ERR] INJECTION FAILED: Could not connect to {target_url}{RESET}")
        print(f"{RED}[!] Error: {e}{RESET}")
        print(f"{YELLOW}[i] Make sure CORTEX server is running (python -m uvicorn Api.main:app){RESET}\n")
        return False

def inject_killchain(target_url):
    print(f"\n{RED}{BOLD}[!] INITIATING 5-STAGE MITRE ATT&CK KILL-CHAIN SEQUENCE!{RESET}")
    print(f"{DIM}[+] Tactical multi-stage progression across CSE-CIC-IDS2018 profiles{RESET}\n")

    stages = [
        ("Reconnaissance (Benign Baseline)", "benign", 2, 40, CYAN),
        ("Credential Access (BruteForce SSH/FTP)", "bruteforce", 6, 50, YELLOW),
        ("Web Exploitation (SQLi / XSS Injection)", "webattack", 6, 50, MAGENTA),
        ("C2 Infiltration (Botnet Beaconing)", "botnet", 8, 50, RED),
        ("Denial of Service (DoS / DDoS Flood)", "dos", 15, 30, RED),
    ]

    for idx, (name, atk_type, count, delay, color) in enumerate(stages, 1):
        print(f"{color}[{idx}/5] {BOLD}Deploying {name}{RESET} ({count} flows)...", end="", flush=True)
        endpoint = f"{target_url.rstrip('/')}/api/synthetic/inject"
        payload = {"attack_type": atk_type, "count": count, "delay_ms": delay}
        try:
            req = urllib.request.Request(
                endpoint,
                data=json.dumps(payload).encode('utf-8'),
                headers={'Content-Type': 'application/json'}
            )
            with urllib.request.urlopen(req, timeout=5.0) as resp:
                data = json.loads(resp.read().decode('utf-8'))
                if atk_type == "benign":
                    print(f" {GREEN}[OK - TELEMETRY RECORDED]{RESET}")
                else:
                    print(f" {RED}{BOLD}[ALERT TRIGGERED // +{count} THREATS]{RESET}")
        except Exception as e:
            print(f" {RED}[ERR: {e}]{RESET}")
        time.sleep(0.7)

    print(f"\n{GREEN}{BOLD}[OK] COMPLETE 5-STAGE KILL-CHAIN DELIVERED!{RESET}")
    print(f"{RED}{BOLD}[!] CHECK CORTEX: Threat counter incremented by +35, Critical Alerts active!{RESET}\n")
    return True

def print_help():
    print(f"""
{WHITE}{BOLD}AVAILABLE COMMANDS:{RESET}
  {CYAN}dos{RESET}                 - Volumetric SYN-Flood Denial of Service
  {CYAN}bruteforce{RESET}          - SSH / FTP Credential Password Spraying
  {CYAN}botnet{RESET}              - Botnet C2 Infiltration Beaconing
  {CYAN}web{RESET}                 - SQL Injection / Web Application Exploit
  {CYAN}killchain{RESET}           - Automated 5-Stage MITRE Cyber Kill-Chain
  {CYAN}burst <type> <n>{RESET}    - Send specific burst (e.g. burst dos 30)
  {CYAN}target <url>{RESET}        - Change target server (default: {DEFAULT_TARGET})
  {CYAN}status{RESET}              - Query live CORTEX AI engine metrics
  {CYAN}help{RESET}                - Show this menu
  {CYAN}exit / quit{RESET}         - Exit terminal
""")

def interactive_shell(target_url):
    print(BANNER)
    print(f"{GREEN}[+] CORTEX Red-Team Shell Initialized.{RESET}")
    print(f"{DIM}[+] Target Host: {target_url} (Type 'help' for commands, 'exit' to quit){RESET}\n")

    while True:
        try:
            prompt = f"{RED}{BOLD}cortex-adversary{RESET}:{CYAN}~/exploits{RESET}# "
            cmd = input(prompt).strip()
            if not cmd:
                continue

            parts = cmd.split()
            base = parts[0].lower()

            if base in ['exit', 'quit', 'q']:
                print(f"{YELLOW}[*] Terminating exploit session. Goodbye.{RESET}")
                break
            elif base in ['help', '?']:
                print_help()
            elif base == 'clear':
                os.system('cls' if os.name == 'nt' else 'clear')
                print(BANNER)
            elif base in ['killchain', 'kill-chain']:
                inject_killchain(target_url)
            elif base == 'target':
                if len(parts) > 1:
                    target_url = parts[1]
                    if not target_url.startswith('http'):
                        target_url = f"http://{target_url}"
                    print(f"{GREEN}[+] Target updated to: {target_url}{RESET}")
                else:
                    print(f"{YELLOW}Current target: {target_url}{RESET}")
            elif base == 'status':
                try:
                    resp = urllib.request.urlopen(f"{target_url}/api/synthetic/status", timeout=2.0)
                    print(f"{CYAN}{resp.read().decode('utf-8')}{RESET}")
                except Exception as e:
                    print(f"{RED}[ERR] CORTEX offline: {e}{RESET}")
            elif base in ['burst']:
                if len(parts) < 3:
                    print(f"{YELLOW}[!] Usage: burst <dos | bruteforce | botnet | web> <count>{RESET}")
                    continue
                atk = parts[1].lower()
                count = int(parts[2]) if parts[2].isdigit() else 15
                inject_threat(target_url, atk, count)
            elif base in ['inject', 'exploit', 'attack']:
                if len(parts) < 2:
                    print(f"{YELLOW}[!] Usage: inject <dos | bruteforce | botnet | web>{RESET}")
                    continue
                atk = parts[1].lower()
                if atk in ['web', 'webattack', 'sqli', 'xss']:
                    atk = 'webattack'
                elif atk in ['bf', 'brute', 'bruteforce', 'ssh']:
                    atk = 'bruteforce'
                elif atk in ['bot', 'botnet', 'c2']:
                    atk = 'botnet'
                elif atk in ['dos', 'ddos', 'flood']:
                    atk = 'dos'
                count = int(parts[2]) if len(parts) > 2 and parts[2].isdigit() else 12
                inject_threat(target_url, atk, count)
            elif base in ['dos', 'bruteforce', 'botnet', 'web', 'webattack']:
                atk = 'webattack' if base in ['web', 'webattack'] else base
                count = int(parts[1]) if len(parts) > 1 and parts[1].isdigit() else 12
                inject_threat(target_url, atk, count)
            else:
                print(f"{RED}[!] Unknown command: '{cmd}'. Type 'help' for available attacks.{RESET}")
        except (KeyboardInterrupt, EOFError):
            print(f"\n{YELLOW}[*] Session closed.{RESET}")
            break

if __name__ == '__main__':
    target = DEFAULT_TARGET
    # Check if target flag passed in args
    for i, arg in enumerate(sys.argv):
        if arg in ['--target', '-t'] and i + 1 < len(sys.argv):
            target = sys.argv[i + 1]

    # Command line argument shortcuts
    if len(sys.argv) > 1 and not sys.argv[1].startswith('-'):
        action = sys.argv[1].lower()
        if action in ['killchain', 'kill-chain']:
            inject_killchain(target)
        else:
            if action in ['web', 'sqli']: action = 'webattack'
            elif action in ['brute', 'ssh']: action = 'bruteforce'
            elif action in ['c2', 'bot']: action = 'botnet'
            inject_threat(target, action)
    else:
        interactive_shell(target)
