import React, { useState, useEffect } from 'react';
import { Award, ArrowLeft, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import type { ChapterExamQuestion, ExamSubmission } from '../types';
import { RichContentRenderer } from './RichContentRenderer';

interface ExamSimulatorProps {
  chapterId: string;
  chapterName: string;
  examQuestionsJson?: string;
  onBack: () => void;
  onShowToast: (msg: string, icon?: string) => void;
}

export const ExamSimulator: React.FC<ExamSimulatorProps> = ({
  chapterId,
  chapterName,
  examQuestionsJson,
  onBack,
  onShowToast,
}) => {
  const [questions, setQuestions] = useState<ChapterExamQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<ExamSubmission | null>(null);

  useEffect(() => {
    if (examQuestionsJson) {
      try {
        const parsed = JSON.parse(examQuestionsJson);
        setQuestions(parsed);
      } catch (err) {
        console.error(err);
      }
    }
  }, [examQuestionsJson]);

  const fetchLatestSubmission = async () => {
    try {
      const res = await fetch(`http://localhost:8000/api/chapters/${chapterId}/latest-exam-submission`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.score !== undefined) {
          setSubmissionResult(data);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchLatestSubmission();
  }, [chapterId]);

  const handleSubmitExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch(`http://localhost:8000/api/chapters/${chapterId}/grade-exam`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers }),
      });
      if (res.ok) {
        const data = await res.json();
        setSubmissionResult(data.submission);
        onShowToast(`Exam graded! Score: ${data.score}% (${data.grade})`, '🎓');
      }
    } catch (err) {
      console.error(err);
      onShowToast('Error submitting exam for AI grading', '❌');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto py-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-slate-400 hover:text-slate-200 text-xs font-semibold px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-xl transition-all cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Curriculum
        </button>
        <span className="px-3 py-1 bg-indigo-950 border border-indigo-500/30 text-indigo-300 text-xs font-bold rounded-full flex items-center gap-1.5">
          <Award className="w-3.5 h-3.5 text-indigo-400" /> Chapter Mastery Exam Engine
        </span>
      </div>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-2xl flex flex-col gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-100">{chapterName} — Comprehensive Exam</h2>
          <p className="text-xs text-slate-400 mt-1">
            Answer the comprehensive technical questions below. DeepSeek AI will grade your responses against reference rubrics.
          </p>
        </div>

        {/* Existing Submission Grade View */}
        {submissionResult && (
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <span className="font-bold text-sm text-slate-100">Latest Exam Result</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Grade:</span>
                <span className="px-3 py-1 bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-sm font-extrabold rounded-lg">
                  {submissionResult.grade} ({submissionResult.score}%)
                </span>
              </div>
            </div>

            <div className="text-xs text-slate-300 space-y-2">
              <RichContentRenderer content={submissionResult.feedback} />
            </div>

            <button
              onClick={() => setSubmissionResult(null)}
              className="mt-2 text-xs font-semibold text-indigo-400 hover:text-indigo-300 self-end cursor-pointer"
            >
              🔄 Retake Exam
            </button>
          </div>
        )}

        {/* Exam Form */}
        {!submissionResult && questions.length > 0 && (
          <form onSubmit={handleSubmitExam} className="flex flex-col gap-6 mt-2">
            {questions.map((q, idx) => (
              <div key={q.id || idx} className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-400">Question {idx + 1}</span>
                  <span className="text-xs text-slate-500 font-mono">ID: {q.id}</span>
                </div>

                <p className="text-xs font-semibold text-slate-100">{q.prompt}</p>

                <textarea
                  required
                  rows={4}
                  value={answers[q.id] || ''}
                  onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                  placeholder="Write your comprehensive technical response here..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono"
                />
              </div>
            ))}

            <button
              type="submit"
              disabled={isSubmitting}
              className="py-3 px-6 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {isSubmitting ? 'DeepSeek AI Grading Exam...' : 'Submit Exam for AI Evaluation'}
            </button>
          </form>
        )}

        {!submissionResult && questions.length === 0 && (
          <div className="py-8 text-center flex flex-col items-center gap-3">
            <AlertCircle className="w-8 h-8 text-amber-400" />
            <p className="text-xs text-slate-400">No exam generated yet for this chapter.</p>
          </div>
        )}
      </div>
    </div>
  );
};
export default ExamSimulator;
