import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Sparkles,
  Play,
  Trash2,
  BookOpen,
  Settings,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../api';

export default function WrongBookView({
  chapters,
  wrongRemoveThreshold,
  onThresholdChange,
  onStartWrongPractice,
  onUpdated,
}) {
  const [chapterFilter, setChapterFilter] = useState('all');
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  const loadWrongQuestions = async () => {
    setLoading(true);
    try {
      const data = await api.getQuestions({
        onlyWrong: true,
        chapter: chapterFilter,
      });
      setQuestions(data.questions || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWrongQuestions();
  }, [chapterFilter]);

  const handleManualRemove = async (id) => {
    await api.removeWrongQuestion(id);
    loadWrongQuestions();
    onUpdated?.();
  };

  const handleRuleChange = async (nextVal) => {
    const res = await onThresholdChange(nextVal);
    if (res?.autoRemovedCount > 0) {
      setNotice(`已调整为连续答对 ${nextVal} 次自动移出，并即时移出 ${res.autoRemovedCount} 道已达标错题`);
      loadWrongQuestions();
    } else {
      setNotice(`已保存：错题连续答对 ${nextVal} 次自动移出错题本`);
    }
    setTimeout(() => setNotice(''), 4000);
  };

  return (
    <div className="space-y-5">
      {/* Header & Auto-Remove Threshold Control */}
      <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-500" />
              <h2 className="text-xl font-bold text-slate-900">
                智能记忆错题本（当前 {questions.length} 题）
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              刷题或模拟考答错的题目会自动收录于此；在练习中<strong>连续答对达标次数</strong>后自动移出错题本，真正做到逐个击破
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs">
              <Settings className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-slate-600 font-medium">自动移出规则：连续答对</span>
              <select
                value={wrongRemoveThreshold}
                onChange={(e) => handleRuleChange(Number(e.target.value))}
                className="rounded-md bg-white border border-slate-300 px-2 py-0.5 font-bold text-blue-700 cursor-pointer"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <option key={n} value={n}>
                    {n} 次
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={() => onStartWrongPractice(chapterFilter)}
              disabled={questions.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-40 transition cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              开始错题消灭训练 ({questions.length}题)
            </button>
          </div>
        </div>

        {notice && (
          <div className="mt-3 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-medium text-emerald-700">
            {notice}
          </div>
        )}

        {/* Chapter Filter Chips */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap gap-1.5">
          <button
            onClick={() => setChapterFilter('all')}
            className={`rounded-lg px-3 py-1 text-xs font-medium transition cursor-pointer ${
              chapterFilter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            全部章节
          </button>
          {chapters.map((c) => (
            <button
              key={c.id}
              onClick={() => setChapterFilter(String(c.id))}
              className={`rounded-lg px-3 py-1 text-xs font-medium transition cursor-pointer ${
                chapterFilter === String(c.id)
                  ? 'bg-[#0052D9] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {c.code} {c.title}
              {c.wrongCount > 0 ? ` (${c.wrongCount})` : ''}
            </button>
          ))}
        </div>
      </div>

      {/* Wrong Questions List */}
      {loading ? (
        <div className="rounded-2xl bg-white p-12 text-center text-sm text-slate-400 border border-slate-200/80">
          加载错题本...
        </div>
      ) : questions.length === 0 ? (
        <div className="rounded-2xl bg-white p-14 text-center border border-slate-200/80">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
          <div className="text-base font-bold text-slate-800">当前没有待攻克的错题！</div>
          <p className="text-xs text-slate-500 mt-1">
            去「章节练习」或「模拟考试」中继续刷题，答错的题目会自动汇集到这里。
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((q) => {
            const streak = q.progress.consecutiveCorrectInWrong || 0;
            const remain = Math.max(0, wrongRemoveThreshold - streak);
            return (
              <div
                key={q.id}
                className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-900 px-2 py-0.5 text-xs font-bold font-mono text-white">
                      {q.questionCode}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                      <BookOpen className="w-3 h-3" />
                      {q.chapterCode} {q.chapterTitle}
                      {q.section ? ` · ${q.section}` : ''}
                    </span>
                    <span className="rounded bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-600">
                      累计错 {q.progress.wrongCount} 次
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      <Sparkles className="w-3 h-3" />
                      连对 {streak}/{wrongRemoveThreshold}（再对 {remain} 次自动移出）
                    </span>
                    <button
                      onClick={() => handleManualRemove(q.id)}
                      title="手动移出错题本"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-500 hover:text-emerald-600 hover:border-emerald-300 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> 移出
                    </button>
                  </div>
                </div>

                <div className="text-sm font-bold text-slate-900">{q.question}</div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                  {Object.entries(q.options).map(([k, v]) => {
                    const isCorr = q.answer.split(',').includes(k);
                    return (
                      <div
                        key={k}
                        className={`rounded-lg px-3 py-1.5 border ${
                          isCorr
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-medium'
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
                  <span className="font-semibold text-slate-800">答案 {q.answer} · 解析：</span>
                  {q.explanation}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
