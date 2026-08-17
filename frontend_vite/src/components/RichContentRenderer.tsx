import React from 'react';
import { ExternalLink, Code, CheckCircle2, ArrowRight } from 'lucide-react';

interface RichContentRendererProps {
  content: string;
  type?: 'theory' | 'hands_on' | 'reading_guide';
}

export const RichContentRenderer: React.FC<RichContentRendererProps> = ({ content, type = 'theory' }) => {
  if (!content) return <div className="text-slate-500 italic text-xs">No content available.</div>;

  // Split code blocks ```
  const codeBlockRegex = /```([a-z]*)\n([\s\S]*?)```/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = codeBlockRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', text: content.slice(lastIndex, match.index) });
    }
    parts.push({ type: 'code', lang: match[1] || 'code', code: match[2].trim() });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    parts.push({ type: 'text', text: content.slice(lastIndex) });
  }

  return (
    <div className="space-y-3 text-xs leading-relaxed text-slate-200">
      {parts.map((part, pIdx) => {
        if (part.type === 'code') {
          return (
            <div key={pIdx} className="bg-slate-900 rounded-xl border border-purple-500/30 overflow-hidden my-2">
              <div className="bg-slate-950 px-3 py-1.5 border-b border-white/10 text-[10px] font-mono font-bold text-purple-400 flex items-center justify-between">
                <span>{part.lang || 'bash'}</span>
                <span>Code Sandbox</span>
              </div>
              <pre className="p-3 text-[11px] font-mono text-purple-200 overflow-x-auto whitespace-pre">
                <code>{part.code}</code>
              </pre>
            </div>
          );
        }

        const textContent = part.text || '';
        const lines = textContent.split('\n');
        return lines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) return null;

          // Headings ###
          if (trimmed.startsWith('###') || trimmed.startsWith('##') || trimmed.startsWith('#')) {
            const headingText = trimmed.replace(/^#+\s*/, '');
            return (
              <div key={`${pIdx}-${idx}`} className="pt-2 pb-1 border-b border-white/10 flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-white to-indigo-200 tracking-tight flex items-center gap-2">
                  {type === 'hands_on' && <Code className="w-3.5 h-3.5 text-purple-400" />}
                  {type === 'reading_guide' && <ArrowRight className="w-3.5 h-3.5 text-amber-400" />}
                  {headingText}
                </h3>
              </div>
            );
          }

          // Bullet Points -
          if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
            const bulletText = trimmed.replace(/^[-*]\s*/, '');
            
            // Check for link [title](url)
            const linkMatch = bulletText.match(/\[(.*?)\]\((.*?)\)/);
            if (linkMatch) {
              const [, linkTitle, linkUrl] = linkMatch;
              const preLinkText = bulletText.slice(0, linkMatch.index);
              return (
                <div key={`${pIdx}-${idx}`} className="flex flex-col sm:flex-row items-start sm:items-center justify-between bg-slate-900/90 p-2.5 rounded-lg border border-white/5 gap-2 hover:border-indigo-500/30 transition">
                  <span className="font-semibold text-slate-200 flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
                    {preLinkText} <strong>{linkTitle}</strong>
                  </span>
                  <a
                    href={linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-1 bg-indigo-600/30 hover:bg-indigo-600 text-indigo-300 hover:text-white rounded text-[11px] font-bold transition flex items-center gap-1 flex-shrink-0"
                  >
                    Visit Link <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              );
            }

            return (
              <div key={`${pIdx}-${idx}`} className="flex items-start gap-2 text-slate-300 pl-1">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1.5 flex-shrink-0"></span>
                <span>{bulletText}</span>
              </div>
            );
          }

          // Numbered Steps 1. 2.
          const numMatch = trimmed.match(/^(\d+)\.\s*(.*)/);
          if (numMatch) {
            return (
              <div key={`${pIdx}-${idx}`} className="flex items-start gap-2.5 bg-slate-900/60 p-2.5 rounded-lg border border-white/5">
                <span className="w-4 h-4 rounded bg-indigo-500/20 text-indigo-400 font-mono text-[10px] font-bold flex items-center justify-center border border-indigo-500/30 flex-shrink-0">
                  {numMatch[1]}
                </span>
                <span className="text-slate-200 pt-0.5">{numMatch[2]}</span>
              </div>
            );
          }

          // Standard Paragraph
          return (
            <p key={`${pIdx}-${idx}`} className="text-slate-300 leading-relaxed font-sans">
              {trimmed}
            </p>
          );
        });
      })}
    </div>
  );
};
