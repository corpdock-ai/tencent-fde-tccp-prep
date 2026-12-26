import React, { useEffect, useState, useCallback } from 'react';
import {
  LayoutDashboard,
  BookOpenCheck,
  BookMarked,
  FileSpreadsheet,
  AlertTriangle,
  Database,
  GraduationCap,
  Flame,
  Moon,
  Sun,
} from 'lucide-react';
import { api } from './api';
import DashboardView from './components/DashboardView';
import PracticeView from './components/PracticeView';
import KnowledgeView from './components/KnowledgeView';
import MockExamView from './components/MockExamView';
import WrongBookView from './components/WrongBookView';
import BankManagerView from './components/BankManagerView';

const NAV_ITEMS = [
  { id: 'dashboard', label: '学习总览', icon: LayoutDashboard },
  { id: 'knowledge', label: '章节知识点', icon: BookMarked },
  { id: 'practice', label: '章节刷题', icon: BookOpenCheck },
  { id: 'advanced', label: '后5章强化', icon: Flame },
  { id: 'exam', label: '模拟考试', icon: FileSpreadsheet },
  { id: 'wrong', label: '错题本', icon: AlertTriangle },
  { id: 'bank', label: '题库管理', icon: Database },
];

export default function App() {
  const [tab, setTab] = useState('dashboard');
  const [overview, setOverview] = useState(null);
  const [papers, setPapers] = useState([]);
  const [advancedFilters, setAdvancedFilters] = useState(null);
  const [practiceFilters, setPracticeFilters] = useState(null);
  const [knowledgeChapterId, setKnowledgeChapterId] = useState(1);
  const [pendingPaperId, setPendingPaperId] = useState(null);
  const [pendingReviewSessionId, setPendingReviewSessionId] = useState(null);
  const [error, setError] = useState('');
  const [darkMode, setDarkMode] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('fde-theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const refreshData = useCallback(async () => {
    try {
      const [ov, ps] = await Promise.all([api.getOverview(), api.getPapers()]);
      setOverview(ov);
      setPapers(ps);
      setError('');
    } catch (err) {
      setError(`无法连接后端 API (${err.message})，请确认 Node.js 服务已启动在 3001 端口`);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const handleThresholdChange = async (val) => {
    const res = await api.updateSettings({ wrongRemoveThreshold: val });
    await refreshData();
    return res;
  };

  const wrongCount = overview?.stats?.wrongBookCount || 0;
  const threshold = overview?.settings?.wrongRemoveThreshold || 2;
  const chapters = overview?.chapters || [];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between gap-3">
          <div
            onClick={() => setTab('dashboard')}
            className="flex items-center gap-2 cursor-pointer shrink-0"
          >
            <div className="w-8 h-8 rounded-lg bg-[#0052D9] text-white flex items-center justify-center shadow-sm">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[13px] font-bold text-slate-900 leading-tight">
                FDE TCCP 刷题系统
              </div>
              <div className="text-[10px] text-slate-400 leading-tight">
                v1.4.0 · {overview?.stats?.totalQuestions ?? "…"} 道练习题
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            <nav className="flex items-center gap-1 overflow-x-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (item.id === 'advanced') setAdvancedFilters(null);
                      if (item.id === 'practice') setPracticeFilters(null);
                      setTab(item.id);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#0052D9] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                    {item.id === 'wrong' && wrongCount > 0 && (
                      <span
                        className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                          active ? 'bg-white/25 text-white' : 'bg-rose-100 text-rose-600'
                        }`}
                      >
                        {wrongCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              title={darkMode ? '切换为浅色模式' : '切换为夜间模式'}
              aria-label={darkMode ? '切换为浅色模式' : '切换为夜间模式'}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition shrink-0 cursor-pointer"
            >
              {darkMode ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  <span className="hidden sm:inline">浅色</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-slate-600" />
                  <span className="hidden sm:inline">夜间</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-3">
        {error && (
          <div className="mb-4 rounded-xl bg-rose-50 border border-rose-200 p-4 text-xs text-rose-700 font-medium">
            {error}
          </div>
        )}

        {tab === 'dashboard' && (
          <DashboardView
            overview={overview}
            papers={papers}
            onNavigate={setTab}
            onThresholdChange={handleThresholdChange}
            onStartChapterPractice={(chapter) => {
              setPracticeFilters({
                chapter,
                type: 'all',
                source: 'all',
                status: 'all',
                shuffle: false,
                search: '',
              });
              setTab('practice');
            }}
            onStartSourcePractice={(source) => {
              setPracticeFilters({
                chapter: 'all',
                type: 'all',
                source,
                status: 'all',
                shuffle: false,
                search: '',
              });
              setTab('practice');
            }}
            onStartWrongPractice={() => {
              setTab('wrong');
            }}
            onStartPaperExam={(paperId) => {
              setPendingPaperId(paperId);
              setTab('exam');
            }}
            onReviewExam={(sessionId) => {
              setPendingReviewSessionId(sessionId);
              setTab('exam');
            }}
            onOpenKnowledge={(chapterId) => {
              setKnowledgeChapterId(Number(chapterId));
              setTab('knowledge');
            }}
          />
        )}

        {tab === 'knowledge' && (
          <KnowledgeView
            initialChapterId={knowledgeChapterId}
            onStartChapterPractice={(chapter) => {
              setPracticeFilters({
                chapter,
                type: 'all',
                source: 'all',
                status: 'all',
                shuffle: false,
                search: '',
              });
              setTab('practice');
            }}
            onStartChapterWrong={(chapter) => {
              setPracticeFilters({
                chapter,
                type: 'all',
                source: 'all',
                status: 'wrong',
                shuffle: false,
                search: '',
              });
              setTab('practice');
            }}
            onSearchPracticeByKeyPoint={(chapter, kw, advanced) => {
              if (advanced) {
                setAdvancedFilters({ chapter, search: kw });
                setTab('advanced');
                return;
              }
              setPracticeFilters({
                chapter,
                type: 'all',
                source: 'all',
                status: 'all',
                shuffle: false,
                search: kw,
              });
              setTab('practice');
            }}
          />
        )}

        {tab === 'practice' && (
          <PracticeView
            key="practice-standard"
            mode="standard"
            chapters={chapters}
            initialFilters={practiceFilters}
            wrongRemoveThreshold={threshold}
            onThresholdChange={handleThresholdChange}
            onProgressUpdated={refreshData}
            onOpenKnowledge={(chapterId) => {
              setKnowledgeChapterId(Number(chapterId));
              setTab('knowledge');
            }}
          />
        )}

        {tab === 'advanced' && (
          <PracticeView
            key="practice-advanced-ch06-10"
            mode="advanced"
            initialFilters={advancedFilters}
            chapters={chapters}
            wrongRemoveThreshold={threshold}
            onThresholdChange={handleThresholdChange}
            onProgressUpdated={refreshData}
            onOpenKnowledge={(chapterId) => {
              setKnowledgeChapterId(Number(chapterId));
              setTab('knowledge');
            }}
          />
        )}

        {tab === 'exam' && (
          <MockExamView
            papers={papers}
            pendingPaperId={pendingPaperId}
            onClearPendingPaper={() => setPendingPaperId(null)}
            pendingReviewSessionId={pendingReviewSessionId}
            onClearPendingReviewSession={() => setPendingReviewSessionId(null)}
            onExamFinished={refreshData}
            onOpenKnowledge={(chapterId) => {
              setKnowledgeChapterId(Number(chapterId));
              setTab('knowledge');
            }}
          />
        )}

        {tab === 'wrong' && (
          <WrongBookView
            chapters={chapters}
            wrongRemoveThreshold={threshold}
            onThresholdChange={handleThresholdChange}
            onStartWrongPractice={(chapter) => {
              setPracticeFilters({
                chapter: chapter || 'all',
                type: 'all',
                source: 'all',
                status: 'wrong',
                shuffle: false,
                search: '',
              });
              setTab('practice');
            }}
            onUpdated={refreshData}
          />
        )}

        {tab === 'bank' && (
          <BankManagerView chapters={chapters} onBankUpdated={refreshData} />
        )}
      </main>
    </div>
  );
}
