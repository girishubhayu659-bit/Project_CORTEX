# capture/tshark_bridge.py
import pyshark
import asyncio

class CortexSniffer:
    def __init__(self, interface='Wi-Fi'):
        self.interface = interface

    async def start_capture(self, packet_callback):
        print(f"[CORTEX CAPTURE] Establishing wiretap on interface: {self.interface}...")
        try:
            capture = pyshark.LiveCapture(interface=self.interface, display_filter="tcp or udp")
            for packet in capture.sniff_continuously():
                try:
                    protocol = packet.transport_layer
                    flow_data = {
                        "src_ip": packet.ip.src,
                        "dst_ip": packet.ip.dst,
                        "src_port": int(packet[protocol].srcport),
                        "dst_port": int(packet[protocol].dstport),
                        "protocol": protocol.lower()
                    }
                    
                    # --- THE FIX: Removed 'await' ---
                    # The callback safely pushes data to the main thread without blocking
                    packet_callback(flow_data)
                    
                except AttributeError:
                    continue
        except Exception as e:
            print(f"[CORTEX FATAL] Network interface failed: {e}")