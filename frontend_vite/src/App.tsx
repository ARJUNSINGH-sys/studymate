import React, { useState, useEffect } from 'react';
import type { Subject } from './types';
import { Navbar } from './components/Navbar';
import { Dashboard } from './components/Dashboard';
import { SubjectDetail } from './components/SubjectDetail';
import { RevisionQueue } from './components/RevisionQueue';
import { TimeScheduler } from './components/TimeScheduler';
import { CreateSubjectModal } from './components/CreateSubjectModal';

export const App: React.FC = () => {
  const [currentView, setCurrentView] = useState('dashboard');
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);
  
  // Data state
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loadingSubjects, setLoadingSubjects] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Toast System
  const [toasts, setToasts] = useState<{ id: string; message: string; icon?: string }[]>([]);

  const showToast = (message: string, icon = '✓') => {
    const id = Date.now().toString();
    setToasts((prev) => [...prev, { id, message, icon }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  };

  const fetchSubjects = async () => {
    try {
      setLoadingSubjects(true);
      const res = await fetch('http://localhost:8000/api/subjects');
      if (res.ok) {
        const data = await res.json();
        setSubjects(data);
      }
    } catch (err) {
      console.error('Error fetching subjects:', err);
    } finally {
      setLoadingSubjects(false);
    }
  };

  useEffect(() => {
    fetchSubjects();
  }, []);

  const handleDeleteSubject = async (id: string) => {
    if (!confirm('Are you sure you want to delete this subject?')) return;
    try {
      const res = await fetch(`http://localhost:8000/api/subjects/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        showToast('Subject deleted', '🗑️');
        fetchSubjects();
      }
    } catch (err) {
      console.error('Error deleting subject:', err);
    }
  };

  const handleOpenSubject = (id: string) => {
    setActiveSubjectId(id);
    setCurrentView('subject-detail');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans flex flex-col">
      {/* Navbar Shell (Hidden on subject-detail canvas view to give full header space) */}
      {currentView !== 'subject-detail' && (
        <Navbar currentView={currentView} setCurrentView={setCurrentView} />
      )}

      {/* Subject Detail — Full-screen canvas (outside constrained main) */}
      {currentView === 'subject-detail' && activeSubjectId && (
        <div className="flex-1 w-full h-0 min-h-0" style={{ flex: '1 1 0%' }}>
          <SubjectDetail
            subjectId={activeSubjectId}
            onBack={() => {
              fetchSubjects();
              setCurrentView('dashboard');
            }}
            onShowToast={showToast}
          />
        </div>
      )}

      {/* Other Views — Constrained layout */}
      {currentView !== 'subject-detail' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {currentView === 'dashboard' && (
            <Dashboard
              subjects={subjects}
              loading={loadingSubjects}
              onOpenSubject={handleOpenSubject}
              onDeleteSubject={handleDeleteSubject}
              onOpenCreateModal={() => setIsModalOpen(true)}
              onNavigateIngest={() => {
                if (subjects.length > 0) {
                  handleOpenSubject(subjects[0].id);
                } else {
                  setIsModalOpen(true);
                }
              }}
            />
          )}

          {currentView === 'time-scheduler' && (
            <TimeScheduler onShowToast={showToast} />
          )}

          {currentView === 'revision' && (
            <RevisionQueue onShowToast={showToast} />
          )}
        </main>
      )}

      {/* Create Modal */}
      <CreateSubjectModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={fetchSubjects}
        onShowToast={showToast}
      />

      {/* Toast Notifications Box */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto bg-slate-900/95 border border-white/10 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2 animate-bounce-short"
          >
            <span>{toast.icon}</span>
            <span>{toast.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default App;
