import React, { useState, useEffect } from 'react';
import { Sparkles, Copy, Check, X, FileCode } from 'lucide-react';
import { RichContentRenderer } from './RichContentRenderer';

interface CheatSheetModalProps {
  subjectId: string;
  subjectName: string;
  isOpen: boolean;
  onClose: () => void;
  onShowToast: (msg: string, icon?: string) => void;
}

export const CheatSheetModal: React.FC<CheatSheetModalProps> = ({
  subjectId,
  subjectName,
  isOpen,
  onClose,
  onShowToast,
}) => {
  const [cheatSheetText, setCheatSheetText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isCopied, setIsCopied] = useState<boolean>(false);

  const fetchCheatSheet = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`http://localhost:8000/api/subjects/${subjectId}/generate-cheat-sheet`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        setCheatSheetText(data.cheat_sheet);
      }
    } catch (err) {
      console.error(err);
      setCheatSheetText('# Error generating cheat sheet\nPlease check server logs.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && subjectId) {
      fetchCheatSheet();
    }
  }, [isOpen, subjectId]);

  const handleCopy = () => {
    navigator.clipboard.writeText(cheatSheetText);
    setIsCopied(true);
    onShowToast('Cheat Sheet copied to clipboard!', '📋');
    setTimeout(() => setIsCopied(false), 2000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-2">
            <FileCode className="w-5 h-5 text-indigo-400" />
            <span className="font-bold text-sm text-slate-100 flex items-center gap-1.5">
              <span>AI Master Cheat Sheet:</span>
              <span className="text-indigo-400">{subjectName}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              disabled={isLoading || !cheatSheetText}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {isCopied ? 'Copied' : 'Copy Sheet'}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-200 rounded-xl hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 bg-slate-950/60">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-400">
              <Sparkles className="w-8 h-8 text-indigo-400 animate-spin" />
              <p className="text-xs font-medium">Synthesizing dense 1-page Cheat Sheet via DeepSeek AI...</p>
            </div>
          ) : (
            <RichContentRenderer content={cheatSheetText} />
          )}
        </div>
      </div>
    </div>
  );
};
export default CheatSheetModal;
