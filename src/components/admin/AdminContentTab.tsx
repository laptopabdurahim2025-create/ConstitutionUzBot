import React, { useEffect, useState } from 'react';
import { Badge, Button, Card, Dialog, Input, Modal, Select, Skeleton, Tabs } from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { getTranslations } from '@/locales';
import type { ConstitutionArticle, ConstitutionChapter, ConstitutionSection } from '@/types';

interface AdminQuestion {
  id: number;
  quizId: number | null;
  sectionId: number | null;
  articleNumber: number | null;
  difficulty: 'easy' | 'medium' | 'hard';
  promptUz: string;
  promptRu: string;
  promptEn: string;
  explanationUz: string;
  explanationRu: string;
  explanationEn: string;
  options: Array<{ id?: number; textUz: string; textRu: string; textEn: string; isCorrect: boolean }>;
}

export const AdminContentTab: React.FC = () => {
  const { preferences, admin, pushToast } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  const [entity, setEntity] = useState<'articles' | 'sections' | 'chapters' | 'questions'>('articles');
  const [loading, setLoading] = useState(true);
  const [articlesList, setArticlesList] = useState<ConstitutionArticle[]>([]);
  const [sectionsList, setSectionsList] = useState<ConstitutionSection[]>([]);
  const [chaptersList, setChaptersList] = useState<ConstitutionChapter[]>([]);
  const [questionsList, setQuestionsList] = useState<AdminQuestion[]>([]);

  const [editArticle, setEditArticle] = useState<ConstitutionArticle | null>(null);
  const [editQuestion, setEditQuestion] = useState<AdminQuestion | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ entity: string; id: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [filterArt, setFilterArt] = useState('');

  const canDelete = admin?.permissions.includes('content.delete') || admin?.permissions.includes('quiz.delete');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [arts, secs, chaps, qzs] = await Promise.all([
        apiClient.adminManageContent({ entity: 'article', action: 'list' }) as Promise<{ items: ConstitutionArticle[] }>,
        apiClient.adminManageContent({ entity: 'section', action: 'list' }) as Promise<{ items: ConstitutionSection[] }>,
        apiClient.adminManageContent({ entity: 'chapter', action: 'list' }) as Promise<{ items: ConstitutionChapter[] }>,
        apiClient.adminManageContent({ entity: 'quiz', action: 'list' }) as Promise<{ questions: AdminQuestion[] }>,
      ]);
      setArticlesList(arts.items);
      setSectionsList(secs.items);
      setChaptersList(chaps.items);
      setQuestionsList(qzs.questions);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const saveArticle = async () => {
    if (!editArticle) return;
    setSaving(true);
    try {
      await apiClient.adminManageContent({
        entity: 'article',
        action: 'save',
        ...editArticle,
        changeSummary: 'Updated via Admin CMS',
      });
      setEditArticle(null);
      pushToast('success', t.settings.saved);
      loadAll();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setSaving(false);
    }
  };

  const saveQuestion = async () => {
    if (!editQuestion) return;
    setSaving(true);
    try {
      await apiClient.adminManageContent({
        entity: 'question',
        action: 'save',
        ...editQuestion,
      });
      setEditQuestion(null);
      pushToast('success', t.settings.saved);
      loadAll();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await apiClient.adminManageContent({
        entity: deleteTarget.entity,
        action: 'delete',
        ...(deleteTarget.entity === 'article' ? { articleNumber: deleteTarget.id } : { id: deleteTarget.id }),
      });
      setDeleteTarget(null);
      pushToast('success', t.settings.saved);
      loadAll();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setSaving(false);
    }
  };

  const filteredArticles = filterArt.trim()
    ? articlesList.filter(
        (a) => String(a.articleNumber).includes(filterArt.trim()) || a.bodyUz.toLowerCase().includes(filterArt.toLowerCase()),
      )
    : articlesList.slice(0, 30);

  return (
    <div className="space-y-4">
      <Tabs
        tabs={[
          { id: 'articles', label: `${t.home.articles} (${articlesList.length})`, icon: 'FileText' },
          { id: 'questions', label: `Quiz (${questionsList.length})`, icon: 'Brain' },
          { id: 'sections', label: `${t.home.sections} (${sectionsList.length})`, icon: 'Library' },
          { id: 'chapters', label: `${t.home.chapters} (${chaptersList.length})`, icon: 'BookMarked' },
        ]}
        active={entity}
        onChange={(id) => setEntity(id as typeof entity)}
      />

      {loading ? (
        <Skeleton className="h-52" />
      ) : entity === 'articles' ? (
        <div className="space-y-3">
          <Input
            value={filterArt}
            onChange={(e) => setFilterArt(e.target.value)}
            placeholder="Filter by article # or text..."
          />
          {filteredArticles.map((art) => (
            <Card key={art.articleNumber} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="navy">{art.titleUz}</Badge>
                  <Badge variant={art.status === 'published' ? 'success' : 'warning'}>{art.status}</Badge>
                </div>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{art.bodyUz}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button variant="outline" size="sm" icon="Edit3" onClick={() => setEditArticle({ ...art })}>
                  {t.common.edit}
                </Button>
                {canDelete && (
                  <Button
                    variant="danger"
                    size="sm"
                    icon="Trash2"
                    onClick={() => setDeleteTarget({ entity: 'article', id: art.articleNumber })}
                  />
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : entity === 'questions' ? (
        <div className="space-y-3">
          <Button
            variant="primary"
            size="sm"
            icon="Plus"
            onClick={() =>
              setEditQuestion({
                id: 0,
                quizId: 1,
                sectionId: 1,
                articleNumber: 1,
                difficulty: 'medium',
                promptUz: '',
                promptRu: '',
                promptEn: '',
                explanationUz: '',
                explanationRu: '',
                explanationEn: '',
                options: [
                  { textUz: '', textRu: '', textEn: '', isCorrect: true },
                  { textUz: '', textRu: '', textEn: '', isCorrect: false },
                  { textUz: '', textRu: '', textEn: '', isCorrect: false },
                  { textUz: '', textRu: '', textEn: '', isCorrect: false },
                ],
              })
            }
          >
            {t.admin.newQuestion}
          </Button>
          {questionsList.slice(0, 30).map((q) => (
            <Card key={q.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="blue">#{q.id}</Badge>
                  <Badge variant="gold">{q.difficulty}</Badge>
                  {q.articleNumber && <Badge variant="neutral">{q.articleNumber}-modda</Badge>}
                </div>
                <p className="text-xs font-medium">{q.promptUz}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button variant="outline" size="sm" icon="Edit3" onClick={() => setEditQuestion({ ...q })} />
                {canDelete && (
                  <Button variant="danger" size="sm" icon="Trash2" onClick={() => setDeleteTarget({ entity: 'question', id: q.id })} />
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : entity === 'sections' ? (
        <div className="space-y-2">
          {sectionsList.map((s) => (
            <Card key={s.sectionNumber} className="flex items-center justify-between py-3">
              <div>
                <p className="text-sm font-semibold">{s.titleUz}</p>
                <p className="text-xs text-[var(--text-muted)]">{s.titleEn}</p>
              </div>
              <Badge variant={s.isPublished ? 'success' : 'warning'}>{s.romanNumeral}</Badge>
            </Card>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {chaptersList.map((c) => (
            <Card key={c.chapterNumber} className="flex items-center justify-between py-3">
              <div>
                <p className="text-sm font-semibold">{c.titleUz}</p>
                <p className="text-xs text-[var(--text-muted)]">Section {c.sectionId}</p>
              </div>
              <Badge variant="blue">{c.romanNumeral}</Badge>
            </Card>
          ))}
        </div>
      )}

      {/* Article Editor Modal */}
      <Modal
        open={Boolean(editArticle)}
        onClose={() => setEditArticle(null)}
        title={editArticle ? `Edit ${editArticle.titleUz}` : ''}
      >
        {editArticle && (
          <div className="space-y-3">
            <Select
              label="Status"
              value={editArticle.status || 'published'}
              onChange={(e) =>
                setEditArticle({ ...editArticle, status: e.target.value as 'published' | 'draft' | 'archived' })
              }
              options={[
                { value: 'published', label: 'Published' },
                { value: 'draft', label: 'Draft' },
                { value: 'archived', label: 'Archived' },
              ]}
            />
            <div className="space-y-1">
              <label className="text-xs font-medium">Body (UZ)</label>
              <textarea
                rows={6}
                value={editArticle.bodyUz}
                onChange={(e) => setEditArticle({ ...editArticle, bodyUz: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditArticle(null)}>
                {t.common.cancel}
              </Button>
              <Button variant="primary" size="sm" loading={saving} onClick={saveArticle}>
                {t.admin.saveArticle}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Question Editor Modal */}
      <Modal open={Boolean(editQuestion)} onClose={() => setEditQuestion(null)} title={t.admin.newQuestion}>
        {editQuestion && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <Select
                label={t.quiz.difficulty}
                value={editQuestion.difficulty}
                onChange={(e) =>
                  setEditQuestion({ ...editQuestion, difficulty: e.target.value as 'easy' | 'medium' | 'hard' })
                }
                options={[
                  { value: 'easy', label: 'Easy' },
                  { value: 'medium', label: 'Medium' },
                  { value: 'hard', label: 'Hard' },
                ]}
              />
              <Input
                label="Article #"
                type="number"
                value={String(editQuestion.articleNumber || '')}
                onChange={(e) => setEditQuestion({ ...editQuestion, articleNumber: Number(e.target.value) || 1 })}
              />
            </div>
            <Input
              label="Prompt (UZ)"
              value={editQuestion.promptUz}
              onChange={(e) => setEditQuestion({ ...editQuestion, promptUz: e.target.value })}
            />
            <Input
              label="Explanation (UZ)"
              value={editQuestion.explanationUz}
              onChange={(e) => setEditQuestion({ ...editQuestion, explanationUz: e.target.value })}
            />
            <div className="space-y-2">
              <p className="font-semibold">Options (mark correct):</p>
              {editQuestion.options.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correctOpt"
                    checked={opt.isCorrect}
                    onChange={() =>
                      setEditQuestion({
                        ...editQuestion,
                        options: editQuestion.options.map((o, i) => ({ ...o, isCorrect: i === idx })),
                      })
                    }
                  />
                  <div className="flex-1">
                    <Input
                      value={opt.textUz}
                      placeholder={`Option ${idx + 1} (UZ)`}
                      onChange={(e) =>
                        setEditQuestion({
                          ...editQuestion,
                          options: editQuestion.options.map((o, i) => (i === idx ? { ...o, textUz: e.target.value } : o)),
                        })
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setEditQuestion(null)}>
                {t.common.cancel}
              </Button>
              <Button variant="primary" size="sm" loading={saving} onClick={saveQuestion}>
                {t.common.save}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title={t.common.delete}
        description={t.admin.confirmDelete}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        danger
        loading={saving}
      />
    </div>
  );
};
