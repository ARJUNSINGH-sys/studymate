import React, { useState } from 'react';
import type { Subject } from '../types';
import { Plus, Zap, BookOpen, Layers, Trash2, ArrowRight, Activity, Search } from 'lucide-react';
import { motion } from 'framer-motion';

interface DashboardProps {
  subjects: Subject[];
  loading: boolean;
  onOpenSubject: (id: string) => void;
  onDeleteSubject: (id: string) => void;
  onOpenCreateModal: () => void;
  onNavigateIngest: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  subjects,
  loading,
  onOpenSubject,
  onDeleteSubject,
  onOpenCreateModal,
  onNavigateIngest,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredSubjects = subjects.filter((s) =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (s.description && s.description.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const totalChapters = subjects.reduce((acc, s) => acc + (s.chapters_count || 0), 0);

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <div className="relative overflow-hidden glass-panel rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="space-y-2 z-10">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white via-slate-100 to-indigo-200 tracking-tight">
            Learning Management Engine
          </h1>
          <p className="text-slate-400 text-sm max-w-xl">
            Build your personal learning tracks, ingest course material from web links, and master topics with FSRS spaced repetition.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 z-10">
          <button
            onClick={onOpenCreateModal}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> Add Custom Subject
          </button>
          <button
            onClick={onNavigateIngest}
            className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-bold rounded-xl border border-white/10 transition flex items-center gap-2"
          >
            <Zap className="w-4 h-4 text-purple-400" /> Ingest Web Course
          </button>
        </div>
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-panel rounded-xl p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Subjects</div>
            <div className="text-2xl font-extrabold text-white">{subjects.length}</div>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Chapters</div>
            <div className="text-2xl font-extrabold text-purple-400">{totalChapters}</div>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Activity className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">FSRS System Mode</div>
            <div className="text-xs font-extrabold text-emerald-400 flex items-center gap-1.5 mt-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Active (local_admin)
            </div>
          </div>
        </div>
      </div>

      {/* Section Search Bar & Title */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-white tracking-tight">Your Subjects</h2>
          <p className="text-xs text-slate-400">Click a subject card to view curriculum & context AI chat</p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search subjects..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900/80 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {/* Subjects Cards Grid */}
      {loading ? (
        <div className="text-center py-16 text-slate-400">
          <div className="inline-block w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-2"></div>
          <div>Loading subjects...</div>
        </div>
      ) : filteredSubjects.length === 0 ? (
        <div className="glass-panel border-dashed border-white/20 rounded-2xl p-12 text-center space-y-4">
          <div className="text-4xl">📚</div>
          <h3 className="text-lg font-bold text-white">No Subjects Found</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {searchTerm ? 'No subjects match your search.' : 'You have not added any subjects yet. Create your first custom subject or ingest a web course!'}
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <button
              onClick={onOpenCreateModal}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition"
            >
              + Add Custom Subject
            </button>
          </div>
        </div>
      ) : (
        <motion.div
          initial="hidden"
          animate="show"
          variants={{
            hidden: { opacity: 0 },
            show: { opacity: 1, transition: { staggerChildren: 0.08 } },
          }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {filteredSubjects.map((subject) => (
            <motion.div
              key={subject.id}
              variants={{
                hidden: { opacity: 0, y: 15 },
                show: { opacity: 1, y: 0 },
              }}
              onClick={() => onOpenSubject(subject.id)}
              className="group glass-panel glass-card-hover rounded-2xl p-6 flex flex-col justify-between cursor-pointer"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 text-[11px] font-bold rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                    {subject.chapters_count || 0} Chapters &bull; {subject.topics_count || 0} Topics
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSubject(subject.id);
                    }}
                    className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition"
                    title="Delete Subject"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <h3 className="text-lg font-bold text-white group-hover:text-indigo-300 transition">
                  {subject.name}
                </h3>

                <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                  {subject.description || 'Custom learning subject.'}
                </p>
              </div>

              <div className="pt-4 border-t border-white/5 mt-6 flex items-center justify-between text-xs text-indigo-400 font-bold group-hover:translate-x-1 transition-transform">
                <span>Open Subject & Chat</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
};
