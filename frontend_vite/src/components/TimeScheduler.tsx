import React, { useState, useEffect } from 'react';
import { Sparkles, Calendar, Clock, Plus, Trash2, CheckCircle2, Circle, AlertCircle, Brain, Flame, Target, Zap } from 'lucide-react';
import { motion } from 'framer-motion';

interface TimeSchedulerProps {
  onShowToast: (msg: string, icon?: string) => void;
}

interface RoutineEvent {
  id: string;
  title: string;
  event_type: 'class' | 'work' | 'exam' | 'personal';
  day_of_week: string;
  start_time: string;
  end_time: string;
  notes?: string;
}

interface SemesterContext {
  workload_level: 'light' | 'medium' | 'heavy' | 'exam_crunch';
  notes?: string;
}

interface ScheduleBlock {
  id: string;
  time_slot: string;
  block_type: 'deep_study' | 'micro_revision' | 'exam_practice' | 'class' | 'personal';
  subject_name?: string;
  task_description: string;
  is_completed: number;
}

export const TimeScheduler: React.FC<TimeSchedulerProps> = ({ onShowToast }) => {
  const [events, setEvents] = useState<RoutineEvent[]>([]);
  const [context, setContext] = useState<SemesterContext>({ workload_level: 'medium', notes: '' });
  const [blocks, setBlocks] = useState<ScheduleBlock[]>([]);
  const [loading, setLoading] = useState(true);

  // Form states for Routine Event
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState<'class' | 'work' | 'exam' | 'personal'>('class');
  const [dayOfWeek, setDayOfWeek] = useState('Mon');
  const [startTime, setStartTime] = useState('10:00 AM');
  const [endTime, setEndTime] = useState('12:00 PM');
  const [eventNotes, setEventNotes] = useState('');

  const [autoPlanning, setAutoPlanning] = useState(false);

  const fetchSchedulerData = async () => {
    try {
      setLoading(true);
      const [rRes, cRes, bRes] = await Promise.all([
        fetch('http://localhost:8000/api/scheduler/routine'),
        fetch('http://localhost:8000/api/scheduler/context'),
        fetch('http://localhost:8000/api/scheduler/blocks'),
      ]);

      if (rRes.ok) setEvents(await rRes.json());
      if (cRes.ok) setContext(await cRes.json());
      if (bRes.ok) setBlocks(await bRes.json());
    } catch (err) {
      console.error('Error loading scheduler data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchedulerData();
  }, []);

  const handleAddRoutineEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      const res = await fetch('http://localhost:8000/api/scheduler/routine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          event_type: eventType,
          day_of_week: dayOfWeek,
          start_time: startTime,
          end_time: endTime,
          notes: eventNotes,
        }),
      });
      if (res.ok) {
        setTitle('');
        setEventNotes('');
        setShowAddEvent(false);
        onShowToast('Added routine commitment!');
        fetchSchedulerData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteRoutineEvent = async (id: string) => {
    try {
      await fetch(`http://localhost:8000/api/scheduler/routine/${id}`, { method: 'DELETE' });
      onShowToast('Deleted commitment', '🗑️');
      fetchSchedulerData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateContext = async (workload: 'light' | 'medium' | 'heavy' | 'exam_crunch', notesText?: string) => {
    const newContext = { workload_level: workload, notes: notesText ?? context.notes ?? '' };
    setContext(newContext);
    try {
      const res = await fetch('http://localhost:8000/api/scheduler/context', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newContext),
      });
      if (res.ok) {
        onShowToast(`Updated Semester Context to '${workload}'!`, '⏱️');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAutoPlan = async () => {
    setAutoPlanning(true);
    try {
      const res = await fetch('http://localhost:8000/api/scheduler/auto-plan', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setBlocks(data.blocks);
        onShowToast('AI generated System 1/2 Neuroscience Plan!', '🧠');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setAutoPlanning(false);
    }
  };

  const handleToggleBlockComplete = async (blockId: string) => {
    try {
      const res = await fetch(`http://localhost:8000/api/scheduler/blocks/${blockId}/complete`, { method: 'PUT' });
      if (res.ok) {
        setBlocks((prev) =>
          prev.map((b) => (b.id === blockId ? { ...b, is_completed: b.is_completed === 1 ? 0 : 1 } : b))
        );
        onShowToast('Updated habit completion streak!', '🔥');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const completedCount = blocks.filter((b) => b.is_completed === 1).length;

  if (loading) {
    return (
      <div className="text-center py-16 text-slate-400">
        <div className="inline-block w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-2"></div>
        <div>Loading Neuroscience & Habit Scheduler...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header with Habit Streak Counter */}
      <div className="glass-panel rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 relative border-t-2 border-t-indigo-500">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-indigo-400 uppercase tracking-wider mb-1">
            <Brain className="w-4 h-4 text-purple-400" /> Neuroscience & Atomic Habits Scheduler
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Academic Life & Focus Engine
          </h1>
          <p className="text-xs text-slate-400">
            Powered by <strong>Thinking, Fast & Slow</strong> (System 1/2 Load Balancing) and <strong>Atomic Habits</strong> (Implementation Intentions & The 2-Minute Rule).
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-slate-950 px-4 py-2.5 rounded-xl border border-amber-500/30 text-center flex items-center gap-2">
            <Flame className="w-5 h-5 text-amber-400 animate-pulse" />
            <div>
              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Identity Streak</div>
              <div className="text-sm font-extrabold text-amber-300 font-mono">Master Architect</div>
            </div>
          </div>

          <button
            onClick={handleAutoPlan}
            disabled={autoPlanning}
            className="px-4 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition flex items-center gap-2 disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4 text-purple-300" />
            {autoPlanning ? 'Computing Neuroscience Plan...' : '🤖 AI Auto-Balance Schedule'}
          </button>
        </div>
      </div>

      {/* Neuroscience Rules Overview Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div className="bg-slate-950 p-4 rounded-xl border border-indigo-500/30 space-y-1">
          <div className="font-extrabold text-indigo-300 flex items-center gap-1.5">
            <Brain className="w-4 h-4 text-indigo-400" /> System 2 Ultradian Focus
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            90-minute high-cognition deep work blocks scheduled during peak energy windows for complex problem solving.
          </p>
        </div>

        <div className="bg-slate-950 p-4 rounded-xl border border-emerald-500/30 space-y-1">
          <div className="font-extrabold text-emerald-300 flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-emerald-400" /> System 1 Micro-Syncs
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Friction-free 15-30 min flashcard bursts placed between classes to prevent Ego Depletion & decision fatigue.
          </p>
        </div>

        <div className="bg-slate-950 p-4 rounded-xl border border-amber-500/30 space-y-1">
          <div className="font-extrabold text-amber-300 flex items-center gap-1.5">
            <Target className="w-4 h-4 text-amber-400" /> The 2-Minute Rule
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Every study block begins with a 2-minute micro-starter task to eliminate friction and defeat procrastination.
          </p>
        </div>
      </div>

      {/* Academic Workload Context Panel */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-white/10 pb-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4" /> Semester Stress & Workload Context
          </h2>
          <span className="text-[11px] font-mono text-slate-400">
            Active Pace: <strong className="text-white capitalize">{context.workload_level}</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            onClick={() => handleUpdateContext('light')}
            className={`p-3 rounded-xl border text-xs font-bold transition flex flex-col items-center gap-1 ${
              context.workload_level === 'light'
                ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300 shadow-md shadow-emerald-600/20'
                : 'bg-slate-950/80 border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            <span>🟢 Light Start</span>
            <span className="text-[10px] opacity-70 font-normal">More deep research blocks</span>
          </button>

          <button
            onClick={() => handleUpdateContext('medium')}
            className={`p-3 rounded-xl border text-xs font-bold transition flex flex-col items-center gap-1 ${
              context.workload_level === 'medium'
                ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300 shadow-md shadow-indigo-600/20'
                : 'bg-slate-950/80 border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            <span>🟡 Medium Pace</span>
            <span className="text-[10px] opacity-70 font-normal">Balanced study & commitments</span>
          </button>

          <button
            onClick={() => handleUpdateContext('heavy')}
            className={`p-3 rounded-xl border text-xs font-bold transition flex flex-col items-center gap-1 ${
              context.workload_level === 'heavy'
                ? 'bg-amber-600/20 border-amber-500 text-amber-300 shadow-md shadow-amber-600/20'
                : 'bg-slate-950/80 border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            <span>🔴 Heavy Midterm Week</span>
            <span className="text-[10px] opacity-70 font-normal">Prioritizes System 1 gaps</span>
          </button>

          <button
            onClick={() => handleUpdateContext('exam_crunch')}
            className={`p-3 rounded-xl border text-xs font-bold transition flex flex-col items-center gap-1 ${
              context.workload_level === 'exam_crunch'
                ? 'bg-rose-600/20 border-rose-500 text-rose-300 shadow-md shadow-rose-600/20'
                : 'bg-slate-950/80 border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            <span>🔥 Exam Crunch</span>
            <span className="text-[10px] opacity-70 font-normal">Chapter Exams & Labs</span>
          </button>
        </div>
      </div>

      {/* 2-Column Grid: Recurring Routine Commitments (Left) | AI Time-Blocked Execution Schedule (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Classes, Labs & Work Shifts (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-purple-400" /> Life Events & Commitments
            </h2>

            <button
              onClick={() => setShowAddEvent(!showAddEvent)}
              className="px-2.5 py-1 bg-purple-600/80 hover:bg-purple-600 text-white text-[11px] font-bold rounded-lg transition flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> Add Event
            </button>
          </div>

          {/* Add Event Form */}
          {showAddEvent && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              onSubmit={handleAddRoutineEvent}
              className="glass-panel p-4 rounded-xl space-y-3 border border-purple-500/30 text-xs"
            >
              <input
                type="text"
                required
                placeholder="Event Title (e.g. System Design Lecture or Work Shift)..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-purple-500"
              />

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as any)}
                  className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-white"
                >
                  <option value="class">🏫 Class / Lecture</option>
                  <option value="work">💼 Work Shift</option>
                  <option value="exam">🏆 Exam / Deadline</option>
                  <option value="personal">⚽ Personal / Gym</option>
                </select>

                <select
                  value={dayOfWeek}
                  onChange={(e) => setDayOfWeek(e.target.value)}
                  className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-white"
                >
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Start (e.g. 10:00 AM)"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-white"
                />
                <input
                  type="text"
                  placeholder="End (e.g. 12:00 PM)"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setShowAddEvent(false)} className="px-2.5 py-1 text-slate-400">
                  Cancel
                </button>
                <button type="submit" className="px-3 py-1 bg-purple-600 text-white font-bold rounded-lg">
                  Save Commitment
                </button>
              </div>
            </motion.form>
          )}

          {/* List of Routine Commitments */}
          {events.length === 0 ? (
            <div className="glass-panel p-6 rounded-xl text-center text-xs text-slate-400 space-y-2">
              <Calendar className="w-6 h-6 text-slate-500 mx-auto" />
              <div>No recurring class or work events added yet.</div>
              <p className="text-[11px] text-slate-500">Add your class times so the AI knows your daily availability!</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
              {events.map((ev) => (
                <div key={ev.id} className="bg-slate-950/80 p-3 rounded-xl border border-white/10 flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <span className="text-[10px] px-1.5 py-0.5 bg-purple-500/20 text-purple-300 font-mono rounded">
                        {ev.day_of_week}
                      </span>
                      <span>{ev.title}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-500" /> {ev.start_time} - {ev.end_time}
                    </div>
                  </div>

                  <button onClick={() => handleDeleteRoutineEvent(ev.id)} className="text-slate-600 hover:text-rose-400 p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: AI Time-Blocked Execution Schedule (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-emerald-400" /> Today's Habit-Stacked AI Execution Schedule
            </h2>

            <span className="text-[11px] font-mono text-emerald-400 font-bold">
              {completedCount} / {blocks.length} Completed
            </span>
          </div>

          <div className="space-y-3">
            {blocks.map((b) => {
              const isDone = b.is_completed === 1;
              return (
                <div
                  key={b.id}
                  className={`p-4 rounded-xl border transition flex items-start justify-between gap-3 ${
                    isDone
                      ? 'bg-slate-950/40 border-white/5 opacity-60'
                      : b.block_type === 'deep_study'
                      ? 'bg-indigo-950/30 border-indigo-500/30 shadow-lg'
                      : b.block_type === 'micro_revision'
                      ? 'bg-emerald-950/30 border-emerald-500/30'
                      : b.block_type === 'class'
                      ? 'bg-purple-950/30 border-purple-500/30'
                      : 'bg-slate-900 border-white/10'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      onClick={() => handleToggleBlockComplete(b.id)}
                      className="mt-0.5 text-slate-400 hover:text-emerald-400"
                    >
                      {isDone ? <CheckCircle2 className="w-5 h-5 text-emerald-400" /> : <Circle className="w-5 h-5" />}
                    </button>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-950 text-slate-300 border border-white/10">
                          {b.time_slot}
                        </span>
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                          b.block_type === 'deep_study'
                            ? 'bg-indigo-600/30 text-indigo-300'
                            : b.block_type === 'micro_revision'
                            ? 'bg-emerald-600/30 text-emerald-300'
                            : b.block_type === 'class'
                            ? 'bg-purple-600/30 text-purple-300'
                            : 'bg-amber-600/30 text-amber-300'
                        }`}>
                          {b.block_type.replace('_', ' ')}
                        </span>
                      </div>

                      <div className={`text-xs font-semibold ${isDone ? 'line-through text-slate-500' : 'text-white'}`}>
                        {b.task_description}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
