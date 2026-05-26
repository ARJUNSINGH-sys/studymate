# server/app.py
import os
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Request
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse, FileResponse
import asyncio

app = FastAPI()

# Serve frontend files from src directory
app.mount("/", StaticFiles(directory=os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "src"))), name="static")

# Global state
agents = {}
training = False
iteration = 0
global_loss = 0.5

# Simple training simulation (same as before)
async def training_loop():
    global training, iteration, global_loss
    while training:
        iteration += 1
        global_loss = max(0.01, global_loss * 0.95)
        # broadcast to all websockets
        await broadcast({"type": "globalLoss", "iteration": iteration, "loss": round(global_loss, 4)})
        if iteration >= 200:
            await stop_training()
        await asyncio.sleep(0.5)

async def broadcast(message: dict):
    dead = []
    for ws in agents.values():
        try:
            await ws.send_json(message)
        except Exception:
            dead.append(ws)
    for ws in dead:
        agents.pop(ws, None)

@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    agent_id = f"agent-{os.urandom(4).hex()}"
    agents[agent_id] = ws
    await ws.send_json({"type": "register", "id": agent_id})
    try:
        while True:
            data = await ws.receive_json()
            if data.get("type") == "status":
                # forward status to all
                await broadcast({"type": "status", "id": agent_id, "status": data.get("status"), "loss": data.get("loss")})
    except WebSocketDisconnect:
        agents.pop(agent_id, None)

@app.post("/start")
async def start():
    global training, iteration, global_loss
    if not training:
        training = True
        iteration = 0
        global_loss = 0.5
        asyncio.create_task(training_loop())
    return JSONResponse({"msg": "training started"})

@app.post("/stop")
async def stop():
    await stop_training()
    return JSONResponse({"msg": "training stopped"})

async def stop_training():
    global training
    training = False
    await broadcast({"type": "trainingStopped"})

# Endpoint to download latest checkpoint (if exists)
@app.get("/download")
def download_checkpoint():
    # Find the most recent model_*.pt file in server directory
    files = [f for f in os.listdir(os.path.abspath(os.path.dirname(__file__))) if f.startswith("model_") and f.endswith(".pt")]
    if not files:
        return JSONResponse({"error": "no checkpoint found"}, status_code=404)
    latest = sorted(files)[-1]
    return FileResponse(os.path.join(os.path.abspath(os.path.dirname(__file__)), latest), filename=latest)
