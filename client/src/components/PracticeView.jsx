import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Star,
  CheckCircle2,
  XCircle,
  Sparkles,
  Shuffle,
  Search,
  BookOpen,
  ExternalLink,
  RotateCcw,
  Settings,
  Flame,
} from 'lucide-react';
import { api } from '../api';
import {
  shuffleQuestionOptions,
  toOriginalAnswer,
  toDisplayAnswer,
  formatOptionMapHint,
  remapExplanationOptions,
} from '../utils/shuffleOptions';

const SOURCE_LABELS = {
  revision_202612: { text: '新版考点 · 自编', cls: 'bg-teal-50 text-teal-700 border-teal-200' },
  official_mock: { text: '模拟样题整理', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
  expanded_v2: { text: '精品扩充题', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  curated_v1: { text: '核心原题库', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  advanced_v1: { text: '后5章高阶题', cls: 'bg-purple-100 text-purple-700 border-purple-200' },
  custom: { text: '自定义新题', cls: 'bg-purple-100 text-purple-700 border-purple-200' },
};

export default function PracticeView({
  mode = 'standard',
  chapters,
  initialFilters,
  wrongRemoveThreshold,
  onThresholdChange,
  onProgressUpdated,
  onOpenKnowledge,
}) {
  const isAdvanced = mode === 'advanced';
  const [filters, setFilters] = useState({
    chapter: 'all',
    type: 'all',
    source: 'all',
    difficulty: 'all',
    status: 'all', // all | unanswered | wrong | starred
    shuffle: false,
    shuffleOptions: true,
    search: '',
    ...(initialFilters || {}),
  });

  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selected, setSelected] = useState([]);
  const [submittedMap, setSubmittedMap] = useState({}); // questionId -> result
  const cardTopRef = useRef(null);

  useEffect(() => {
    if (initialFilters) {
      setFilters((prev) => ({ ...prev, ...initialFilters }));
    }
  }, [initialFilters]);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        chapter: filters.chapter,
        type: filters.type === 'all' ? '' : filters.type,
        tier: isAdvanced ? 'advanced' : filters.status === 'wrong' ? '' : 'standard',
        source: isAdvanced ? '' : filters.source,
        difficulty: isAdvanced && filters.difficulty !== 'all' ? filters.difficulty : '',
        search: filters.search,
        shuffle: filters.shuffle ? 'true' : '',
        onlyWrong: filters.status === 'wrong',
        onlyStarred: filters.status === 'starred',
        onlyUnanswered: filters.status === 'unanswered',
      };
      const data = await api.getQuestions(params);
      const rawQuestions = data.questions || [];
      const prepared = filters.shuffleOptions
        ? rawQuestions.map(shuffleQuestionOptions)
        : rawQuestions;
      setQuestions(prepared);
      setCurrentIdx(0);
      setSelected([]);
      setSubmittedMap({});
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const currentQ = questions[currentIdx];
  const currentResult = currentQ ? submittedMap[currentQ.id] : null;

  const goTo = useCallback(
    (idx) => {
      if (idx < 0 || idx >= questions.length) return;
      setCurrentIdx(idx);
      const target = questions[idx];
      const prevRes = submittedMap[target.id];
      setSelected(prevRes ? prevRes.userAnswer.split(',').filter(Boolean) : []);
      requestAnimationFrame(() => {
        const el = cardTopRef.current;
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
    },
    [questions, submittedMap]
  );

  const submitAnswer = useCallback(
    async (q, chosenKeys) => {
      if (!q || chosenKeys.length === 0) return;
      const originalAnswerStr = toOriginalAnswer(q, chosenKeys);
      const res = await api.submitPracticeAnswer(q.id, originalAnswerStr);
      const displayRes = {
        ...res,
        userAnswer: toDisplayAnswer(q, res.userAnswer),
        correctAnswer: toDisplayAnswer(q, res.correctAnswer),
      };
      setSubmittedMap((prev) => ({ ...prev, [q.id]: displayRes }));
      // Update local progress in questions list
      setQuestions((prev) =>
        prev.map((item) =>
          item.id === q.id
            ? {
                ...item,
                progress: {
                  ...item.progress,
                  ...res.progress,
                  lastUserAnswer: res.userAnswer,
                  lastIsCorrect: res.isCorrect,
                },
              }
            : item
        )
      );
      onProgressUpdated?.();
    },
    [onProgressUpdated]
  );

  const handleSelectOption = useCallback(
    async (key) => {
      if (!currentQ || currentResult) return;
      if (currentQ.type === 'single') {
        setSelected([key]);
        // Single choice submits immediately for smooth flow
        await submitAnswer(currentQ, [key]);
      } else {
        setSelected((prev) =>
          prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key].sort()
        );
      }
    },
    [currentQ, currentResult, submitAnswer]
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      if (loading || !currentQ) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        if (currentIdx > 0) {
          e.preventDefault();
          goTo(currentIdx - 1);
        }
        return;
      }
      if (e.key === 'ArrowRight') {
        if (currentIdx < questions.length - 1) {
          e.preventDefault();
          goTo(currentIdx + 1);
        }
        return;
      }
      if (e.key === 'Enter') {
        if (tag === 'BUTTON' || tag === 'A') return;
        if (currentResult) {
          if (currentIdx < questions.length - 1) {
            e.preventDefault();
            goTo(currentIdx + 1);
          }
        } else if (currentQ.type === 'multiple' && selected.length > 0) {
          e.preventDefault();
          submitAnswer(currentQ, selected);
        }
        return;
      }

      if (!currentResult && currentQ.options) {
        const keys = Object.keys(currentQ.options);
        const upper = e.key.toUpperCase();
        if (keys.includes(upper)) {
          e.preventDefault();
          handleSelectOption(upper);
        } else if (/^[1-9]$/.test(e.key)) {
          const idx = Number(e.key) - 1;
          if (keys[idx]) {
            e.preventDefault();
            handleSelectOption(keys[idx]);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    loading,
    currentQ,
    currentIdx,
    questions.length,
    currentResult,
    selected,
    goTo,
    submitAnswer,
    handleSelectOption,
  ]);

  const handleToggleStar = async () => {
    if (!currentQ) return;
    const res = await api.toggleStar(currentQ.id);
    setQuestions((prev) =>
      prev.map((item) =>
        item.id === currentQ.id
          ? { ...item, progress: { ...item.progress, isStarred: res.isStarred } }
          : item
      )
    );
    onProgressUpdated?.();
  };

  const chapterCount = (chapter) => {
    if (filters.status === 'wrong' && !isAdvanced) return chapter.wrongCount;
    return isAdvanced ? chapter.advancedQuestions : chapter.standardQuestions;
  };
  const visibleChapters = isAdvanced
    ? chapters.filter((c) => Number(c.id) >= 6)
    : chapters;

  return (
    <div className="space-y-2.5">
      {isAdvanced && (
        <div className="rounded-xl bg-gradient-to-r from-purple-50 via-blue-50/50 to-slate-50 border border-purple-200 px-3.5 py-2 flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-purple-100 text-purple-700 shrink-0">
            <Flame className="w-3.5 h-3.5" />
          </span>
          <span className="font-bold text-slate-900">后 5 章高阶实战强化（CH06–CH10 · 200 题）</span>
          <span className="text-[11px] text-slate-600">
            紧扣真实考场拉分重灾区（进场挖真需求 / 交付验收 / 组织沉淀 / 12周养成 / 安全治理与护栏）· 每章 40 道场景实战题
          </span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="rounded-xl bg-white px-3 py-2 border border-slate-200/80 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={filters.chapter}
            onChange={(e) => setFilters((f) => ({ ...f, chapter: e.target.value }))}
            className="max-w-[205px] truncate rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
          >
            <option value="all">
              {isAdvanced ? '全部后 5 章高阶强化' : '全部 10 个考试章节'} ({visibleChapters.reduce((sum, ch) => sum + chapterCount(ch), 0)}题)
            </option>
            {visibleChapters.map((c) => {
              const cnt = chapterCount(c);
              return (
                <option key={c.id} value={String(c.id)}>
                  {c.code} {c.title} ({cnt}题)
                </option>
              );
            })}
          </select>

          <select
            value={filters.type}
            onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value }))}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800"
          >
            <option value="all">全部题型</option>
            <option value="single">仅单选题</option>
            <option value="multiple">仅多选题</option>
          </select>

          {isAdvanced ? (
            <select
              value={filters.difficulty}
              onChange={(e) => setFilters((f) => ({ ...f, difficulty: e.target.value }))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800"
            >
              <option value="all">全部高阶难度</option>
              <option value="3">高阶实战 (L3)</option>
              <option value="4">专家攻坚 (L4)</option>
            </select>
          ) : (
            <select
              value={filters.source}
              onChange={(e) => setFilters((f) => ({ ...f, source: e.target.value }))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800"
            >
              <option value="all">全部来源</option>
              <option value="revision_202612">新版考点专项 (15题)</option>
              <option value="official_mock">模拟样题整理 (15题)</option>
              <option value="expanded_v2">精品扩充题 (185题)</option>
              <option value="curated_v1">核心原题库 (200题)</option>
              <option value="custom">自定义新增题</option>
            </select>
          )}

          <select
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800"
          >
            <option value="all">全部状态</option>
            <option value="unanswered">仅未做题目</option>
            <option value="wrong">仅错题本</option>
            <option value="starred">仅收藏题</option>
          </select>

          <button
            onClick={() => setFilters((f) => ({ ...f, shuffle: !f.shuffle }))}
            title="随机打乱题目顺序"
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium border transition cursor-pointer ${
              filters.shuffle
                ? 'bg-blue-50 text-blue-700 border-blue-300'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Shuffle className="w-3 h-3" />
            题目乱序
          </button>

          <button
            onClick={() => setFilters((f) => ({ ...f, shuffleOptions: !f.shuffleOptions }))}
            title="每次刷题自动随机互换 ABCD 选项顺序，判分与解析自动对应"
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium border transition cursor-pointer ${
              filters.shuffleOptions
                ? 'bg-blue-50 text-blue-700 border-blue-300'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Shuffle className="w-3 h-3" />
            选项乱序
          </button>

          {onThresholdChange && (
            <div
              title="设置错题连续答对几次后自动移出错题本"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-600"
            >
              <Settings className="w-3 h-3 text-slate-400" />
              <span className="hidden sm:inline">错题连对</span>
              <select
                aria-label="错题自动移出连对次数"
                value={wrongRemoveThreshold}
                onChange={(e) => onThresholdChange(Number(e.target.value))}
                className="bg-transparent font-bold text-blue-700 focus:outline-none cursor-pointer"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <option key={n} value={n}>
                    {n}次移出
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="relative flex-1 min-w-[150px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="搜题号/题干/考点..."
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-7 pr-2.5 py-1 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <button
            onClick={loadQuestions}
            title="刷新当前题单"
            className="p-1 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl bg-white p-10 text-center text-sm text-slate-400 border border-slate-200/80">
          正在从本地 SQLite 题库加载题目...
        </div>
      ) : !currentQ ? (
        <div className="rounded-2xl bg-white p-10 text-center border border-slate-200/80">
          <div className="text-slate-500 text-sm">当前筛选条件下没有题目</div>
          <button
            onClick={() =>
              setFilters({
                chapter: 'all',
                type: 'all',
                source: 'all',
                difficulty: 'all',
                status: 'all',
                shuffle: false,
                shuffleOptions: true,
                search: '',
              })
            }
            className="mt-3 rounded-lg bg-[#0052D9] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            重置筛选条件
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
          {/* Main Question Card */}
          <div
            ref={cardTopRef}
            className="lg:col-span-8 rounded-2xl bg-white p-4 border border-slate-200/80 shadow-xs space-y-2.5"
          >
            {/* Traceability Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white font-mono">
                  {currentQ.questionCode}
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    currentQ.type === 'single'
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-indigo-100 text-indigo-700'
                  }`}
                >
                  {currentQ.type === 'single' ? '单选题' : '多选题'}
                </span>
                {SOURCE_LABELS[currentQ.source] && (
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                      SOURCE_LABELS[currentQ.source].cls
                    }`}
                  >
                    {SOURCE_LABELS[currentQ.source].text}
                  </span>
                )}
                {currentQ.difficulty >= 3 && (
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                      currentQ.difficulty >= 4
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {currentQ.difficulty >= 4 ? '专家 L4' : '高阶 L3'}
                  </span>
                )}
                {currentQ.progress.inWrongBook && (
                  <span className="rounded-md bg-rose-100 text-rose-700 px-2 py-0.5 text-[11px] font-semibold">
                    错题本中 · 连对 {currentQ.progress.consecutiveCorrectInWrong}/{wrongRemoveThreshold}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-400">
                  第 {currentIdx + 1} / {questions.length} 题
                </span>
                <button
                  onClick={handleToggleStar}
                  className={`p-1 rounded-lg border transition cursor-pointer ${
                    currentQ.progress.isStarred
                      ? 'bg-amber-50 border-amber-300 text-amber-500'
                      : 'border-slate-200 text-slate-400 hover:text-amber-500'
                  }`}
                  title={currentQ.progress.isStarred ? '取消收藏' : '收藏本题'}
                >
                  <Star
                    className="w-3.5 h-3.5"
                    fill={currentQ.progress.isStarred ? 'currentColor' : 'none'}
                  />
                </button>
              </div>
            </div>

            {/* Chapter Traceability Pill */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => onOpenKnowledge?.(currentQ.chapterId)}
                title="点击查看本章高频知识点与教材原文"
                className="inline-flex items-center gap-1 rounded-md bg-slate-100 hover:bg-blue-100 px-2 py-0.5 text-slate-700 hover:text-blue-800 font-medium transition cursor-pointer"
              >
                <BookOpen className="w-3 h-3 text-blue-600 shrink-0" />
                溯源：{currentQ.chapterCode} {currentQ.chapterTitle}
                {currentQ.section ? ` · ${currentQ.section}` : ''}
                <span className="text-[10px] text-blue-600 ml-0.5">知识点 →</span>
              </button>
              {currentQ.keyPoint && (
                <span className="rounded-md bg-blue-50/80 px-2 py-0.5 text-blue-700 font-medium">
                  考点：{currentQ.keyPoint}
                </span>
              )}
              {currentQ.courseUrl && (
                <a
                  href={currentQ.courseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-slate-400 hover:text-blue-600 ml-auto"
                >
                  官方课程 <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {/* Question Stem */}
            <h3 className="text-[15px] sm:text-base font-bold text-slate-900 leading-snug">
              {currentQ.question}
            </h3>

            {/* Options */}
            <div className="space-y-1.5">
              {Object.entries(currentQ.options).map(([key, text]) => {
                const isSelected = selected.includes(key);
                const correctSet = currentQ.answer.split(',');
                const isCorrectOpt = correctSet.includes(key);

                let optStyle = 'border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/30';
                if (currentResult) {
                  if (isCorrectOpt) {
                    optStyle = 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/30';
                  } else if (isSelected && !isCorrectOpt) {
                    optStyle = 'border-rose-400 bg-rose-50/70 ring-1 ring-rose-400/30';
                  } else {
                    optStyle = 'border-slate-200 bg-slate-50/40 opacity-75';
                  }
                } else if (isSelected) {
                  optStyle = 'border-[#0052D9] bg-blue-50/70 ring-1 ring-blue-500/30';
                }

                return (
                  <button
                    key={key}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      handleSelectOption(key);
                    }}
                    disabled={Boolean(currentResult)}
                    className={`w-full text-left rounded-xl border px-3.5 py-2.5 transition flex items-start gap-2.5 ${optStyle} ${
                      currentResult ? 'cursor-default' : 'cursor-pointer'
                    }`}
                  >
                    <span
                      className={`mt-0.5 w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-[11px] font-bold border ${
                        currentResult && isCorrectOpt
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : currentResult && isSelected && !isCorrectOpt
                          ? 'bg-rose-500 text-white border-rose-500'
                          : isSelected
                          ? 'bg-[#0052D9] text-white border-[#0052D9]'
                          : 'bg-slate-50 text-slate-600 border-slate-300'
                      }`}
                    >
                      {key}
                    </span>
                    <span className="text-[13px] sm:text-sm text-slate-800 leading-snug flex-1">
                      {text}
                    </span>
                    {currentResult && isCorrectOpt && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    )}
                    {currentResult && isSelected && !isCorrectOpt && (
                      <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Answer Feedback & Explanation */}
            {currentResult && (
              <div
                className={`rounded-xl px-3.5 py-2.5 border ${
                  currentResult.isCorrect
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : 'bg-rose-50/70 border-rose-200'
                } space-y-1.5`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-xs sm:text-[13px]">
                    {currentResult.isCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="text-emerald-800">回答正确！</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span className="text-rose-800">
                          回答错误 · 正确答案：{currentResult.correctAnswer}（你的选择：{currentResult.userAnswer}）
                        </span>
                      </>
                    )}
                  </div>

                  {currentResult.progress.removedFromWrongBook && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-xs">
                      <Sparkles className="w-3 h-3" />
                      已连续答对 {currentResult.progress.wrongRemoveThreshold} 次，自动移出错题本！
                    </span>
                  )}
                  {!currentResult.progress.removedFromWrongBook &&
                    currentResult.progress.inWrongBook &&
                    currentResult.isCorrect && (
                      <span className="rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-[11px] font-semibold">
                        错题本进度：连续答对 {currentResult.progress.consecutiveCorrectInWrong}/
                        {currentResult.progress.wrongRemoveThreshold} 次（再对{' '}
                        {currentResult.progress.wrongRemoveThreshold -
                          currentResult.progress.consecutiveCorrectInWrong}{' '}
                        次自动移除）
                      </span>
                    )}
                  {!currentResult.isCorrect && (
                    <span className="rounded-full bg-rose-100 text-rose-700 px-2.5 py-0.5 text-[11px] font-semibold">
                      已自动收录进错题本
                    </span>
                  )}
                </div>

                <div className="text-xs sm:text-[13px] text-slate-700 leading-relaxed pt-1 border-t border-black/5 space-y-1">
                  <div>
                    <span className="font-semibold text-slate-900">解析：</span>
                    {remapExplanationOptions(currentResult.explanation, currentQ) || '暂无解析'}
                  </div>
                  {formatOptionMapHint(currentQ) && (
                    <div
                      className="text-[11px] text-slate-400"
                      title={`选项映射：${formatOptionMapHint(currentQ)}`}
                    >
                      选项已随机打乱 · 解析中的选项字母已自动同步匹配当前顺序
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Sticky Prev / Submit / Next Footer */}
            <div className="sticky bottom-2 z-20 rounded-xl bg-white/95 backdrop-blur border border-slate-200/80 shadow-sm px-3 py-2 flex items-center justify-between gap-2">
              <button
                onClick={(e) => {
                  e.currentTarget.blur();
                  goTo(currentIdx - 1);
                }}
                disabled={currentIdx === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> 上一题
              </button>

              <div className="flex items-center gap-2">
                {currentQ.type === 'multiple' && !currentResult ? (
                  <button
                    onClick={(e) => {
                      e.currentTarget.blur();
                      submitAnswer(currentQ, selected);
                    }}
                    disabled={selected.length === 0}
                    className="rounded-lg bg-[#0052D9] px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40 transition cursor-pointer"
                  >
                    提交多选 ({selected.join('') || '未选'})
                  </button>
                ) : (
                  <span className="hidden sm:inline text-[11px] text-slate-400">
                    快捷键：A-D 选答 · ← / → 切题 · Enter 下一题
                  </span>
                )}
              </div>

              <button
                onClick={(e) => {
                  e.currentTarget.blur();
                  goTo(currentIdx + 1);
                }}
                disabled={currentIdx >= questions.length - 1}
                className={`inline-flex items-center gap-1 rounded-lg px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-40 transition cursor-pointer ${
                  currentResult
                    ? 'bg-[#0052D9] hover:bg-blue-700'
                    : 'bg-slate-900 hover:bg-[#0052D9]'
                }`}
              >
                下一题 <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Right Question Palette */}
          <div className="lg:col-span-4 lg:sticky lg:top-[60px] rounded-2xl bg-white p-3.5 border border-slate-200/80 shadow-xs h-fit">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                答题卡（{questions.length}题）
              </h4>
              <span className="text-[11px] text-slate-500">
                本次已答 {Object.keys(submittedMap).length} 题
              </span>
            </div>
            <div className="grid grid-cols-8 sm:grid-cols-10 lg:grid-cols-7 gap-1 max-h-[300px] overflow-y-auto p-0.5">
              {questions.map((q, idx) => {
                const res = submittedMap[q.id];
                let cls = 'bg-slate-100 text-slate-600 hover:bg-slate-200';
                if (res) {
                  cls = res.isCorrect
                    ? 'bg-emerald-500 text-white'
                    : 'bg-rose-500 text-white';
                } else if (q.progress.inWrongBook) {
                  cls = 'bg-rose-50 text-rose-600 border border-rose-200';
                } else if (q.progress.attempts > 0) {
                  cls = 'bg-blue-50 text-blue-700 border border-blue-200';
                }
                if (idx === currentIdx) {
                  cls += ' ring-2 ring-[#0052D9] ring-offset-1';
                }
                return (
                  <button
                    key={q.id}
                    onClick={() => goTo(idx)}
                    title={`${q.questionCode} (${q.chapterCode})`}
                    className={`h-7 rounded-md text-[11px] font-semibold transition cursor-pointer ${cls}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap gap-2.5 text-[11px] text-slate-500">
              <span className="flex items-center gap-1">
                <i className="w-2.5 h-2.5 rounded bg-emerald-500 inline-block" /> 本次答对
              </span>
              <span className="flex items-center gap-1">
                <i className="w-2.5 h-2.5 rounded bg-rose-500 inline-block" /> 本次答错
              </span>
              <span className="flex items-center gap-1">
                <i className="w-2.5 h-2.5 rounded bg-rose-50 border border-rose-300 inline-block" /> 历史错题
              </span>
              <span className="flex items-center gap-1">
                <i className="w-2.5 h-2.5 rounded bg-blue-50 border border-blue-300 inline-block" /> 历史已做
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
