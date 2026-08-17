// StudyMate LMS — State-of-the-Art SPA Client Logic

let activeSubjectId = null;
let activeSubjectData = null;
let ingestedDataCache = null;

document.addEventListener("DOMContentLoaded", () => {
  loadSubjects();
});

// View Navigation
function switchView(viewId) {
  document.querySelectorAll(".view-pane").forEach(p => p.classList.remove("active"));
  document.querySelectorAll(".nav-link").forEach(l => l.classList.remove("active"));

  const targetPane = document.getElementById(`view-${viewId}`);
  if (targetPane) targetPane.classList.add("active");

  const targetNav = document.getElementById(`nav-${viewId}`);
  if (targetNav) targetNav.classList.add("active");

  if (viewId === "dashboard") {
    loadSubjects();
  } else if (viewId === "revision") {
    loadRevision();
  }
}

// Toast Notification Helper
function showToast(message, icon = "✓") {
  const container = document.getElementById("toast-box");
  const toast = document.createElement("div");
  toast.className = "toast-msg";
  toast.innerHTML = `<span>${icon}</span> <span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transition = "opacity 0.3s";
    setTimeout(() => toast.remove(), 300);
  }, 2500);
}

// ---------------- DASHBOARD ---------------- //
async function loadSubjects() {
  const container = document.getElementById("subjects-container");
  container.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:3rem; color:var(--text-sub);">Loading learning tracks...</div>`;

  try {
    const res = await fetch("/api/subjects");
    const subjects = await res.json();

    document.getElementById("stat-subjects").textContent = subjects.length;
    let totalChapters = 0;
    subjects.forEach(s => totalChapters += (s.chapters_count || 0));
    document.getElementById("stat-chapters").textContent = totalChapters;

    if (subjects.length === 0) {
      container.innerHTML = `
        <div class="empty-banner">
          <div class="empty-icon">📚</div>
          <h3 style="font-size:1.25rem; font-weight:800; color:#fff; margin-bottom:0.35rem;">No Learning Tracks Created</h3>
          <p style="color:var(--text-sub); font-size:0.9rem; max-width:440px; margin:0 auto 1.5rem;">
            Click <strong>"+ Add Subject"</strong> to build your first subject track or extract a curriculum from any web URL.
          </p>
          <button class="btn btn-indigo" onclick="openSubjectModal()">+ Add Custom Subject</button>
        </div>
      `;
      return;
    }

    container.innerHTML = subjects.map(s => `
      <div class="card-item" onclick="openSubject('${s.id}')">
        <div>
          <div class="card-meta">
            <span class="tag-badge">${s.chapters_count || 0} Chapters &bull; ${s.topics_count || 0} Topics</span>
            <button class="icon-del" onclick="deleteSubject(event, '${s.id}')" title="Delete Track">&times; Delete</button>
          </div>
          <h3 class="item-title">${escapeHtml(s.name)}</h3>
          <p class="item-desc">${escapeHtml(s.description || 'Custom learning track.')}</p>
        </div>
        <div class="card-cta">
          <span>Open Track & AI Chat</span>
          <span>&rarr;</span>
        </div>
      </div>
    `).join("");

  } catch (err) {
    console.error("Error loading subjects:", err);
    container.innerHTML = `<div style="grid-column:1/-1; color:var(--accent-rose);">Failed to connect to backend database.</div>`;
  }
}

function openSubjectModal() {
  document.getElementById("modal-add").classList.add("active");
}

function closeSubjectModal() {
  document.getElementById("modal-add").classList.remove("active");
  document.getElementById("add-name").value = "";
  document.getElementById("add-desc").value = "";
}

async function submitNewSubject(e) {
  e.preventDefault();
  const name = document.getElementById("add-name").value.trim();
  const desc = document.getElementById("add-desc").value.trim();

  if (!name) return;

  try {
    const res = await fetch("/api/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name,
        description: desc,
        chapters: [
          {
            name: "Chapter 1: Foundations",
            topics: ["Introduction & Key Principles", "Core Workflows"]
          },
          {
            name: "Chapter 2: Advanced Topics",
            topics: ["Optimization", "Practice Exercises"]
          }
        ]
      })
    });

    if (res.ok) {
      closeSubjectModal();
      showToast(`Created track "${name}"`);
      loadSubjects();
    }
  } catch (err) {
    console.error("Error creating subject:", err);
  }
}

async function deleteSubject(e, id) {
  e.stopPropagation();
  if (!confirm("Are you sure you want to delete this learning track?")) return;

  try {
    const res = await fetch(`/api/subjects/${id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Subject deleted", "🗑️");
      loadSubjects();
    }
  } catch (err) {
    console.error("Error deleting subject:", err);
  }
}

// ---------------- SUBJECT DETAIL & AI CHAT ---------------- //
async function openSubject(id) {
  activeSubjectId = id;
  switchView("subject-detail");

  document.getElementById("detail-title").textContent = "Loading...";
  document.getElementById("detail-desc").textContent = "";
  document.getElementById("chapters-container").innerHTML = `<div style="padding:3rem; text-align:center; color:var(--text-sub);">Loading course curriculum...</div>`;

  try {
    const res = await fetch(`/api/subjects/${id}`);
    const data = await res.json();
    activeSubjectData = data;

    document.getElementById("detail-title").textContent = data.name;
    document.getElementById("detail-desc").textContent = data.description || "Course Curriculum & Isolated AI Chat";
    document.getElementById("chat-sub-tag").textContent = `subject_id: ${id.slice(0, 8)}...`;

    renderCurriculum(data.chapters || []);
    loadChat(id);
  } catch (err) {
    console.error("Error opening subject:", err);
  }
}

function renderCurriculum(chapters) {
  const container = document.getElementById("chapters-container");
  if (chapters.length === 0) {
    container.innerHTML = `<div style="padding:3rem; text-align:center; color:var(--text-sub);">No chapters found in this track.</div>`;
    return;
  }

  container.innerHTML = chapters.map((ch, idx) => `
    <div class="chapter-card">
      <div class="chapter-heading">
        <span class="chapter-idx">${idx + 1}</span>
        ${escapeHtml(ch.name)}
      </div>

      <div>
        ${(ch.topics || []).map(t => `
          <div class="topic-card">
            <div class="topic-title">${escapeHtml(t.name)}</div>
            ${(t.questions || []).map(q => `
              <div class="question-card">
                <div class="q-prompt">Q: ${escapeHtml(q.text)}</div>
                <div class="q-solution">A: ${escapeHtml(q.answer)}</div>
                <button class="btn-mistake" onclick="logMistake('${q.id}')">
                  Log Mistake (FSRS)
                </button>
              </div>
            `).join("")}
          </div>
        `).join("")}
      </div>
    </div>
  `).join("");
}

function switchDetailTab(tab) {
  document.getElementById("seg-curriculum").classList.remove("active");
  document.getElementById("seg-chat").classList.remove("active");
  document.getElementById("pane-curriculum").style.display = "none";
  document.getElementById("pane-chat").style.display = "none";

  document.getElementById(`seg-${tab}`).classList.add("active");
  document.getElementById(`pane-${tab}`).style.display = "block";
}

async function loadChat(id) {
  const container = document.getElementById("chat-messages-box");
  container.innerHTML = "";

  try {
    const res = await fetch(`/api/chat?subject_id=${encodeURIComponent(id)}`);
    const messages = await res.json();

    if (messages.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:4rem; color:var(--text-sub);">
          <div style="font-size:2.5rem; margin-bottom:0.5rem;">💬</div>
          <div style="font-weight:700; color:#fff; font-size:1.1rem;">Context Isolated AI Assistant</div>
          <div style="font-size:0.85rem; margin-top:0.25rem;">All responses are strictly scoped to ${activeSubjectData ? escapeHtml(activeSubjectData.name) : 'this subject'}.</div>
        </div>
      `;
      return;
    }

    container.innerHTML = messages.map(m => `
      <div class="chat-message ${m.role === 'user' ? 'user' : 'assistant'}">
        <div style="font-size:0.65rem; opacity:0.75; font-family:var(--font-mono); margin-bottom:0.25rem;">
          ${m.role === 'user' ? 'local_admin' : 'Subject AI Assistant'}
        </div>
        ${escapeHtml(m.content)}
      </div>
    `).join("");

    container.scrollTop = container.scrollHeight;
  } catch (err) {
    console.error("Error loading chat:", err);
  }
}

async function postChatMessage(e) {
  e.preventDefault();
  const input = document.getElementById("chat-text-input");
  const text = input.value.trim();
  if (!text || !activeSubjectId) return;

  input.value = "";

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subject_id: activeSubjectId,
        content: text
      })
    });

    if (res.ok) {
      loadChat(activeSubjectId);
    }
  } catch (err) {
    console.error("Error posting chat message:", err);
  }
}

// ---------------- WEB COURSE INGESTION ---------------- //
async function executeIngest(e) {
  e.preventDefault();
  const url = document.getElementById("ingest-url-field").value.trim();
  const btn = document.getElementById("ingest-submit-btn");
  const card = document.getElementById("ingest-preview-card");

  if (!url) return;

  btn.disabled = true;
  btn.textContent = "Scraping...";
  card.style.display = "none";

  try {
    const res = await fetch("/api/ingest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: url })
    });

    const data = await res.json();
    ingestedDataCache = data;

    document.getElementById("preview-title").textContent = data.title;
    document.getElementById("preview-desc").textContent = data.description;

    document.getElementById("preview-chapters").innerHTML = (data.chapters || []).map((ch, idx) => `
      <div class="chapter-card" style="margin-top:1rem;">
        <div class="chapter-heading">
          <span class="chapter-idx">${idx + 1}</span>
          ${escapeHtml(ch.name)}
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:0.4rem; margin-top:0.5rem;">
          ${(ch.topics || []).map(t => `<span class="tag-badge">${escapeHtml(t)}</span>`).join("")}
        </div>
      </div>
    `).join("");

    card.style.display = "block";
    showToast("Curriculum extracted!");
  } catch (err) {
    alert("Failed to scrape URL.");
  } finally {
    btn.disabled = false;
    btn.textContent = "Extract Curriculum";
  }
}

async function saveIngestedSubject() {
  if (!ingestedDataCache) return;

  try {
    const res = await fetch("/api/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: ingestedDataCache.title,
        description: ingestedDataCache.description,
        chapters: ingestedDataCache.chapters
      })
    });

    if (res.ok) {
      showToast(`Saved "${ingestedDataCache.title}" to subjects!`);
      switchView("dashboard");
    }
  } catch (err) {
    alert("Error saving subject to database.");
  }
}

// ---------------- FSRS REVISION ---------------- //
async function loadRevision() {
  const container = document.getElementById("revision-container");
  container.innerHTML = `<div style="text-align:center; padding:3rem; color:var(--text-sub);">Querying FSRS due flashcards...</div>`;

  try {
    const res = await fetch("/api/mistakes?dueOnly=true");
    const items = await res.json();

    if (items.length === 0) {
      container.innerHTML = `
        <div class="empty-banner">
          <div class="empty-icon">🎉</div>
          <h3 style="font-size:1.25rem; font-weight:800; color:#fff; margin-bottom:0.35rem;">Revision Queue Completed</h3>
          <p style="color:var(--text-sub); font-size:0.9rem;">You have 0 pending flashcard items due for review right now.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = items.map(item => `
      <div class="flashcard-card">
        <div style="display:flex; justify-content:space-between; font-size:0.75rem; color:var(--text-muted); margin-bottom:0.5rem;">
          <span>${escapeHtml(item.question.subject_name || 'Subject')} &bull; ${escapeHtml(item.question.topic_name || 'Topic')}</span>
          <span>Stability: ${item.stability.toFixed(2)}</span>
        </div>
        <div class="fc-prompt">Q: ${escapeHtml(item.question.text)}</div>
        <div id="fc-ans-${item.id}" className="fc-solution" style="display:none;">
          <strong>Answer:</strong> ${escapeHtml(item.question.answer)}
        </div>
        <div id="fc-act-${item.id}">
          <button class="btn btn-glass" style="width:100%;" onclick="revealSolution('${item.id}')">Reveal Answer</button>
        </div>
      </div>
    `).join("");
  } catch (err) {
    console.error("Error loading revision items:", err);
  }
}

function revealSolution(id) {
  document.getElementById(`fc-ans-${id}`).style.display = "block";
  document.getElementById(`fc-act-${id}`).innerHTML = `
    <div style="font-size:0.75rem; text-align:center; color:var(--text-muted); margin-bottom:0.5rem;">Rate your recall accuracy:</div>
    <div class="ratings-row">
      <button class="rate-btn r-again" onclick="rateFlashcard('${id}', 1)">1. Again</button>
      <button class="rate-btn r-hard" onclick="rateFlashcard('${id}', 2)">2. Hard</button>
      <button class="rate-btn r-good" onclick="rateFlashcard('${id}', 3)">3. Good</button>
      <button class="rate-btn r-easy" onclick="rateFlashcard('${id}', 4)">4. Easy</button>
    </div>
  `;
}

async function logMistake(qId) {
  try {
    const res = await fetch("/api/mistakes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question_id: qId, rating: 1 })
    });
    if (res.ok) {
      showToast("Logged to FSRS Revision Queue!", "📌");
    }
  } catch (err) {
    console.error("Error logging mistake:", err);
  }
}

async function rateFlashcard(itemId, rating) {
  try {
    const res = await fetch("/api/mistakes?dueOnly=true");
    const items = await res.json();
    const target = items.find(i => i.id === itemId);
    if (!target) return;

    await fetch("/api/mistakes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question_id: target.question_id, rating: rating })
    });

    showToast("Updated memory rating!");
    loadRevision();
  } catch (err) {
    console.error("Error rating flashcard:", err);
  }
}

function escapeHtml(str) {
  if (!str) return "";
  return str.replace(/[&<>"']/g, function(m) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m];
  });
}
