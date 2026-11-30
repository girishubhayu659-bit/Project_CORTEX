import os
import sqlite3
import asyncio

# Absolute path guarantees cortex.db is always found regardless of launch cwd
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(BASE_DIR, "cortex.db")

async def init_db():
    """Boots up the SQLite Database and creates the tables if they are missing."""
    def _create_tables():
        conn = sqlite3.connect(DB_PATH, timeout=10.0)
        c = conn.cursor()
        c.execute('''
            CREATE TABLE IF NOT EXISTS threat_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                src_ip TEXT,
                dst_ip TEXT,
                src_port INTEGER,
                dst_port INTEGER,
                protocol TEXT,
                attack_type TEXT,
                severity TEXT,
                confidence REAL
            )
        ''')
        conn.commit()
        conn.close()
    
    # We run this asynchronously so it doesn't slow down the AI or the Wi-Fi sniffer
    await asyncio.to_thread(_create_tables)
    print(f"[CORTEX DB] Secure Database Core Initialized at {DB_PATH}")

async def log_threat(src_ip, dst_ip, src_port, dst_port, protocol, attack_type, severity, confidence):
    """Saves a detected attack permanently into the database."""
    def _insert():
        try:
            conn = sqlite3.connect(DB_PATH, timeout=5.0)
            c = conn.cursor()
            c.execute('''
                INSERT INTO threat_logs 
                (src_ip, dst_ip, src_port, dst_port, protocol, attack_type, severity, confidence)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ''', (src_ip, dst_ip, src_port, dst_port, protocol, attack_type, severity, confidence))
            conn.commit()
            conn.close()
        except Exception as e:
            print(f"[CORTEX DB ERROR] Failed to log threat: {e}")
        
    await asyncio.to_thread(_insert)
