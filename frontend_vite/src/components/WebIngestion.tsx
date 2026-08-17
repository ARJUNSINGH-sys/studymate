import React, { useState } from 'react';
import { Zap, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';

interface WebIngestionProps {
  onShowToast: (msg: string, icon?: string) => void;
  onNavigateDashboard: () => void;
}

interface ChapterPreview {
  name: string;
  topics: string[];
}

interface IngestResult {
  title: string;
  description: string;
  chapters: ChapterPreview[];
}

export const WebIngestion: React.FC<WebIngestionProps> = ({
  onShowToast,
  onNavigateDashboard,
}) => {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<IngestResult | null>(null);
  const [saving, setSaving] = useState(false);

  const handleIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    setLoading(true);
    setResult(null);

    try {
      const res = await fetch('http://localhost:8000/api/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }),
      });

      if (res.ok) {
        const data = await res.json();
        setResult(data);
        onShowToast('Curriculum scraped & parsed!', '⚡');
      } else {
        alert('Failed to extract curriculum from URL.');
      }
    } catch (err) {
      console.error('Ingestion error:', err);
      alert('Error connecting to FastAPI backend on port 8000.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToSubjects = async () => {
    if (!result) return;
    setSaving(true);
    try {
      const res = await fetch('http://localhost:8000/api/subjects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: result.title,
          description: result.description,
          chapters: result.chapters,
        }),
      });

      if (res.ok) {
        onShowToast(`Saved "${result.title}" to Subjects!`, '🎉');
        onNavigateDashboard();
      }
    } catch (err) {
      console.error('Error saving subject:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Hero Header */}
      <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-3 relative overflow-hidden border-t-2 border-t-purple-500">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 text-xs font-bold border border-purple-500/30">
            Python BeautifulSoup Engine
          </span>
          <span className="text-[11px] font-mono text-slate-400">http://localhost:8000/api/ingest</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          Web Course Ingestion Engine
        </h1>
        <p className="text-xs text-slate-400">
          Paste any website URL (documentation, articles, Wikipedia). BeautifulSoup parses headings into a structured course curriculum Table of Contents.
        </p>
      </div>

      {/* URL Input Form */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <form onSubmit={handleIngest} className="space-y-3">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Resource or Web URL
          </label>
          <div className="flex gap-3">
            <input
              type="url"
              required
              placeholder="https://en.wikipedia.org/wiki/Computer_science"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="flex-1 bg-slate-950 border border-white/10 rounded-xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-3 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl transition disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-purple-600/30"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Extracting...
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" /> Extract Curriculum
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Extracted Course Preview */}
      {result && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl"
        >
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-white/10 pb-5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-purple-400">
                Extracted Course Preview
              </div>
              <h2 className="text-xl font-extrabold text-white mt-1">{result.title}</h2>
              <p className="text-xs text-slate-400 mt-1">{result.description}</p>
            </div>

            <button
              onClick={handleSaveToSubjects}
              disabled={saving}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-emerald-600/30 transition flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save to Subjects'}
            </button>
          </div>

          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Table of Contents ({result.chapters.length} Chapters)
            </h3>

            <div className="space-y-3">
              {result.chapters.map((ch, idx) => (
                <div key={idx} className="bg-slate-950/80 border border-white/10 rounded-xl p-4 space-y-2">
                  <h4 className="text-sm font-bold text-indigo-300 flex items-center gap-2">
                    <span className="w-5 h-5 rounded bg-indigo-500/20 text-indigo-400 text-xs flex items-center justify-center border border-indigo-500/30 font-mono">
                      {idx + 1}
                    </span>
                    {ch.name}
                  </h4>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {ch.topics.map((topic, tIdx) => (
                      <span
                        key={tIdx}
                        className="px-2.5 py-1 bg-slate-900 text-slate-300 border border-white/10 rounded-md text-[11px] font-semibold"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};
