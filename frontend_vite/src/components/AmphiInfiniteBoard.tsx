import React, { useState, useRef, useEffect } from 'react';
import { Tldraw, Editor } from 'tldraw';
import { DefaultColorStyle, DefaultSizeStyle } from '@tldraw/editor';
import 'tldraw/tldraw.css';
import { 
  Plus, ZoomIn, ZoomOut, RotateCcw, Maximize2, Minimize2, X, Move,
  Bot, FileText, Clock, Calculator, Video, Sparkles, Trash2,
  Code, HelpCircle, Compass, Target, AlertTriangle, Send, Book, FileCheck, Presentation, Globe, Image as ImageIcon, ExternalLink,
  Layers, Award, BookmarkPlus, Zap, ShieldCheck, FileCode, ChevronRight, ArrowLeft,
  ChevronUp, ChevronDown, Palette, Type, Paintbrush, ArrowUp, ArrowDown, Lock, Unlock, GripVertical
} from 'lucide-react';
import type { Question, Subsection, Subject, Chapter, ChatMessage, ChapterExamQuestion, ExamSubmission } from '../types';
import { AmphiAITutor } from './AmphiAITutor';
import { FlexibleTimer } from './FlexibleTimer';
import { RichContentRenderer } from './RichContentRenderer';
import { ExamSimulator } from './ExamSimulator';
import { AmphiWidgetShapeUtil } from './AmphiWidgetShape';

export interface WidgetInstance {
  id: string;
  type: 'tutor' | 'notes' | 'timer' | 'todo' | 'calc' | 'youtube' | 'theory' | 'hands_on' | 'questions' | 'reading_guide' | 'expectations' | 'mistakes' | 'resource' | 'image' | 'syllabus' | 'classroom' | 'exam';
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minimized?: boolean;
  extraData?: any;
}

interface SubjectResource {
  id: string;
  subject_id?: string;
  subsection_id?: string;
  title: string;
  resource_type: 'pdf' | 'ppt' | 'book' | 'web' | 'image';
  url: string;
  notes?: string;
  created_at: string;
}

interface AmphiInfiniteBoardProps {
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

const extractYouTubeId = (urlOrId: string): string => {
  if (!urlOrId || !urlOrId.trim()) return '';
  const trimmed = urlOrId.trim();
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = trimmed.match(regExp);
  if (match && match[2].length === 11) {
    return match[2];
  }
  if (trimmed.length === 11 && !trimmed.includes('/') && !trimmed.includes('.')) {
    return trimmed;
  }
  return '';
};

export const AmphiInfiniteBoard: React.FC<AmphiInfiniteBoardProps> = ({
  subjectId,
  subsectionId,
  subsectionName = 'General',
  selectedSub,
  subject,
  debateHistory = [],
  expectationInput = '',
  setExpectationInput,
  onSendExpectation,
  onSynthesizeSub,
  onAnalyzeMistakes,
  mistakeAnalysis = '',
  onShowToast,
  onRefreshSubject,
  onOpenSubsection,
  onBack,

  onWeaveWebContext,
  onGenerateSyllabus,
  onAuditSyllabus,
  onOpenCheatSheet,
  onOpenIngestUrl,
  weavingWeb = false,

  chatMessages = [],
  onSendChatMessage,
  onSaveLessonToNotebookLM,

  selectedChapter,
  chapterExamQuestions = [],
  generatingExam = false,
  onGenerateExam,
  onDeleteChapter,
}) => {
  // Persistence Key
  const storageKey = `amphi_board_${subsectionId || subjectId || 'default'}`;

  // Infinite Canvas Transforms
  const [panX, setPanX] = useState<number>(0);
  const [panY, setPanY] = useState<number>(0);
  const [zoomScale, setZoomScale] = useState<number>(1.0);
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const panStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [editor, setEditor] = useState<Editor | null>(null);

  // 3 Dropdown Boxes palette state (Tool, Color, Size)
  const [activeTool, setActiveTool] = useState<string>('select');
  const [activeColor, setActiveColor] = useState<string>('black');
  const [activeSize, setActiveSize] = useState<string>('s');

  const handleSelectTool = (tool: string) => {
    setActiveTool(tool);
    if (editor) {
      if (tool === 'geo-rect') {
        editor.setCurrentTool('geo');
      } else {
        editor.setCurrentTool(tool as any);
      }
    }
  };

  const handleSelectColor = (color: string) => {
    setActiveColor(color);
    if (editor) {
      editor.setStyleForNextShapes(DefaultColorStyle, color as any);
    }
  };

  const handleSelectSize = (size: string) => {
    setActiveSize(size);
    if (editor) {
      editor.setStyleForNextShapes(DefaultSizeStyle, size as any);
    }
  };

  // Helper for safe camera panning in Tldraw
  const panCamera = (ed: Editor | null, dx: number, dy: number) => {
    if (!ed) return;
    try {
      const cam = ed.getCamera();
      ed.setCamera({ x: cam.x + dx, y: cam.y + dy, z: cam.z });
    } catch (err) {
      console.error('Camera pan error:', err);
    }
  };

  // Keyboard Arrow Key Navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable) {
        return;
      }
      const step = 90;
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setPanY((prev) => prev + step);
        panCamera(editor, 0, step);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setPanY((prev) => prev - step);
        panCamera(editor, 0, -step);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPanX((prev) => prev + step);
        panCamera(editor, step, 0);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPanX((prev) => prev - step);
        panCamera(editor, -step, 0);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [editor]);

  // Canvas Scroll Lock state (Lock ON by default: intercepts page scrolling to isolate canvas)
  const [isScrollLocked, setIsScrollLocked] = useState<boolean>(true);

  // Non-passive wheel event interceptor to guarantee page scroll locking
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handlePassiveWheel = (e: WheelEvent) => {
      if (isScrollLocked) {
        e.preventDefault();
      }
    };
    el.addEventListener('wheel', handlePassiveWheel, { passive: false });
    return () => el.removeEventListener('wheel', handlePassiveWheel);
  }, [isScrollLocked]);

  // Dynamic Truly Infinite Canvas Range Calculation
  const scrollTrackRef = useRef<HTMLDivElement>(null);
  const currentMaxRange = Math.max(5000, Math.abs(panY) * 2);
  const minPanY = -currentMaxRange;
  const maxPanY = currentMaxRange;
  const panRange = maxPanY - minPanY;
  const scrollThumbPercent = Math.max(0, Math.min(88, ((maxPanY - panY) / panRange) * 100));

  const handleScrollTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!scrollTrackRef.current) return;
    const rect = scrollTrackRef.current.getBoundingClientRect();
    const clickY = e.clientY - rect.top;
    const ratio = clickY / rect.height;
    const targetPanY = maxPanY - ratio * panRange;
    const diff = targetPanY - panY;
    setPanY(targetPanY);
    panCamera(editor, 0, diff);
  };

  // Draggable Floating UI Docks State
  const [dockPos, setDockPos] = useState<{ x: number; y: number }>({ x: 70, y: 12 });
  const [palettePos, setPalettePos] = useState<{ x: number; y: number } | null>(null);
  const [bottomBarPos, setBottomBarPos] = useState<{ x: number; y: number } | null>(null);
  const [scrollbarPos, setScrollbarPos] = useState<{ x: number; y: number }>({ x: 12, y: 70 });

  const [draggingDock, setDraggingDock] = useState<'dock' | 'palette' | 'bottom' | 'scrollbar' | null>(null);
  const dockDragOffset = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const handleDockDragStart = (dock: 'dock' | 'palette' | 'bottom' | 'scrollbar', e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setDraggingDock(dock);
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const curPos = 
      dock === 'dock' ? dockPos :
      dock === 'scrollbar' ? scrollbarPos :
      dock === 'palette' ? (palettePos || { x: rect.width - 370, y: 12 }) :
      (bottomBarPos || { x: rect.width / 2 - 320, y: rect.height - 65 });

    dockDragOffset.current = {
      x: e.clientX - rect.left - curPos.x,
      y: e.clientY - rect.top - curPos.y,
    };
  };


  // Default NoteWise / Amphi Card Layout
  const defaultWidgets: WidgetInstance[] = [
    { id: 'w_theory', type: 'theory', title: '📄 Theory & Concepts Page', x: 40, y: 40, w: 580, h: 520 },
    { id: 'w_tutor', type: 'tutor', title: '🤖 Amphi AI Tutor Workspace', x: 640, y: 40, w: 460, h: 560 },
    { id: 'w_notes', type: 'notes', title: '📝 Scratchpad & Canvas Notes', x: 1120, y: 40, w: 440, h: 420 },
    { id: 'w_resource', type: 'resource', title: '📚 Multimodal Resource Library', x: 1120, y: 480, w: 440, h: 380 },
    { id: 'w_hands_on', type: 'hands_on', title: '💻 Hands-On Lab Page', x: 40, y: 580, w: 580, h: 480 },
    { id: 'w_timer', type: 'timer', title: '⏱️ Flexible Timer Suite', x: 640, y: 620, w: 460, h: 360 },
  ];

  const [widgets, setWidgets] = useState<WidgetInstance[]>(defaultWidgets);

  // Load Saved Board Layout from LocalStorage & Backend API
  useEffect(() => {
    const loadLayout = async () => {
      // 1. Check LocalStorage
      const localData = localStorage.getItem(storageKey);
      if (localData) {
        try {
          const parsed = JSON.parse(localData);
          if (parsed.widgets && Array.isArray(parsed.widgets)) {
            setWidgets(parsed.widgets);
            if (typeof parsed.panX === 'number') setPanX(parsed.panX);
            if (typeof parsed.panY === 'number') setPanY(parsed.panY);
            if (typeof parsed.zoomScale === 'number') setZoomScale(parsed.zoomScale);
          }
        } catch (e) {
          console.error('Error loading local layout:', e);
        }
      }

      // 2. Sync with Backend DB
      try {
        const query = subsectionId
          ? `subsection_id=${subsectionId}`
          : subjectId
          ? `subject_id=${subjectId}`
          : '';
        const res = await fetch(`http://localhost:8000/api/board-layout?${query}`);
        if (res.ok) {
          const data = await res.json();
          if (data.layout_data && Array.isArray(data.layout_data.widgets)) {
            setWidgets(data.layout_data.widgets);
            if (typeof data.layout_data.panX === 'number') setPanX(data.layout_data.panX);
            if (typeof data.layout_data.panY === 'number') setPanY(data.layout_data.panY);
            if (typeof data.layout_data.zoomScale === 'number') setZoomScale(data.layout_data.zoomScale);
          }
        }
      } catch (err) {
        console.error('Failed to sync layout from server:', err);
      }
    };
    loadLayout();
  }, [storageKey, subjectId, subsectionId]);

  // Autosave Board Layout (Debounced)
  useEffect(() => {
    const layoutObj = { widgets, panX, panY, zoomScale };
    localStorage.setItem(storageKey, JSON.stringify(layoutObj));

    const timer = setTimeout(async () => {
      try {
        await fetch('http://localhost:8000/api/board-layout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subject_id: subjectId,
            subsection_id: subsectionId,
            layout_data: layoutObj,
          }),
        });
      } catch (err) {
        console.error('Auto-save layout error:', err);
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [widgets, panX, panY, zoomScale, storageKey, subjectId, subsectionId]);

  const [draggingWidgetId, setDraggingWidgetId] = useState<string | null>(null);

  const [resizingWidgetId, setResizingWidgetId] = useState<string | null>(null);
  const resizeStartRef = useRef<{ startX: number; startY: number; startW: number; startH: number }>({
    startX: 0, startY: 0, startW: 0, startH: 0
  });

  const [showAddMenu, setShowAddMenu] = useState<boolean>(false);
  const [showAiToolsMenu, setShowAiToolsMenu] = useState<boolean>(false);
  const [showStudyCardsMenu, setShowStudyCardsMenu] = useState<boolean>(false);

  // Scratchpad State
  const [boardNotes, setBoardNotes] = useState('');
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [isExtractingCards, setIsExtractingCards] = useState(false);

  useEffect(() => {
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
          setBoardNotes(data.content || '');
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchScratchpad();
  }, [subjectId, subsectionId]);

  const handleSaveNotes = async () => {
    setIsSavingNotes(true);
    try {
      await fetch('http://localhost:8000/api/scratchpad', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: boardNotes,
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
    if (!boardNotes.trim()) {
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
        body: JSON.stringify({ content: boardNotes }),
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

  // Multimodal Resources State
  const [resources, setResources] = useState<SubjectResource[]>([]);
  const [resTitle, setResTitle] = useState('');
  const [resUrl, setResUrl] = useState('');
  const [resType, setResType] = useState<SubjectResource['resource_type']>('pdf');
  const [resNotes, setResNotes] = useState('');

  const fetchResources = async () => {
    try {
      const query = subsectionId
        ? `subsection_id=${subsectionId}`
        : subjectId
        ? `subject_id=${subjectId}`
        : '';
      const res = await fetch(`http://localhost:8000/api/resources?${query}`);
      if (res.ok) {
        const data = await res.json();
        setResources(data);
      }
    } catch (err) {
      console.error('Failed to fetch resources:', err);
    }
  };

  useEffect(() => {
    fetchResources();
  }, [subjectId, subsectionId]);

  const handleAddResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resTitle.trim() || !resUrl.trim()) return;
    try {
      const res = await fetch('http://localhost:8000/api/resources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: resTitle.trim(),
          resource_type: resType,
          url: resUrl.trim(),
          notes: resNotes.trim(),
          subject_id: subjectId,
          subsection_id: subsectionId,
        }),
      });
      if (res.ok) {
        setResTitle('');
        setResUrl('');
        setResNotes('');
        fetchResources();
        onShowToast(`Added resource '${resTitle}'`, '📚');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteResource = async (id: string) => {
    try {
      const res = await fetch(`http://localhost:8000/api/resources/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchResources();
        onShowToast('Resource removed', '🗑️');
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Image & Screenshot Card State
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [previewModalImg, setPreviewModalImg] = useState<string | null>(null);

  const handleAddImageCard = (url: string, caption?: string) => {
    if (!url.trim()) return;
    const newId = `w_image_${Date.now()}`;
    const newCard: WidgetInstance = {
      id: newId,
      type: 'image',
      title: `🖼️ Screenshot / Diagram`,
      x: Math.abs(panX) + 120 + widgets.length * 20,
      y: Math.abs(panY) + 80 + widgets.length * 15,
      w: 460,
      h: 380,
      extraData: { url: url.trim(), caption: caption || 'Architecture diagram / formula screenshot' },
    };
    setWidgets((prev) => [...prev, newCard]);
    setImageUrlInput('');
    onShowToast('Added Image Screenshot Card to Canvas!', '🖼️');
  };

  // Chat Input State inside Classroom Card
  const [classroomChatInput, setClassroomChatInput] = useState('');



  // Calculator State
  const [calcInput, setCalcInput] = useState('');
  const [calcResult, setCalcResult] = useState<string | null>(null);

  const handleCalcEval = () => {
    try {
      const clean = calcInput.replace(/[^0-9+\-*/().]/g, '');
      // eslint-disable-next-line no-eval
      const res = eval(clean);
      setCalcResult(String(res));
    } catch {
      setCalcResult('Error');
    }
  };

  // Dynamic YouTube Player State
  const [ytInput, setYtInput] = useState<string>('');
  const [ytVideoId, setYtVideoId] = useState<string>('');

  const handleYtSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ytInput.trim()) return;
    const extractedId = extractYouTubeId(ytInput);
    if (extractedId) {
      setYtVideoId(extractedId);
      onShowToast(`Loaded YouTube video ID '${extractedId}'`, '🎥');
    } else {
      window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(ytInput)}`, '_blank');
      onShowToast(`Searching YouTube for '${ytInput}'`, '🌐');
    }
  };

  // Flashcards state inside Board
  const [cardRevealedIds, setCardRevealedIds] = useState<Record<string, boolean>>({});

  const containerRef = useRef<HTMLDivElement>(null);
  const dragOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Global Window Mouse Listener for Smooth Dragging & Panning
  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();

      if (isPanning) {
        setPanX(e.clientX - panStartRef.current.x);
        setPanY(e.clientY - panStartRef.current.y);
      } else if (draggingWidgetId) {
        const mouseX = (e.clientX - rect.left - panX) / zoomScale;
        const mouseY = (e.clientY - rect.top - panY) / zoomScale;
        setWidgets((prev) =>
          prev.map((w) => {
            if (w.id === draggingWidgetId) {
              return {
                ...w,
                x: Math.max(0, mouseX - dragOffsetRef.current.x),
                y: Math.max(0, mouseY - dragOffsetRef.current.y),
              };
            }
            return w;
          })
        );
      } else if (resizingWidgetId) {
        const dx = (e.clientX - resizeStartRef.current.startX) / zoomScale;
        const dy = (e.clientY - resizeStartRef.current.startY) / zoomScale;
        setWidgets((prev) =>
          prev.map((w) => {
            if (w.id === resizingWidgetId) {
              return {
                ...w,
                w: Math.max(280, resizeStartRef.current.startW + dx),
                h: Math.max(200, resizeStartRef.current.startH + dy),
              };
            }
            return w;
          })
        );
      } else if (draggingDock) {
        const newX = Math.max(0, Math.min(rect.width - 60, e.clientX - rect.left - dockDragOffset.current.x));
        const newY = Math.max(0, Math.min(rect.height - 40, e.clientY - rect.top - dockDragOffset.current.y));
        if (draggingDock === 'dock') setDockPos({ x: newX, y: newY });
        else if (draggingDock === 'palette') setPalettePos({ x: newX, y: newY });
        else if (draggingDock === 'bottom') setBottomBarPos({ x: newX, y: newY });
        else if (draggingDock === 'scrollbar') setScrollbarPos({ x: newX, y: newY });
      }
    };

    const handleGlobalMouseUp = () => {
      setIsPanning(false);
      setDraggingWidgetId(null);
      setResizingWidgetId(null);
      setDraggingDock(null);
    };

    if (isPanning || draggingWidgetId || resizingWidgetId || draggingDock) {
      window.addEventListener('mousemove', handleGlobalMouseMove);
      window.addEventListener('mouseup', handleGlobalMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, [isPanning, draggingWidgetId, resizingWidgetId, draggingDock, panX, panY, zoomScale]);

  // Canvas Mouse Pan Controls
  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).getAttribute('data-canvas-bg') === 'true') {
      setIsPanning(true);
      panStartRef.current = { x: e.clientX - panX, y: e.clientY - panY };
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
      setZoomScale((prev) => Math.min(2.0, Math.max(0.4, prev * zoomFactor)));
    } else {
      e.preventDefault();
      const deltaX = e.deltaX;
      const deltaY = e.deltaY;
      setPanX((prev) => prev - deltaX);
      setPanY((prev) => prev - deltaY);
      panCamera(editor, -deltaX, -deltaY);
    }
  };

  const handleWidgetHeaderMouseDown = (e: React.MouseEvent, widget: WidgetInstance) => {
    e.stopPropagation();
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const mouseX = (e.clientX - rect.left - panX) / zoomScale;
    const mouseY = (e.clientY - rect.top - panY) / zoomScale;

    dragOffsetRef.current = {
      x: mouseX - widget.x,
      y: mouseY - widget.y,
    };
    setDraggingWidgetId(widget.id);
  };

  const handleWidgetResizeMouseDown = (e: React.MouseEvent, widget: WidgetInstance) => {
    e.stopPropagation();
    setResizingWidgetId(widget.id);
    resizeStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startW: widget.w,
      startH: widget.h,
    };
  };

  const toggleMinimizeWidget = (id: string) => {
    setWidgets((prev) =>
      prev.map((w) => (w.id === id ? { ...w, minimized: !w.minimized } : w))
    );
  };

  const handleCloseWidget = (id: string) => {
    setWidgets((prev) => prev.filter((w) => w.id !== id));
    onShowToast('Page card closed. Open again anytime from toolbar.', 'ℹ️');
  };

  const handleTogglePageCard = (type: WidgetInstance['type'], title: string, defaultW = 520, defaultH = 480) => {
    const existing = widgets.find((w) => w.type === type);
    if (existing) {
      setWidgets((prev) =>
        prev.map((w) =>
          w.type === type
            ? { ...w, x: Math.abs(panX) + 120, y: Math.abs(panY) + 80, minimized: false }
            : w
        )
      );
      onShowToast(`Focused '${title}' on Infinite Board!`, '📍');
    } else {
      const newCard: WidgetInstance = {
        id: `w_${type}_${Date.now()}`,
        type,
        title,
        x: Math.abs(panX) + 100 + widgets.length * 25,
        y: Math.abs(panY) + 60 + widgets.length * 20,
        w: defaultW,
        h: defaultH,
      };
      setWidgets((prev) => [...prev, newCard]);
      if (editor) {
        const center = editor.getViewportPageBounds().center;
        editor.createShape({
          type: 'amphiWidget',
          x: center.x - defaultW / 2,
          y: center.y - defaultH / 2,
          props: {
            widgetType: type,
            widgetTitle: title,
            w: defaultW,
            h: defaultH,
            size: 's',
          }
        });
      }
      onShowToast(`Opened '${title}' Card on Board!`, '✨');
    }
    setShowAddMenu(false);
  };

  return (
    <div
      ref={containerRef}
      data-canvas-bg="true"
      onMouseDown={handleCanvasMouseDown}
      onWheel={handleWheel}
      className="relative w-full h-screen bg-slate-950 overflow-hidden flex flex-col select-none cursor-grab active:cursor-grabbing"
    >
      {/* Unified Single Top Header Bar */}
      <header className="relative flex-none h-14 bg-slate-900/95 border-b border-slate-800 px-4 flex items-center justify-between z-50 backdrop-blur-xl shadow-lg gap-3 whitespace-nowrap">
        
        {/* LEFT SECTION: Back, Subsection, Study Cards & AI Tools */}
        <div className="flex items-center gap-2 shrink-0">
          {onBack && (
            <button
              onClick={onBack}
              className="px-2.5 py-1.5 bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-bold rounded-xl transition flex items-center gap-1 cursor-pointer shrink-0"
              title="Return to Dashboard"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-indigo-400" /> Back
            </button>
          )}

          {subject && subject.chapters && (
            <select
              value={selectedSub?.id || ''}
              onChange={(e) => {
                const subId = e.target.value;
                let foundSub: Subsection | null = null;
                subject.chapters?.forEach(ch => {
                  ch.topics?.forEach(top => {
                    top.subsections?.forEach(sub => {
                      if (sub.id === subId) foundSub = sub;
                    });
                  });
                });
                if (foundSub && onOpenSubsection) onOpenSubsection(foundSub);
              }}
              className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white font-bold focus:outline-none focus:border-indigo-500 max-w-[170px] truncate shrink-0 cursor-pointer"
            >
              <option value="" disabled>-- Select Subsection --</option>
              {(() => {
                const options: any[] = [];
                subject.chapters?.forEach(ch => {
                  ch.topics?.forEach(top => {
                    top.subsections?.forEach(sub => {
                      options.push(
                        <option key={sub.id} value={sub.id}>
                          {ch.name} ➔ {sub.name}
                        </option>
                      );
                    });
                  });
                });
                return options;
              })()}
            </select>
          )}

          {/* Study Navigation Cards Dropdown */}
          <div className="relative shrink-0" onPointerDown={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setShowStudyCardsMenu((prev) => !prev);
              }}
              className="px-3 py-1.5 bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 border border-indigo-500/30 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-indigo-400" />
              <span>Study Cards ▾</span>
            </button>

            {showStudyCardsMenu && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                className="absolute left-0 top-11 w-56 bg-slate-900 border border-slate-800 rounded-2xl p-2 shadow-2xl flex flex-col gap-1 z-[100]"
              >
                <button
                  onClick={() => { setShowStudyCardsMenu(false); handleTogglePageCard('syllabus', '🌳 Syllabus Tree Navigation', 580, 520); }}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-indigo-300 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  <Layers className="w-4 h-4 text-indigo-400" /> Syllabus Tree Card
                </button>
                <button
                  onClick={() => { setShowStudyCardsMenu(false); handleTogglePageCard('classroom', '🤖 AI Tutor Classroom Stream', 540, 560); }}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-purple-300 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  <Bot className="w-4 h-4 text-purple-400" /> AI Classroom Chat Card
                </button>
                <button
                  onClick={() => { setShowStudyCardsMenu(false); handleTogglePageCard('exam', '🏆 DeepSeek Chapter Exam Simulator', 620, 560); }}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  <Award className="w-4 h-4 text-amber-400" /> Chapter Exam Card
                </button>
              </div>
            )}
          </div>

          {/* AI Tools & Resources Dropdown */}
          <div className="relative shrink-0" onPointerDown={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setShowAiToolsMenu((prev) => !prev);
              }}
              className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <Sparkles className="w-3.5 h-3.5 text-purple-200" />
              <span>AI Tools ▾</span>
            </button>

            {showAiToolsMenu && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                className="absolute left-0 top-11 w-56 bg-slate-900 border border-slate-800 rounded-2xl p-2 shadow-2xl flex flex-col gap-1 z-[100]"
              >
                {onWeaveWebContext && (
                  <button
                    onClick={() => { setShowAiToolsMenu(false); onWeaveWebContext(); }}
                    disabled={weavingWeb}
                    className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Globe className="w-4 h-4 text-emerald-400" />
                    {weavingWeb ? 'Weaving Web...' : 'AI Weave Web Context'}
                  </button>
                )}
                {onGenerateSyllabus && (
                  <button
                    onClick={() => { setShowAiToolsMenu(false); onGenerateSyllabus(); }}
                    className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-indigo-400" /> AI Generate Syllabus
                  </button>
                )}
                {onAuditSyllabus && (
                  <button
                    onClick={() => { setShowAiToolsMenu(false); onAuditSyllabus(); }}
                    className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-purple-400" /> AI Audit Syllabus
                  </button>
                )}
                {onOpenCheatSheet && (
                  <button
                    onClick={() => { setShowAiToolsMenu(false); onOpenCheatSheet(); }}
                    className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                  >
                    <FileCode className="w-4 h-4 text-blue-400" /> AI Cheat Sheet
                  </button>
                )}
                {onOpenIngestUrl && (
                  <button
                    onClick={() => { setShowAiToolsMenu(false); onOpenIngestUrl(); }}
                    className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer border-t border-slate-800 pt-2 mt-1"
                  >
                    <Zap className="w-4 h-4 text-amber-400" /> Ingest Web / Video URL
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* CENTER SECTION: 3 Drawing Controls Dropdowns (Tool, Color, Size) */}
        <div className="flex items-center gap-2 bg-slate-950/80 border border-slate-800 px-3 py-1 rounded-xl shrink-0">
          <div className="flex items-center gap-1.5">
            <Paintbrush className="w-3.5 h-3.5 text-indigo-400" />
            <select
              value={activeTool}
              onChange={(e) => handleSelectTool(e.target.value)}
              className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs text-white font-semibold focus:outline-none cursor-pointer"
              title="Tool / Shape"
            >
              <option value="select">🖐️ Select Pointer</option>
              <option value="draw">✏️ Draw Pen</option>
              <option value="eraser">🧹 Eraser</option>
              <option value="text">📝 Text Note</option>
              <option value="geo-rect">⬜ Rectangle</option>
              <option value="arrow">➡️ Arrow</option>
              <option value="laser">🪄 Laser Pointer</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 border-l border-slate-800 pl-2">
            <Palette className="w-3.5 h-3.5 text-purple-400" />
            <select
              value={activeColor}
              onChange={(e) => handleSelectColor(e.target.value)}
              className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs text-white font-semibold focus:outline-none cursor-pointer"
              title="Color Palette"
            >
              <option value="black">🖤 Black</option>
              <option value="blue">🟦 Blue</option>
              <option value="green">🟩 Green</option>
              <option value="red">🟥 Red</option>
              <option value="yellow">🟨 Yellow</option>
              <option value="violet">🟪 Violet</option>
              <option value="orange">🟧 Orange</option>
              <option value="grey">🩶 Grey</option>
              <option value="white">🤍 White</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 border-l border-slate-800 pl-2">
            <Type className="w-3.5 h-3.5 text-emerald-400" />
            <select
              value={activeSize}
              onChange={(e) => handleSelectSize(e.target.value)}
              className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs text-white font-semibold focus:outline-none cursor-pointer"
              title="Size / Thickness"
            >
              <option value="s">Small (S)</option>
              <option value="m">Medium (M)</option>
              <option value="l">Large (L)</option>
              <option value="xl">Extra Large (XL)</option>
            </select>
          </div>
        </div>

        {/* RIGHT SECTION: Canvas Arrow Navigation, Zoom, Add Page Dropdown */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 bg-slate-950/80 border border-slate-800 px-2 py-1 rounded-xl">
            <button
              onClick={() => { setPanX((prev) => prev + 90); panCamera(editor, 90, 0); }}
              className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors cursor-pointer"
              title="Pan Left (ArrowLeft)"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <div className="flex flex-col gap-0.5">
              <button
                onClick={() => { setPanY((prev) => prev + 90); panCamera(editor, 0, 90); }}
                className="p-0.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors cursor-pointer"
                title="Pan Up (ArrowUp)"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                onClick={() => { setPanY((prev) => prev - 90); panCamera(editor, 0, -90); }}
                className="p-0.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors cursor-pointer"
                title="Pan Down (ArrowDown)"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
            </div>
            <button
              onClick={() => { setPanX((prev) => prev - 90); panCamera(editor, -90, 0); }}
              className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors cursor-pointer"
              title="Pan Right (ArrowRight)"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            <div className="h-4 border-l border-slate-800 mx-1" />

            <button
              onClick={() => setZoomScale((z) => Math.max(0.4, z - 0.1))}
              className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono font-bold text-indigo-400 px-1">
              {Math.round(zoomScale * 100)}%
            </span>
            <button
              onClick={() => setZoomScale((z) => Math.min(2.0, z + 0.1))}
              className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setPanX(0);
                setPanY(0);
                setZoomScale(1.0);
              }}
              className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 cursor-pointer"
              title="Reset View"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* "+ Add Page or Widget" Dropdown Button */}
          <div className="relative" onPointerDown={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setShowAddMenu((prev) => !prev);
              }}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <Plus className="w-4 h-4" /> Add Page or Widget
            </button>

            {showAddMenu && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                className="absolute right-0 top-11 w-64 bg-slate-900 border border-slate-800 rounded-2xl p-2 shadow-2xl flex flex-col gap-1 z-[100]"
              >
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1">In-Page Cards</div>
                <button
                  onClick={() => handleTogglePageCard('theory', '📄 Theory & Concepts Page', 580, 520)}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-indigo-400" /> Theory & Concepts Document
                </button>
                <button
                  onClick={() => handleTogglePageCard('hands_on', '💻 Hands-On Lab Page', 580, 480)}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  <Code className="w-4 h-4 text-purple-400" /> Hands-On Code Lab
                </button>
                <button
                  onClick={() => handleTogglePageCard('resource', '📚 Multimodal Resource Library', 460, 420)}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  <Book className="w-4 h-4 text-emerald-400" /> Books, PDFs & PPT Resources
                </button>
                <button
                  onClick={() => {
                    const url = prompt('Enter Image / Screenshot URL:');
                    if (url) handleAddImageCard(url);
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4 text-purple-400" /> Image / Screenshot Viewer
                </button>

                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1 border-t border-slate-800 mt-1 pt-1.5">Amphi Widgets</div>
                <button
                  onClick={() => handleTogglePageCard('syllabus', '🌳 Syllabus Tree Navigation', 580, 520)}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  <Layers className="w-4 h-4 text-indigo-400" /> Syllabus Tree Navigation
                </button>
                <button
                  onClick={() => handleTogglePageCard('classroom', '🤖 AI Tutor Classroom Stream', 540, 560)}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  <Bot className="w-4 h-4 text-purple-400" /> AI Classroom Stream
                </button>
                <button
                  onClick={() => handleTogglePageCard('exam', '🏆 DeepSeek Chapter Exam Simulator', 620, 560)}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  <Award className="w-4 h-4 text-amber-400" /> Chapter Exam Simulator
                </button>
                <button
                  onClick={() => handleTogglePageCard('tutor', '🤖 Amphi AI Tutor Workspace', 460, 560)}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  <Bot className="w-4 h-4 text-purple-400" /> AI Tutor Persona Workspace
                </button>
                <button
                  onClick={() => handleTogglePageCard('notes', '📝 Scratchpad & Canvas Notes', 440, 420)}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-indigo-400" /> Scratchpad Notes
                </button>
                <button
                  onClick={() => handleTogglePageCard('timer', '⏱️ Flexible Timer Suite', 460, 360)}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  <Clock className="w-4 h-4 text-emerald-400" /> Stopwatch & Timer Suite
                </button>
                <button
                  onClick={() => handleTogglePageCard('calc', '🧮 Math Calculator', 380, 360)}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  <Calculator className="w-4 h-4 text-amber-400" /> Math Calculator
                </button>
                <button
                  onClick={() => handleTogglePageCard('youtube', '🎥 Dynamic YouTube Player', 440, 380)}
                  className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  <Video className="w-4 h-4 text-red-400" /> YouTube Lecture Player
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* MAIN CANVAS BODY AREA */}
      <div className="flex-1 relative w-full h-full bg-slate-950 bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:24px_24px] overflow-hidden">
        {/* TLDRAW Drawing Canvas Background Layer */}
        <div className="absolute inset-0 z-0" style={{ pointerEvents: 'auto' }}>
          <Tldraw
            className="w-full h-full"
            shapeUtils={[AmphiWidgetShapeUtil]}
            persistenceKey={`studymate_tldraw_${subsectionId || subjectId || 'default'}`}
            onMount={setEditor}
          />
        </div>

        {/* Infinite Canvas Container Transform Layer */}
        <div
          data-canvas-bg="true"
          style={{
            pointerEvents: 'none',
            transform: `translate(${panX}px, ${panY}px) scale(${zoomScale})`,
            transformOrigin: '0 0',
          }}
          className="absolute inset-0 transition-transform duration-75 ease-out"
        >
          {/* Render Floating Widget & Page Cards */}
          {widgets.map((w) => (
            <div
              key={w.id}
              style={{
                pointerEvents: 'auto',
                position: 'absolute',
                left: `${w.x}px`,
                top: `${w.y}px`,
                width: `${w.w}px`,
                height: w.minimized ? '42px' : `${w.h}px`,
                zIndex: draggingWidgetId === w.id ? 30 : 10,
              }}
              className="bg-slate-900/95 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden backdrop-blur-xl transition-shadow duration-200 hover:shadow-indigo-500/10"
            >
              {/* Card Header Bar */}
              <div
                onMouseDown={(e) => handleWidgetHeaderMouseDown(e, w)}
                className="flex-none h-10 px-3 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between cursor-move text-slate-300 select-none"
              >
                <div className="flex items-center gap-2">
                  <Move className="w-3.5 h-3.5 text-slate-500" />
                  <span className="text-xs font-bold truncate max-w-[280px]">{w.title}</span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => toggleMinimizeWidget(w.id)}
                    className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                    title={w.minimized ? 'Maximize' : 'Minimize'}
                  >
                    {w.minimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    onClick={() => handleCloseWidget(w.id)}
                    className="p-1 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 rounded transition-colors cursor-pointer"
                    title="Close Card"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Card Body */}
              {!w.minimized && (
                <div className="flex-1 p-3.5 overflow-auto relative text-slate-200">
                  {/* SPECIAL CARD A: Syllabus Tree Card */}
                  {w.type === 'syllabus' && (
                  <div className="flex flex-col gap-3 h-full">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="text-xs font-extrabold text-indigo-400 flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5" /> Syllabus Hierarchy ({subject?.chapters?.length || 0} Chapters)
                      </span>
                    </div>

                    <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                      {!subject?.chapters || subject.chapters.length === 0 ? (
                        <p className="text-xs text-slate-500 py-6 text-center">Syllabus is empty. Use AI Tools ➔ AI Generate Syllabus to populate.</p>
                      ) : (
                        subject.chapters.map((ch, cIdx) => (
                          <div key={ch.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col gap-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-100 flex items-center gap-2">
                                <span className="w-5 h-5 rounded bg-indigo-500/20 text-indigo-400 text-[10px] font-mono flex items-center justify-center border border-indigo-500/30">
                                  {cIdx + 1}
                                </span>
                                {ch.name}
                              </span>
                              {onDeleteChapter && (
                                <button onClick={() => onDeleteChapter(ch.id)} className="text-slate-500 hover:text-red-400 p-1 cursor-pointer">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            {ch.topics && ch.topics.map((top) => (
                              <div key={top.id} className="pl-4 border-l border-slate-800 space-y-1">
                                <span className="text-[11px] font-bold text-indigo-300">❖ {top.name}</span>
                                {top.subsections && top.subsections.map((sub) => (
                                  <button
                                    key={sub.id}
                                    onClick={() => onOpenSubsection && onOpenSubsection(sub)}
                                    className={`w-full text-left px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center justify-between ${
                                      selectedSub?.id === sub.id
                                        ? 'bg-indigo-600 text-white font-bold'
                                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                                    }`}
                                  >
                                    <span>➔ {sub.name}</span>
                                    <ChevronRight className="w-3 h-3" />
                                  </button>
                                ))}
                              </div>
                            ))}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* SPECIAL CARD B: AI Tutor Classroom Chat Card */}
                {w.type === 'classroom' && (
                  <div className="flex flex-col gap-3 h-full">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="text-xs font-extrabold text-purple-400 flex items-center gap-1">
                        <Bot className="w-3.5 h-3.5" /> Socratic AI Classroom Stream
                      </span>
                    </div>

                    <div className="flex-1 overflow-y-auto space-y-3 pr-1 bg-slate-950 p-3 rounded-xl border border-slate-800">
                      {chatMessages.length === 0 ? (
                        <p className="text-xs text-slate-500 py-8 text-center">Ask any question below to begin 1-on-1 Socratic teaching session.</p>
                      ) : (
                        chatMessages.map((m) => (
                          <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[85%] rounded-xl p-3 text-xs leading-relaxed space-y-2 ${m.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-slate-900 border border-slate-800 text-slate-200'}`}>
                              <div className="text-[10px] opacity-60 font-mono">{m.role === 'user' ? 'local_admin' : '🤖 AI Socratic Tutor'}</div>
                              <div className="whitespace-pre-wrap">{m.content}</div>
                              {m.role === 'assistant' && onSaveLessonToNotebookLM && (
                                <button
                                  onClick={() => onSaveLessonToNotebookLM(m.content)}
                                  className="px-2 py-0.5 bg-indigo-500/20 hover:bg-indigo-500/40 text-indigo-300 border border-indigo-500/30 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer mt-1"
                                >
                                  <BookmarkPlus className="w-3 h-3" /> Save to NotebookLM
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {onSendChatMessage && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (classroomChatInput.trim()) {
                            onSendChatMessage(classroomChatInput.trim());
                            setClassroomChatInput('');
                          }
                        }}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          value={classroomChatInput}
                          onChange={(e) => setClassroomChatInput(e.target.value)}
                          placeholder="Ask Socratic AI Tutor anything..."
                          className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-purple-500"
                        />
                        <button type="submit" className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl flex items-center gap-1 cursor-pointer">
                          <Send className="w-3.5 h-3.5" /> Send
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {/* SPECIAL CARD C: DeepSeek Chapter Exam Simulator Card */}
                {w.type === 'exam' && (
                  <div className="flex flex-col gap-3 h-full">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="text-xs font-extrabold text-amber-400 flex items-center gap-1">
                        <Award className="w-3.5 h-3.5" /> {selectedChapter?.name || 'Chapter'} Mastery Exam
                      </span>
                      {selectedChapter && onGenerateExam && (
                        <button
                          onClick={() => onGenerateExam(selectedChapter.id)}
                          disabled={generatingExam}
                          className="px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-lg transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Sparkles className="w-3 h-3" /> {generatingExam ? 'Generating...' : 'Generate Exam'}
                        </button>
                      )}
                    </div>

                    <div className="flex-1 overflow-y-auto pr-1">
                      {selectedChapter ? (
                        <ExamSimulator
                          chapterId={selectedChapter.id}
                          chapterName={selectedChapter.name}
                          examQuestionsJson={selectedChapter.chapter_exam || (chapterExamQuestions.length > 0 ? JSON.stringify(chapterExamQuestions) : undefined)}
                          onBack={() => {}}
                          onShowToast={onShowToast}
                        />
                      ) : (
                        <p className="text-xs text-slate-500 py-6 text-center">Select a chapter from Syllabus Tree to take its mastery exam.</p>
                      )}
                    </div>
                  </div>
                )}

                {/* PAGE 1: Theory & Concepts Card */}
                {w.type === 'theory' && (
                  <div className="flex flex-col gap-3 h-full">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="text-xs font-extrabold text-indigo-400 flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5" /> {selectedSub?.name || 'Theory Notes'}
                      </span>
                      {selectedSub && onSynthesizeSub && (
                        <button
                          onClick={() => onSynthesizeSub(selectedSub.id)}
                          className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" /> AI Synthesize
                        </button>
                      )}
                    </div>
                    <div className="flex-1 overflow-y-auto pr-1">
                      <RichContentRenderer
                        content={selectedSub?.theory || 'No theory generated yet. Click AI Synthesize to generate first-principles theory.'}
                        type="theory"
                      />
                    </div>
                  </div>
                )}

                {/* PAGE 2: Hands-On Lab Card */}
                {w.type === 'hands_on' && (
                  <div className="flex flex-col gap-3 h-full">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="text-xs font-extrabold text-purple-400 flex items-center gap-1">
                        <Code className="w-3.5 h-3.5" /> Hands-On Code Exercises & Lab
                      </span>
                    </div>
                    <div className="flex-1 overflow-y-auto pr-1">
                      <RichContentRenderer
                        content={selectedSub?.hands_on || 'No hands-on code lab generated yet.'}
                        type="hands_on"
                      />
                    </div>
                  </div>
                )}

                {/* PAGE 3: Practice Q&A Flashcard Deck Card */}
                {w.type === 'questions' && (
                  <div className="flex flex-col gap-3 h-full">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="text-xs font-extrabold text-blue-400 flex items-center gap-1">
                        <HelpCircle className="w-3.5 h-3.5" /> Active Recall Flashcards ({selectedSub?.questions?.length || 0})
                      </span>
                    </div>
                    <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                      {!selectedSub?.questions || selectedSub.questions.length === 0 ? (
                        <p className="text-xs text-slate-500 py-6 text-center">No questions generated yet for this subsection.</p>
                      ) : (
                        selectedSub.questions.map((q, idx) => {
                          const isRevealed = !!cardRevealedIds[q.id];
                          return (
                            <div key={q.id || idx} className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex flex-col gap-2">
                              <span className="text-[10px] font-bold text-indigo-400">Card #{idx + 1}</span>
                              <p className="text-xs font-semibold text-slate-100">{q.text}</p>
                              {isRevealed && (
                                <div className="bg-indigo-950/40 border border-indigo-500/30 p-2.5 rounded-lg text-xs text-indigo-200">
                                  <strong className="text-indigo-400">Answer:</strong> {q.answer}
                                </div>
                              )}
                              <button
                                onClick={() => setCardRevealedIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                                className="text-[11px] font-bold text-slate-400 hover:text-indigo-300 self-start cursor-pointer mt-1"
                              >
                                {isRevealed ? 'Hide Answer' : 'Show Answer'}
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* PAGE 4: Study Roadmap Card */}
                {w.type === 'reading_guide' && (
                  <div className="flex flex-col gap-3 h-full">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="text-xs font-extrabold text-amber-400 flex items-center gap-1">
                        <Compass className="w-3.5 h-3.5" /> Study Roadmap & Resources
                      </span>
                    </div>
                    <div className="flex-1 overflow-y-auto pr-1">
                      <RichContentRenderer
                        content={selectedSub?.reading_guide || 'No study flow guide generated yet.'}
                        type="reading_guide"
                      />
                    </div>
                  </div>
                )}

                {/* PAGE 5: Socratic Debate Card */}
                {w.type === 'expectations' && (
                  <div className="flex flex-col gap-3 h-full">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="text-xs font-extrabold text-emerald-400 flex items-center gap-1">
                        <Target className="w-3.5 h-3.5" /> Expectations & Socratic Debate
                      </span>
                    </div>

                    <div className="flex-1 overflow-y-auto space-y-2 pr-1 bg-slate-950 p-3 rounded-xl border border-slate-800">
                      {debateHistory.length === 0 ? (
                        <p className="text-xs text-slate-500 py-6 text-center">No debate history yet. Enter your conceptual hypothesis below!</p>
                      ) : (
                        debateHistory.map((m, idx) => (
                          <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[85%] rounded-xl p-2.5 text-xs ${m.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-slate-900 border border-slate-800 text-slate-200'}`}>
                              {m.content}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {onSendExpectation && setExpectationInput && (
                      <form onSubmit={onSendExpectation} className="flex gap-2">
                        <input
                          type="text"
                          value={expectationInput}
                          onChange={(e) => setExpectationInput(e.target.value)}
                          placeholder="Challenge AI Tutor with your hypothesis..."
                          className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                        />
                        <button type="submit" className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl flex items-center gap-1 cursor-pointer">
                          <Send className="w-3.5 h-3.5" /> Debate
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {/* PAGE 6: Mistake Analysis Card */}
                {w.type === 'mistakes' && (
                  <div className="flex flex-col gap-3 h-full">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="text-xs font-extrabold text-rose-400 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> AI Mistake Analysis Report
                      </span>
                      {onAnalyzeMistakes && (
                        <button
                          onClick={onAnalyzeMistakes}
                          className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" /> Analyze
                        </button>
                      )}
                    </div>
                    <div className="flex-1 overflow-y-auto pr-1">
                      <RichContentRenderer
                        content={mistakeAnalysis || selectedSub?.mistakes_analysis || 'No mistake analysis generated yet.'}
                        type="theory"
                      />
                    </div>
                  </div>
                )}

                {/* PAGE 7: Multimodal Resources & Artifacts Library Card */}
                {w.type === 'resource' && (
                  <div className="flex flex-col gap-3 h-full">
                    <form onSubmit={handleAddResource} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col gap-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={resTitle}
                          onChange={(e) => setResTitle(e.target.value)}
                          placeholder="Resource title (e.g. Designing Data-Intensive Apps PDF)..."
                          className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                        />
                        <select
                          value={resType}
                          onChange={(e) => setResType(e.target.value as any)}
                          className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs font-bold text-indigo-400 focus:outline-none"
                        >
                          <option value="pdf">📄 PDF</option>
                          <option value="book">📚 Book</option>
                          <option value="ppt">📊 PPT</option>
                          <option value="web">🌐 Web</option>
                          <option value="image">🖼️ Image</option>
                        </select>
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={resUrl}
                          onChange={(e) => setResUrl(e.target.value)}
                          placeholder="Resource Link / File URL..."
                          className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                        />
                        <button type="submit" className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg cursor-pointer">
                          Add
                        </button>
                      </div>
                    </form>

                    <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                      {resources.length === 0 ? (
                        <p className="text-xs text-slate-500 py-6 text-center">No reference resources added yet. Add books, PDFs, PPTs, or web links above.</p>
                      ) : (
                        resources.map((r) => (
                          <div key={r.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between hover:border-slate-700 transition">
                            <div className="flex items-center gap-2.5 overflow-hidden">
                              <span className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-indigo-400">
                                {r.resource_type === 'pdf' && <FileCheck className="w-4 h-4 text-rose-400" />}
                                {r.resource_type === 'book' && <Book className="w-4 h-4 text-indigo-400" />}
                                {r.resource_type === 'ppt' && <Presentation className="w-4 h-4 text-amber-400" />}
                                {r.resource_type === 'web' && <Globe className="w-4 h-4 text-emerald-400" />}
                                {r.resource_type === 'image' && <ImageIcon className="w-4 h-4 text-purple-400" />}
                              </span>
                              <div className="overflow-hidden">
                                <a
                                  href={r.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs font-bold text-slate-200 hover:text-indigo-300 truncate block flex items-center gap-1"
                                >
                                  {r.title} <ExternalLink className="w-3 h-3 text-slate-500 shrink-0" />
                                </a>
                                <span className="text-[10px] text-slate-500 uppercase font-mono">{r.resource_type} • {r.url}</span>
                              </div>
                            </div>
                            <button
                              onClick={() => handleDeleteResource(r.id)}
                              className="text-slate-500 hover:text-red-400 p-1 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* PAGE 8: Image & Screenshot Viewer Card */}
                {w.type === 'image' && (
                  <div className="flex flex-col gap-3 h-full">
                    {!w.extraData?.url ? (
                      <div className="flex flex-col gap-2">
                        <input
                          type="text"
                          value={imageUrlInput}
                          onChange={(e) => setImageUrlInput(e.target.value)}
                          placeholder="Paste image / screenshot URL..."
                          className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                        />
                        <button
                          onClick={() => handleAddImageCard(imageUrlInput)}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl cursor-pointer"
                        >
                          Attach Image
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2 h-full">
                        <div className="flex-1 w-full rounded-xl overflow-hidden border border-slate-800 bg-slate-950 relative group/img">
                          <img
                            src={w.extraData.url}
                            alt="Screenshot Artifact"
                            className="w-full h-full object-contain cursor-pointer"
                            onClick={() => setPreviewModalImg(w.extraData.url)}
                          />
                          <button
                            onClick={() => setPreviewModalImg(w.extraData.url)}
                            className="absolute top-2 right-2 p-1.5 bg-slate-950/80 hover:bg-slate-800 text-white rounded-lg opacity-0 group-hover/img:opacity-100 transition cursor-pointer"
                            title="Expand Image"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {w.extraData.caption && (
                          <p className="text-[11px] text-slate-400 font-mono text-center">{w.extraData.caption}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* WIDGET 1: Amphi AI Tutor */}
                {w.type === 'tutor' && (
                  <AmphiAITutor
                    subsectionName={subsectionName}
                    onShowToast={onShowToast}
                  />
                )}

                {/* WIDGET 2: Scratchpad & Notes */}
                {w.type === 'notes' && (
                  <div className="flex flex-col gap-3 h-full">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-400">📝 Notes Workspace</span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={handleExtractCards}
                          disabled={isExtractingCards}
                          className="px-2.5 py-1 bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/40 text-purple-300 text-xs font-semibold rounded-lg transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Sparkles className="w-3 h-3 text-purple-400" />
                          {isExtractingCards ? 'Extracting...' : 'AI → Cards'}
                        </button>
                        <button
                          onClick={handleSaveNotes}
                          disabled={isSavingNotes}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg transition-all cursor-pointer"
                        >
                          {isSavingNotes ? 'Saving...' : 'Save'}
                        </button>
                      </div>
                    </div>
                    <textarea
                      value={boardNotes}
                      onChange={(e) => setBoardNotes(e.target.value)}
                      placeholder="Jot down quick thoughts, formulas, or derivations here..."
                      className="flex-1 w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono resize-none"
                    />
                  </div>
                )}

                {/* WIDGET 3: Flexible Timer Suite */}
                {w.type === 'timer' && (
                  <FlexibleTimer onShowToast={onShowToast} />
                )}

                {/* WIDGET 4: Lock-In Checklist */}
                {w.type === 'todo' && (
                  <div className="flex flex-col gap-3 h-full">
                    <form onSubmit={handleAddResource} className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Add study task objective..."
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                      />
                    </form>
                  </div>
                )}

                {/* WIDGET 5: Math Calculator */}
                {w.type === 'calc' && (
                  <div className="flex flex-col gap-3">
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
                          className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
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

                {/* WIDGET 6: Dynamic YouTube Video Player */}
                {w.type === 'youtube' && (
                  <div className="flex flex-col gap-3 h-full">
                    <form onSubmit={handleYtSubmit} className="flex gap-2">
                      <input
                        type="text"
                        value={ytInput}
                        onChange={(e) => setYtInput(e.target.value)}
                        placeholder="Paste YouTube Link or Video ID (e.g. https://youtu.be/...)"
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-red-500"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-xl cursor-pointer"
                      >
                        Load
                      </button>
                    </form>
                    <div className="flex-1 w-full rounded-xl overflow-hidden border border-slate-800 bg-slate-950 flex items-center justify-center">
                      {ytVideoId ? (
                        <iframe
                          src={`https://www.youtube-nocookie.com/embed/${ytVideoId}`}
                          title="YouTube Player"
                          className="w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : (
                        <div className="text-center p-6 text-slate-500 space-y-2">
                          <Video className="w-8 h-8 text-red-500/50 mx-auto" />
                          <p className="text-xs">Paste a YouTube lecture link above to play video in canvas.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Corner Resize Handle */}
            {!w.minimized && (
              <div
                onMouseDown={(e) => handleWidgetResizeMouseDown(e, w)}
                className="absolute bottom-1 right-1 w-4 h-4 cursor-se-resize flex items-center justify-center text-slate-500 hover:text-indigo-400 transition-colors"
                title="Resize Card"
              >
                ⇲
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  </div>
);
};

export default AmphiInfiniteBoard;
