import React, { useState, useEffect } from 'react';
import { 
  Bot, ArrowRight, Search, Lightbulb, CheckCircle2, Plus, UserCheck, Sparkles 
} from 'lucide-react';
import type { AITutor } from '../types';
import { RichContentRenderer } from './RichContentRenderer';

interface AmphiAITutorProps {
  subsectionName?: string;
  selectedText?: string;
  onShowToast: (msg: string, icon?: string) => void;
}

export const AmphiAITutor: React.FC<AmphiAITutorProps> = ({
  subsectionName = 'General Topic',
  selectedText = '',
  onShowToast,
}) => {
  const [tutors, setTutors] = useState<AITutor[]>([]);
  const [selectedTutorId, setSelectedTutorId] = useState<string>('tutor_socratic');
  const [contextInput, setContextInput] = useState<string>(selectedText);
  
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [actionResult, setActionResult] = useState<string | null>(null);

  // Custom Tutor Form Modal state
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customPersona, setCustomPersona] = useState('');
  const [customPrompt, setCustomPrompt] = useState('');

  const fetchTutors = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/tutors');
      if (res.ok) {
        const data = await res.json();
        setTutors(data);
        if (data.length > 0 && !selectedTutorId) {
          setSelectedTutorId(data[0].id);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchTutors();
  }, []);

  useEffect(() => {
    if (selectedText) {
      setContextInput(selectedText);
    }
  }, [selectedText]);

  const handleCreateCustomTutor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim() || !customPrompt.trim()) return;
    try {
      const res = await fetch('http://localhost:8000/api/tutors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: customName.trim(),
          personality: customPersona.trim() || 'Custom AI Assistant',
          prompt: customPrompt.trim(),
          avatar: '🤖',
        }),
      });
      if (res.ok) {
        const newTutor = await res.json();
        onShowToast(`Created Custom AI Tutor: '${newTutor.name}'!`, '✨');
        setShowCustomModal(false);
        setCustomName('');
        setCustomPersona('');
        setCustomPrompt('');
        fetchTutors();
        setSelectedTutorId(newTutor.id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleRunAction = async (actionType: 'next' | 'find' | 'explain' | 'check') => {
    const textToUse = contextInput.trim() || subsectionName;
    if (!textToUse) {
      onShowToast('Enter a topic, question, or snippet first!', '⚠️');
      return;
    }

    setLoadingAction(actionType);
    try {
      const res = await fetch('http://localhost:8000/api/ai-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: actionType,
          context: textToUse,
          subsection_name: subsectionName,
          tutor_id: selectedTutorId,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setActionResult(data.result);
        onShowToast(`AI Tutor performed '${actionType.toUpperCase()}' action`, '🤖');
      }
    } catch (err) {
      console.error(err);
      setActionResult('### Error connecting to AI Tutor service.\nPlease check backend server status.');
    } finally {
      setLoadingAction(null);
    }
  };

  const currentTutor = tutors.find((t) => t.id === selectedTutorId);

  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 backdrop-blur-xl shadow-2xl flex flex-col gap-4 text-slate-200">
      {/* Header & Persona Selector */}
      <div className="flex flex-col gap-2 pb-3 border-b border-slate-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-indigo-400" />
            <span className="font-bold text-sm text-slate-100 flex items-center gap-1">
              Amphi Embedded AI Tutor
            </span>
          </div>
          <button
            onClick={() => setShowCustomModal(true)}
            className="px-2.5 py-1 bg-indigo-600/20 hover:bg-indigo-600/40 border border-indigo-500/30 text-indigo-300 text-xs font-semibold rounded-lg transition-all flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Custom Persona
          </button>
        </div>

        {/* Persona Switcher Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto py-1">
          {tutors.map((tutor) => (
            <button
              key={tutor.id}
              onClick={() => setSelectedTutorId(tutor.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                selectedTutorId === tutor.id
                  ? 'bg-indigo-600 text-white shadow-md border border-indigo-400'
                  : 'bg-slate-950/80 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              <span>{tutor.avatar || '🤖'}</span>
              <span>{tutor.name}</span>
            </button>
          ))}
        </div>

        {currentTutor && (
          <p className="text-xs text-slate-400 italic">
            &ldquo;{currentTutor.personality}&rdquo;
          </p>
        )}
      </div>

      {/* Target Context Input Box */}
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-slate-400 flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-indigo-400" />
          Target Concept or Question Context:
        </label>
        <textarea
          value={contextInput}
          onChange={(e) => setContextInput(e.target.value)}
          placeholder={`Enter question, formula, or topic (default: '${subsectionName}')...`}
          rows={2}
          className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
        />
      </div>

      {/* 4 Amphi AI Action Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          onClick={() => handleRunAction('next')}
          disabled={loadingAction !== null}
          className="py-2.5 px-3 bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-500/40 text-emerald-300 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <ArrowRight className="w-4 h-4 text-emerald-400" />
          {loadingAction === 'next' ? 'Thinking...' : '➡️ Next'}
        </button>

        <button
          onClick={() => handleRunAction('find')}
          disabled={loadingAction !== null}
          className="py-2.5 px-3 bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-500/40 text-cyan-300 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Search className="w-4 h-4 text-cyan-400" />
          {loadingAction === 'find' ? 'Searching...' : '🔍 Find'}
        </button>

        <button
          onClick={() => handleRunAction('explain')}
          disabled={loadingAction !== null}
          className="py-2.5 px-3 bg-amber-950/60 hover:bg-amber-900/60 border border-amber-500/40 text-amber-300 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Lightbulb className="w-4 h-4 text-amber-400" />
          {loadingAction === 'explain' ? 'Explaining...' : '💡 Explain'}
        </button>

        <button
          onClick={() => handleRunAction('check')}
          disabled={loadingAction !== null}
          className="py-2.5 px-3 bg-indigo-950/60 hover:bg-indigo-900/60 border border-indigo-500/40 text-indigo-300 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <CheckCircle2 className="w-4 h-4 text-indigo-400" />
          {loadingAction === 'check' ? 'Checking...' : '✅ Check'}
        </button>
      </div>

      {/* AI Tutor Output Box */}
      {actionResult && (
        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col gap-2 max-h-96 overflow-y-auto">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="text-xs font-bold text-indigo-400 flex items-center gap-1.5">
              <span>{currentTutor?.avatar || '🤖'}</span>
              <span>{currentTutor?.name || 'AI Tutor'} Response:</span>
            </span>
            <button
              onClick={() => setActionResult(null)}
              className="text-xs text-slate-500 hover:text-slate-300 cursor-pointer"
            >
              Clear
            </button>
          </div>
          <RichContentRenderer content={actionResult} />
        </div>
      )}

      {/* Custom Tutor Creation Modal */}
      {showCustomModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 flex flex-col gap-4 shadow-2xl">
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-indigo-400" /> Build Custom AI Tutor Persona
            </h3>

            <form onSubmit={handleCreateCustomTutor} className="flex flex-col gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-400">Tutor Name</label>
                <input
                  type="text"
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g. Quantum Physics Expert"
                  className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-400">Personality Tagline</label>
                <input
                  type="text"
                  value={customPersona}
                  onChange={(e) => setCustomPersona(e.target.value)}
                  placeholder="e.g. Focuses on intuitive visual diagrams and step-by-step math."
                  className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-400">System Instruction Prompt</label>
                <textarea
                  required
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  placeholder="Describe exact teaching style, strictness level, code formatting guidelines..."
                  rows={4}
                  className="w-full mt-1 bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCustomModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Save Persona
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default AmphiAITutor;
