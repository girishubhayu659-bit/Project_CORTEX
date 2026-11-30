# capture/tshark_bridge.py
import pyshark
import asyncio

class CortexSniffer:
    def __init__(self, interface='Wi-Fi'):
        self.interface = interface

    async def start_capture(self, packet_callback):
        print(f"[CORTEX CAPTURE] Establishing wiretap on interface: {self.interface}...")
        while True:
            try:
                capture = pyshark.LiveCapture(interface=self.interface, display_filter="tcp or udp")
                # Continuous packet stream with auto-recovery on pipe blip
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
                        
                        # Pushes packet to async loop in real time
                        packet_callback(flow_data)
                        
                    except (AttributeError, KeyError):
                        continue
            except Exception as e:
                print(f"[CORTEX CAPTURE] Live sniffer recovered from pipe blip ({e}). Resuming in 2s...")
                await asyncio.sleep(2)
