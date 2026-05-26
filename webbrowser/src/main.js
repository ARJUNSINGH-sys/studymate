// src/main.js
import './assets/styles.css';

// Simple agent representation
class Agent {
  constructor(id) {
    this.id = id;
    this.status = 'idle';
    this.metrics = { loss: null };
  }
}

const agents = {};
const dashboard = document.getElementById('dashboard');
const lossChartCtx = document.getElementById('lossChart').getContext('2d');
let lossChart = null;

function renderAgentCard(agent) {
  const card = document.createElement('div');
  card.className = 'agent-card';
  card.id = `agent-${agent.id}`;
  card.innerHTML = `
    <h3>Agent ${agent.id}</h3>
    <p>Status: <span class="status">${agent.status}</span></p>
    <p>Loss: <span class="loss">${agent.metrics.loss ?? '-'} </span></p>
  `;
  dashboard.appendChild(card);
}

function updateAgentCard(agent) {
  const card = document.getElementById(`agent-${agent.id}`);
  if (!card) return;
  card.querySelector('.status').textContent = agent.status;
  card.querySelector('.loss').textContent = agent.metrics.loss ?? '-';
}

function initChart() {
  lossChart = new Chart(lossChartCtx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        label: 'Global Loss',
        data: [],
        borderColor: 'hsl(260,80%,60%)',
        backgroundColor: 'hsla(260,80%,60%,0.2)',
        fill: true,
        tension: 0.3,
      }]
    },
    options: {
      responsive: true,
      scales: {
        x: { display: true, title: { display: true, text: 'Iteration' } },
        y: { display: true, title: { display: true, text: 'Loss' } }
      }
    }
  });
}

function addLossPoint(iter, loss) {
  if (!lossChart) return;
  lossChart.data.labels.push(iter);
  lossChart.data.datasets[0].data.push(loss);
  lossChart.update();
}

// WebSocket connection to backend
const socket = new WebSocket('ws://localhost:8000/ws');

socket.addEventListener('open', () => {
  console.log('WebSocket connected');
});

socket.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.type === 'register') {
    const agent = new Agent(msg.id);
    agents[msg.id] = agent;
    renderAgentCard(agent);
  } else if (msg.type === 'status') {
    const agent = agents[msg.id];
    if (agent) {
      agent.status = msg.status;
      agent.metrics.loss = msg.loss;
      updateAgentCard(agent);
    }
  } else if (msg.type === 'globalLoss') {
    addLossPoint(msg.iteration, msg.loss);
  }
});

// Controls
document.getElementById('startBtn').addEventListener('click', () => {
  fetch('http://localhost:3000/start', { method: 'POST' })
    .then(res => res.text())
    .then(txt => console.log(txt));
});

document.getElementById('stopBtn').addEventListener('click', () => {
  fetch('http://localhost:3000/stop', { method: 'POST' })
    .then(res => res.text())
    .then(txt => console.log(txt));
});

// Init
initChart();
