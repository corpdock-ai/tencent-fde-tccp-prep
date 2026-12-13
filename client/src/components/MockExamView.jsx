import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Clock,
  Award,
  CheckCircle2,
  XCircle,
  Play,
  Shuffle,
  Zap,
  Flag,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  History,
  BookOpen,
  LayoutGrid,
  List,
  AlertTriangle,
  User,
  X,
  Eye,
  FileWarning,
  Monitor,
} from 'lucide-react';
import { api } from '../api';
import { shuffleQuestionOptions, toOriginalAnswer } from '../utils/shuffleOptions';

function formatClockHMS(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatDurationShort(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function MockExamView({
  papers,
  pendingPaperId,
  onClearPendingPaper,
  pendingReviewSessionId,
  onClearPendingReviewSession,
  onExamFinished,
  onOpenKnowledge,
}) {
  const [stage, setStage] = useState('lobby'); // lobby | running | result
  const [activeExam, setActiveExam] = useState(null); // { paper, questions, mode }
  const [answers, setAnswers] = useState({}); // questionId -> ['A']
  const [flagged, setFlagged] = useState({}); // questionId -> bool
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(7200);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [result, setResult] = useState(null);
  const [reviewFilter, setReviewFilter] = useState('all'); // all | wrong | correct
  const [reviewLayout, setReviewLayout] = useState('list'); // list | focus
  const [reviewFocusIdx, setReviewFocusIdx] = useState(0);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  // Authentic Prometric / Surpass testing-center state
  const [candidateName, setCandidateName] = useState(() => {
    try {
      return localStorage.getItem('fde-candidate-name') || 'TCCP-FDE-CANDIDATE';
    } catch {
      return 'TCCP-FDE-CANDIDATE';
    }
  });
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showOverviewModal, setShowOverviewModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);

  const timerRef = useRef(null);
  const tabRefs = useRef({});
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem('fde-candidate-name', candidateName);
    } catch {
      // ignore storage errors
    }
  }, [candidateName]);

  const goToExamQuestion = (idx) => {
    if (!activeExam) return;
    if (idx < 0 || idx >= activeExam.questions.length) return;
    setCurrentIdx(idx);
    requestAnimationFrame(() => {
      const btn = tabRefs.current[idx];
      if (btn && typeof btn.scrollIntoView === 'function') {
        btn.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });
  };

  // Keyboard shortcuts during running exam: A-D select, Left/Right navigate, F flag
  useEffect(() => {
    if (stage !== 'running' || !activeExam || showSubmitModal || showOverviewModal || showExitModal) {
      return;
    }
    const onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) {
        return;
      }
      const q = activeExam.questions[currentIdx];
      if (!q) return;

      if (e.key === 'ArrowLeft' && currentIdx > 0) {
        e.preventDefault();
        goToExamQuestion(currentIdx - 1);
      } else if (e.key === 'ArrowRight' && currentIdx < activeExam.questions.length - 1) {
        e.preventDefault();
        goToExamQuestion(currentIdx + 1);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }));
      } else {
        const upper = e.key.toUpperCase();
        if (['A', 'B', 'C', 'D', 'E', 'F'].includes(upper) && q.options && q.options[upper]) {
          e.preventDefault();
          handleSelect(q, upper);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, activeExam, currentIdx, showSubmitModal, showOverviewModal, showExitModal]);

  const loadHistory = async () => {
    try {
      const data = await api.getExamHistory();
      setHistory(data || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const startCuratedPaper = async (paperId) => {
    setLoading(true);
    try {
      const data = await api.getPaperDetail(paperId);
      setActiveExam({
        mode: 'curated_paper',
        paper: { ...data.paper, singlePoints: 1.5, multiplePoints: 2 },
        questions: (data.questions || []).map(shuffleQuestionOptions),
      });
      setAnswers({});
      setFlagged({});
      setCurrentIdx(0);
      setRemainingSec((data.paper.durationMinutes || 120) * 60);
      setElapsedSec(0);
      setResult(null);
      setShowSubmitModal(false);
      setShowOverviewModal(false);
      setShowExitModal(false);
      autoSubmittedRef.current = false;
      setStage('running');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (pendingPaperId) {
      startCuratedPaper(pendingPaperId);
      onClearPendingPaper?.();
    }
  }, [pendingPaperId]);

  const startRandomExam = async (mode) => {
    setLoading(true);
    try {
      const data = await api.generateExam(mode);
      setActiveExam({
        mode,
        paper: data.paper,
        questions: (data.questions || []).map(shuffleQuestionOptions),
      });
      setAnswers({});
      setFlagged({});
      setCurrentIdx(0);
      setRemainingSec((data.paper.durationMinutes || 120) * 60);
      setElapsedSec(0);
      setResult(null);
      setShowSubmitModal(false);
      setShowOverviewModal(false);
      setShowExitModal(false);
      autoSubmittedRef.current = false;
      setStage('running');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (stage !== 'running') {
      clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      setRemainingSec((s) => (s > 0 ? s - 1 : 0));
      setElapsedSec((e) => e + 1);
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [stage]);

  // Auto-submit when testing-center countdown reaches 00:00:00
  useEffect(() => {
    if (stage === 'running' && remainingSec === 0 && activeExam && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      executeSubmitExam();
    }
  }, [stage, remainingSec, activeExam]);

  const handleSelect = (q, key) => {
    setAnswers((prev) => {
      const cur = prev[q.id] || [];
      if (q.type === 'single') {
        return { ...prev, [q.id]: [key] };
      }
      const next = cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key].sort();
      return { ...prev, [q.id]: next };
    });
  };

  const executeSubmitExam = async () => {
    if (!activeExam || loading) return;
    setShowSubmitModal(false);
    setShowOverviewModal(false);
    setShowExitModal(false);
    setLoading(true);
    try {
      const payload = {
        mode: activeExam.mode,
        paperId: activeExam.paper.id,
        title: activeExam.paper.title,
        durationSeconds: elapsedSec,
        singlePoints: activeExam.paper.singlePoints || 1.5,
        multiplePoints: activeExam.paper.multiplePoints || 2,
        answers: activeExam.questions.map((q) => ({
          questionId: q.id,
          userAnswer: toOriginalAnswer(q, answers[q.id] || []),
        })),
      };
      const res = await api.submitExam(payload);
      setResult({
        ...res,
        createdAt: new Date().toLocaleString('zh-CN', { hour12: false }),
      });
      setReviewFilter('all');
      setReviewLayout('list');
      setReviewFocusIdx(0);
      setStage('result');
      loadHistory();
      onExamFinished?.();
    } finally {
      setLoading(false);
    }
  };

  const handleReviewHistory = async (sessionId, initialFilter = 'all') => {
    setLoading(true);
    try {
      const data = await api.getExamDetail(sessionId);
      setResult({
        sessionId: data.session.id,
        title: data.session.title,
        createdAt: data.session.created_at,
        totalQuestions: data.session.total_questions,
        singleCount: data.session.single_count,
        multipleCount: data.session.multiple_count,
        correctCount: data.session.correct_count,
        score: data.session.score,
        totalScore: data.session.total_score,
        passScore: Math.round(data.session.total_score * 0.7),
        passed: data.session.passed,
        durationSeconds: data.session.duration_seconds,
        chapterBreakdown: data.session.chapterBreakdown || [],
        details: data.details,
      });
      setReviewFilter(initialFilter);
      setReviewLayout('list');
      setReviewFocusIdx(0);
      setStage('result');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (pendingReviewSessionId) {
      handleReviewHistory(pendingReviewSessionId, 'all');
      onClearPendingReviewSession?.();
    }
  }, [pendingReviewSessionId]);

  const historySummary = useMemo(() => {
    if (!history.length) return null;
    const passedCount = history.filter((h) => h.passed).length;
    const bestScore = Math.max(...history.map((h) => Number(h.score) || 0));
    const avgScore =
      Math.round((history.reduce((acc, h) => acc + (Number(h.score) || 0), 0) / history.length) * 10) /
      10;
    return {
      total: history.length,
      passedCount,
      passRate: Math.round((passedCount / history.length) * 100),
      bestScore,
      avgScore,
    };
  }, [history]);

  const filteredReviewDetails = useMemo(() => {
    if (!result?.details) return [];
    return result.details
      .map((d, originalIndex) => ({ ...d, originalIndex }))
      .filter((d) => {
        if (reviewFilter === 'wrong') return !d.isCorrect;
        if (reviewFilter === 'correct') return d.isCorrect;
        return true;
      });
  }, [result, reviewFilter]);

  useEffect(() => {
    setReviewFocusIdx(0);
  }, [reviewFilter, reviewLayout, result?.sessionId]);

  // Keyboard navigation in focus-review mode
  useEffect(() => {
    if (stage !== 'result' || reviewLayout !== 'focus' || filteredReviewDetails.length === 0) {
      return;
    }
    const onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowLeft' && reviewFocusIdx > 0) {
        e.preventDefault();
        setReviewFocusIdx((i) => i - 1);
      } else if (e.key === 'ArrowRight' && reviewFocusIdx < filteredReviewDetails.length - 1) {
        e.preventDefault();
        setReviewFocusIdx((i) => i + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, reviewLayout, reviewFocusIdx, filteredReviewDetails.length]);

  // ==================== LOBBY ====================
  if (stage === 'lobby') {
    return (
      <div className="space-y-6">
        {/* Prometric Mode Banner + Papers */}
        <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-3 py-0.5 text-[11px] font-semibold text-blue-700 mb-2">
                <Monitor className="w-3.5 h-3.5" />
                1:1 复刻普尔文（Prometric / Surpass）线下机考界面
              </div>
              <h2 className="text-xl font-bold text-slate-900">5 套精品全真模拟卷</h2>
              <p className="text-xs text-slate-500 mt-1">
                严格按腾讯云 TCCP 线下考点标准：60 题（单选 40 × 1.5 分 + 多选 20 × 2 分 = 100 分），70 分及格，限时 120 分钟；全屏考场沉浸作答，交卷永久保留成绩并支持试题/错题回顾
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[11px] text-slate-500 whitespace-nowrap">考场考生名</span>
                <input
                  type="text"
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                  maxLength={32}
                  placeholder="TCCP-FDE-CANDIDATE"
                  className="w-36 bg-transparent text-xs font-mono font-semibold text-slate-800 focus:outline-none"
                />
              </div>
              <button
                onClick={() => startRandomExam('standard_60')}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                随机组卷（60题标准）
              </button>
              <button
                onClick={() => startRandomExam('quick_15')}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-100 transition cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                15题极速自测（30分钟）
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {papers.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 hover:border-blue-400 hover:shadow-md hover:shadow-blue-900/5 transition bg-white"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                      {p.code}
                    </span>
                    {p.everPassed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <Award className="w-3 h-3" /> 已通过 ({p.bestScore}分)
                      </span>
                    ) : p.attemptCount > 0 ? (
                      <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600">
                        最高 {p.bestScore} 分 · 已考 {p.attemptCount} 次
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">尚未作答</span>
                    )}
                  </div>
                  <h3 className="mt-3 text-base font-bold text-slate-900">{p.title}</h3>
                  <p className="mt-1 text-xs font-medium text-blue-600">{p.subtitle}</p>
                  <p className="mt-2 text-xs text-slate-500 leading-relaxed">{p.description}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div className="text-[11px] text-slate-500">
                    {p.singleCount}单 + {p.multipleCount}多 · {p.durationMinutes}分钟
                  </div>
                  <button
                    onClick={() => startCuratedPaper(p.id)}
                    disabled={loading}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0052D9] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition cursor-pointer"
                  >
                    <Play className="w-3 h-3" /> 进入普尔文考场
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Persistent Exam History & Quick Review */}
        <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <History className="w-4 h-4 text-blue-600" />
                历次模拟考试档案（本地 SQLite 永久保留）
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                每次交卷均完整记录原卷每道题的作答与判分，支持随时进入全卷试题回顾或定向错题回顾
              </p>
            </div>
            {historySummary && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                  累计模考 {historySummary.total} 次
                </span>
                <span className="rounded-lg bg-blue-50 px-2.5 py-1 font-semibold text-blue-700">
                  最高分 {historySummary.bestScore}
                </span>
                <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                  通过率 {historySummary.passRate}%（均分 {historySummary.avgScore}）
                </span>
              </div>
            )}
          </div>

          {history.length === 0 ? (
            <div className="text-center py-8 text-sm text-slate-400">
              暂无交卷记录，点击上方任意模拟卷进入普尔文考场体验吧！
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 px-3">试卷名称</th>
                    <th className="py-2.5 px-3">交卷时间</th>
                    <th className="py-2.5 px-3">答对 / 错题</th>
                    <th className="py-2.5 px-3">用时</th>
                    <th className="py-2.5 px-3">得分</th>
                    <th className="py-2.5 px-3">结果</th>
                    <th className="py-2.5 px-3 text-right">试题与错题回顾</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.map((h) => {
                    const wrongCnt = Math.max(0, (h.total_questions || 0) - (h.correct_count || 0));
                    return (
                      <tr key={h.id} className="hover:bg-slate-50">
                        <td className="py-3 px-3 font-semibold text-slate-800">{h.title}</td>
                        <td className="py-3 px-3 text-slate-500 whitespace-nowrap">{h.created_at}</td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="text-emerald-700 font-semibold">{h.correct_count} 对</span>
                          <span className="mx-1 text-slate-300">/</span>
                          <span className={wrongCnt > 0 ? 'text-rose-600 font-semibold' : 'text-slate-400'}>
                            {wrongCnt} 错
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-500 font-mono">
                          {formatClockHMS(h.duration_seconds)}
                        </td>
                        <td className="py-3 px-3 font-bold text-slate-900">
                          {h.score} / {h.total_score}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-semibold ${
                              h.passed
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {h.passed ? '通过' : '未通过'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => handleReviewHistory(h.id, 'all')}
                              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 transition cursor-pointer"
                            >
                              <Eye className="w-3 h-3" /> 试题回顾
                            </button>
                            {wrongCnt > 0 ? (
                              <button
                                onClick={() => handleReviewHistory(h.id, 'wrong')}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
                              >
                                <FileWarning className="w-3 h-3" /> 错题回顾 ({wrongCnt})
                              </button>
                            ) : (
                              <span className="inline-flex items-center rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                                零错题
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== RUNNING EXAM: PROMETRIC / SURPASS AUTHENTIC MODE ====================
  if (stage === 'running' && activeExam) {
    const totalCount = activeExam.questions.length;
    const q = activeExam.questions[currentIdx];
    const userAns = answers[q.id] || [];
    const answeredTotal = activeExam.questions.filter(
      (item) => (answers[item.id] || []).length > 0
    ).length;
    const unansweredTotal = totalCount - answeredTotal;
    const flaggedTotal = activeExam.questions.filter((item) => flagged[item.id]).length;
    const progressPct = totalCount > 0 ? Math.round((answeredTotal / totalCount) * 100) : 0;
    const isLowTime = remainingSec < 600;

    return (
      <div className="prometric-shell fixed inset-0 z-50 flex flex-col select-none">
        {/* Layer 1: Prometric Dark Charcoal Top Header */}
        <header className="bg-[#2c323b] text-white h-[58px] px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0 border-b border-[#1f242b]">
          {/* Left: Current Question Number */}
          <div className="flex items-baseline gap-2 min-w-[110px]">
            <span className="text-[15px] font-medium text-[#d1d5db]">试题:</span>
            <span className="text-[18px] font-bold tracking-tight text-white">
              {currentIdx + 1}
            </span>
            <span className="text-xs text-[#9ca3af] font-mono">/ {totalCount}</span>
          </div>

          {/* Center: Exam Total Remaining Time (HH:MM:SS) */}
          <div className="flex items-center gap-2.5">
            <Clock
              className={`w-7 h-7 shrink-0 ${
                isLowTime ? 'text-[#f87171] animate-pulse' : 'text-white'
              }`}
              strokeWidth={2}
            />
            <div className="leading-tight">
              <div className="text-[12px] font-medium text-[#e5e7eb]">考试总剩余时间</div>
              <div
                className={`font-mono text-[16px] font-bold tracking-wider ${
                  isLowTime ? 'text-[#fca5a5]' : 'text-white'
                }`}
              >
                {formatClockHMS(remainingSec)}
              </div>
            </div>
          </div>

          {/* Right: Progress Capsule Bar + Brick Red Finish Button */}
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="hidden md:flex flex-col items-center gap-1 w-[150px]">
              <div className="w-full h-[14px] rounded-full bg-[#eef2f6] overflow-hidden shadow-inner p-[1px]">
                <div
                  className="h-full rounded-full bg-[#0066cc] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="text-[12px] text-[#e5e7eb] font-medium leading-none">
                进度 {progressPct}%
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowSubmitModal(true)}
              disabled={loading}
              className="h-[42px] px-6 sm:px-8 rounded-[4px] bg-[#d9443a] hover:bg-[#c0392f] active:bg-[#a93226] text-white text-[15px] font-bold tracking-wide shadow-sm transition cursor-pointer shrink-0"
            >
              完成考试
            </button>
          </div>
        </header>

        {/* Layer 2: Signature Prometric Blue Exam & Candidate Info Strip */}
        <div className="bg-[#0052cc] text-white min-h-[32px] px-4 sm:px-6 py-1 flex items-center justify-between gap-4 text-[13px] shrink-0 shadow-xs">
          <div className="flex items-center gap-2 truncate">
            <span className="font-bold shrink-0">考试:</span>
            <span className="truncate font-medium tracking-wide">
              腾讯云 FDE (TCCP) 认证模拟考 · {activeExam.paper.title}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-bold">考生:</span>
            <span className="font-mono font-semibold tracking-wide">
              {candidateName.trim() || 'TCCP-FDE-CANDIDATE'}
            </span>
          </div>
        </div>

        {/* Main Testing Center Workspace */}
        <div className="flex-1 min-h-0 flex justify-center overflow-hidden px-3 sm:px-6 pt-3 pb-2">
          <div className="w-full max-w-[1220px] h-full flex gap-0 items-stretch min-h-0">
            {/* Left Vertical Question Number Tabs (Surpass Style) */}
            <aside className="w-[74px] shrink-0 overflow-y-auto pr-1 py-1 flex flex-col items-start gap-1.5">
              {activeExam.questions.map((item, idx) => {
                const isAnswered = (answers[item.id] || []).length > 0;
                const isCurrent = idx === currentIdx;
                const isFlag = Boolean(flagged[item.id]);

                const classes = [
                  'prometric-qtab',
                  'cursor-pointer',
                  isAnswered ? 'prometric-qtab-answered' : 'prometric-qtab-unanswered',
                  isCurrent ? 'prometric-qtab-current' : '',
                ].join(' ');

                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    type="button"
                    onClick={() => goToExamQuestion(idx)}
                    title={`第 ${idx + 1} 题（${isAnswered ? '已答' : '未答'}${isFlag ? ' · 已标记' : ''}）`}
                    className={classes}
                  >
                    <span>{idx + 1}</span>
                    {isFlag && (
                      <span
                        className="absolute top-[2px] right-[4px] w-2 h-2 rounded-full bg-[#fbbf24] ring-1 ring-black/20"
                        aria-label="已标记"
                      />
                    )}
                  </button>
                );
              })}
            </aside>

            {/* Right Pure White Exam Paper Area */}
            <section className="prometric-card flex-1 min-w-0 h-full border rounded-[2px] shadow-xs flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto px-6 sm:px-10 py-6 sm:py-8">
                {/* Light Gray Question Stem Banner with Authentic <单选题> / <多选题> Prefix */}
                <div className="prometric-stem px-5 py-4 rounded-[2px] text-[16px] sm:text-[17px] leading-relaxed font-normal">
                  <span className="font-semibold text-[#1f2937] mr-1">
                    {q.type === 'single' ? '<单选题>' : '<多选题>'}
                  </span>
                  <span>{q.question}</span>
                </div>

                {/* Secondary subtle metadata line inside paper */}
                <div className="mt-2.5 px-1 flex items-center justify-between text-[12px] text-[#6b7280]">
                  <span>
                    {q.type === 'single'
                      ? `本题为单项选择题（${activeExam.paper.singlePoints || 1.5} 分），请选择唯一正确答案`
                      : `本题为多项选择题（${activeExam.paper.multiplePoints || 2} 分），少选、错选、漏选均不得分`}
                  </span>
                  {flagged[q.id] && (
                    <span className="inline-flex items-center gap-1 text-[#b45309] font-semibold">
                      <Flag className="w-3.5 h-3.5 fill-[#f59e0b] text-[#d97706]" />
                      已标记待复查
                    </span>
                  )}
                </div>

                {/* Options: External A/B/C/D Letter + Full-Width Thick-Border Box (Gold Highlight on Select) */}
                <div className="mt-6 space-y-4">
                  {Object.entries(q.options).map(([key, text]) => {
                    const isSelected = userAns.includes(key);
                    return (
                      <div key={key} className="flex items-stretch gap-4">
                        <div className="w-6 pt-3.5 text-center text-[15px] font-medium text-[#4b5563] shrink-0">
                          {key}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            handleSelect(q, key);
                          }}
                          className={`flex-1 text-left px-5 py-3.5 rounded-[2px] text-[15px] sm:text-[16px] leading-relaxed cursor-pointer ${
                            isSelected ? 'prometric-option-selected' : 'prometric-option'
                          }`}
                        >
                          {text}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        </div>

        {/* Bottom Testing-Center Control Bar */}
        <footer className="bg-[#dfe5ec] border-t border-[#c4cdd8] px-4 sm:px-6 h-[52px] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
              className={`inline-flex items-center gap-1.5 h-[34px] px-3 rounded-[4px] border text-[13px] font-semibold transition cursor-pointer ${
                flagged[q.id]
                  ? 'bg-[#fef3c7] border-[#d97706] text-[#92400e]'
                  : 'bg-white border-[#9ca3af] text-[#374151] hover:bg-[#f3f4f6]'
              }`}
            >
              <Flag className={`w-3.5 h-3.5 ${flagged[q.id] ? 'fill-[#f59e0b] text-[#d97706]' : ''}`} />
              {flagged[q.id] ? '取消标记' : '标记本题'}
            </button>

            <button
              type="button"
              onClick={() => setShowOverviewModal(true)}
              className="inline-flex items-center gap-1.5 h-[34px] px-3 rounded-[4px] border border-[#9ca3af] bg-white hover:bg-[#f3f4f6] text-[#374151] text-[13px] font-semibold transition cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              答题总览
              <span className="text-[11px] font-mono text-[#0052cc]">
                ({answeredTotal}/{totalCount})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowExitModal(true)}
              className="inline-flex items-center gap-1 h-[34px] px-3 rounded-[4px] border border-transparent hover:bg-[#cbd5e1]/60 text-[#4b5563] text-[13px] font-medium transition cursor-pointer"
            >
              退出考场
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-3 text-[12px] text-[#4b5563]">
            <span>快捷操作：A–D 选答 · ← / → 切题 · F 标记复查</span>
            <span className="text-[#9ca3af]">|</span>
            <span>
              已答 <b>{answeredTotal}</b> · 未答 <b>{unansweredTotal}</b> · 标记 <b>{flaggedTotal}</b>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => goToExamQuestion(currentIdx - 1)}
              disabled={currentIdx === 0}
              className="inline-flex items-center gap-1 h-[34px] px-4 rounded-[4px] border border-[#9ca3af] bg-white hover:bg-[#f3f4f6] text-[#1f2937] text-[13px] font-semibold disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> 上一题
            </button>
            {currentIdx < totalCount - 1 ? (
              <button
                type="button"
                onClick={() => goToExamQuestion(currentIdx + 1)}
                className="inline-flex items-center gap-1 h-[34px] px-5 rounded-[4px] bg-[#0052cc] hover:bg-[#0041a3] text-white text-[13px] font-semibold transition cursor-pointer"
              >
                下一题 <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowSubmitModal(true)}
                className="inline-flex items-center gap-1 h-[34px] px-5 rounded-[4px] bg-[#d9443a] hover:bg-[#c0392f] text-white text-[13px] font-bold transition cursor-pointer"
              >
                完成考试
              </button>
            )}
          </div>
        </footer>

        {/* Modal 1: Prometric Style Finish Exam Confirmation */}
        {showSubmitModal && (
          <div className="fixed inset-0 z-60 bg-black/50 flex items-center justify-center p-4">
            <div className="prometric-card w-full max-w-md rounded-[4px] border shadow-2xl overflow-hidden">
              <div className="bg-[#2c323b] text-white px-5 py-3.5 flex items-center justify-between">
                <span className="text-sm font-bold">确认完成考试并交卷</span>
                <button
                  type="button"
                  onClick={() => setShowSubmitModal(false)}
                  className="text-white/70 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-4 text-sm">
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded bg-[#eff6ff] border border-[#bfdbfe] p-3">
                    <div className="text-xs text-[#4b5563]">已作答</div>
                    <div className="text-xl font-bold text-[#0052cc] mt-0.5">{answeredTotal}</div>
                  </div>
                  <div className="rounded bg-[#fef2f2] border border-[#fecaca] p-3">
                    <div className="text-xs text-[#4b5563]">未作答</div>
                    <div className="text-xl font-bold text-[#dc2626] mt-0.5">{unansweredTotal}</div>
                  </div>
                  <div className="rounded bg-[#fffbeb] border border-[#fde68a] p-3">
                    <div className="text-xs text-[#4b5563]">标记待查</div>
                    <div className="text-xl font-bold text-[#d97706] mt-0.5">{flaggedTotal}</div>
                  </div>
                </div>

                {unansweredTotal > 0 ? (
                  <div className="flex items-start gap-2 rounded bg-[#fffbeb] border border-[#f59e0b]/40 px-3 py-2.5 text-xs text-[#92400e]">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      你还有 <b>{unansweredTotal}</b> 道试题尚未作答（剩余时间{' '}
                      <b className="font-mono">{formatClockHMS(remainingSec)}</b>
                      ）。确认交卷后将立即评分并保存本次成绩与逐题复盘记录。
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-[#374151]">
                    全部 {totalCount} 道试题均已完成作答！交卷后将立即生成成绩单、分章诊断并自动将错题归入错题本。
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#e5e7eb]">
                  {unansweredTotal > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const firstUnanswered = activeExam.questions.findIndex(
                          (item) => !(answers[item.id] && answers[item.id].length > 0)
                        );
                        setShowSubmitModal(false);
                        if (firstUnanswered >= 0) goToExamQuestion(firstUnanswered);
                      }}
                      className="h-[34px] px-3.5 rounded-[4px] border border-[#0052cc] text-[#0052cc] text-xs font-semibold hover:bg-[#eff6ff] cursor-pointer"
                    >
                      去答第 1 道未答题
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowSubmitModal(false)}
                    className="h-[34px] px-4 rounded-[4px] border border-[#9ca3af] bg-white text-[#374151] text-xs font-semibold hover:bg-[#f3f4f6] cursor-pointer"
                  >
                    返回检查
                  </button>
                  <button
                    type="button"
                    onClick={executeSubmitExam}
                    disabled={loading}
                    className="h-[34px] px-5 rounded-[4px] bg-[#d9443a] hover:bg-[#c0392f] text-white text-xs font-bold cursor-pointer"
                  >
                    {loading ? '正在评分...' : '确认交卷'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal 2: 60-Question Matrix Overview Drawer */}
        {showOverviewModal && (
          <div className="fixed inset-0 z-60 bg-black/50 flex items-center justify-center p-4">
            <div className="prometric-card w-full max-w-2xl rounded-[4px] border shadow-2xl overflow-hidden">
              <div className="bg-[#0052cc] text-white px-5 py-3 flex items-center justify-between">
                <span className="text-sm font-bold">
                  考试试题总览（已答 {answeredTotal} / {totalCount} · 标记 {flaggedTotal}）
                </span>
                <button
                  type="button"
                  onClick={() => setShowOverviewModal(false)}
                  className="text-white/80 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-10 gap-2 max-h-[360px] overflow-y-auto p-0.5">
                  {activeExam.questions.map((item, idx) => {
                    const isAnswered = (answers[item.id] || []).length > 0;
                    const isFlag = Boolean(flagged[item.id]);
                    const isCurrent = idx === currentIdx;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          goToExamQuestion(idx);
                          setShowOverviewModal(false);
                        }}
                        className={`relative h-9 rounded-[4px] text-xs font-bold cursor-pointer transition ${
                          isAnswered
                            ? 'bg-[#0b2a52] text-white'
                            : 'bg-[#0b5ed7] text-white'
                        } ${isCurrent ? 'ring-2 ring-[#c99700] ring-offset-1' : ''}`}
                      >
                        {idx + 1}
                        {isFlag && (
                          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#fbbf24]" />
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#e5e7eb] text-xs text-[#4b5563]">
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <i className="w-3 h-3 rounded-[2px] bg-[#0b2a52] inline-block" /> 已答
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <i className="w-3 h-3 rounded-[2px] bg-[#0b5ed7] inline-block" /> 未答
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <i className="w-2.5 h-2.5 rounded-full bg-[#fbbf24] inline-block" /> 标记待查
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowOverviewModal(false)}
                    className="h-[32px] px-4 rounded-[4px] bg-[#2c323b] text-white font-semibold cursor-pointer"
                  >
                    关闭总览
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal 3: Exit Confirmation */}
        {showExitModal && (
          <div className="fixed inset-0 z-60 bg-black/50 flex items-center justify-center p-4">
            <div className="prometric-card w-full max-w-sm rounded-[4px] border shadow-2xl overflow-hidden">
              <div className="bg-[#2c323b] text-white px-5 py-3 text-sm font-bold">退出模拟考场</div>
              <div className="p-5 space-y-4 text-xs text-[#374151]">
                <p>直接退出将不会保存当前未交卷的作答记录。如果需要保留成绩并回顾错题，建议点击「完成考试」交卷。</p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowExitModal(false)}
                    className="h-[32px] px-4 rounded-[4px] border border-[#9ca3af] bg-white font-semibold cursor-pointer"
                  >
                    继续考试
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExitModal(false);
                      setStage('lobby');
                    }}
                    className="h-[32px] px-4 rounded-[4px] bg-[#d9443a] text-white font-bold cursor-pointer"
                  >
                    确认放弃退出
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== RESULT & REVIEW (ALL QUESTIONS + WRONG REVIEW) ====================
  if (stage === 'result' && result) {
    const wrongCount = Math.max(0, result.totalQuestions - result.correctCount);
    const focusItem = filteredReviewDetails[reviewFocusIdx] || filteredReviewDetails[0];

    return (
      <div className="space-y-5">
        {/* Score Summary Banner */}
        <div
          className={`rounded-2xl p-6 text-white shadow-md ${
            result.passed
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600'
              : 'bg-gradient-to-r from-rose-600 to-orange-600'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider opacity-90">
                {result.title}
                {result.createdAt ? ` · ${result.createdAt}` : ''}
              </div>
              <div className="mt-2 flex flex-wrap items-baseline gap-3">
                <span className="text-5xl font-extrabold">{result.score}</span>
                <span className="text-lg opacity-85">/ {result.totalScore} 分</span>
                <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
                  {result.passed
                    ? `恭喜通过（≥ ${result.passScore} 分）`
                    : `未达及格线（需 ≥ ${result.passScore} 分）`}
                </span>
              </div>
              <p className="mt-2 text-xs text-white/90">
                答对 {result.correctCount} / {result.totalQuestions} 题（错 {wrongCount} 题）· 用时{' '}
                {formatClockHMS(result.durationSeconds)} · 成绩已永久保存至模考档案，错题已自动收录至错题本！
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {wrongCount > 0 && (
                <button
                  onClick={() => {
                    setReviewFilter('wrong');
                    setReviewLayout('focus');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/20 hover:bg-white/30 px-4 py-2.5 text-xs font-bold text-white border border-white/30 cursor-pointer"
                >
                  <FileWarning className="w-3.5 h-3.5" /> 逐题精刷本次错题 ({wrongCount})
                </button>
              )}
              <button
                onClick={() => setStage('lobby')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> 返回模考大厅
              </button>
            </div>
          </div>
        </div>

        {/* Per-Chapter Breakdown */}
        {result.chapterBreakdown && result.chapterBreakdown.length > 0 && (
          <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 mb-3">各章节得分诊断</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {result.chapterBreakdown.map((ch) => {
                const rate = ch.total ? Math.round((ch.correct / ch.total) * 100) : 0;
                return (
                  <div
                    key={ch.chapterId}
                    className="rounded-xl border border-slate-200 p-3 bg-slate-50/50"
                  >
                    <div className="text-xs font-semibold text-slate-800 truncate">
                      CH{String(ch.chapterId).padStart(2, '0')} {ch.chapterTitle}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        {ch.correct}/{ch.total} 题
                      </span>
                      <span
                        className={`font-bold ${
                          rate >= 70 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {rate}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          rate >= 70 ? 'bg-emerald-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${rate}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Question Review Controls & Body */}
        <div className="rounded-2xl bg-white p-5 sm:p-6 border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setReviewFilter('all')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  reviewFilter === 'all'
                    ? 'bg-[#0052D9] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                全部试题回顾 ({result.totalQuestions})
              </button>
              <button
                onClick={() => setReviewFilter('wrong')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  reviewFilter === 'wrong'
                    ? 'bg-rose-600 text-white'
                    : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                }`}
              >
                错题回顾 ({wrongCount})
              </button>
              <button
                onClick={() => setReviewFilter('correct')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  reviewFilter === 'correct'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                }`}
              >
                答对试题 ({result.correctCount})
              </button>
            </div>

            <div className="inline-flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50 self-start">
              <button
                onClick={() => setReviewLayout('list')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer transition ${
                  reviewLayout === 'list'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <List className="w-3.5 h-3.5" /> 列表总览
              </button>
              <button
                onClick={() => setReviewLayout('focus')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer transition ${
                  reviewLayout === 'focus'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" /> 考场逐题回顾
              </button>
            </div>
          </div>

          {filteredReviewDetails.length === 0 ? (
            <div className="text-center py-12 text-sm text-slate-400">
              {reviewFilter === 'wrong'
                ? '太棒了！本次模拟考试没有错题！'
                : '当前筛选条件下暂无试题'}
            </div>
          ) : reviewLayout === 'focus' && focusItem ? (
            /* Focus Single-Question Review with Prometric-style Left Number Strip */
            <div className="flex flex-col lg:flex-row gap-4 items-start">
              <div className="w-full lg:w-[82px] flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-y-auto lg:max-h-[540px] pb-1 lg:pr-1 shrink-0">
                {filteredReviewDetails.map((item, idx) => {
                  const isCurrent = idx === reviewFocusIdx;
                  return (
                    <button
                      key={item.question.id}
                      onClick={() => setReviewFocusIdx(idx)}
                      className={`prometric-qtab cursor-pointer ${
                        item.isCorrect ? 'prometric-qtab-correct' : 'prometric-qtab-wrong'
                      } ${isCurrent ? 'prometric-qtab-current ring-2 ring-[#c99700]' : 'opacity-80'}`}
                    >
                      {item.originalIndex + 1}
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 min-w-0 rounded-xl border border-slate-200 p-5 space-y-4 w-full">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-2">
                    {focusItem.isCorrect ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 text-emerald-700 px-2.5 py-0.5 text-xs font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> 答对 (+{focusItem.earnedScore}分)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 text-rose-700 px-2.5 py-0.5 text-xs font-bold">
                        <XCircle className="w-3.5 h-3.5" /> 答错 (0分)
                      </span>
                    )}
                    <span className="font-mono text-xs font-bold text-slate-700">
                      第 {focusItem.originalIndex + 1} 题 · {focusItem.question.questionCode}
                    </span>
                    <button
                      onClick={() => onOpenKnowledge?.(focusItem.question.chapterId)}
                      className="inline-flex items-center gap-1 rounded bg-blue-50 hover:bg-blue-100 px-2 py-0.5 text-[11px] font-medium text-blue-700 cursor-pointer"
                    >
                      <BookOpen className="w-3 h-3" />
                      {focusItem.question.chapterCode} {focusItem.question.chapterTitle}
                      {focusItem.question.section ? ` · ${focusItem.question.section}` : ''}
                    </button>
                  </div>
                  <div className="text-xs font-semibold">
                    <span className="text-slate-500">你的选择：</span>
                    <span className={focusItem.isCorrect ? 'text-emerald-600' : 'text-rose-600'}>
                      {focusItem.userAnswer || '未作答'}
                    </span>
                    <span className="mx-2 text-slate-300">|</span>
                    <span className="text-slate-500">正确答案：</span>
                    <span className="text-emerald-700">{focusItem.correctAnswer}</span>
                  </div>
                </div>

                <div className="rounded-lg bg-slate-50 px-4 py-3 text-sm sm:text-base font-semibold text-slate-900 leading-relaxed">
                  <span className="text-blue-700 mr-1">
                    {focusItem.question.type === 'single' ? '<单选题>' : '<多选题>'}
                  </span>
                  {focusItem.question.question}
                </div>

                <div className="space-y-2">
                  {Object.entries(focusItem.question.options).map(([k, v]) => {
                    const isCorr = focusItem.correctAnswer.split(',').includes(k);
                    const isUser = focusItem.userAnswer.split(',').includes(k);
                    return (
                      <div
                        key={k}
                        className={`rounded-xl px-4 py-2.5 border text-sm flex items-start gap-2.5 ${
                          isCorr
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-medium'
                            : isUser
                            ? 'bg-rose-50 border-rose-300 text-rose-900'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <span className="font-bold shrink-0">{k}.</span>
                        <span className="flex-1">{v}</span>
                        {isCorr && (
                          <span className="text-[11px] font-bold text-emerald-700 shrink-0">
                            ✓ 正确答案
                          </span>
                        )}
                        {!isCorr && isUser && (
                          <span className="text-[11px] font-bold text-rose-600 shrink-0">
                            ✗ 你的误选
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="text-xs sm:text-sm text-slate-700 bg-slate-50 border border-slate-200/80 rounded-xl p-4 leading-relaxed">
                  <span className="font-bold text-slate-900">深度解析：</span>
                  {focusItem.question.explanation}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <button
                    onClick={() => setReviewFocusIdx((i) => Math.max(0, i - 1))}
                    disabled={reviewFocusIdx === 0}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> 上一题
                  </button>
                  <span className="text-xs text-slate-400">
                    当前第 {reviewFocusIdx + 1} / {filteredReviewDetails.length} 题（支持 ← / → 切题）
                  </span>
                  <button
                    onClick={() =>
                      setReviewFocusIdx((i) => Math.min(filteredReviewDetails.length - 1, i + 1))
                    }
                    disabled={reviewFocusIdx >= filteredReviewDetails.length - 1}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0052D9] hover:bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                  >
                    下一题 <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Full List Review */
            <div className="space-y-4">
              {filteredReviewDetails.map((d) => (
                <div
                  key={d.question.id}
                  className={`rounded-xl border p-4 space-y-2.5 ${
                    d.isCorrect
                      ? 'border-slate-200 bg-white'
                      : 'border-rose-200 bg-rose-50/30'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {d.isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-600" />
                      )}
                      <span className="font-mono text-xs font-bold text-slate-700">
                        第 {d.originalIndex + 1} 题 · {d.question.questionCode}
                      </span>
                      <button
                        onClick={() => onOpenKnowledge?.(d.question.chapterId)}
                        className="inline-flex items-center gap-1 rounded bg-slate-100 hover:bg-blue-50 hover:text-blue-700 px-2 py-0.5 text-[11px] font-medium text-slate-600 cursor-pointer transition"
                      >
                        <BookOpen className="w-3 h-3 text-blue-600" />
                        {d.question.chapterCode} {d.question.chapterTitle}
                        {d.question.section ? ` · ${d.question.section}` : ''}
                      </button>
                    </div>
                    <div className="text-xs font-semibold">
                      <span className="text-slate-500">你的答案：</span>
                      <span className={d.isCorrect ? 'text-emerald-600' : 'text-rose-600'}>
                        {d.userAnswer || '未作答'}
                      </span>
                      <span className="mx-2 text-slate-300">|</span>
                      <span className="text-slate-500">正确答案：</span>
                      <span className="text-emerald-700">{d.correctAnswer}</span>
                    </div>
                  </div>

                  <div className="text-sm font-semibold text-slate-900">
                    <span className="text-blue-700 mr-1">
                      {d.question.type === 'single' ? '<单选题>' : '<多选题>'}
                    </span>
                    {d.question.question}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                    {Object.entries(d.question.options).map(([k, v]) => {
                      const isCorr = d.correctAnswer.split(',').includes(k);
                      const isUser = d.userAnswer.split(',').includes(k);
                      return (
                        <div
                          key={k}
                          className={`rounded-lg px-2.5 py-1.5 border ${
                            isCorr
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-medium'
                              : isUser
                              ? 'bg-rose-50 border-rose-300 text-rose-900'
                              : 'bg-slate-50 border-slate-100 text-slate-600'
                          }`}
                        >
                          <span className="font-bold mr-1">{k}.</span>
                          {v}
                        </div>
                      );
                    })}
                  </div>

                  <div className="text-xs text-slate-600 bg-slate-50 rounded-lg p-3 leading-relaxed">
                    <span className="font-semibold text-slate-800">解析：</span>
                    {d.question.explanation}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
}
