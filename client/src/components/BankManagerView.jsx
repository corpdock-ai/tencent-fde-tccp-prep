import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Upload,
  Search,
  Edit3,
  Trash2,
  Database,
  X,
  Check,
} from 'lucide-react';
import { api } from '../api';

const EMPTY_FORM = {
  questionCode: '',
  chapterId: 1,
  section: '',
  keyPoint: '',
  type: 'single',
  difficulty: 2,
  question: '',
  optA: '',
  optB: '',
  optC: '',
  optD: '',
  answer: 'A',
  explanation: '',
};

export default function BankManagerView({ chapters, onBankUpdated }) {
  const [questions, setQuestions] = useState([]);
  const [chapterFilter, setChapterFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errorMsg, setErrorMsg] = useState('');

  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importResult, setImportResult] = useState(null);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getQuestions({
        chapter: chapterFilter,
        source: sourceFilter,
        search,
      });
      setQuestions(data.questions || []);
    } finally {
      setLoading(false);
    }
  }, [chapterFilter, sourceFilter, search]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEdit = (q) => {
    setEditingId(q.id);
    setForm({
      questionCode: q.questionCode,
      chapterId: q.chapterId,
      section: q.section || '',
      keyPoint: q.keyPoint || '',
      type: q.type,
      difficulty: q.difficulty || 2,
      question: q.question,
      optA: q.options.A || '',
      optB: q.options.B || '',
      optC: q.options.C || '',
      optD: q.options.D || '',
      answer: q.answer,
      explanation: q.explanation || '',
    });
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const payload = {
      questionCode: form.questionCode,
      chapterId: Number(form.chapterId),
      section: form.section,
      keyPoint: form.keyPoint,
      type: form.type,
      difficulty: Number(form.difficulty),
      question: form.question,
      options: {
        A: form.optA,
        B: form.optB,
        C: form.optC,
        D: form.optD,
      },
      answer: form.answer,
      explanation: form.explanation,
    };

    try {
      if (editingId) {
        await api.updateQuestion(editingId, payload);
      } else {
        await api.createQuestion(payload);
      }
      setModalOpen(false);
      loadQuestions();
      onBankUpdated?.();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleDelete = async (q) => {
    if (!window.confirm(`删除 ${q.questionCode} 会同时删除关联答题记录并影响包含它的套卷，确认继续吗？`)) return;
    await api.deleteQuestion(q.id);
    loadQuestions();
    onBankUpdated?.();
  };

  const handleImport = async () => {
    setImportResult(null);
    try {
      const parsed = JSON.parse(importText);
      const arr = Array.isArray(parsed) ? parsed : parsed.questions;
      const res = await api.importQuestions(arr);
      setImportResult(res);
      loadQuestions();
      onBankUpdated?.();
    } catch (err) {
      setImportResult({ added: 0, updated: 0, errors: [`JSON 解析失败: ${err.message}`] });
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-bold text-slate-900">
              本地 SQLite 题库管理（当前显示 {questions.length} 题）
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            数据持久化存储在 <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono">data/fde_exam.db</code>，每道题拥有唯一标识（如 <code className="bg-slate-100 px-1 rounded font-mono">OFF-001</code>、<code className="bg-slate-100 px-1 rounded font-mono">CH03-041</code>），支持随时新增与批量 JSON 导入
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => {
              setImportText('');
              setImportResult(null);
              setImportOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> 批量导入 JSON
          </button>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0052D9] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> 新增题目
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white p-4 border border-slate-200/80 shadow-xs flex flex-wrap items-center gap-2.5">
        <select
          value={chapterFilter}
          onChange={(e) => setChapterFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium"
        >
          <option value="all">全部章节</option>
          {chapters.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.code} {c.title}
            </option>
          ))}
        </select>

        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium"
        >
          <option value="all">全部来源</option>
          <option value="revision_202612">新版考点专项</option>
          <option value="official_mock">模拟样题整理</option>
          <option value="expanded_v2">精品扩充题</option>
          <option value="curated_v1">核心原题库</option>
          <option value="advanced_v1">后五章高阶题</option>
          <option value="custom">自定义新增</option>
          <option value="archived">旧版归档（前五章高阶题）</option>
        </select>

        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="按题号标识 / 题干 / 知识点搜索..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {sourceFilter === 'archived' && (
        <p className="text-xs leading-5 text-slate-500">
          旧版前五章高阶题仅供查阅，不计入当前题量和组卷。删除题目会同时删除关联的作答记录。
        </p>
      )}

      {/* Table */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-3 px-4 w-28">唯一标识</th>
                <th className="py-3 px-3 w-44">所属章节 / 小节</th>
                <th className="py-3 px-3 w-16">题型</th>
                <th className="py-3 px-3">题干与考点</th>
                <th className="py-3 px-3 w-20">答案</th>
                <th className="py-3 px-4 w-24 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    加载中...
                  </td>
                </tr>
              ) : !questions.length ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    {sourceFilter === 'archived' ? '当前筛选范围内没有归档题。' : '没有匹配的题目。'}
                  </td>
                </tr>
              ) : (
                questions.map((q) => (
                  <tr key={q.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 font-mono font-bold text-slate-800">
                      {q.questionCode}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-700">
                        {q.chapterCode} {q.chapterTitle}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[170px]">
                        {q.section}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                          q.type === 'single'
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-indigo-50 text-indigo-700'
                        }`}
                      >
                        {q.type === 'single' ? '单选' : '多选'}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="text-slate-800 line-clamp-2">{q.question}</div>
                      {q.keyPoint && (
                        <div className="text-[11px] text-blue-600 mt-0.5">考点：{q.keyPoint}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-emerald-700">{q.answer}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEdit(q)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                          title="编辑"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(q)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="删除"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? '编辑题目' : '新增题目到 SQLite 题库'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  唯一标识（留空自动生成）
                </label>
                <input
                  type="text"
                  placeholder="如 CH03-041"
                  value={form.questionCode}
                  onChange={(e) => setForm({ ...form, questionCode: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">所属章节</label>
                <select
                  value={form.chapterId}
                  onChange={(e) => setForm({ ...form, chapterId: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                >
                  {chapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">题型</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                >
                  <option value="single">单选题</option>
                  <option value="multiple">多选题</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">章节小节</label>
                <input
                  type="text"
                  placeholder="如 3.4 Agent Loop 与退出条件"
                  value={form.section}
                  onChange={(e) => setForm({ ...form, section: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">核心考点标签</label>
                <input
                  type="text"
                  placeholder="如 Harness 五件套"
                  value={form.keyPoint}
                  onChange={(e) => setForm({ ...form, keyPoint: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">题干 *</label>
              <textarea
                required
                rows={2}
                value={form.question}
                onChange={(e) => setForm({ ...form, question: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {['A', 'B', 'C', 'D'].map((opt) => (
                <div key={opt}>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    选项 {opt} *
                  </label>
                  <input
                    required
                    type="text"
                    value={form[`opt${opt}`]}
                    onChange={(e) => setForm({ ...form, [`opt${opt}`]: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  正确答案 *（多选用逗号分隔，如 A,C,D）
                </label>
                <input
                  required
                  type="text"
                  value={form.answer}
                  onChange={(e) => setForm({ ...form, answer: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">难度 (1~3)</label>
                <select
                  value={form.difficulty}
                  onChange={(e) => setForm({ ...form, difficulty: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                >
                  <option value={1}>1 - 基础</option>
                  <option value={2}>2 - 标准</option>
                  <option value={3}>3 - 进阶</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">答案解析</label>
              <textarea
                rows={3}
                value={form.explanation}
                onChange={(e) => setForm({ ...form, explanation: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-[#0052D9] px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" /> 保存到 SQLite
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk JSON Import Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">批量导入 JSON 新题</h3>
              <button
                onClick={() => setImportOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              粘贴题目 JSON 数组（支持按 <code className="bg-slate-100 px-1 rounded">question_code</code> 幂等更新或新增）：
            </p>
            <textarea
              rows={10}
              placeholder={`[\n  {\n    "question_code": "CUSTOM-001",\n    "chapter": 3,\n    "section": "3.3 Harness 五件套",\n    "keyPoint": "输入输出契约",\n    "type": "single",\n    "question": "...",\n    "options": { "A": "...", "B": "...", "C": "...", "D": "..." },\n    "answer": "B",\n    "explanation": "..."\n  }\n]`}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              className="w-full rounded-xl border border-slate-200 p-3 text-xs font-mono"
            />
            {importResult && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                <div className="font-semibold text-emerald-700">
                  导入完成：新增 {importResult.added} 题，更新 {importResult.updated} 题
                </div>
                {importResult.errors?.length > 0 && (
                  <div className="text-rose-600">{importResult.errors.join('；')}</div>
                )}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setImportOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                关闭
              </button>
              <button
                onClick={handleImport}
                disabled={!importText.trim()}
                className="rounded-xl bg-[#0052D9] px-5 py-2 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                执行导入
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
