import React, { useState, useEffect } from 'react';
import type { MistakeLog } from '../types';
import { Sparkles, Cpu, GitBranch, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';

interface RevisionQueueProps {
  onShowToast: (msg: string, icon?: string) => void;
}

interface DPScheduleData {
  selected_items: MistakeLog[];
  dp_score: number;
  capacity_used: number;
  pq_top_items: { question: string; priority: number; effort: number }[];
  weak_topics: string[];
  psychological_readiness: string;
}

export const RevisionQueue: React.FC<RevisionQueueProps> = ({ onShowToast }) => {
  const [items, setItems] = useState<MistakeLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [revealedIds, setRevealedIds] = useState<{ [key: string]: boolean }>({});
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Priority Queue + DP Scheduler State
  const [dpData, setDpData] = useState<DPScheduleData | null>(null);
  const [runningDP, setRunningDP] = useState(false);
  const [useDPFilter, setUseDPFilter] = useState(false);

  const fetchDueItems = async () => {
    try {
      setLoading(true);
      const res = await fetch('http://localhost:8000/api/mistakes?dueOnly=true');
      if (res.ok) {
        const data = await res.json();
        setItems(data);
      }
    } catch (err) {
      console.error('Failed to fetch due items:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRunDPScheduler = async () => {
    setRunningDP(true);
    try {
      const res = await fetch('http://localhost:8000/api/mistakes/dp-schedule?capacity=100');
      if (res.ok) {
        const data: DPScheduleData = await res.json();
        setDpData(data);
        setUseDPFilter(true);
        onShowToast('Applied Priority Queue + DP Optimization!', '⚡');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setRunningDP(false);
    }
  };

  useEffect(() => {
    fetchDueItems();
  }, []);

  const toggleAnswer = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleRating = async (questionId: string, rating: number) => {
    try {
      setProcessingId(questionId);
      const res = await fetch('http://localhost:8000/api/mistakes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question_id: questionId,
          rating: rating,
        }),
      });

      if (res.ok) {
        onShowToast('Updated memory retention rating!');
        
        if (items.length === 1) {
          confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 }
          });
        }
        
        fetchDueItems();
        if (dpData) handleRunDPScheduler();
      }
    } catch (err) {
      console.error('Error rating flashcard:', err);
    } finally {
      setProcessingId(null);
    }
  };

  const activeItems = useDPFilter && dpData ? dpData.selected_items : items;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="glass-panel rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 relative border-t-2 border-t-emerald-500">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 uppercase tracking-wider mb-1">
            <Sparkles className="w-3.5 h-3.5" /> FSRS Spaced Repetition + Priority Queue DP Engine
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Memory Revision Queue
          </h1>
          <p className="text-xs text-slate-400">
            Max-Heap Priority Queue extraction combined with 0/1 Knapsack Dynamic Programming for optimal cognitive memory retention.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleRunDPScheduler}
            disabled={runningDP}
            className="px-4 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-purple-600/30 transition flex items-center gap-2 disabled:opacity-50"
          >
            <Cpu className="w-4 h-4" />
            {runningDP ? 'Computing Heap & DP...' : '⚡ Run Priority Queue + DP Scheduler'}
          </button>

          <div className="bg-slate-950 px-4 py-3 rounded-xl border border-white/10 text-center">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Due Flashcards</div>
            <div className="text-2xl font-extrabold text-emerald-400">{activeItems.length}</div>
          </div>
        </div>
      </div>

      {/* Priority Queue + DP Insights Panel */}
      {dpData && (
        <div className="glass-panel rounded-2xl p-6 space-y-4 border-l-4 border-l-purple-500">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-white/10 pb-3">
            <div className="text-xs font-extrabold text-purple-300 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-purple-400" /> Max-Heap Priority Queue & DP Knapsack Selection
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-purple-200 bg-purple-500/20 px-2.5 py-1 rounded-lg border border-purple-500/30 font-bold">
                Retention Score: {dpData.dp_score} pts
              </span>
              <span className="text-[11px] font-mono text-slate-300 bg-slate-950 px-2.5 py-1 rounded-lg border border-white/10">
                Capacity Used: {dpData.capacity_used} / 100
              </span>
              <button
                onClick={() => setUseDPFilter(!useDPFilter)}
                className={`text-xs px-2.5 py-1 rounded-lg font-bold transition ${
                  useDPFilter ? 'bg-purple-600 text-white' : 'bg-slate-950 text-slate-400'
                }`}
              >
                {useDPFilter ? 'DP Filter Active' : 'Show All Due'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {/* Top Heap Extracted Items */}
            <div className="bg-slate-950 p-4 rounded-xl border border-white/10 space-y-2">
              <div className="font-bold text-indigo-300 flex items-center gap-1.5">
                <GitBranch className="w-4 h-4 text-indigo-400" /> Max-Heap Priority Queue Extraction
              </div>
              <div className="space-y-1.5 text-slate-300 text-[11px]">
                {dpData.pq_top_items.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center bg-slate-900/80 p-2 rounded-lg border border-white/5">
                    <span className="truncate flex-1 pr-2">• {item.question}</span>
                    <span className="text-[10px] font-mono font-bold text-indigo-400 flex-shrink-0">
                      P: {item.priority}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Weak Topics & Psychological Optimization */}
            <div className="bg-slate-950 p-4 rounded-xl border border-white/10 space-y-2">
              <div className="font-bold text-amber-400 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> Weak Concepts Flagged ({dpData.weak_topics.length})
              </div>
              {dpData.weak_topics.length === 0 ? (
                <div className="text-slate-400 text-[11px]">No severe weak concepts detected!</div>
              ) : (
                <div className="space-y-1.5 text-slate-300 text-[11px]">
                  {dpData.weak_topics.map((wt, idx) => (
                    <div key={idx} className="bg-slate-900/80 p-2 rounded-lg border border-amber-500/20 text-amber-200 truncate">
                      ⚠️ {wt}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Due Flashcards List */}
      {loading ? (
        <div className="text-center py-16 text-slate-400">
          <div className="inline-block w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-2"></div>
          <div>Querying due FSRS items...</div>
        </div>
      ) : activeItems.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 text-center space-y-4 border-dashed border-emerald-500/30">
          <div className="text-4xl">🎉</div>
          <h3 className="text-lg font-bold text-white">Revision Queue Completed!</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            You have 0 pending flashcard items due for review right now. Excellent work maintaining memory stability!
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Group items by subject */}
          {(() => {
            const grouped: { [key: string]: MistakeLog[] } = {};
            activeItems.forEach((log) => {
              const subjectName = log.question?.subject_name || 'Unknown Subject';
              if (!grouped[subjectName]) grouped[subjectName] = [];
              grouped[subjectName].push(log);
            });

            return Object.entries(grouped).map(([subjectName, logs]) => (
              <div key={subjectName} className="space-y-3">
                {/* Subject Group Header */}
                <div className="flex items-center gap-2 px-1">
                  <div className="w-2 h-2 rounded-full bg-indigo-500 flex-shrink-0"></div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-300">
                    {subjectName}
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono">
                    ({logs.length} due)
                  </span>
                  <div className="flex-1 h-px bg-white/5"></div>
                </div>

                {logs.map((log) => {
                  const isRevealed = !!revealedIds[log.id];
                  const dueDate = log.due_date ? new Date(log.due_date) : null;
                  const isOverdue = dueDate ? dueDate < new Date() : true;

                  return (
                    <motion.div
                      key={log.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="glass-panel rounded-2xl p-6 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 text-xs text-slate-400">
                        <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-bold border border-indigo-500/30">
                          {log.question?.subject_name || 'Subject'} &bull; {log.question?.topic_name || 'Topic'}
                        </span>

                        <div className="flex items-center gap-3 font-mono text-[11px]">
                          <span>Stability: {log.stability?.toFixed(2) || '1.00'}</span>
                          <span className={`font-semibold ${isOverdue ? 'text-rose-400' : 'text-emerald-400'}`}>
                            {dueDate
                              ? `Due: ${dueDate.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${dueDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                              : 'Due: Now'}
                          </span>
                          {isOverdue && (
                            <span className="text-[9px] bg-rose-500/20 text-rose-300 px-1.5 py-0.5 rounded-md border border-rose-500/30 font-bold">
                              OVERDUE
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="bg-slate-950 p-4 rounded-xl border border-white/10 text-sm font-semibold text-white">
                        Q: {log.question?.text || 'Practice Question'}
                      </div>

                      {isRevealed && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          className="bg-emerald-950/30 border border-emerald-500/30 p-4 rounded-xl text-xs space-y-1 text-slate-200"
                        >
                          <div className="font-bold text-emerald-400 uppercase tracking-wider text-[10px]">
                            Solution Answer
                          </div>
                          <div>{log.question?.answer || 'Solution explanation'}</div>
                        </motion.div>
                      )}

                      {!isRevealed ? (
                        <button
                          onClick={() => toggleAnswer(log.id)}
                          className="w-full py-2.5 bg-white/5 hover:bg-white/10 text-indigo-300 font-bold text-xs rounded-xl border border-white/10 transition"
                        >
                          Reveal Solution
                        </button>
                      ) : (
                        <div className="space-y-2 pt-2">
                          <div className="text-[11px] text-center font-bold text-slate-400 uppercase tracking-wider">
                            Rate your recall accuracy:
                          </div>
                          <div className="grid grid-cols-4 gap-2">
                            <button
                              disabled={processingId === log.question_id}
                              onClick={() => handleRating(log.question_id, 1)}
                              className="py-2.5 bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white border border-rose-500/30 rounded-xl text-xs font-extrabold transition disabled:opacity-50"
                            >
                              1. Again
                            </button>
                            <button
                              disabled={processingId === log.question_id}
                              onClick={() => handleRating(log.question_id, 2)}
                              className="py-2.5 bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-white border border-amber-500/30 rounded-xl text-xs font-extrabold transition disabled:opacity-50"
                            >
                              2. Hard
                            </button>
                            <button
                              disabled={processingId === log.question_id}
                              onClick={() => handleRating(log.question_id, 3)}
                              className="py-2.5 bg-indigo-500/20 hover:bg-indigo-500 text-indigo-300 hover:text-white border border-indigo-500/30 rounded-xl text-xs font-extrabold transition disabled:opacity-50"
                            >
                              3. Good
                            </button>
                            <button
                              disabled={processingId === log.question_id}
                              onClick={() => handleRating(log.question_id, 4)}
                              className="py-2.5 bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-white border border-emerald-500/30 rounded-xl text-xs font-extrabold transition disabled:opacity-50"
                            >
                              4. Easy
                            </button>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            ));
          })()}
        </div>
      )}
    </div>
  );
};
