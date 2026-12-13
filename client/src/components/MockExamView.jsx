import React, { useState, useEffect, useRef } from 'react';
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
} from 'lucide-react';
import { api } from '../api';
import { shuffleQuestionOptions, toOriginalAnswer } from '../utils/shuffleOptions';

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function MockExamView({
  papers,
  pendingPaperId,
  onClearPendingPaper,
  onExamFinished,
}) {
  const [stage, setStage] = useState('lobby'); // lobby | running | result
  const [activeExam, setActiveExam] = useState(null); // { paper, questions, mode }
  const [answers, setAnswers] = useState({}); // questionId -> ['A']
  const [flagged, setFlagged] = useState({}); // questionId -> bool
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(7200);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [result, setResult] = useState(null);
  const [onlyWrongReview, setOnlyWrongReview] = useState(false);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  const timerRef = useRef(null);
  const examCardTopRef = useRef(null);

  const goToExamQuestion = (idx) => {
    if (!activeExam) return;
    if (idx < 0 || idx >= activeExam.questions.length) return;
    setCurrentIdx(idx);
    requestAnimationFrame(() => {
      const el = examCardTopRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.top < 56) {
          window.scrollTo({
            top: Math.max(0, window.scrollY + rect.top - 58),
            behavior: 'smooth',
          });
        }
      }
    });
  };

  useEffect(() => {
    if (stage !== 'running' || !activeExam) return;
    const onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) {
        return;
      }
      if (e.key === 'ArrowLeft' && currentIdx > 0) {
        e.preventDefault();
        goToExamQuestion(currentIdx - 1);
      } else if (e.key === 'ArrowRight' && currentIdx < activeExam.questions.length - 1) {
        e.preventDefault();
        goToExamQuestion(currentIdx + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage, activeExam, currentIdx]);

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

  const handleSubmitExam = async () => {
    if (!activeExam) return;
    const unansweredCount = activeExam.questions.filter(
      (q) => !(answers[q.id] && answers[q.id].length > 0)
    ).length;
    if (unansweredCount > 0) {
      const ok = window.confirm(
        `还有 ${unansweredCount} 道题未作答，确认现在交卷并评分吗？`
      );
      if (!ok) return;
    }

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
      setResult(res);
      setOnlyWrongReview(false);
      setStage('result');
      loadHistory();
      onExamFinished?.();
    } finally {
      setLoading(false);
    }
  };

  const handleReviewHistory = async (sessionId) => {
    setLoading(true);
    try {
      const data = await api.getExamDetail(sessionId);
      setResult({
        sessionId: data.session.id,
        title: data.session.title,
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
      setOnlyWrongReview(false);
      setStage('result');
    } finally {
      setLoading(false);
    }
  };

  // ==================== LOBBY ====================
  if (stage === 'lobby') {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900">5 套精品全真模拟卷</h2>
              <p className="text-xs text-slate-500 mt-1">
                完全复刻腾讯云 TCCP 线下理论考试标准：60 题（单选 40 × 1.5 分 + 多选 20 × 2 分 = 100 分），70 分及格，限时 120 分钟，答错自动入错题本
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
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
                        最高 {p.bestScore} 分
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
                    <Play className="w-3 h-3" /> 开始考试
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Exam History */}
        <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs">
          <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <History className="w-4 h-4 text-blue-600" />
            历史模拟考试记录（点击可复盘逐题解析）
          </h3>
          {history.length === 0 ? (
            <div className="text-center py-8 text-sm text-slate-400">暂无交卷记录</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 px-3">试卷名称</th>
                    <th className="py-2.5 px-3">交卷时间</th>
                    <th className="py-2.5 px-3">答对/总题</th>
                    <th className="py-2.5 px-3">用时</th>
                    <th className="py-2.5 px-3">得分</th>
                    <th className="py-2.5 px-3">结果</th>
                    <th className="py-2.5 px-3 text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50">
                      <td className="py-3 px-3 font-semibold text-slate-800">{h.title}</td>
                      <td className="py-3 px-3 text-slate-500">{h.created_at}</td>
                      <td className="py-3 px-3 text-slate-700">
                        {h.correct_count} / {h.total_questions}
                      </td>
                      <td className="py-3 px-3 text-slate-500">{formatTime(h.duration_seconds)}</td>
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
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => handleReviewHistory(h.id)}
                          className="text-blue-600 font-semibold hover:underline cursor-pointer"
                        >
                          查看复盘
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== RUNNING EXAM ====================
  if (stage === 'running' && activeExam) {
    const q = activeExam.questions[currentIdx];
    const userAns = answers[q.id] || [];
    const answeredTotal = activeExam.questions.filter(
      (item) => (answers[item.id] || []).length > 0
    ).length;

    return (
      <div className="space-y-2.5">
        {/* Top Exam Status Bar */}
        <div className="rounded-xl bg-slate-900 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-sm">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <div className="text-sm font-bold">{activeExam.paper.title}</div>
            <div className="text-xs text-slate-300">
              已答 {answeredTotal} / {activeExam.questions.length} 题 · 单选 {activeExam.paper.singlePoints || 1.5} 分 / 多选 {activeExam.paper.multiplePoints || 2} 分
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-mono text-xs font-bold ${
                remainingSec < 600 ? 'bg-rose-500/20 text-rose-300' : 'bg-white/10 text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {formatTime(remainingSec)}
            </div>
            <button
              onClick={handleSubmitExam}
              disabled={loading}
              className="rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-600 transition cursor-pointer"
            >
              立即交卷评分
            </button>
            <button
              onClick={() => {
                if (window.confirm('退出将不保存本次作答，确认退出？')) setStage('lobby');
              }}
              className="rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/20 cursor-pointer"
            >
              退出
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
          {/* Question Card */}
          <div
            ref={examCardTopRef}
            className="lg:col-span-8 rounded-2xl bg-white p-4 border border-slate-200/80 shadow-xs space-y-2.5"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-1.5">
                <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">
                  第 {currentIdx + 1} 题
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    q.type === 'single'
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-indigo-100 text-indigo-700'
                  }`}
                >
                  {q.type === 'single'
                    ? `单选题 (${activeExam.paper.singlePoints || 1.5}分)`
                    : `多选题 (${activeExam.paper.multiplePoints || 2}分)`}
                </span>
                <span className="text-[11px] font-mono text-slate-400">{q.questionCode}</span>
              </div>
              <button
                onClick={() => setFlagged((f) => ({ ...f, [q.id]: !f[q.id] }))}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium border cursor-pointer ${
                  flagged[q.id]
                    ? 'bg-amber-50 border-amber-300 text-amber-700'
                    : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                }`}
              >
                <Flag className="w-3 h-3" />
                {flagged[q.id] ? '已标记待查' : '标记'}
              </button>
            </div>

            <h3 className="text-[15px] sm:text-base font-bold text-slate-900 leading-snug">
              {q.question}
            </h3>

            <div className="space-y-1.5">
              {Object.entries(q.options).map(([key, text]) => {
                const isSelected = userAns.includes(key);
                return (
                  <button
                    key={key}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      handleSelect(q, key);
                    }}
                    className={`w-full text-left rounded-xl border px-3.5 py-2.5 transition flex items-start gap-2.5 cursor-pointer ${
                      isSelected
                        ? 'border-[#0052D9] bg-blue-50/70 ring-1 ring-blue-500/30'
                        : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`mt-0.5 w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-[11px] font-bold border ${
                        isSelected
                          ? 'bg-[#0052D9] text-white border-[#0052D9]'
                          : 'bg-slate-50 text-slate-600 border-slate-300'
                      }`}
                    >
                      {key}
                    </span>
                    <span className="text-[13px] sm:text-sm text-slate-800 leading-snug">
                      {text}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="sticky bottom-2 z-20 rounded-xl bg-white/95 backdrop-blur border border-slate-200/80 shadow-sm px-3 py-2 flex items-center justify-between gap-2">
              <button
                onClick={(e) => {
                  e.currentTarget.blur();
                  goToExamQuestion(currentIdx - 1);
                }}
                disabled={currentIdx === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> 上一题
              </button>
              <span className="hidden sm:inline text-[11px] text-slate-400">
                快捷键：← / → 切题
              </span>
              <button
                onClick={(e) => {
                  e.currentTarget.blur();
                  goToExamQuestion(currentIdx + 1);
                }}
                disabled={currentIdx >= activeExam.questions.length - 1}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0052D9] hover:bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-40 transition cursor-pointer"
              >
                下一题 <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Exam Answer Sheet */}
          <div className="lg:col-span-4 lg:sticky lg:top-[60px] rounded-2xl bg-white p-3.5 border border-slate-200/80 shadow-xs h-fit">
            <h4 className="text-xs sm:text-sm font-bold text-slate-900 mb-2">
              考试答题卡（{answeredTotal}/{activeExam.questions.length}）
            </h4>
            <div className="grid grid-cols-8 sm:grid-cols-10 lg:grid-cols-7 gap-1 max-h-[340px] overflow-y-auto p-0.5">
              {activeExam.questions.map((item, idx) => {
                const isDone = (answers[item.id] || []).length > 0;
                const isFlag = flagged[item.id];
                let cls = 'bg-slate-100 text-slate-600';
                if (isFlag) cls = 'bg-amber-400 text-white';
                else if (isDone) cls = 'bg-[#0052D9] text-white';
                if (idx === currentIdx) cls += ' ring-2 ring-slate-900 ring-offset-1';
                return (
                  <button
                    key={item.id}
                    onClick={() => goToExamQuestion(idx)}
                    className={`h-7 rounded-md text-[11px] font-semibold cursor-pointer ${cls}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap gap-2.5 text-[11px] text-slate-500">
              <span className="flex items-center gap-1">
                <i className="w-2.5 h-2.5 rounded bg-[#0052D9] inline-block" /> 已答
              </span>
              <span className="flex items-center gap-1">
                <i className="w-2.5 h-2.5 rounded bg-amber-400 inline-block" /> 标记待查
              </span>
              <span className="flex items-center gap-1">
                <i className="w-2.5 h-2.5 rounded bg-slate-200 inline-block" /> 未答
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== RESULT & REVIEW ====================
  if (stage === 'result' && result) {
    const filteredDetails = onlyWrongReview
      ? result.details.filter((d) => !d.isCorrect)
      : result.details;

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
              </div>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="text-5xl font-extrabold">{result.score}</span>
                <span className="text-lg opacity-85">/ {result.totalScore} 分</span>
                <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
                  {result.passed
                    ? `恭喜通过（≥ ${result.passScore} 分）`
                    : `未达及格线（需 ≥ ${result.passScore} 分）`}
                </span>
              </div>
              <p className="mt-2 text-xs text-white/90">
                答对 {result.correctCount} / {result.totalQuestions} 题 · 用时{' '}
                {formatTime(result.durationSeconds)} · 本次答错题目已自动收录至错题本！
              </p>
            </div>
            <button
              onClick={() => setStage('lobby')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" /> 返回模考大厅
            </button>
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

        {/* Question-by-Question Review */}
        <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">
              逐题复盘解析（显示 {filteredDetails.length} 题）
            </h3>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyWrongReview}
                onChange={(e) => setOnlyWrongReview(e.target.checked)}
                className="rounded border-slate-300"
              />
              只看错题 ({result.totalQuestions - result.correctCount}题)
            </label>
          </div>

          <div className="space-y-4">
            {filteredDetails.map((d, idx) => (
              <div
                key={d.question.id}
                className={`rounded-xl border p-4 space-y-2.5 ${
                  d.isCorrect
                    ? 'border-slate-200 bg-white'
                    : 'border-rose-200 bg-rose-50/30'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {d.isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-600" />
                    )}
                    <span className="font-mono text-xs font-bold text-slate-700">
                      {d.question.questionCode}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      <BookOpen className="w-3 h-3 text-blue-600" />
                      {d.question.chapterCode} {d.question.chapterTitle}
                      {d.question.section ? ` · ${d.question.section}` : ''}
                    </span>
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
                  {idx + 1}. {d.question.question}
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
        </div>
      </div>
    );
  }

  return null;
}
