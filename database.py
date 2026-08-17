import sqlite3
import uuid
import heapq
import json
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional

DB_FILE = "studymate.db"

def get_db():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    cursor = conn.cursor()

    # Subjects Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS subjects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        created_at TEXT NOT NULL
    );
    """)

    # Chapters Table (with Chapter-End Exam)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS chapters (
        id TEXT PRIMARY KEY,
        subject_id TEXT NOT NULL,
        name TEXT NOT NULL,
        chapter_order INTEGER DEFAULT 0,
        chapter_exam TEXT,
        FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
    );
    """)

    try:
        cursor.execute("ALTER TABLE chapters ADD COLUMN chapter_exam TEXT;")
    except Exception:
        pass

    # Topics Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS topics (
        id TEXT PRIMARY KEY,
        chapter_id TEXT NOT NULL,
        name TEXT NOT NULL,
        topic_order INTEGER DEFAULT 0,
        FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
    );
    """)

    # Subsections Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS subsections (
        id TEXT PRIMARY KEY,
        topic_id TEXT NOT NULL,
        name TEXT NOT NULL,
        subsection_order INTEGER DEFAULT 0,
        theory TEXT,
        hands_on TEXT,
        reading_guide TEXT,
        FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE
    );
    """)

    for col in ["theory", "hands_on", "reading_guide", "expectations", "debate_history", "mistakes_analysis"]:
        try:
            cursor.execute(f"ALTER TABLE subsections ADD COLUMN {col} TEXT;")
        except Exception:
            pass

    # Questions Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS questions (
        id TEXT PRIMARY KEY,
        topic_id TEXT,
        subsection_id TEXT,
        text TEXT NOT NULL,
        answer TEXT NOT NULL,
        FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE,
        FOREIGN KEY (subsection_id) REFERENCES subsections(id) ON DELETE CASCADE
    );
    """)

    try:
        cursor.execute("ALTER TABLE questions ADD COLUMN subsection_id TEXT;")
    except Exception:
        pass

    # Mistake Logs Table (FSRS Spaced Repetition)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS mistake_logs (
        id TEXT PRIMARY KEY,
        question_id TEXT NOT NULL,
        user_id TEXT DEFAULT 'local_admin',
        stability REAL DEFAULT 1.0,
        difficulty REAL DEFAULT 5.0,
        due_date TEXT NOT NULL,
        mistakes_count INTEGER DEFAULT 1,
        created_at TEXT NOT NULL,
        FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
    );
    """)

    # Exam Submissions Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS exam_submissions (
        id TEXT PRIMARY KEY,
        chapter_id TEXT NOT NULL,
        user_id TEXT DEFAULT 'local_admin',
        answers TEXT NOT NULL,
        score INTEGER DEFAULT 0,
        total INTEGER DEFAULT 0,
        grade_feedback TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
    );
    """)

    # Board Layouts Table for Amphi Infinite Board Persistence
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS board_layouts (
        id TEXT PRIMARY KEY,
        subject_id TEXT,
        subsection_id TEXT,
        user_id TEXT DEFAULT 'local_admin',
        layout_data TEXT NOT NULL,
        updated_at TEXT NOT NULL
    );
    """)

    # Subject & Subsection Multimodal Resources Table (PDF, PPT, Books, Web links, Images)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS subject_resources (
        id TEXT PRIMARY KEY,
        subject_id TEXT,
        subsection_id TEXT,
        user_id TEXT DEFAULT 'local_admin',
        title TEXT NOT NULL,
        resource_type TEXT NOT NULL,
        url TEXT NOT NULL,
        notes TEXT,
        created_at TEXT NOT NULL
    );
    """)

    # Chat Messages Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS chat_messages (
        id TEXT PRIMARY KEY,
        subject_id TEXT NOT NULL,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
    );
    """)

    # Routine & Time Scheduler Tables
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS routine_events (
        id TEXT PRIMARY KEY,
        user_id TEXT DEFAULT 'local_admin',
        title TEXT NOT NULL,
        event_type TEXT NOT NULL,
        day_of_week TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        notes TEXT
    );
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS semester_context (
        user_id TEXT PRIMARY KEY,
        workload_level TEXT DEFAULT 'medium',
        notes TEXT
    );
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS schedule_blocks (
        id TEXT PRIMARY KEY,
        user_id TEXT DEFAULT 'local_admin',
        time_slot TEXT NOT NULL,
        block_type TEXT NOT NULL,
        subject_name TEXT,
        task_description TEXT NOT NULL,
        is_completed INTEGER DEFAULT 0,
        date_str TEXT NOT NULL
    );
    """)

    # AI Tutors Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS ai_tutors (
        id TEXT PRIMARY KEY,
        user_id TEXT DEFAULT 'local_admin',
        name TEXT NOT NULL,
        personality TEXT NOT NULL,
        prompt TEXT NOT NULL,
        avatar TEXT DEFAULT '🤖'
    );
    """)

    # Todo Items Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS todo_items (
        id TEXT PRIMARY KEY,
        user_id TEXT DEFAULT 'local_admin',
        subject_id TEXT NOT NULL,
        text TEXT NOT NULL,
        completed INTEGER DEFAULT 0,
        created_at TEXT NOT NULL
    );
    """)

    # Scratchpad Notes Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS user_scratchpads (
        id TEXT PRIMARY KEY,
        user_id TEXT DEFAULT 'local_admin',
        subject_id TEXT,
        subsection_id TEXT,
        content TEXT NOT NULL,
        updated_at TEXT NOT NULL
    );
    """)

    # Exam Submissions Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS exam_submissions (
        id TEXT PRIMARY KEY,
        user_id TEXT DEFAULT 'local_admin',
        chapter_id TEXT NOT NULL,
        score REAL NOT NULL,
        grade TEXT NOT NULL,
        feedback TEXT NOT NULL,
        submitted_at TEXT NOT NULL
    );
    """)

    conn.commit()
    conn.close()

def get_all_subjects() -> List[Dict[str, Any]]:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM subjects ORDER BY datetime(created_at) DESC")
    rows = cursor.fetchall()
    
    result = []
    for r in rows:
        subject_id = r["id"]
        cursor.execute("SELECT COUNT(*) as c FROM chapters WHERE subject_id = ?", (subject_id,))
        c_count = cursor.fetchone()["c"]
        
        cursor.execute("""
            SELECT COUNT(*) as t FROM topics 
            JOIN chapters ON topics.chapter_id = chapters.id 
            WHERE chapters.subject_id = ?
        """, (subject_id,))
        t_count = cursor.fetchone()["t"]

        result.append({
            "id": r["id"],
            "name": r["name"],
            "description": r["description"],
            "created_at": r["created_at"],
            "chapters_count": c_count,
            "topics_count": t_count
        })
    conn.close()
    return result

def create_subject(name: str, description: str = "", chapters_data: List[Dict[str, Any]] = None) -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()

    subject_id = str(uuid.uuid4())
    now_str = datetime.now().isoformat()

    cursor.execute(
        "INSERT INTO subjects (id, name, description, created_at) VALUES (?, ?, ?, ?)",
        (subject_id, name, description, now_str)
    )
    conn.commit()
    conn.close()

    if chapters_data:
        for c_idx, ch in enumerate(chapters_data):
            add_chapter_to_subject(subject_id, ch.get("name", f"Chapter {c_idx+1}"), ch.get("topics", []))

    return get_subject_by_id(subject_id)

def add_chapter_to_subject(subject_id: str, chapter_name: str, topics_data: List[Any] = None) -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT MAX(chapter_order) as m FROM chapters WHERE subject_id = ?", (subject_id,))
    row = cursor.fetchone()
    max_order = (row["m"] or 0) + 1

    chapter_id = str(uuid.uuid4())
    cursor.execute(
        "INSERT INTO chapters (id, subject_id, name, chapter_order) VALUES (?, ?, ?, ?)",
        (chapter_id, subject_id, chapter_name, max_order)
    )

    if topics_data:
        for t_idx, top in enumerate(topics_data):
            topic_id = str(uuid.uuid4())
            if isinstance(top, str):
                top_name = top
                subsections = []
            else:
                top_name = top.get("name", f"Topic {t_idx+1}")
                subsections = top.get("subsections", top.get("topics", []))

            cursor.execute(
                "INSERT INTO topics (id, chapter_id, name, topic_order) VALUES (?, ?, ?, ?)",
                (topic_id, chapter_id, top_name, t_idx + 1)
            )

            for s_idx, sub in enumerate(subsections):
                sub_id = str(uuid.uuid4())
                if isinstance(sub, str):
                    sub_title = sub
                    questions = []
                    theory = f"### Concept Overview\nDetailed analysis and fundamental theory behind **{sub_title}**."
                    hands_on = f"### Practical Hands-On Exercise\n1. Analyze core mechanics of {sub_title}.\n2. Build a working prototype.\n3. Benchmark performance."
                    reading_guide = f"### Study Roadmap & Flow\n- **Where to Read**: Standard Docs.\n- **Recommended Video**: '{sub_title} deep dive'."
                else:
                    sub_title = sub.get("name", f"Subsection {s_idx+1}")
                    questions = sub.get("questions", [])
                    theory = sub.get("theory", f"### Concept Overview\nDetailed analysis of **{sub_title}**.")
                    hands_on = sub.get("hands_on", f"### Practical Hands-On Exercise\n1. Code a sample project for {sub_title}.")
                    reading_guide = sub.get("reading_guide", f"### Study Roadmap & Flow\n- **Where to Read**: Official Docs.")

                cursor.execute(
                    "INSERT INTO subsections (id, topic_id, name, subsection_order, theory, hands_on, reading_guide) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (sub_id, topic_id, sub_title, s_idx + 1, theory, hands_on, reading_guide)
                )

                for q in questions:
                    q_id = str(uuid.uuid4())
                    q_text = q.get("text", f"What is the core principle of '{sub_title}'?") if isinstance(q, dict) else str(q)
                    q_ans = q.get("answer", f"Key mechanism of {sub_title}.") if isinstance(q, dict) else f"Foundational concept of {sub_title}."
                    cursor.execute(
                        "INSERT INTO questions (id, topic_id, subsection_id, text, answer) VALUES (?, ?, ?, ?, ?)",
                        (q_id, topic_id, sub_id, q_text, q_ans)
                    )

    conn.commit()
    conn.close()
    return get_subject_by_id(subject_id)

def update_chapter_exam(chapter_id: str, exam_json: str) -> bool:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("UPDATE chapters SET chapter_exam = ? WHERE id = ?", (exam_json, chapter_id))
    conn.commit()
    affected = cursor.rowcount
    conn.close()
    return affected > 0

def add_topic_to_chapter(chapter_id: str, topic_name: str, subsections: List[Any] = None) -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT MAX(topic_order) as m FROM topics WHERE chapter_id = ?", (chapter_id,))
    row = cursor.fetchone()
    max_order = (row["m"] or 0) + 1

    topic_id = str(uuid.uuid4())
    cursor.execute(
        "INSERT INTO topics (id, chapter_id, name, topic_order) VALUES (?, ?, ?, ?)",
        (topic_id, chapter_id, topic_name, max_order)
    )

    if subsections:
        for s_idx, sub in enumerate(subsections):
            sub_id = str(uuid.uuid4())
            sub_title = sub if isinstance(sub, str) else sub.get("name", f"Subsection {s_idx+1}")
            theory = f"### Concept Overview\nTheory explanation for **{sub_title}**."
            hands_on = f"### Practical Exercise\nBuild prototype testing {sub_title}."
            reading_guide = f"### Reading Roadmap\n- Read docs for {sub_title}."
            cursor.execute(
                "INSERT INTO subsections (id, topic_id, name, subsection_order, theory, hands_on, reading_guide) VALUES (?, ?, ?, ?, ?, ?, ?)",
                (sub_id, topic_id, sub_title, s_idx + 1, theory, hands_on, reading_guide)
            )

    conn.commit()
    conn.close()
    return {"status": "success", "topic_id": topic_id}

def delete_chapter(chapter_id: str) -> bool:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM chapters WHERE id = ?", (chapter_id,))
    conn.commit()
    affected = cursor.rowcount
    conn.close()
    return affected > 0

def add_subsection_to_topic(topic_id: str, subsection_name: str, theory: str = "", hands_on: str = "", reading_guide: str = "") -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT MAX(subsection_order) as m FROM subsections WHERE topic_id = ?", (topic_id,))
    row = cursor.fetchone()
    max_order = (row["m"] or 0) + 1

    sub_id = str(uuid.uuid4())
    t_text = theory or f"### Concept Overview\nTheory explanation for **{subsection_name}**."
    h_text = hands_on or f"### Hands-On Lab\n1. Setup local sandbox.\n2. Implement {subsection_name}.\n3. Verify output."
    r_text = reading_guide or f"### Study Roadmap\n- **Where to read**: Official docs for {subsection_name}."

    cursor.execute(
        "INSERT INTO subsections (id, topic_id, name, subsection_order, theory, hands_on, reading_guide) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (sub_id, topic_id, subsection_name, max_order, t_text, h_text, r_text)
    )

    conn.commit()
    conn.close()
    return {"status": "success", "subsection_id": sub_id}

def update_subsection_content(subsection_id: str, theory: str = None, hands_on: str = None, reading_guide: str = None) -> bool:
    conn = get_db()
    cursor = conn.cursor()
    
    updates = []
    params = []
    if theory is not None:
        updates.append("theory = ?")
        params.append(theory)
    if hands_on is not None:
        updates.append("hands_on = ?")
        params.append(hands_on)
    if reading_guide is not None:
        updates.append("reading_guide = ?")
        params.append(reading_guide)

    if not updates:
        conn.close()
        return False

    params.append(subsection_id)
    sql = f"UPDATE subsections SET {', '.join(updates)} WHERE id = ?"
    cursor.execute(sql, tuple(params))
    conn.commit()
    affected = cursor.rowcount
    conn.close()
    return affected > 0

def update_subsection_expectations(subsection_id: str, expectations: str = None, debate_history: str = None) -> bool:
    conn = get_db()
    cursor = conn.cursor()
    
    updates = []
    params = []
    if expectations is not None:
        updates.append("expectations = ?")
        params.append(expectations)
    if debate_history is not None:
        updates.append("debate_history = ?")
        params.append(debate_history)

    if not updates:
        conn.close()
        return False

    params.append(subsection_id)
    sql = f"UPDATE subsections SET {', '.join(updates)} WHERE id = ?"
    cursor.execute(sql, tuple(params))
    conn.commit()
    affected = cursor.rowcount
    conn.close()
    return affected > 0

def update_subsection_mistakes_analysis(subsection_id: str, analysis: str) -> bool:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("UPDATE subsections SET mistakes_analysis = ? WHERE id = ?", (analysis, subsection_id))
    conn.commit()
    affected = cursor.rowcount
    conn.close()
    return affected > 0

def delete_topic(topic_id: str) -> bool:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM topics WHERE id = ?", (topic_id,))
    conn.commit()
    affected = cursor.rowcount
    conn.close()
    return affected > 0

def add_question_to_subsection(subsection_id: str, text: str, answer: str) -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()
    q_id = str(uuid.uuid4())
    
    cursor.execute("SELECT topic_id FROM subsections WHERE id = ?", (subsection_id,))
    row = cursor.fetchone()
    topic_id = row["topic_id"] if row else None

    cursor.execute(
        "INSERT INTO questions (id, topic_id, subsection_id, text, answer) VALUES (?, ?, ?, ?, ?)",
        (q_id, topic_id, subsection_id, text, answer)
    )
    conn.commit()
    conn.close()
    return {"status": "success", "question_id": q_id, "text": text, "answer": answer}

def delete_subsection(subsection_id: str) -> bool:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM subsections WHERE id = ?", (subsection_id,))
    conn.commit()
    affected = cursor.rowcount
    conn.close()
    return affected > 0

def delete_question(question_id: str) -> bool:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM questions WHERE id = ?", (question_id,))
    conn.commit()
    affected = cursor.rowcount
    conn.close()
    return affected > 0

def get_subject_by_id(subject_id: str) -> Optional[Dict[str, Any]]:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM subjects WHERE id = ?", (subject_id,))
    s_row = cursor.fetchone()
    if not s_row:
        conn.close()
        return None

    cursor.execute("SELECT * FROM chapters WHERE subject_id = ? ORDER BY chapter_order ASC", (subject_id,))
    chapters_rows = cursor.fetchall()
    
    chapters = []
    for c_row in chapters_rows:
        c_id = c_row["id"]
        cursor.execute("SELECT * FROM topics WHERE chapter_id = ? ORDER BY topic_order ASC", (c_id,))
        topics_rows = cursor.fetchall()
        
        topics = []
        for t_row in topics_rows:
            t_id = t_row["id"]

            cursor.execute("SELECT * FROM subsections WHERE topic_id = ? ORDER BY subsection_order ASC", (t_id,))
            sub_rows = cursor.fetchall()

            subsections = []
            for sub_r in sub_rows:
                sub_id = sub_r["id"]
                cursor.execute("SELECT * FROM questions WHERE subsection_id = ? ORDER BY id ASC", (sub_id,))
                q_rows = cursor.fetchall()
                questions = [{"id": q["id"], "text": q["text"], "answer": q["answer"]} for q in q_rows]
                
                subsections.append({
                    "id": sub_r["id"],
                    "name": sub_r["name"],
                    "order": sub_r["subsection_order"],
                    "theory": sub_r["theory"] or f"### Theory Overview\nConceptual guide for {sub_r['name']}.",
                    "hands_on": sub_r["hands_on"] or f"### Practical Hands-On Exercise\nStep-by-step exercise for {sub_r['name']}.",
                    "reading_guide": sub_r["reading_guide"] or f"### Study Flow Guide\nRecommended resources for {sub_r['name']}.",
                    "expectations": sub_r["expectations"] or "",
                    "debate_history": sub_r["debate_history"] or "[]",
                    "mistakes_analysis": (sub_r["mistakes_analysis"] if "mistakes_analysis" in sub_r.keys() else ""),
                    "questions": questions
                })

            topics.append({
                "id": t_row["id"],
                "name": t_row["name"],
                "order": t_row["topic_order"],
                "subsections": subsections
            })

        chapters.append({
            "id": c_row["id"],
            "name": c_row["name"],
            "order": c_row["chapter_order"],
            "chapter_exam": c_row["chapter_exam"],
            "topics": topics
        })

    conn.close()
    return {
        "id": s_row["id"],
        "name": s_row["name"],
        "description": s_row["description"],
        "created_at": s_row["created_at"],
        "chapters": chapters
    }

def delete_subject(subject_id: str) -> bool:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM subjects WHERE id = ?", (subject_id,))
    conn.commit()
    affected = cursor.rowcount
    conn.close()
    return affected > 0

def get_due_mistakes(due_only: bool = True) -> List[Dict[str, Any]]:
    conn = get_db()
    cursor = conn.cursor()
    
    now_str = datetime.now().isoformat()
    query = """
    SELECT m.*, q.text as question_text, q.answer as question_answer
    FROM mistake_logs m
    JOIN questions q ON m.question_id = q.id
    WHERE m.user_id = 'local_admin'
    """
    if due_only:
        query += " AND datetime(m.due_date) <= datetime(?)"
        cursor.execute(query + " ORDER BY datetime(m.due_date) ASC", (now_str,))
    else:
        cursor.execute(query + " ORDER BY datetime(m.due_date) ASC")

    rows = cursor.fetchall()
    result = []
    for r in rows:
        result.append({
            "id": r["id"],
            "question_id": r["question_id"],
            "user_id": r["user_id"],
            "stability": r["stability"],
            "difficulty": r["difficulty"],
            "due_date": r["due_date"],
            "mistakes_count": r["mistakes_count"],
            "created_at": r["created_at"],
            "question": {
                "id": r["question_id"],
                "text": r["question_text"],
                "answer": r["question_answer"],
                "subject_name": "Subject Practice",
                "topic_name": "Curriculum Practice"
            }
        })
    conn.close()
    return result

def get_subsection_mistakes(subsection_id: str) -> List[Dict[str, Any]]:
    conn = get_db()
    cursor = conn.cursor()
    query = """
    SELECT m.*, q.text as question_text, q.answer as question_answer
    FROM mistake_logs m
    JOIN questions q ON m.question_id = q.id
    WHERE q.subsection_id = ?
    """
    cursor.execute(query, (subsection_id,))
    rows = cursor.fetchall()
    result = []
    for r in rows:
        result.append({
            "id": r["id"],
            "question_id": r["question_id"],
            "user_id": r["user_id"],
            "stability": r["stability"],
            "difficulty": r["difficulty"],
            "due_date": r["due_date"],
            "mistakes_count": r["mistakes_count"],
            "created_at": r["created_at"],
            "question": {
                "id": r["question_id"],
                "text": r["question_text"],
                "answer": r["question_answer"],
            }
        })
    conn.close()
    return result

def compute_dp_priority_queue_revision(capacity: int = 100) -> Dict[str, Any]:
    due_items = get_due_mistakes(due_only=False)
    if not due_items:
        return {
            "selected_items": [],
            "dp_score": 0,
            "capacity_used": 0,
            "pq_top_items": [],
            "weak_topics": [],
            "psychological_readiness": "100% Prepared (No Pending Revision)"
        }

    pq = []
    for item in due_items:
        stab = item.get("stability", 1.0)
        diff = item.get("difficulty", 5.0)
        m_count = item.get("mistakes_count", 1)

        priority = (diff * (1 + 0.5 * m_count)) + (10.0 / (stab + 0.1))
        effort = int(min(40, max(10, diff * 3 + m_count * 2)))
        heapq.heappush(pq, (-priority, effort, item))

    candidates = []
    pq_top_summary = []
    while pq and len(candidates) < 15:
        neg_p, effort, item = heapq.heappop(pq)
        p = -neg_p
        candidates.append({
            "item": item,
            "priority": round(p, 2),
            "effort": effort,
            "is_weak": item.get("mistakes_count", 1) > 2 or item.get("difficulty", 5.0) > 6.0
        })
        pq_top_summary.append({
            "question": item["question"]["text"],
            "priority": round(p, 2),
            "effort": effort
        })

    n = len(candidates)
    W = capacity
    dp = [[0] * (W + 1) for _ in range(n + 1)]

    for i in range(1, n + 1):
        p_val = int(candidates[i-1]["priority"] * 10)
        w_val = candidates[i-1]["effort"]
        for j in range(W + 1):
            if w_val <= j:
                dp[i][j] = max(dp[i-1][j], dp[i-1][j-w_val] + p_val)
            else:
                dp[i][j] = dp[i-1][j]

    selected = []
    w_curr = W
    for i in range(n, 0, -1):
        p_val = int(candidates[i-1]["priority"] * 10)
        w_val = candidates[i-1]["effort"]
        if dp[i][w_curr] != dp[i-1][w_curr]:
            selected.append(candidates[i-1])
            w_curr -= w_val

    selected.reverse()
    weak_topics = [x["item"]["question"]["text"] for x in candidates if x["is_weak"]]

    return {
        "selected_items": [x["item"] for x in selected],
        "dp_score": round(dp[n][W] / 10.0, 2),
        "capacity_used": W - w_curr,
        "pq_top_items": pq_top_summary,
        "weak_topics": weak_topics,
        "psychological_readiness": f"Optimized via Priority Queue + 0/1 Knapsack DP ({len(selected)} selected out of {n} candidate pool)"
    }

def record_mistake(question_id: str, rating: int = 1) -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM mistake_logs WHERE question_id = ? AND user_id = 'local_admin'", (question_id,))
    existing = cursor.fetchone()

    cur_stability = existing["stability"] if existing else 1.0
    cur_difficulty = existing["difficulty"] if existing else 5.0
    mistakes_count = (existing["mistakes_count"] + 1) if existing else 1

    if rating == 1:
        new_stability = max(0.5, cur_stability * 0.5)
        new_difficulty = min(10.0, cur_difficulty + 0.8)
        due_dt = datetime.now() + timedelta(minutes=10)
    elif rating == 2:
        new_stability = cur_stability * 1.2
        new_difficulty = min(10.0, cur_difficulty + 0.2)
        due_dt = datetime.now() + timedelta(days=max(1, round(new_stability)))
    elif rating == 3:
        new_stability = cur_stability * 2.5
        new_difficulty = max(1.0, cur_difficulty - 0.2)
        due_dt = datetime.now() + timedelta(days=max(1, round(new_stability)))
    else:
        new_stability = cur_stability * 4.0
        new_difficulty = max(1.0, cur_difficulty - 0.5)
        due_dt = datetime.now() + timedelta(days=max(2, round(new_stability)))

    due_str = due_dt.isoformat()
    now_str = datetime.now().isoformat()

    if existing:
        log_id = existing["id"]
        cursor.execute("""
            UPDATE mistake_logs 
            SET stability = ?, difficulty = ?, due_date = ?, mistakes_count = ?
            WHERE id = ?
        """, (new_stability, new_difficulty, due_str, mistakes_count, log_id))
    else:
        log_id = str(uuid.uuid4())
        cursor.execute("""
            INSERT INTO mistake_logs (id, question_id, user_id, stability, difficulty, due_date, mistakes_count, created_at)
            VALUES (?, ?, 'local_admin', ?, ?, ?, 1, ?)
        """, (log_id, question_id, new_stability, new_difficulty, due_str, now_str))

    conn.commit()
    cursor.execute("SELECT * FROM mistake_logs WHERE id = ?", (log_id,))
    updated = cursor.fetchone()
    conn.close()
    return dict(updated)

def get_chat_messages(subject_id: str) -> List[Dict[str, Any]]:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM chat_messages WHERE subject_id = ? ORDER BY datetime(created_at) ASC", (subject_id,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def save_chat_message(subject_id: str, role: str, content: str) -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()
    msg_id = str(uuid.uuid4())
    now_str = datetime.now().isoformat()
    cursor.execute(
        "INSERT INTO chat_messages (id, subject_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)",
        (msg_id, subject_id, role, content, now_str)
    )
    conn.commit()
    conn.close()
    return {"id": msg_id, "subject_id": subject_id, "role": role, "content": content, "created_at": now_str}

# Routine & Time Scheduler Helpers
def get_routine_events() -> List[Dict[str, Any]]:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM routine_events WHERE user_id = 'local_admin' ORDER BY day_of_week, start_time")
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def save_routine_event(title: str, event_type: str, day_of_week: str, start_time: str, end_time: str, notes: str = "") -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()
    e_id = str(uuid.uuid4())
    cursor.execute("""
        INSERT INTO routine_events (id, user_id, title, event_type, day_of_week, start_time, end_time, notes)
        VALUES (?, 'local_admin', ?, ?, ?, ?, ?, ?)
    """, (e_id, title, event_type, day_of_week, start_time, end_time, notes))
    conn.commit()
    conn.close()
    return {"id": e_id, "title": title, "event_type": event_type, "day_of_week": day_of_week, "start_time": start_time, "end_time": end_time, "notes": notes}

def delete_routine_event(event_id: str) -> bool:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM routine_events WHERE id = ? AND user_id = 'local_admin'", (event_id,))
    conn.commit()
    affected = cursor.rowcount
    conn.close()
    return affected > 0

def get_semester_context() -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM semester_context WHERE user_id = 'local_admin'")
    row = cursor.fetchone()
    conn.close()
    if row:
        return dict(row)
    return {"user_id": "local_admin", "workload_level": "medium", "notes": "Standard semester pace."}

def save_semester_context(workload_level: str, notes: str = "") -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("INSERT OR REPLACE INTO semester_context (user_id, workload_level, notes) VALUES ('local_admin', ?, ?)", (workload_level, notes))
    conn.commit()
    conn.close()
    return {"user_id": "local_admin", "workload_level": workload_level, "notes": notes}

def get_schedule_blocks() -> List[Dict[str, Any]]:
    conn = get_db()
    cursor = conn.cursor()
    today_str = datetime.now().strftime("%Y-%m-%d")
    cursor.execute("SELECT * FROM schedule_blocks WHERE user_id = 'local_admin' AND date_str = ? ORDER BY time_slot", (today_str,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def generate_ai_schedule_plan() -> List[Dict[str, Any]]:
    conn = get_db()
    cursor = conn.cursor()

    ctx = get_semester_context()
    workload = ctx.get("workload_level", "medium")
    events = get_routine_events()
    subjects = get_all_subjects()
    due_mistakes = get_due_mistakes(due_only=True)

    today_str = datetime.now().strftime("%Y-%m-%d")
    cursor.execute("DELETE FROM schedule_blocks WHERE user_id = 'local_admin' AND date_str = ?", (today_str,))

    blocks = []
    sub_name = subjects[0]["name"] if subjects else "General Mastery"

    # 1. System 1 Habit Stacked Micro-Revision (Fast, Low Cognitive Friction - 2-Minute Rule)
    b1_id = str(uuid.uuid4())
    blocks.append({
        "id": b1_id,
        "user_id": "local_admin",
        "time_slot": "08:00 AM - 08:30 AM",
        "block_type": "micro_revision",
        "subject_name": sub_name,
        "task_description": f"⚡ [System 1 Micro-Sync & 2-Min Rule]: 'After morning coffee, I will review {len(due_mistakes)} flashcards for {sub_name}'. Starter: Answer 1 card.",
        "is_completed": 0,
        "date_str": today_str
    })

    # 2. Routine Commitments (Classes, Labs, Shifts)
    for ev in events:
        b_id = str(uuid.uuid4())
        blocks.append({
            "id": b_id,
            "user_id": "local_admin",
            "time_slot": f"{ev['start_time']} - {ev['end_time']}",
            "block_type": "class",
            "subject_name": ev['title'],
            "task_description": f"🏫 Commitment: {ev['title']} ({ev.get('notes', '')})",
            "is_completed": 0,
            "date_str": today_str
        })

    # 3. System 2 Ultradian Deep Focus Block (90-Min High Cognition, Peak Energy Window)
    b2_id = str(uuid.uuid4())
    deep_task = f"📖 [System 2 Ultradian 90-Min Focus]: 'I will analyze theory & code labs for {sub_name} at 02:00 PM in my study room'. 2-Min Starter: Read 1 section heading."
    if workload == "exam_crunch":
        deep_task = f"🔥 [System 2 Exam Crunch 90-Min Focus]: 'I will take the Chapter Mastery Exam for {sub_name} at 02:00 PM'. 2-Min Starter: Open Question 1."

    blocks.append({
        "id": b2_id,
        "user_id": "local_admin",
        "time_slot": "02:00 PM - 03:30 PM",
        "block_type": "deep_study",
        "subject_name": sub_name,
        "task_description": deep_task,
        "is_completed": 0,
        "date_str": today_str
    })

    # 4. System 2 Practice & Code Sandbox Block (Temptation Bundled)
    b3_id = str(uuid.uuid4())
    blocks.append({
        "id": b3_id,
        "user_id": "local_admin",
        "time_slot": "07:00 PM - 08:00 PM",
        "block_type": "exam_practice",
        "subject_name": sub_name,
        "task_description": f"🛠️ [Active Practice & Code Sandbox]: 'I will build 1 practical implementation script for {sub_name}'. Reward: 15-min relaxation.",
        "is_completed": 0,
        "date_str": today_str
    })

    for b in blocks:
        cursor.execute("""
            INSERT INTO schedule_blocks (id, user_id, time_slot, block_type, subject_name, task_description, is_completed, date_str)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (b["id"], b["user_id"], b["time_slot"], b["block_type"], b["subject_name"], b["task_description"], b["is_completed"], b["date_str"]))

    conn.commit()
    conn.close()
    return blocks

def toggle_block_completed(block_id: str) -> bool:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT is_completed FROM schedule_blocks WHERE id = ?", (block_id,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return False
    new_val = 0 if row["is_completed"] == 1 else 1
    cursor.execute("UPDATE schedule_blocks SET is_completed = ? WHERE id = ?", (new_val, block_id))
    conn.commit()
    conn.close()
    return True

# Amphi AI Workspace Database Helpers

def get_ai_tutors() -> List[Dict[str, Any]]:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM ai_tutors")
    rows = cursor.fetchall()
    conn.close()
    if not rows:
        defaults = [
            {"id": "tutor_socratic", "name": "Socratic Scholar", "personality": "Asks guiding questions to help you derive solutions.", "prompt": "You are a Socratic Scholar. Guide the student step-by-step with thoughtful questions rather than giving answers directly.", "avatar": "🎓"},
            {"id": "tutor_examiner", "name": "Strict Examiner", "personality": "Tests your rigor and identifies edge-case weaknesses.", "prompt": "You are a Strict University Examiner. Be precise, point out logical flaws, test edge cases, and demand clear technical reasoning.", "avatar": "🔍"},
            {"id": "tutor_mentor", "name": "Friendly Mentor", "personality": "Patient and encouraging with intuitive real-world analogies.", "prompt": "You are a Friendly Mentor. Explain complex concepts using intuitive real-world analogies and supportive encouragement.", "avatar": "🌟"},
            {"id": "tutor_coder", "name": "Code Specialist", "personality": "Focuses on hands-on code labs, performance, and implementation details.", "prompt": "You are a Lead Software Engineer. Focus on clean code snippets, algorithmic complexity, syntax, and runnable labs.", "avatar": "💻"},
        ]
        conn = get_db()
        cursor = conn.cursor()
        for d in defaults:
            cursor.execute("INSERT OR IGNORE INTO ai_tutors (id, user_id, name, personality, prompt, avatar) VALUES (?, 'local_admin', ?, ?, ?, ?)", (d["id"], d["name"], d["personality"], d["prompt"], d["avatar"]))
        conn.commit()
        conn.close()
        return defaults
    return [dict(r) for r in rows]

def create_ai_tutor(name: str, personality: str, prompt: str, avatar: str = "🤖") -> Dict[str, Any]:
    t_id = str(uuid.uuid4())
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO ai_tutors (id, user_id, name, personality, prompt, avatar)
        VALUES (?, 'local_admin', ?, ?, ?, ?)
    """, (t_id, name, personality, prompt, avatar))
    conn.commit()
    conn.close()
    return {"id": t_id, "name": name, "personality": personality, "prompt": prompt, "avatar": avatar}

def get_todos(subject_id: str) -> List[Dict[str, Any]]:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM todo_items WHERE subject_id = ? ORDER BY datetime(created_at) ASC", (subject_id,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def create_todo(subject_id: str, text: str) -> Dict[str, Any]:
    t_id = str(uuid.uuid4())
    now_str = datetime.now().isoformat()
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO todo_items (id, user_id, subject_id, text, completed, created_at)
        VALUES (?, 'local_admin', ?, ?, 0, ?)
    """, (t_id, subject_id, text, now_str))
    conn.commit()
    conn.close()
    return {"id": t_id, "subject_id": subject_id, "text": text, "completed": 0, "created_at": now_str}

def toggle_todo(todo_id: str) -> bool:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT completed FROM todo_items WHERE id = ?", (todo_id,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return False
    new_val = 0 if row["completed"] == 1 else 1
    cursor.execute("UPDATE todo_items SET completed = ? WHERE id = ?", (new_val, todo_id))
    conn.commit()
    conn.close()
    return True

def delete_todo(todo_id: str) -> bool:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM todo_items WHERE id = ?", (todo_id,))
    conn.commit()
    affected = cursor.rowcount
    conn.close()
    return affected > 0

def get_scratchpad(subject_id: Optional[str] = None, subsection_id: Optional[str] = None) -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()
    if subsection_id:
        cursor.execute("SELECT * FROM user_scratchpads WHERE subsection_id = ?", (subsection_id,))
    elif subject_id:
        cursor.execute("SELECT * FROM user_scratchpads WHERE subject_id = ? AND subsection_id IS NULL", (subject_id,))
    else:
        cursor.execute("SELECT * FROM user_scratchpads WHERE subject_id IS NULL AND subsection_id IS NULL")
    row = cursor.fetchone()
    conn.close()
    if row:
        return dict(row)
    return {"content": "", "subject_id": subject_id, "subsection_id": subsection_id}

def save_scratchpad(content: str, subject_id: Optional[str] = None, subsection_id: Optional[str] = None) -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()
    now_str = datetime.now().isoformat()
    existing = get_scratchpad(subject_id, subsection_id)
    if existing.get("id"):
        cursor.execute("UPDATE user_scratchpads SET content = ?, updated_at = ? WHERE id = ?", (content, now_str, existing["id"]))
        s_id = existing["id"]
    else:
        s_id = str(uuid.uuid4())
        cursor.execute("""
            INSERT INTO user_scratchpads (id, user_id, subject_id, subsection_id, content, updated_at)
            VALUES (?, 'local_admin', ?, ?, ?, ?)
        """, (s_id, subject_id, subsection_id, content, now_str))
    conn.commit()
    conn.close()
    return {"id": s_id, "content": content, "subject_id": subject_id, "subsection_id": subsection_id, "updated_at": now_str}

def save_exam_submission(chapter_id: str, score: float, grade: str, feedback: str) -> Dict[str, Any]:
    e_id = str(uuid.uuid4())
    now_str = datetime.now().isoformat()
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO exam_submissions (id, user_id, chapter_id, score, grade, feedback, submitted_at)
        VALUES (?, 'local_admin', ?, ?, ?, ?, ?)
    """, (e_id, chapter_id, score, grade, feedback, now_str))
    conn.commit()
    conn.close()
    return {"id": e_id, "chapter_id": chapter_id, "score": score, "grade": grade, "feedback": feedback, "submitted_at": now_str}

def get_latest_exam_submission(chapter_id: str) -> Optional[Dict[str, Any]]:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM exam_submissions WHERE chapter_id = ? ORDER BY datetime(submitted_at) DESC LIMIT 1", (chapter_id,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None

def review_mistake_log(question_id: str, rating: int) -> Dict[str, Any]:
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM mistake_logs WHERE question_id = ? AND user_id = 'local_admin'", (question_id,))
    row = cursor.fetchone()
    now = datetime.now()
    
    if not row:
        m_id = str(uuid.uuid4())
        stability = 1.0
        difficulty = 5.0
        mistakes_count = 1
    else:
        m_id = row["id"]
        stability = row["stability"]
        difficulty = row["difficulty"]
        mistakes_count = row["mistakes_count"]

    if rating == 1: # Hard
        difficulty = min(10.0, difficulty + 1.2)
        stability = max(0.5, stability * 0.8)
        mistakes_count += 1
        interval_days = 1
    elif rating == 3: # Good
        difficulty = max(1.0, difficulty - 0.2)
        stability = stability * 2.0
        interval_days = max(1, int(round(stability)))
    else: # Easy
        difficulty = max(1.0, difficulty - 0.5)
        stability = stability * 3.5
        interval_days = max(2, int(round(stability)))

    due_date = (now + timedelta(days=interval_days)).isoformat()
    now_str = now.isoformat()

    if not row:
        cursor.execute("""
            INSERT INTO mistake_logs (id, question_id, user_id, stability, difficulty, due_date, mistakes_count, created_at)
            VALUES (?, ?, 'local_admin', ?, ?, ?, ?, ?)
        """, (m_id, question_id, stability, difficulty, due_date, mistakes_count, now_str))
    else:
        cursor.execute("""
            UPDATE mistake_logs SET stability = ?, difficulty = ?, due_date = ?, mistakes_count = ? WHERE id = ?
        """, (stability, difficulty, due_date, mistakes_count, m_id))

    conn.commit()
    conn.close()
    return {"id": m_id, "question_id": question_id, "stability": stability, "difficulty": difficulty, "due_date": due_date, "interval_days": interval_days}

# Board Layout Persistence Functions
def get_board_layout(subject_id: str = None, subsection_id: str = None):
    conn = get_db()
    cursor = conn.cursor()
    if subsection_id:
        cursor.execute("SELECT layout_data FROM board_layouts WHERE subsection_id = ?", (subsection_id,))
    elif subject_id:
        cursor.execute("SELECT layout_data FROM board_layouts WHERE subject_id = ? AND subsection_id IS NULL", (subject_id,))
    else:
        cursor.execute("SELECT layout_data FROM board_layouts WHERE subject_id IS NULL AND subsection_id IS NULL")
    
    row = cursor.fetchone()
    conn.close()
    if row:
        try:
            return json.loads(row[0])
        except Exception:
            return None
    return None

def save_board_layout(layout_data: dict, subject_id: str = None, subsection_id: str = None):
    conn = get_db()
    cursor = conn.cursor()
    now_str = datetime.utcnow().isoformat()
    json_str = json.dumps(layout_data)

    existing = get_board_layout(subject_id, subsection_id)
    if existing:
        if subsection_id:
            cursor.execute("UPDATE board_layouts SET layout_data = ?, updated_at = ? WHERE subsection_id = ?", (json_str, now_str, subsection_id))
        elif subject_id:
            cursor.execute("UPDATE board_layouts SET layout_data = ?, updated_at = ? WHERE subject_id = ? AND subsection_id IS NULL", (json_str, now_str, subject_id))
        else:
            cursor.execute("UPDATE board_layouts SET layout_data = ?, updated_at = ? WHERE subject_id IS NULL AND subsection_id IS NULL", (json_str, now_str))
    else:
        layout_id = str(uuid.uuid4())
        cursor.execute("""
            INSERT INTO board_layouts (id, subject_id, subsection_id, user_id, layout_data, updated_at)
            VALUES (?, ?, ?, 'local_admin', ?, ?)
        """, (layout_id, subject_id, subsection_id, json_str, now_str))
    
    conn.commit()
    conn.close()
    return {"status": "ok"}

# Subject & Subsection Resources Functions (Books, PDFs, PPTs, Web Links, Screenshots)
def get_subject_resources(subject_id: str = None, subsection_id: str = None):
    conn = get_db()
    cursor = conn.cursor()
    if subsection_id:
        cursor.execute("SELECT id, subject_id, subsection_id, title, resource_type, url, notes, created_at FROM subject_resources WHERE subsection_id = ? ORDER BY created_at DESC", (subsection_id,))
    elif subject_id:
        cursor.execute("SELECT id, subject_id, subsection_id, title, resource_type, url, notes, created_at FROM subject_resources WHERE subject_id = ? ORDER BY created_at DESC", (subject_id,))
    else:
        cursor.execute("SELECT id, subject_id, subsection_id, title, resource_type, url, notes, created_at FROM subject_resources ORDER BY created_at DESC")
    
    rows = cursor.fetchall()
    conn.close()
    return [
        {
            "id": r[0],
            "subject_id": r[1],
            "subsection_id": r[2],
            "title": r[3],
            "resource_type": r[4],
            "url": r[5],
            "notes": r[6],
            "created_at": r[7]
        }
        for r in rows
    ]

def add_subject_resource(title: str, resource_type: str, url: str, subject_id: str = None, subsection_id: str = None, notes: str = ""):
    conn = get_db()
    cursor = conn.cursor()
    res_id = str(uuid.uuid4())
    now_str = datetime.utcnow().isoformat()
    cursor.execute("""
        INSERT INTO subject_resources (id, subject_id, subsection_id, user_id, title, resource_type, url, notes, created_at)
        VALUES (?, ?, ?, 'local_admin', ?, ?, ?, ?, ?)
    """, (res_id, subject_id, subsection_id, title, resource_type, url, notes, now_str))
    conn.commit()
    conn.close()
    return {
        "id": res_id,
        "subject_id": subject_id,
        "subsection_id": subsection_id,
        "title": title,
        "resource_type": resource_type,
        "url": url,
        "notes": notes,
        "created_at": now_str
    }

def delete_subject_resource(resource_id: str):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM subject_resources WHERE id = ?", (resource_id,))
    conn.commit()
    conn.close()
    return {"status": "deleted"}

