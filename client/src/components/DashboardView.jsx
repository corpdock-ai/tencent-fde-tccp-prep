import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  Award,
  Clock,
  FileText,
  ArrowRight,
  Sparkles,
  Target,
  ExternalLink,
} from 'lucide-react';

export default function DashboardView({
  overview,
  papers,
  onStartChapterPractice,
  onStartWrongPractice,
  onStartSourcePractice,
  onStartPaperExam,
  onReviewExam,
  onOpenKnowledge,
  onThresholdChange,
  onNavigate,
}) {
  if (!overview) return null;
  const { stats, chapters, recentExams, settings } = overview;

  return (
    <div className="space-y-6">
      {/* Official Exam Blueprint Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0052D9] via-[#0A5EE5] to-[#1D74F5] p-6 text-white shadow-lg shadow-blue-900/10">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur">
              <Sparkles className="w-3.5 h-3.5" />
              腾讯云 FDE TCCP 理论认证备考系统 · 本地 SQLite 持久化
            </div>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight">
              FDE TCCP {stats.totalQuestions} 题开源题库 · {papers.length || 10} 套全真模拟卷
            </h1>
            <p className="mt-1 text-sm text-blue-100">
              2026 年 12 月课程更新 · Echo 与 Delta 交接、WorkBuddy Code 选型、ADP 模式与复用成本
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              onClick={() => onStartSourcePractice('revision_202612')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#0052D9] shadow-sm hover:bg-blue-50 transition cursor-pointer"
            >
              <Award className="w-4 h-4" />
              练新版考点 · 15 题
            </button>
            <button
              onClick={() => onNavigate('exam')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/30 hover:bg-white/25 transition cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              进入 {papers.length || 10} 套精品模拟考
            </button>
          </div>
        </div>

        {/* Official Exam Specs Strip */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            { label: '考试形式', value: '线下理论机考' },
            { label: '考试时长', value: '120 分钟' },
            { label: '通过/总分', value: '70 / 100 分' },
            { label: '题目数量', value: '60 题（40单+20多）' },
            { label: '分值规则', value: '单选1.5分 · 多选2分' },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl bg-white/10 px-3 py-2 backdrop-blur-sm border border-white/10"
            >
              <div className="text-[11px] text-blue-100/90">{item.label}</div>
              <div className="mt-0.5 text-sm font-semibold">{item.value}</div>
            </div>
          ))}
          <div className="rounded-xl bg-white/15 px-3 py-2 backdrop-blur-sm border border-white/25">
            <div className="text-[11px] text-blue-100/90">错题移除（可配置）</div>
            <div className="mt-0.5 flex items-center gap-1 text-sm font-semibold">
              <span>连对</span>
              <select
                aria-label="配置错题自动移出次数"
                value={settings.wrongRemoveThreshold}
                onChange={(e) => onThresholdChange?.(Number(e.target.value))}
                className="rounded bg-white/20 hover:bg-white/30 px-1.5 py-0.5 text-xs font-bold text-white border border-white/30 focus:outline-none cursor-pointer"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <option key={n} value={n} className="text-slate-900 bg-white">
                    {n} 次
                  </option>
                ))}
              </select>
              <span>移出</span>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">本地 SQLite 题库总量</span>
            <BookOpen className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{stats.totalQuestions}</span>
            <span className="text-xs text-slate-500">
              {stats.singleCount}单 / {stats.multipleCount}多
            </span>
          </div>
          <div className="mt-2 text-xs text-blue-600 font-medium">
            <button onClick={() => onStartSourcePractice('official_mock')} className="inline-flex items-center gap-1 hover:underline">
              练习 {stats.officialCount} 道模拟样题整理 <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">已刷进度 & 综合正确率</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{stats.answeredQuestions}</span>
            <span className="text-xs text-slate-500">/ {stats.totalQuestions} 题</span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all"
                style={{
                  width: `${stats.totalQuestions ? Math.round((stats.answeredQuestions / stats.totalQuestions) * 100) : 0}%`,
                }}
              />
            </div>
            <span className="text-xs font-semibold text-emerald-600">{stats.accuracy}% 正确</span>
          </div>
        </div>

        <div
          onClick={onStartWrongPractice}
          className="rounded-2xl bg-white p-5 border border-rose-200/80 shadow-xs hover:border-rose-300 transition cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">当前错题本待攻克</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-rose-600">{stats.wrongBookCount}</span>
            <span className="text-xs text-slate-500">题待复习</span>
          </div>
          <div className="mt-2 text-xs text-rose-600 font-medium flex items-center gap-1">
            连对 {settings.wrongRemoveThreshold} 次自动移出 <ArrowRight className="w-3 h-3" />
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">已消灭错题 / 收藏夹</span>
            <Target className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{stats.masteredWrongCount}</span>
            <span className="text-xs text-slate-500">题已移除错题本</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            收藏重点题：<span className="font-semibold text-amber-600">{stats.starredCount}</span> 题
          </div>
        </div>
      </div>

      {/* 10 Chapters Weight & Practice Matrix */}
      <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">十大考试章节知识分布 · 单章专项练习</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              百分比为考试分值权重，题量包含专项强化。点击章节开始练习。
            </p>
          </div>
          <button
            onClick={() => onStartChapterPractice('all')}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer"
          >
            常规题顺序练习 <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {chapters.map((ch) => {
            const pct = ch.totalQuestions
              ? Math.round((ch.answeredCount / ch.totalQuestions) * 100)
              : 0;
            return (
              <div
                key={ch.id}
                className="group rounded-xl border border-slate-200/90 p-4 hover:border-blue-400 hover:bg-blue-50/30 transition flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700">
                        {ch.code}
                      </span>
                      <span className="font-semibold text-slate-900 text-sm">{ch.title}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">
                        考纲权重 {ch.officialWeight}%
                      </span>
                      <span>
                        共 {ch.totalQuestions} 题（{ch.singleCount}单/{ch.multipleCount}多）
                      </span>
                      {ch.wrongCount > 0 && (
                        <span className="text-rose-600 font-medium">错题 {ch.wrongCount}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {ch.courseUrl && (
                      <a
                        href={ch.courseUrl}
                        target="_blank"
                        rel="noreferrer"
                        title="前往腾讯云官方课程页面"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      onClick={() => onOpenKnowledge?.(ch.id)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-400 hover:text-blue-700 transition cursor-pointer"
                    >
                      看知识点
                    </button>
                    <button
                      onClick={() => onStartChapterPractice(String(ch.id))}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white group-hover:bg-[#0052D9] transition cursor-pointer"
                    >
                      去刷本章
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-[#0052D9] rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[11px] text-slate-500 w-24 text-right">
                    已做 {ch.answeredCount}/{ch.totalQuestions} ({pct}%)
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Grid: 5 Curated Papers + Recent Exams */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-slate-900">{papers.length || 10} 套精品全真模拟卷</h2>
            <button
              onClick={() => onNavigate('exam')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              查看全部 / 随机组卷 →
            </button>
          </div>
          <div className="space-y-2.5">
            {papers.map((p) => (
              <div
                key={p.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200/80 p-3.5 hover:border-blue-300 hover:bg-slate-50/70 transition"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                      {p.code}
                    </span>
                    <span className="font-semibold text-sm text-slate-900">{p.title}</span>
                    {p.everPassed && (
                      <span className="text-[11px] font-semibold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full">
                        已通过
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{p.subtitle}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {p.bestScore !== null && p.bestScore !== undefined && (
                    <div className="text-right">
                      <div className="text-[11px] text-slate-400">最高分</div>
                      <div
                        className={`text-sm font-bold ${
                          p.bestScore >= 70 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {p.bestScore} 分
                      </div>
                    </div>
                  )}
                  <button
                    onClick={() => onStartPaperExam(p.id)}
                    className="rounded-lg bg-[#0052D9] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition cursor-pointer"
                  >
                    开始模考
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs">
          <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600" />
            最近模考成绩
          </h2>
          {recentExams.length === 0 ? (
            <div className="text-center py-10 text-sm text-slate-400">
              暂无模拟考试记录，快去挑战「精品模拟卷一」吧！
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentExams.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => onReviewExam?.(ex.id)}
                  className="w-full text-left rounded-xl border border-slate-100 bg-slate-50/70 hover:border-blue-300 hover:bg-blue-50/40 p-3 flex items-center justify-between gap-2 transition cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">{ex.title}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {ex.created_at} · 对 {ex.correct_count}/{ex.total_questions} · 点击复盘 →
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold ${
                      ex.passed
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {ex.score}分
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
