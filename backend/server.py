from fastapi import FastAPI, APIRouter, WebSocket, WebSocketDisconnect
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import asyncio
import socket
import struct
import base64
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone
from collections import deque
import threading

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ESP32 Stream Configuration
ESP32_IP = os.environ.get('ESP32_IP', '192.168.4.1')
UDP_RECEIVE_PORT = int(os.environ.get('UDP_RECEIVE_PORT', '1234'))
UDP_COMMAND_PORT = int(os.environ.get('UDP_COMMAND_PORT', '1235'))
MAGIC_BYTES = bytes([0xAA, 0x55, 0xAA, 0x55])

# Global state for streaming
class StreamState:
    def __init__(self):
        self.frame_buffer = bytearray()
        self.expected_frame_size = 0
        self.current_frame_number = 0
        self.last_frame_time = datetime.now(timezone.utc)
        self.fps = 0.0
        self.latest_frame: Optional[bytes] = None
        self.connected_clients: List[WebSocket] = []
        self.is_receiving = False
        self.udp_socket: Optional[socket.socket] = None
        self.frame_queue = deque(maxlen=5)
        self.lock = threading.Lock()

stream_state = StreamState()

# Models
class StatusCheck(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StatusCheckCreate(BaseModel):
    client_name: str

class StreamConfig(BaseModel):
    esp32_ip: str = ESP32_IP
    udp_receive_port: int = UDP_RECEIVE_PORT
    udp_command_port: int = UDP_COMMAND_PORT

class StreamStats(BaseModel):
    fps: float
    frame_number: int
    is_receiving: bool
    connected_clients: int

# UDP Packet Handler
def handle_udp_packet(data: bytes):
    """Handle incoming UDP packet from ESP32-S3"""
    global stream_state
    
    with stream_state.lock:
        # Check for magic header bytes
        if len(data) >= 12 and data[:4] == MAGIC_BYTES:
            # Header packet: magic(4) + frame_num(4) + frame_size(4)
            frame_num = struct.unpack('<I', data[4:8])[0]
            frame_size = struct.unpack('<I', data[8:12])[0]
            
            stream_state.current_frame_number = frame_num
            stream_state.expected_frame_size = frame_size
            stream_state.frame_buffer = bytearray()
            logger.debug(f"New frame header: #{frame_num}, size: {frame_size}")
            return
        
        # Data packet - append to buffer
        stream_state.frame_buffer.extend(data)
        
        # Check if frame is complete
        if len(stream_state.frame_buffer) >= stream_state.expected_frame_size > 0:
            now = datetime.now(timezone.utc)
            time_diff = (now - stream_state.last_frame_time).total_seconds()
            if time_diff > 0:
                stream_state.fps = 1.0 / time_diff
            stream_state.last_frame_time = now
            
            # Store the complete frame
            frame_data = bytes(stream_state.frame_buffer[:stream_state.expected_frame_size])
            stream_state.latest_frame = frame_data
            stream_state.frame_queue.append(frame_data)
            
            logger.debug(f"Frame complete: #{stream_state.current_frame_number}, FPS: {stream_state.fps:.1f}")
            
            # Reset buffer
            stream_state.frame_buffer = bytearray()
            stream_state.expected_frame_size = 0

def udp_receiver_thread():
    """Background thread to receive UDP packets"""
    global stream_state
    
    try:
        stream_state.udp_socket = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        stream_state.udp_socket.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        stream_state.udp_socket.bind(('0.0.0.0', UDP_RECEIVE_PORT))
        stream_state.udp_socket.settimeout(1.0)
        stream_state.is_receiving = True
        
        logger.info(f"UDP Receiver started on port {UDP_RECEIVE_PORT}")
        
        while stream_state.is_receiving:
            try:
                data, addr = stream_state.udp_socket.recvfrom(65535)
                if data:
                    handle_udp_packet(data)
            except socket.timeout:
                continue
            except Exception as e:
                logger.error(f"UDP receive error: {e}")
                
    except Exception as e:
        logger.error(f"UDP Receiver thread error: {e}")
    finally:
        if stream_state.udp_socket:
            stream_state.udp_socket.close()
        stream_state.is_receiving = False

# Start UDP receiver on startup
udp_thread = None

@app.on_event("startup")
async def startup_event():
    global udp_thread
    udp_thread = threading.Thread(target=udp_receiver_thread, daemon=True)
    udp_thread.start()
    logger.info("ESP32-S3 Stream Server started")

@app.on_event("shutdown")
async def shutdown_event():
    global stream_state
    stream_state.is_receiving = False
    if stream_state.udp_socket:
        stream_state.udp_socket.close()
    client.close()
    logger.info("Server shutdown complete")

# API Routes
@api_router.get("/")
async def root():
    return {"message": "ESP32-S3 Live Stream Server"}

# Health endpoint for production deployment
@app.get("/health")
async def health_check():
    """Health check endpoint for Kubernetes"""
    return {"status": "healthy", "service": "esp32-stream-server"}

@api_router.get("/stream/stats", response_model=StreamStats)
async def get_stream_stats():
    """Get current stream statistics"""
    return StreamStats(
        fps=stream_state.fps,
        frame_number=stream_state.current_frame_number,
        is_receiving=stream_state.is_receiving,
        connected_clients=len(stream_state.connected_clients)
    )

@api_router.get("/stream/config", response_model=StreamConfig)
async def get_stream_config():
    """Get stream configuration"""
    return StreamConfig()

@api_router.post("/stream/config")
async def update_stream_config(config: StreamConfig):
    """Update stream configuration (requires restart)"""
    # Store in MongoDB for persistence
    await db.stream_config.update_one(
        {"_id": "default"},
        {"$set": config.model_dump()},
        upsert=True
    )
    return {"message": "Config updated. Restart server to apply changes."}

@api_router.post("/esp32/led")
async def toggle_led():
    """Send LED toggle command to ESP32"""
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.sendto(bytes([0x01]), (ESP32_IP, UDP_COMMAND_PORT))
        sock.close()
        return {"message": "LED command sent", "success": True}
    except Exception as e:
        logger.error(f"LED command error: {e}")
        return {"message": str(e), "success": False}

@api_router.post("/esp32/command")
async def send_command(command: int):
    """Send custom command to ESP32"""
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.sendto(bytes([command]), (ESP32_IP, UDP_COMMAND_PORT))
        sock.close()
        return {"message": f"Command {command} sent", "success": True}
    except Exception as e:
        logger.error(f"Command error: {e}")
        return {"message": str(e), "success": False}

@api_router.get("/stream/frame")
async def get_latest_frame():
    """Get the latest frame as base64 JPEG"""
    if stream_state.latest_frame:
        return {
            "frame": base64.b64encode(stream_state.latest_frame).decode('utf-8'),
            "frame_number": stream_state.current_frame_number,
            "fps": stream_state.fps
        }
    return {"frame": None, "frame_number": 0, "fps": 0}

# WebSocket for live streaming
@api_router.websocket("/ws/stream")
async def websocket_stream(websocket: WebSocket):
    """WebSocket endpoint for live video streaming"""
    await websocket.accept()
    stream_state.connected_clients.append(websocket)
    logger.info(f"WebSocket client connected. Total: {len(stream_state.connected_clients)}")
    
    last_frame_number = -1
    
    try:
        while True:
            # Send new frames to client
            if stream_state.latest_frame and stream_state.current_frame_number != last_frame_number:
                frame_data = {
                    "type": "frame",
                    "data": base64.b64encode(stream_state.latest_frame).decode('utf-8'),
                    "frame_number": stream_state.current_frame_number,
                    "fps": round(stream_state.fps, 1)
                }
                await websocket.send_json(frame_data)
                last_frame_number = stream_state.current_frame_number
            
            # Check for incoming messages (commands from client)
            try:
                data = await asyncio.wait_for(websocket.receive_json(), timeout=0.033)
                if data.get("type") == "led_toggle":
                    await toggle_led()
                elif data.get("type") == "command":
                    await send_command(data.get("value", 0))
            except asyncio.TimeoutError:
                pass
                
    except WebSocketDisconnect:
        logger.info("WebSocket client disconnected")
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
    finally:
        if websocket in stream_state.connected_clients:
            stream_state.connected_clients.remove(websocket)

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.model_dump()
    status_obj = StatusCheck(**status_dict)
    doc = status_obj.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    _ = await db.status_checks.insert_one(doc)
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks(limit: int = 50):
    """Get recent status checks with pagination (default: last 50)"""
    status_checks = await db.status_checks.find(
        {}, {"_id": 0}
    ).sort("timestamp", -1).limit(min(limit, 100)).to_list(100)
    for check in status_checks:
        if isinstance(check['timestamp'], str):
            check['timestamp'] = datetime.fromisoformat(check['timestamp'])
    return status_checks

# Include the router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)
