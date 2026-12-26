import React, { useEffect, useState, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  BookOpen,
  FileText,
  Sparkles,
  Search,
  ExternalLink,
  Play,
  AlertTriangle,
  Tag,
} from 'lucide-react';
import { api } from '../api';

export default function KnowledgeView({
  initialChapterId,
  onStartChapterPractice,
  onStartChapterWrong,
  onSearchPracticeByKeyPoint,
}) {
  const [items, setItems] = useState([]);
  const [activeId, setActiveId] = useState(initialChapterId || 1);
  const [viewMode, setViewMode] = useState('notes'); // 'notes' | 'full' | 'keypoints'
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getKnowledge()
      .then((data) => setItems(data || []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (initialChapterId) {
      setActiveId(Number(initialChapterId));
    }
  }, [initialChapterId]);

  const activeChapter = useMemo(
    () => items.find((c) => c.id === activeId) || items[0],
    [items, activeId]
  );

  const hasFullContent = Boolean(activeChapter?.fullContentMd?.trim());

  useEffect(() => {
    if (viewMode === 'full' && !hasFullContent) {
      setViewMode('notes');
    }
  }, [viewMode, hasFullContent]);

  // Global search across all 10 chapters' notes & keyPoints
  const searchMatches = useMemo(() => {
    const kw = search.trim().toLowerCase().replaceAll('codebuddy', 'workbuddy code');
    if (!kw) return [];
    const results = [];
    for (const ch of items) {
      const lines = [...(ch.notesMd || '').split('\n'), ...ch.keyPoints.map(kp => kp.keyPoint)];
      const matchedLines = lines
        .filter((l) => l.toLowerCase().includes(kw))
        .slice(0, 4);
      if (matchedLines.length > 0 || ch.title.toLowerCase().includes(kw)) {
        results.push({ chapter: ch, snippets: matchedLines });
      }
    }
    return results;
  }, [items, search]);

  if (loading) {
    return (
      <div className="rounded-2xl bg-white p-12 text-center text-sm text-slate-400 border border-slate-200/80">
        正在从本地 SQLite 加载 10 章高频知识点与速记笔记...
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Sidebar: 10 Chapters + Search */}
      <div className="lg:col-span-4 xl:col-span-3 space-y-3">
        <div className="rounded-2xl bg-white p-4 border border-slate-200/80 shadow-xs space-y-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="全文检索 10 章知识点..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-2 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            {items.map((ch) => {
              const active = activeChapter && ch.id === activeChapter.id;
              return (
                <button
                  key={ch.id}
                  onClick={() => {
                    setActiveId(ch.id);
                    setSearch('');
                  }}
                  className={`w-full text-left rounded-xl px-3 py-2.5 transition cursor-pointer flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-[#0052D9] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">
                      {ch.code} {ch.title}
                    </div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        active ? 'text-blue-100' : 'text-slate-400'
                      }`}
                    >
                      考纲权重 {ch.officialWeight}% · {ch.totalQuestions} 题
                    </div>
                  </div>
                  {ch.wrongCount > 0 && (
                    <span
                      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-rose-100 text-rose-600'
                      }`}
                    >
                      错{ch.wrongCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Reading Area */}
      <div className="lg:col-span-8 xl:col-span-9 space-y-4">
        {search.trim() ? (
          <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                全库知识点检索：「{search}」（命中 {searchMatches.length} 个章节）
              </h3>
              <button
                onClick={() => setSearch('')}
                className="text-xs text-blue-600 font-semibold cursor-pointer"
              >
                清除搜索
              </button>
            </div>
            {searchMatches.length === 0 ? (
              <div className="text-sm text-slate-400 py-8 text-center">
                未找到包含「{search}」的知识点
              </div>
            ) : (
              <div className="space-y-3">
                {searchMatches.map(({ chapter, snippets }) => (
                  <div
                    key={chapter.id}
                    onClick={() => {
                      setActiveId(chapter.id);
                      setSearch('');
                    }}
                    className="rounded-xl border border-slate-200 p-4 hover:border-blue-400 hover:bg-blue-50/30 transition cursor-pointer space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">
                        {chapter.code} {chapter.title}
                      </span>
                      <span className="text-xs text-blue-600 font-semibold">
                        进入本章阅读 →
                      </span>
                    </div>
                    <div className="space-y-1">
                      {snippets.map((line, i) => (
                        <div key={i} className="text-xs text-slate-600 line-clamp-2">
                          {line.replace(/^#+\s*/, '').replace(/\*\*/g, '')}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          activeChapter && (
            <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
              {/* Chapter Header */}
              <div className="p-6 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-blue-50/40">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-[#0052D9] px-2.5 py-0.5 text-xs font-bold text-white">
                        {activeChapter.code}
                      </span>
                      <span className="rounded-md bg-blue-100 text-blue-800 px-2 py-0.5 text-xs font-semibold">
                        官方考试占比 {activeChapter.officialWeight}%
                      </span>
                      <span className="text-xs text-slate-500">
                        关联题库 {activeChapter.totalQuestions} 题
                      </span>
                    </div>
                    <h2 className="mt-2 text-xl font-bold text-slate-900">
                      {activeChapter.title}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      onClick={() => onStartChapterPractice(String(activeChapter.id))}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0052D9] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" /> 去刷本章专项题
                    </button>
                    {activeChapter.wrongCount > 0 && (
                      <button
                        onClick={() => onStartChapterWrong(String(activeChapter.id))}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" /> 刷本章错题 ({activeChapter.wrongCount})
                      </button>
                    )}
                    {activeChapter.courseUrl && (
                      <a
                        href={activeChapter.courseUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:text-blue-600"
                      >
                        官方课程 <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Mode Tabs */}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    onClick={() => setViewMode('notes')}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      viewMode === 'notes'
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" /> 高频考点速记（推荐背诵）
                  </button>
                  <button
                    onClick={() => setViewMode('keypoints')}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      viewMode === 'keypoints'
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Tag className="w-3.5 h-3.5" /> 本章题库考点标签 ({activeChapter.keyPoints.length})
                  </button>
                  {hasFullContent && (
                    <button
                      onClick={() => setViewMode('full')}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        viewMode === 'full'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" /> 本地教材存档
                    </button>
                  )}
                </div>
              </div>

              {/* Body */}
              <div className="p-6">
                {viewMode === 'keypoints' ? (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-500">
                      点击考点，直接练习对应的常规题或高阶题。
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {activeChapter.keyPoints.map((kp, i) => (
                        <button
                          key={i}
                          onClick={() =>
                            onSearchPracticeByKeyPoint?.(String(activeChapter.id), kp.keyPoint, kp.advanced)
                          }
                          className="group rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-left hover:border-blue-400 hover:bg-blue-50/50 transition cursor-pointer"
                        >
                          <div className="text-xs font-semibold text-slate-800 group-hover:text-blue-700">
                            {kp.keyPoint}
                          </div>
                          {kp.section && (
                            <div className="text-[11px] text-slate-400 mt-0.5">{kp.advanced && '高阶 · '}{kp.section}</div>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <article className="md-prose max-w-none">
                    {viewMode === 'full' && (
                      <p className="text-sm text-amber-700">这是本地保留的旧版资料。新版考点请看速记笔记或打开官方课程。</p>
                    )}
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {viewMode === 'notes'
                        ? activeChapter.notesMd
                        : activeChapter.fullContentMd}
                    </ReactMarkdown>
                  </article>
                )}
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
