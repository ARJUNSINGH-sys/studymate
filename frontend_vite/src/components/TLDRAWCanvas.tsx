import React, { useEffect, useState, useRef } from 'react';
import { Tldraw, Editor, getSnapshot, loadSnapshot } from 'tldraw';
import 'tldraw/tldraw.css';
import { 
  Bot, Clock, Calculator, Video, HelpCircle, 
  ChevronRight, ArrowLeft, Info, Settings,
  CheckCircle, Play, Pause, RefreshCw, Plus, Trash2, Send
} from 'lucide-react';
import type { Question, Subsection, Subject, Chapter, ChatMessage, ChapterExamQuestion, ExamSubmission } from '../types';
import { AmphiAITutor } from './AmphiAITutor';
import { FlexibleTimer } from './FlexibleTimer';
import { ExamSimulator } from './ExamSimulator';

interface TLDRAWCanvasProps {
  subjectId?: string;
  subsectionId?: string;
  subsectionName?: string;
  selectedSub?: Subsection | null;
  subject?: Subject | null;
  questions?: Question[];
  debateHistory?: { role: string; content: string }[];
  expectationInput?: string;
  setExpectationInput?: (val: string) => void;
  onSendExpectation?: (e: React.FormEvent) => void;
  onSynthesizeSub?: (subId: string) => void;
  onAnalyzeMistakes?: () => void;
  mistakeAnalysis?: string;
  onShowToast: (msg: string, icon?: string) => void;
  onRefreshSubject?: () => void;
  onOpenSubsection?: (sub: Subsection) => void;
  onBack?: () => void;

  // AI Actions Handlers
  onWeaveWebContext?: () => void;
  onGenerateSyllabus?: () => void;
  onAuditSyllabus?: () => void;
  onOpenCheatSheet?: () => void;
  onOpenIngestUrl?: () => void;
  weavingWeb?: boolean;

  // AI Classroom Chat Props
  chatMessages?: ChatMessage[];
  onSendChatMessage?: (text: string) => void;
  onSaveLessonToNotebookLM?: (content: string) => void;

  // Chapter Exam Props
  selectedChapter?: Chapter | null;
  chapterExamQuestions?: ChapterExamQuestion[];
  generatingExam?: boolean;
  onGenerateExam?: (chapterId: string) => void;
  onSubmitExam?: (chapterId: string, answers: Record<string, string>) => void;
  latestExamSubmission?: ExamSubmission | null;
  onDeleteChapter?: (id: string) => void;
  onAddTopic?: (chapterId: string, title: string) => void;
  onAddSubsection?: (topicId: string, title: string) => void;
  onAddChapter?: (title: string) => void;
}

export const TLDRAWCanvas: React.FC<TLDRAWCanvasProps> = (props) => {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [activePanel, setActivePanel] = useState<'none' | 'tutor' | 'timer' | 'youtube' | 'exam'>('none');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [youtubeId, setYoutubeId] = useState('');
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Load board layout from backend
  useEffect(() => {
    if (!editor) return;
    const loadLayout = async () => {
      const query = props.subsectionId
        ? `subsection_id=${props.subsectionId}`
        : props.subjectId
        ? `subject_id=${props.subjectId}`
        : '';
      try {
        const res = await fetch(`http://localhost:8000/api/board-layout?${query}`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.layout_data) {
            // Load saved snapshot
            loadSnapshot(editor.store, data.layout_data);
          } else {
            // Safe clear page
            editor.selectAll();
            const selectedIds = editor.getSelectedShapeIds();
            if (selectedIds.length > 0) {
              editor.deleteShapes(selectedIds);
            }
          }
        }
      } catch (err) {
        console.error('Failed to load board layout:', err);
      }
    };
    loadLayout();
  }, [editor, props.subjectId, props.subsectionId]);

  // Persist changes with debouncing
  useEffect(() => {
    if (!editor) return;
    const unsubscribe = editor.store.listen(() => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
      saveTimeoutRef.current = setTimeout(() => {
        const snapshot = editor.store.getSnapshot();
        fetch('http://localhost:8000/api/board-layout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subject_id: props.subjectId,
            subsection_id: props.subsectionId,
            layout_data: snapshot,
          }),
        }).catch((err) => console.error('Persist error:', err));

        // Index canvas content for AI search/indexing
        const shapes = Object.values(snapshot.store);
        const textContent = shapes
          .filter((s: any) => s.type === 'text' || s.props?.text)
          .map((s: any) => s.props?.text || s.text || '')
          .join('\n');
        if (textContent.trim()) {
          // Fire-and-forget index
          fetch('http://localhost:8000/api/scratchpad', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              subject_id: props.subjectId,
              subsection_id: props.subsectionId,
              content: `TLDRAW BOARD CONTENT:\n${textContent}`
            })
          }).catch(err => console.error('AI index sync error:', err));
        }
      }, 2000);
    });

    return () => {
      unsubscribe();
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [editor, props.subjectId, props.subsectionId]);

  // AI Prompting with current selection
  const handleAIAction = async (action: 'next' | 'explain' | 'check' | 'find') => {
    if (!editor) return;
    const selectedShapes = editor.getSelectedShapes();
    let textToAnalyze = '';
    
    if (selectedShapes.length > 0) {
      textToAnalyze = selectedShapes
        .map((s: any) => s.props?.text || s.text || '')
        .filter(Boolean)
        .join('\n');
    }

    if (!textToAnalyze.trim()) {
      props.onShowToast('Select a text box or shape on the canvas first!', 'bot');
      return;
    }

    setActivePanel('tutor');
    props.onShowToast(`Sending to AI Tutor for: ${action.toUpperCase()}`, 'zap');

    try {
      const res = await fetch('http://localhost:8000/api/ai-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          context: textToAnalyze,
          subsection_name: props.subsectionName || 'General',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (props.onSendChatMessage) {
          props.onSendChatMessage(`[AI Action ${action.toUpperCase()} for "${textToAnalyze}"]: ${data.result}`);
        }
      }
    } catch (err) {
      console.error(err);
      props.onShowToast('AI Action failed.', 'error');
    }
  };

  const handleYoutubeEmbed = (e: React.FormEvent) => {
    e.preventDefault();
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = youtubeUrl.match(regExp);
    if (match && match[2].length === 11) {
      setYoutubeId(match[2]);
    } else {
      props.onShowToast('Invalid YouTube URL', 'error');
    }
  };

  return (
    <div className="relative w-full h-full flex bg-slate-900 text-slate-100 overflow-hidden">
      
      {/* Sidebar Navigation */}
      <div className="absolute top-4 left-4 z-40 flex items-center space-x-2">
        <button 
          onClick={props.onBack} 
          className="p-3 bg-slate-800/80 hover:bg-slate-700/90 text-slate-200 hover:text-white rounded-xl shadow-lg border border-slate-700/50 backdrop-blur-md transition duration-200"
          title="Back to Subject"
        >
          <ArrowLeft size={18} />
        </button>
        <div className="px-4 py-2 bg-slate-800/80 rounded-xl shadow-lg border border-slate-700/50 backdrop-blur-md">
          <span className="text-xs text-indigo-400 font-bold uppercase tracking-wider block">Workspace</span>
          <span className="text-sm font-semibold truncate max-w-[200px] block">{props.subsectionName || 'Board Layout'}</span>
        </div>
      </div>

      {/* Main TLDRAW Canvas */}
      <div className="flex-1 w-full h-full relative">
        <Tldraw 
          onMount={(editorInstance) => setEditor(editorInstance)} 
          persistenceKey={`studymate_${props.subjectId || 'global'}_${props.subsectionId || 'default'}`}
        />
      </div>

      {/* Toolbar / Actions Overlay */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-850/95 px-6 py-3 rounded-2xl shadow-2xl border border-indigo-500/30 flex items-center space-x-4 backdrop-blur-lg">
        <button 
          onClick={() => handleAIAction('explain')}
          className="px-3 py-1.5 bg-slate-800 hover:bg-indigo-600 text-slate-200 hover:text-white rounded-lg text-xs font-bold transition duration-150"
        >
          💡 Explain
        </button>
        <button 
          onClick={() => handleAIAction('next')}
          className="px-3 py-1.5 bg-slate-800 hover:bg-indigo-600 text-slate-200 hover:text-white rounded-lg text-xs font-bold transition duration-150"
        >
          ➡️ Next Step
        </button>
        <button 
          onClick={() => handleAIAction('check')}
          className="px-3 py-1.5 bg-slate-800 hover:bg-indigo-600 text-slate-200 hover:text-white rounded-lg text-xs font-bold transition duration-150"
        >
          ✅ Check
        </button>
        <button 
          onClick={() => handleAIAction('find')}
          className="px-3 py-1.5 bg-slate-800 hover:bg-indigo-600 text-slate-200 hover:text-white rounded-lg text-xs font-bold transition duration-150"
        >
          🔍 Find Docs
        </button>
        <div className="w-[1px] h-6 bg-slate-700"></div>
        <button 
          onClick={() => setShowInfo(!showInfo)}
          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg"
          title="Keyboard Shortcuts"
        >
          <Info size={16} />
        </button>
      </div>

      {/* Sidebar Tool Selection Overlay */}
      <div className="absolute right-6 top-6 z-40 flex flex-col space-y-3">
        <button 
          onClick={() => setActivePanel(activePanel === 'tutor' ? 'none' : 'tutor')}
          className={`p-3 rounded-xl shadow-lg border backdrop-blur-md transition duration-200 flex items-center justify-center ${activePanel === 'tutor' ? 'bg-indigo-600 border-indigo-400 text-white' : 'bg-slate-800/80 border-slate-700/50 text-slate-350 hover:bg-slate-700/90'}`}
          title="AI Tutor"
        >
          <Bot size={20} />
        </button>
        <button 
          onClick={() => setActivePanel(activePanel === 'timer' ? 'none' : 'timer')}
          className={`p-3 rounded-xl shadow-lg border backdrop-blur-md transition duration-200 flex items-center justify-center ${activePanel === 'timer' ? 'bg-indigo-600 border-indigo-400 text-white' : 'bg-slate-800/80 border-slate-700/50 text-slate-350 hover:bg-slate-700/90'}`}
          title="Pomodoro Timer"
        >
          <Clock size={20} />
        </button>
        <button 
          onClick={() => setActivePanel(activePanel === 'youtube' ? 'none' : 'youtube')}
          className={`p-3 rounded-xl shadow-lg border backdrop-blur-md transition duration-200 flex items-center justify-center ${activePanel === 'youtube' ? 'bg-indigo-600 border-indigo-400 text-white' : 'bg-slate-800/80 border-slate-700/50 text-slate-350 hover:bg-slate-700/90'}`}
          title="YouTube Player"
        >
          <Video size={20} />
        </button>
        <button 
          onClick={() => setActivePanel(activePanel === 'exam' ? 'none' : 'exam')}
          className={`p-3 rounded-xl shadow-lg border backdrop-blur-md transition duration-200 flex items-center justify-center ${activePanel === 'exam' ? 'bg-indigo-600 border-indigo-400 text-white' : 'bg-slate-800/80 border-slate-700/50 text-slate-350 hover:bg-slate-700/90'}`}
          title="Exam Simulator"
        >
          <HelpCircle size={20} />
        </button>
      </div>

      {/* Info Modal ("I" Button Help) */}
      {showInfo && (
        <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 p-6 rounded-2xl max-w-md w-full shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-lg font-bold text-indigo-400 flex items-center space-x-2">
                <Info size={20} />
                <span>Gestures & Shortcuts</span>
              </h3>
              <button 
                onClick={() => setShowInfo(false)}
                className="text-slate-400 hover:text-white font-bold"
              >
                ✕
              </button>
            </div>
            <div className="space-y-3 text-sm text-slate-300">
              <div className="flex justify-between border-b border-slate-850 py-1.5">
                <span className="font-semibold text-slate-200">Pan Board</span>
                <kbd className="px-2 py-0.5 bg-slate-800 rounded border border-slate-700 text-xs">Middle Mouse Click / Spacebar + Drag</kbd>
              </div>
              <div className="flex justify-between border-b border-slate-850 py-1.5">
                <span className="font-semibold text-slate-200">Smooth Zoom In</span>
                <kbd className="px-2 py-0.5 bg-slate-800 rounded border border-slate-700 text-xs">Ctrl + Plus key / Scroll Up</kbd>
              </div>
              <div className="flex justify-between border-b border-slate-850 py-1.5">
                <span className="font-semibold text-slate-200">Smooth Zoom Out</span>
                <kbd className="px-2 py-0.5 bg-slate-800 rounded border border-slate-700 text-xs">Ctrl + Minus key / Scroll Down</kbd>
              </div>
              <div className="flex justify-between border-b border-slate-850 py-1.5">
                <span className="font-semibold text-slate-200">Select Tool</span>
                <kbd className="px-2 py-0.5 bg-slate-800 rounded border border-slate-700 text-xs">V / Ctrl + Click</kbd>
              </div>
              <div className="flex justify-between border-b border-slate-850 py-1.5">
                <span className="font-semibold text-slate-200">Hand Tool (Gestures)</span>
                <kbd className="px-2 py-0.5 bg-slate-800 rounded border border-slate-700 text-xs">H</kbd>
              </div>
              <div className="flex justify-between border-b border-slate-850 py-1.5">
                <span className="font-semibold text-slate-200">AI Tutor In-Prompting</span>
                <span className="text-xs text-indigo-300">Select canvas text & click Explain/Check</span>
              </div>
            </div>
            <button 
              onClick={() => setShowInfo(false)}
              className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 font-bold rounded-lg transition"
            >
              Got it!
            </button>
          </div>
        </div>
      )}

      {/* Slide-out Sidebar Panel */}
      {activePanel !== 'none' && (
        <div className="w-[450px] border-l border-slate-800 bg-slate-900/95 backdrop-blur-md z-45 relative flex flex-col h-full shadow-2xl animate-in slide-in-from-right duration-250">
          
          {/* Panel Header */}
          <div className="p-4 border-b border-slate-850 flex justify-between items-center">
            <h3 className="font-bold text-slate-100 uppercase tracking-wide text-xs">
              {activePanel === 'tutor' && '🤖 Amphi AI Tutor'}
              {activePanel === 'timer' && '⏱️ Pomodoro Lock-In'}
              {activePanel === 'youtube' && '🎥 Video Classroom'}
              {activePanel === 'exam' && '📝 Chapter Exam Simulator'}
            </h3>
            <button 
              onClick={() => setActivePanel('none')}
              className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white"
            >
              ✕
            </button>
          </div>

          {/* Panel Contents */}
          <div className="flex-1 overflow-y-auto p-4">
            
            {activePanel === 'tutor' && (
              <AmphiAITutor
                chatMessages={props.chatMessages || []}
                onSendChatMessage={props.onSendChatMessage}
                onSaveLessonToNotebookLM={props.onSaveLessonToNotebookLM}
                weavingWeb={props.weavingWeb}
                onWeaveWebContext={props.onWeaveWebContext}
                expectationInput={props.expectationInput || ''}
                setExpectationInput={props.setExpectationInput}
                onSendExpectation={props.onSendExpectation}
                onSynthesizeSub={() => props.onSynthesizeSub && props.onSynthesizeSub(props.subsectionId || '')}
                subsectionName={props.subsectionName}
              />
            )}

            {activePanel === 'timer' && (
              <FlexibleTimer 
                onShowToast={props.onShowToast} 
              />
            )}

            {activePanel === 'youtube' && (
              <div className="space-y-4">
                <form onSubmit={handleYoutubeEmbed} className="flex space-x-2">
                  <input 
                    type="text" 
                    placeholder="Paste YouTube Video URL..." 
                    value={youtubeUrl}
                    onChange={(e) => setYoutubeUrl(e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs outline-none focus:border-indigo-500 text-slate-100"
                  />
                  <button 
                    type="submit" 
                    className="px-3 py-2 bg-indigo-600 hover:bg-indigo-550 text-white rounded-lg text-xs font-bold"
                  >
                    Embed
                  </button>
                </form>

                {youtubeId ? (
                  <div className="relative aspect-video rounded-xl overflow-hidden shadow-lg border border-slate-800">
                    <iframe
                      src={`https://www.youtube.com/embed/${youtubeId}`}
                      title="YouTube video player"
                      className="absolute inset-0 w-full h-full border-none"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    ></iframe>
                  </div>
                ) : (
                  <div className="p-8 text-center text-slate-500 border border-dashed border-slate-800 rounded-xl text-xs">
                    No video loaded. Enter a YouTube URL above.
                  </div>
                )}
              </div>
            )}

            {activePanel === 'exam' && (
              <ExamSimulator
                selectedChapter={props.selectedChapter}
                chapterExamQuestions={props.chapterExamQuestions || []}
                generatingExam={props.generatingExam || false}
                onGenerateExam={() => props.onGenerateExam && props.onGenerateExam(props.selectedChapter?.id || '')}
                onSubmitExam={(answers) => props.onSubmitExam && props.onSubmitExam(props.selectedChapter?.id || '', answers)}
                latestExamSubmission={props.latestExamSubmission}
                onShowToast={props.onShowToast}
              />
            )}

          </div>

        </div>
      )}

    </div>
  );
};
