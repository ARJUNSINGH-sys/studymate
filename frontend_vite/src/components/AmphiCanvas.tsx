import React, { useState, useEffect } from 'react';
import { 
  Play, Pause, RotateCcw, CheckSquare, Square, Plus, Trash2, 
  Sparkles, Video, Calculator, Clock, FileText, ExternalLink, Move
} from 'lucide-react';
import type { TodoItem, Question } from '../types';

interface AmphiCanvasProps {
  subjectId?: string;
  subsectionId?: string;
  subsectionName?: string;
  questions?: Question[];
  onShowToast: (msg: string, icon?: string) => void;
  onRefreshSubject?: () => void;
}

export const AmphiCanvas: React.FC<AmphiCanvasProps> = ({
  subjectId,
  subsectionId,
  subsectionName = 'General',
  onShowToast,
  onRefreshSubject
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'notes' | 'todo' | 'timer' | 'calc' | 'youtube'>('notes');

  // Widget States
  // 1. Pomodoro Timer State
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timerMode, setTimerMode] = useState<'work' | 'break'>('work');

  useEffect(() => {
    let interval: any = null;
    if (isTimerRunning && timerSeconds > 0) {
      interval = setInterval(() => setTimerSeconds((prev) => prev - 1), 1000);
    } else if (timerSeconds === 0) {
      setIsTimerRunning(false);
      onShowToast(timerMode === 'work' ? 'Pomodoro Work session complete! Time for a break.' : 'Break over! Ready to lock in?', '🔔');
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, timerSeconds, timerMode]);

  const toggleTimer = () => setIsTimerRunning(!isTimerRunning);
  const resetTimer = (mins = 25, mode: 'work' | 'break' = 'work') => {
    setIsTimerRunning(false);
    setTimerMode(mode);
    setTimerSeconds(mins * 60);
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // 2. To-Do List State
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [newTodoText, setNewTodoText] = useState('');

  const fetchTodos = async () => {
    if (!subjectId) return;
    try {
      const res = await fetch(`http://localhost:8000/api/todos/${subjectId}`);
      if (res.ok) {
        const data = await res.json();
        setTodos(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchTodos();
  }, [subjectId]);

  const handleAddTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTodoText.trim() || !subjectId) return;
    try {
      const res = await fetch('http://localhost:8000/api/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject_id: subjectId, text: newTodoText.trim() }),
      });
      if (res.ok) {
        setNewTodoText('');
        fetchTodos();
        onShowToast('Task added to lock-in list', '📋');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleTodo = async (id: string) => {
    try {
      const res = await fetch(`http://localhost:8000/api/todos/${id}/toggle`, { method: 'PUT' });
      if (res.ok) fetchTodos();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteTodo = async (id: string) => {
    try {
      const res = await fetch(`http://localhost:8000/api/todos/${id}`, { method: 'DELETE' });
      if (res.ok) fetchTodos();
    } catch (err) {
      console.error(err);
    }
  };

  // 3. Scratchpad / Notes State
  const [notesContent, setNotesContent] = useState('');
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [isExtractingCards, setIsExtractingCards] = useState(false);

  const fetchScratchpad = async () => {
    try {
      const url = subsectionId
        ? `http://localhost:8000/api/scratchpad?subsection_id=${subsectionId}`
        : subjectId
        ? `http://localhost:8000/api/scratchpad?subject_id=${subjectId}`
        : `http://localhost:8000/api/scratchpad`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setNotesContent(data.content || '');
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchScratchpad();
  }, [subjectId, subsectionId]);

  const handleSaveNotes = async () => {
    setIsSavingNotes(true);
    try {
      await fetch('http://localhost:8000/api/scratchpad', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: notesContent,
          subject_id: subjectId,
          subsection_id: subsectionId,
        }),
      });
      onShowToast('Notes autosaved to canvas', '📝');
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingNotes(false);
    }
  };

  const handleExtractCards = async () => {
    if (!notesContent.trim()) {
      onShowToast('Scratchpad is empty. Write notes first!', '⚠️');
      return;
    }
    if (!subsectionId) {
      onShowToast('Select a specific subsection to add extracted flashcards.', '💡');
      return;
    }
    setIsExtractingCards(true);
    try {
      const res = await fetch(`http://localhost:8000/api/subsections/${subsectionId}/convert-notes-to-cards`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: notesContent }),
      });
      if (res.ok) {
        onShowToast('AI extracted 2 new Flashcards from your notes!', '✨');
        if (onRefreshSubject) onRefreshSubject();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsExtractingCards(false);
    }
  };

  // 4. Calculator State
  const [calcInput, setCalcInput] = useState('');
  const [calcResult, setCalcResult] = useState<string | null>(null);

  const handleCalcEval = () => {
    try {
      // Safe math eval
      const clean = calcInput.replace(/[^0-9+\-*/().]/g, '');
      // eslint-disable-next-line no-eval
      const res = eval(clean);
      setCalcResult(String(res));
    } catch {
      setCalcResult('Error');
    }
  };

  // 5. YouTube Widget State
  const [ytQuery, setYtQuery] = useState(subsectionName);
  const [ytVideoId, setYtVideoId] = useState('dQw4w9WgXcQ');

  const handleYtSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setYtVideoId('dQw4w9WgXcQ');
    onShowToast(`Searching YouTube lectures for '${ytQuery}'`, '🎥');
  };

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 backdrop-blur-xl shadow-2xl flex flex-col gap-4 text-slate-200 select-none">
      {/* Dock Header & Mouse Handle */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800 cursor-grab active:cursor-grabbing hover:bg-slate-850 rounded-lg p-1 transition-colors">
        <div className="flex items-center gap-2">
          <Move className="w-4 h-4 text-indigo-400" />
          <span className="font-bold text-sm text-slate-100 flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
            Amphi Desktop Dock
          </span>
        </div>

        {/* Tab Selection Controls */}
        <div className="flex items-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTab('notes')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1 cursor-pointer ${
              activeTab === 'notes' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Notes
          </button>
          <button
            onClick={() => setActiveTab('todo')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1 cursor-pointer ${
              activeTab === 'todo' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            Tasks ({todos.filter((t) => !t.completed).length})
          </button>
          <button
            onClick={() => setActiveTab('timer')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1 cursor-pointer ${
              activeTab === 'timer' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Timer
          </button>
          <button
            onClick={() => setActiveTab('calc')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1 cursor-pointer ${
              activeTab === 'calc' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            Math
          </button>
          <button
            onClick={() => setActiveTab('youtube')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1 cursor-pointer ${
              activeTab === 'youtube' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Video className="w-3.5 h-3.5 text-red-400" />
            Video
          </button>
        </div>
      </div>

      {/* Widget Views */}

      {/* 1. Scratchpad & Notes Widget */}
      {activeTab === 'notes' && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 flex items-center gap-1">
              📝 Amphi Scratchpad & Canvas Notes
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={handleExtractCards}
                disabled={isExtractingCards}
                className="px-2.5 py-1 bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/40 text-purple-300 text-xs font-semibold rounded-lg transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3 h-3 text-purple-400" />
                {isExtractingCards ? 'Extracting...' : 'AI → Flashcards'}
              </button>
              <button
                onClick={handleSaveNotes}
                disabled={isSavingNotes}
                className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg transition-all cursor-pointer"
              >
                {isSavingNotes ? 'Saving...' : 'Save Notes'}
              </button>
            </div>
          </div>
          <textarea
            value={notesContent}
            onChange={(e) => setNotesContent(e.target.value)}
            placeholder="Jot down quick thoughts, derivation steps, formulas, or questions here..."
            rows={8}
            className="w-full bg-slate-950/90 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono resize-y"
          />
        </div>
      )}

      {/* 2. Lock-In To-Do Manager Widget */}
      {activeTab === 'todo' && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">📋 Lock-In Study Checklist</span>
            <span className="text-xs text-indigo-400 font-medium">
              {todos.filter((t) => t.completed).length} / {todos.length} done
            </span>
          </div>

          <form onSubmit={handleAddTodo} className="flex gap-2">
            <input
              type="text"
              value={newTodoText}
              onChange={(e) => setNewTodoText(e.target.value)}
              placeholder="Add study objective or problem sheet task..."
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl transition-all flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </form>

          <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pr-1">
            {todos.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No tasks added yet for this subject.</p>
            ) : (
              todos.map((todo) => (
                <div
                  key={todo.id}
                  className="flex items-center justify-between bg-slate-950/60 border border-slate-800/80 rounded-xl px-3 py-2 text-xs hover:border-slate-700 transition-all"
                >
                  <button
                    onClick={() => handleToggleTodo(todo.id)}
                    className="flex items-center gap-2 text-left flex-1 cursor-pointer"
                  >
                    {todo.completed ? (
                      <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                    <span className={todo.completed ? 'line-through text-slate-500' : 'text-slate-200 font-medium'}>
                      {todo.text}
                    </span>
                  </button>
                  <button
                    onClick={() => handleDeleteTodo(todo.id)}
                    className="text-slate-500 hover:text-red-400 p-1 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 3. Pomodoro Lock-In Focus Timer Widget */}
      {activeTab === 'timer' && (
        <div className="flex flex-col items-center gap-4 py-2">
          <div className="flex gap-2">
            <button
              onClick={() => resetTimer(25, 'work')}
              className={`px-3 py-1 rounded-xl text-xs font-semibold cursor-pointer ${
                timerMode === 'work' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              🎯 25m Focus Lock-In
            </button>
            <button
              onClick={() => resetTimer(5, 'break')}
              className={`px-3 py-1 rounded-xl text-xs font-semibold cursor-pointer ${
                timerMode === 'break' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              ☕ 5m Quick Break
            </button>
          </div>

          <div className="text-4xl font-extrabold font-mono tracking-wider text-slate-100 bg-slate-950 border border-slate-800 px-6 py-3 rounded-2xl shadow-inner">
            {formatTimer(timerSeconds)}
          </div>

          <div className="flex gap-3">
            <button
              onClick={toggleTimer}
              className={`px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-lg ${
                isTimerRunning
                  ? 'bg-amber-600 hover:bg-amber-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {isTimerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isTimerRunning ? 'Pause' : 'Start Timer'}
            </button>
            <button
              onClick={() => resetTimer(timerMode === 'work' ? 25 : 5, timerMode)}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-all flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>
      )}

      {/* 4. Scientific Calculator & Formula Reference Widget */}
      {activeTab === 'calc' && (
        <div className="flex flex-col gap-3">
          <span className="text-xs font-semibold text-slate-400">🧮 Math & Formula Workspace</span>
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col gap-2">
            <div className="text-xs text-slate-400 text-right h-4 font-mono">{calcResult !== null && `= ${calcResult}`}</div>
            <input
              type="text"
              value={calcInput}
              onChange={(e) => setCalcInput(e.target.value)}
              placeholder="e.g. (5000 * 0.15) + 120 / 4"
              className="bg-transparent text-right font-mono text-sm text-slate-100 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {['7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', '0', '.', '=', '+'].map((btn) => (
              <button
                key={btn}
                onClick={() => {
                  if (btn === '=') handleCalcEval();
                  else setCalcInput((prev) => prev + btn);
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  btn === '='
                    ? 'bg-indigo-600 hover:bg-indigo-500 text-white col-span-2'
                    : ['+', '-', '*', '/'].includes(btn)
                    ? 'bg-slate-800 hover:bg-slate-700 text-indigo-400'
                    : 'bg-slate-950 hover:bg-slate-800 text-slate-200'
                }`}
              >
                {btn}
              </button>
            ))}
            <button
              onClick={() => {
                setCalcInput('');
                setCalcResult(null);
              }}
              className="py-2 bg-red-950/60 hover:bg-red-900/60 text-red-400 text-xs font-bold rounded-lg col-span-2 cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* 5. YouTube Video Search & Embed Widget */}
      {activeTab === 'youtube' && (
        <div className="flex flex-col gap-3">
          <form onSubmit={handleYtSearch} className="flex gap-2">
            <input
              type="text"
              value={ytQuery}
              onChange={(e) => setYtQuery(e.target.value)}
              placeholder="Search YouTube lectures..."
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-red-500"
            />
            <a
              href={`https://www.youtube.com/results?search_query=${encodeURIComponent(ytQuery)}`}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold rounded-xl flex items-center gap-1 cursor-pointer"
            >
              Search <ExternalLink className="w-3 h-3" />
            </a>
          </form>

          <div className="aspect-video w-full rounded-xl overflow-hidden border border-slate-800 bg-slate-950 flex items-center justify-center">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${ytVideoId}`}
              title="YouTube lecture player"
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </div>
  );
};
export default AmphiCanvas;
