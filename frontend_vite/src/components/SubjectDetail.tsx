import React, { useState, useEffect, useRef } from 'react';
import type { Subject, Chapter, Subsection, ChatMessage, ChapterExamQuestion } from '../types';
import {
  Zap, ShieldCheck, X
} from 'lucide-react';
import { AmphiInfiniteBoard } from './AmphiInfiniteBoard';
import { CheatSheetModal } from './CheatSheetModal';

interface SubjectDetailProps {
  subjectId: string;
  onBack: () => void;
  onShowToast: (msg: string, icon?: string) => void;
}

interface AIReviewData {
  subject_name: string;
  completeness_score: number;
  status: string;
  stats: {
    chapters: number;
    topics: number;
    subsections: number;
    questions: number;
  };
  recommendation: string;
  gap_additions: { name: string; subsections: string[] }[];
}

export const SubjectDetail: React.FC<SubjectDetailProps> = ({
  subjectId,
  onBack,
  onShowToast,
}) => {
  const [subject, setSubject] = useState<Subject | null>(null);
  const [loading, setLoading] = useState(true);

  // Workspace Segment State
  const [activeSegment] = useState<'syllabus' | 'notebook' | 'tutor' | 'exam'>('syllabus');
  const [showCheatSheetModal, setShowCheatSheetModal] = useState(false);

  const [selectedSub, setSelectedSub] = useState<Subsection | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<Chapter | null>(null);

  // Expectations debate state
  const [expectationInput, setExpectationInput] = useState('');
  const [debateHistory, setDebateHistory] = useState<{ role: string; content: string }[]>([]);

  // Mistakes analysis state
  const [mistakeAnalysis, setMistakeAnalysis] = useState<string>('');

  const handleAnalyzeMistakes = async () => {
    if (!selectedSub) return;
    try {
      const res = await fetch(`http://localhost:8000/api/subsections/${selectedSub.id}/analyze-mistakes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (res.ok) {
        const data = await res.json();
        setMistakeAnalysis(data.mistakes_analysis || '');
        onShowToast('Mistake analysis completed', '🛠️');
        fetchSubjectDetail();
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Chapter Exam state
  const [chapterExamQuestions, setChapterExamQuestions] = useState<ChapterExamQuestion[]>([]);
  const [generatingExam, setGeneratingExam] = useState(false);

  // AI Teacher Review Modal
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewData, setReviewData] = useState<AIReviewData | null>(null);

  // Web / YouTube Ingestion Modal
  const [showIngestModal, setShowIngestModal] = useState(false);
  const [ingestUrl, setIngestUrl] = useState('');
  const [ingesting, setIngesting] = useState(false);
  const [weavingWeb, setWeavingWeb] = useState(false);

  // Chat State
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [sending, setSending] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const fetchSubjectDetail = async () => {
    try {
      setLoading(true);
      const res = await fetch(`http://localhost:8000/api/subjects/${subjectId}`);
      if (res.ok) {
        const data: Subject = await res.json();
        setSubject(data);
        if (data.chapters?.[0]?.topics?.[0]?.subsections?.[0] && !selectedSub) {
          const firstSub = data.chapters[0].topics[0].subsections[0];
          setSelectedSub(firstSub);
          try {
            setDebateHistory(JSON.parse(firstSub.debate_history || "[]"));
          } catch (e) {
            setDebateHistory([]);
          }
        }
        if (data.chapters?.[0] && !selectedChapter) {
          setSelectedChapter(data.chapters[0]);
        }
      }
    } catch (err) {
      console.error('Failed to load subject detail:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchChatMessages = async () => {
    try {
      const res = await fetch(`http://localhost:8000/api/chat?subject_id=${encodeURIComponent(subjectId)}`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data);
      }
    } catch (err) {
      console.error('Failed to fetch chat messages:', err);
    }
  };

  useEffect(() => {
    fetchSubjectDetail();
    fetchChatMessages();
  }, [subjectId]);

  useEffect(() => {
    if (activeSegment === 'tutor') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, activeSegment]);



  const handleOpenSubsection = (sub: Subsection) => {
    setSelectedSub(sub);
    try {
      setDebateHistory(JSON.parse(sub.debate_history || "[]"));
    } catch (e) {
      setDebateHistory([]);
    }
  };

  const handleDebateExpectation = async () => {
    if (!expectationInput.trim() || !selectedSub) return;
    try {
      const res = await fetch(`http://localhost:8000/api/subsections/${selectedSub.id}/debate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expectation: expectationInput.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        setDebateHistory(data.debate_history);
        setExpectationInput('');
        onShowToast('Received AI debate critique!', '🧠');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleGenerateChapterExam = async (chapterId: string) => {
    setGeneratingExam(true);
    try {
      const res = await fetch(`http://localhost:8000/api/chapters/${chapterId}/generate-exam`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        setChapterExamQuestions(data.exam);
        onShowToast('Generated Chapter-End Comprehensive Exam!', '🏆');
        fetchSubjectDetail();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setGeneratingExam(false);
    }
  };

  const handleWeaveWebContext = async () => {
    setWeavingWeb(true);
    try {
      const res = await fetch(`http://localhost:8000/api/subjects/${subjectId}/weave-web-context`, {
        method: 'POST',
      });
      if (res.ok) {
        onShowToast('AI Weaved web context & documentation into syllabus!', '🌐');
        fetchSubjectDetail();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setWeavingWeb(false);
    }
  };

  const handleGenerateAICurriculum = async () => {
    try {
      setLoading(true);
      const res = await fetch(`http://localhost:8000/api/subjects/${subjectId}/generate-ai-curriculum`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        setSubject(data);
        onShowToast('AI Teacher generated syllabus & theory!', '🤖');
      }
    } catch (err) {
      console.error('Error generating AI curriculum:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRunAIReview = async () => {
    setShowReviewModal(true);
    setReviewLoading(true);
    try {
      const res = await fetch(`http://localhost:8000/api/subjects/${subjectId}/ai-review`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        setReviewData(data);
      }
    } catch (err) {
      console.error('Error running AI review:', err);
    } finally {
      setReviewLoading(false);
    }
  };

  const handleAISynthesizeSub = async (subId: string) => {
    try {
      const res = await fetch(`http://localhost:8000/api/subsections/${subId}/ai-explain`, {
        method: 'POST',
      });
      if (res.ok) {
        onShowToast('AI Teacher synthesized Theory & Lab Exercises!', '⚡');
        await fetchSubjectDetail();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveLessonToNotebookLM = async (content: string) => {
    if (!selectedSub) {
      onShowToast('Select a subsection first to save lesson notes!', '⚠️');
      return;
    }
    try {
      const res = await fetch('http://localhost:8000/api/chat/save-to-notebooklm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subsection_id: selectedSub.id,
          lesson_content: content,
        }),
      });
      if (res.ok) {
        onShowToast(`Saved lesson into '${selectedSub.name}' notes!`, '📌');
        fetchSubjectDetail();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddChapterByName = async (name: string) => {
    if (!name.trim()) return;
    try {
      const res = await fetch(`http://localhost:8000/api/subjects/${subjectId}/chapters`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      });
      if (res.ok) {
        onShowToast('Added Chapter!');
        fetchSubjectDetail();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteChapter = async (chapterId: string) => {
    if (!confirm('Delete this chapter and all its contents?')) return;
    try {
      await fetch(`http://localhost:8000/api/chapters/${chapterId}`, { method: 'DELETE' });
      onShowToast('Deleted Chapter', '🗑️');
      if (selectedChapter?.id === chapterId) setSelectedChapter(null);
      fetchSubjectDetail();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddTopic = async (chapterId: string, title: string) => {
    if (!title.trim()) return;
    try {
      const res = await fetch(`http://localhost:8000/api/chapters/${chapterId}/topics`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: title.trim() }),
      });
      if (res.ok) {
        onShowToast('Added Topic!');
        fetchSubjectDetail();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddSubsection = async (topicId: string, title: string) => {
    if (!title.trim()) return;
    try {
      const res = await fetch(`http://localhost:8000/api/topics/${topicId}/subsections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: title.trim() }),
      });
      if (res.ok) {
        onShowToast('Added Subsection!');
        fetchSubjectDetail();
      }
    } catch (err) {
      console.error(err);
    }
  };



  const handleIngestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ingestUrl.trim()) return;
    setIngesting(true);
    try {
      const res = await fetch(`http://localhost:8000/api/subjects/${subjectId}/ingest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: ingestUrl.trim() }),
      });
      if (res.ok) {
        setIngestUrl('');
        setShowIngestModal(false);
        onShowToast('Ingested web/YouTube source!', '⚡');
        fetchSubjectDetail();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIngesting(false);
    }
  };

  const handleSendChat = async (text?: string) => {
    const userText = text || chatInput;
    if (!userText.trim() || sending) return;

    if (!text) setChatInput('');
    setSending(true);

    try {
      const res = await fetch('http://localhost:8000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject_id: subjectId,
          content: userText,
        }),
      });
      if (res.ok) {
        fetchChatMessages();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-16 text-slate-400">
        <div className="inline-block w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-2"></div>
        <div>Loading subject workspace...</div>
      </div>
    );
  }

  if (!subject) {
    return (
      <div className="glass-panel rounded-xl p-8 text-center space-y-4">
        <h2 className="text-xl font-bold text-rose-400">Subject Workspace Not Found</h2>
        <button onClick={onBack} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold">
          Return to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="w-full" style={{ height: 'calc(100vh - 64px)' }}>
      {/* 100% Full-Screen NoteWise / Amphi Infinite Board Workspace */}
      <AmphiInfiniteBoard
        onBack={onBack}
        subjectId={subjectId}
        subsectionId={selectedSub?.id}
        subsectionName={selectedSub?.name}
        selectedSub={selectedSub}
        subject={subject}
        questions={selectedSub?.questions || []}
        debateHistory={debateHistory}
        expectationInput={expectationInput}
        setExpectationInput={setExpectationInput}
        onSendExpectation={(e: React.FormEvent) => { e.preventDefault(); handleDebateExpectation(); }}
        onSynthesizeSub={handleAISynthesizeSub}
        onAnalyzeMistakes={handleAnalyzeMistakes}
        mistakeAnalysis={mistakeAnalysis}
        onShowToast={onShowToast}
        onRefreshSubject={fetchSubjectDetail}
        onOpenSubsection={handleOpenSubsection}
        onWeaveWebContext={handleWeaveWebContext}
        onGenerateSyllabus={handleGenerateAICurriculum}
        onAuditSyllabus={handleRunAIReview}
        onOpenCheatSheet={() => setShowCheatSheetModal(true)}
        onOpenIngestUrl={() => setShowIngestModal(true)}
        weavingWeb={weavingWeb}
        chatMessages={messages}
        onSendChatMessage={handleSendChat}
        onSaveLessonToNotebookLM={handleSaveLessonToNotebookLM}
        selectedChapter={selectedChapter}
        chapterExamQuestions={chapterExamQuestions}
        generatingExam={generatingExam}
        onGenerateExam={handleGenerateChapterExam}
        onDeleteChapter={handleDeleteChapter}
        onAddTopic={handleAddTopic}
        onAddSubsection={handleAddSubsection}
        onAddChapter={handleAddChapterByName}
      />

      {/* AI Teacher Review & Audit Modal */}
      {showReviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowReviewModal(false)} className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" />
          <div className="relative z-10 w-full max-w-lg bg-slate-900 border border-white/10 rounded-2xl p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-purple-400" /> AI Teacher Curriculum Audit
              </h3>
              <button onClick={() => setShowReviewModal(false)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {reviewLoading ? (
              <div className="text-center py-12 text-slate-400 space-y-2">
                <div className="inline-block w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
                <div className="text-xs">Analyzing curriculum coverage & knowledge gaps...</div>
              </div>
            ) : reviewData ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between bg-slate-950 p-4 rounded-xl border border-white/10">
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Completeness Rating</div>
                    <div className="text-xl font-extrabold text-purple-400">{reviewData.completeness_score}% Score</div>
                    <div className="text-xs font-semibold text-slate-300 mt-0.5">{reviewData.status}</div>
                  </div>
                  <div className="text-right text-xs font-mono text-slate-400 space-y-0.5">
                    <div>{reviewData.stats.chapters} Chapters</div>
                    <div>{reviewData.stats.topics} Topics</div>
                    <div>{reviewData.stats.subsections} Subsections</div>
                  </div>
                </div>

                <div className="space-y-1 text-xs">
                  <div className="font-bold text-slate-300 uppercase tracking-wider text-[10px]">AI Teacher Assessment</div>
                  <div className="bg-slate-950/80 p-3 rounded-xl border border-white/5 text-slate-300 leading-relaxed">
                    {reviewData.recommendation}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Web & YouTube Ingestion Modal */}
      {showIngestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setShowIngestModal(false)} className="absolute inset-0 bg-slate-950/80 backdrop-blur-md" />
          <div className="relative z-10 w-full max-w-md bg-slate-900 border border-white/10 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400" /> Ingest Web Page or YouTube Video
              </h3>
              <button onClick={() => setShowIngestModal(false)} className="p-1 text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Paste any article link or YouTube video URL. The AI engine parses transcripts and web text to build theory, practical labs, and flashcard questions!
            </p>

            <form onSubmit={handleIngestSubmit} className="space-y-3">
              <input
                type="url"
                required
                placeholder="https://www.youtube.com/watch?v=... or web article URL"
                value={ingestUrl}
                onChange={(e) => setIngestUrl(e.target.value)}
                className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowIngestModal(false)}
                  className="px-3 py-2 bg-white/5 text-slate-300 text-xs rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={ingesting}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-xl transition shadow-lg shadow-amber-600/30 disabled:opacity-50"
                >
                  {ingesting ? 'Parsing Transcript...' : 'Ingest & Synthesize'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Amphi Cheat Sheet Modal */}
      <CheatSheetModal
        subjectId={subjectId}
        subjectName={subject.name}
        isOpen={showCheatSheetModal}
        onClose={() => setShowCheatSheetModal(false)}
        onShowToast={onShowToast}
      />
    </div>
  );
};
