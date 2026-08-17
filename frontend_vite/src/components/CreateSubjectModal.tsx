import React, { useState } from 'react';
import { X, Plus, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface CreateSubjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onShowToast: (msg: string, icon?: string) => void;
}

export const CreateSubjectModal: React.FC<CreateSubjectModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onShowToast,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [generateAi, setGenerateAi] = useState(true);
  const [creating, setCreating] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setCreating(true);
    try {
      const res = await fetch('http://localhost:8000/api/subjects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          generate_ai: generateAi,
        }),
      });

      if (res.ok) {
        setName('');
        setDescription('');
        onClose();
        onSuccess();
        onShowToast(
          generateAi
            ? `AI Teacher generated gold-standard curriculum for "${name}"!`
            : `Created blank workspace for "${name}"`,
          generateAi ? '🤖' : '✏️'
        );
      } else {
        alert('Failed to create subject.');
      }
    } catch (err) {
      console.error('Error creating subject:', err);
    } finally {
      setCreating(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
          />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 350, damping: 25 }}
            className="relative z-10 w-full max-w-md bg-slate-900 border border-white/10 rounded-2xl p-6 shadow-2xl space-y-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-indigo-400" /> Create Subject Workspace
              </h3>
              <button
                onClick={onClose}
                className="p-1 text-slate-400 hover:text-white rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Subject Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. System design, Organic Chemistry, Machine Learning"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Description / Focus Area
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Scalable distributed systems, load balancing, and sharding..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Mode Toggle Checkbox */}
              <div
                onClick={() => setGenerateAi(!generateAi)}
                className={`p-3.5 rounded-xl border cursor-pointer transition flex items-start gap-3 ${
                  generateAi
                    ? 'bg-indigo-500/15 border-indigo-500/40'
                    : 'bg-slate-950 border-white/10'
                }`}
              >
                <input
                  type="checkbox"
                  checked={generateAi}
                  onChange={() => {}} // handled by parent div
                  className="mt-0.5 accent-indigo-500"
                />
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                    Auto-Generate Syllabus with AI Teacher
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                    AI Manager builds a gold-standard curriculum with realistic chapters, topics, subsections, and practice questions for this subject.
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold rounded-xl border border-white/10 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 transition disabled:opacity-50 flex items-center gap-1.5"
                >
                  {creating ? (
                    'Creating...'
                  ) : (
                    <>
                      {generateAi ? <Sparkles className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      {generateAi ? 'Generate & Create' : 'Create Blank Subject'}
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
