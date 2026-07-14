import sqlite3
import asyncio

# This will create/use the cortex.db file in your main folder
DB_PATH = "cortex.db"

async def init_db():
    """Boots up the SQLite Database and creates the tables if they are missing."""
    def _create_tables():
        conn = sqlite3.connect(DB_PATH)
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
    print("[CORTEX DB] Secure Database Core Initialized.")

async def log_threat(src_ip, dst_ip, src_port, dst_port, protocol, attack_type, severity, confidence):
    """Saves a detected attack permanently into the database."""
    def _insert():
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute('''
            INSERT INTO threat_logs 
            (src_ip, dst_ip, src_port, dst_port, protocol, attack_type, severity, confidence)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ''', (src_ip, dst_ip, src_port, dst_port, protocol, attack_type, severity, confidence))
        conn.commit()
        conn.close()
        
    await asyncio.to_thread(_insert)