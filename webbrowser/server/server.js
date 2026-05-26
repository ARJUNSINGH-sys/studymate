// server/server.js
const express = require('express');
const http = require('http');
const path = require('path');
const { Server: WebSocketServer } = require('ws');
const routes = require('./routes');

const app = express();
app.use(express.json());
app.use('/api', routes);

// Serve static frontend (built output) if needed
app.use(express.static(path.join(__dirname, '..', 'dist')));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

let agents = {};
let training = false;
let iteration = 0;
let globalLoss = 0.5;

wss.on('connection', (ws) => {
  // Assign a random ID for each agent connecting via WebSocket (frontend agents)
  const agentId = `agent-${Math.random().toString(36).substr(2, 9)}`;
  agents[agentId] = { ws, status: 'connected', loss: null };
  // Notify frontend of registration
  ws.send(JSON.stringify({ type: 'register', id: agentId }));

  ws.on('message', (msg) => {
    // Expect JSON messages from agent (e.g., status updates)
    try {
      const data = JSON.parse(msg);
      if (data.type === 'status') {
        const a = agents[agentId];
        if (a) {
          a.status = data.status;
          a.loss = data.loss;
          // Broadcast to all clients for UI update
          broadcast({ type: 'status', id: agentId, status: a.status, loss: a.loss });
        }
      }
    } catch (e) { /* ignore malformed */ }
  });

  ws.on('close', () => {
    delete agents[agentId];
  });
});

function broadcast(msg) {
  const text = JSON.stringify(msg);
  Object.values(agents).forEach(({ ws }) => {
    if (ws.readyState === ws.OPEN) ws.send(text);
  });
}

// Simple simulation of training loop – updates global loss and informs clients
function startTraining() {
  if (training) return;
  training = true;
  iteration = 0;
  const interval = setInterval(() => {
    if (!training) { clearInterval(interval); return; }
    iteration += 1;
    // Fake loss decay
    globalLoss = Math.max(0.01, globalLoss * 0.95);
    broadcast({ type: 'globalLoss', iteration, loss: Number(globalLoss.toFixed(4)) });
    if (iteration >= 200) { // stop after 200 steps for demo
      stopTraining();
    }
  }, 500);
}

function stopTraining() {
  training = false;
  broadcast({ type: 'trainingStopped' });
}

// Expose control via HTTP routes (also used by frontend buttons)
app.post('/start', (req, res) => {
  startTraining();
  res.send('Training started');
});
app.post('/stop', (req, res) => {
  stopTraining();
  res.send('Training stopped');
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server listening on http://localhost:${PORT}`));
