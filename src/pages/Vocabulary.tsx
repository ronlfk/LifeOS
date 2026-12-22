import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  GraduationCap,
  Languages,
  Pencil,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useData } from '@/context/DataContext';
import { useToast } from '@/context/ToastContext';
import { createWord, deleteWord, updateWord } from '@/services/firestore';
import { WORD_CATEGORIES, type VocabWord, type WordCategory } from '@/lib/types';
import { WORD_CATEGORY_META, pct, todayKey } from '@/lib/utils';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  ProgressBar,
  Segmented,
  Select,
  StatCard,
  Textarea,
  PageHeader,
} from '@/components/ui';
import { PracticeGame } from '@/components/vocabulary/PracticeGame';
import { MIN_PRACTICE_WORDS } from '@/lib/practice';

type StatusFilter = 'learning' | 'learned' | 'all';

interface WordForm {
  word: string;
  translation: string;
  example: string;
  notes: string;
  category: WordCategory;
}

const EMPTY_FORM: WordForm = {
  word: '',
  translation: '',
  example: '',
  notes: '',
  category: 'general',
};

export default function Vocabulary() {
  const { user } = useAuth();
  const { words } = useData();
  const toast = useToast();

  const [status, setStatus] = useState<StatusFilter>('learning');
  const [category, setCategory] = useState<WordCategory | 'all'>('all');
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<VocabWord | null>(null);
  const [form, setForm] = useState<WordForm>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<VocabWord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [practiceOpen, setPracticeOpen] = useState(false);

  const learnedCount = words.filter((w) => w.learned).length;
  const learningCount = words.length - learnedCount;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return words.filter((w) => {
      if (status === 'learning' && w.learned) return false;
      if (status === 'learned' && !w.learned) return false;
      if (category !== 'all' && w.category !== category) return false;
      if (!q) return true;
      return (
        w.word.toLowerCase().includes(q) ||
        w.translation.toLowerCase().includes(q) ||
        w.example.toLowerCase().includes(q)
      );
    });
  }, [words, status, category, search]);

  const openNew = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (w: VocabWord) => {
    setEditing(w);
    setForm({
      word: w.word,
      translation: w.translation,
      example: w.example ?? '',
      notes: w.notes ?? '',
      category: w.category ?? 'general',
    });
    setFormError('');
    setFormOpen(true);
  };

  const save = async () => {
    if (!user) return;
    const word = form.word.trim();
    const translation = form.translation.trim();
    if (!word) return setFormError('הזן את המילה באנגלית.');
    if (!translation) return setFormError('הזן את התרגום לעברית.');

    const duplicate = words.find(
      (w) => w.id !== editing?.id && w.word.trim().toLowerCase() === word.toLowerCase(),
    );
    if (duplicate) return setFormError(`"${word}" כבר נמצאת ברשימה שלך.`);

    setSaving(true);
    setFormError('');
    try {
      const payload = {
        word,
        translation,
        example: form.example.trim(),
        notes: form.notes.trim(),
        category: form.category,
      };
      if (editing) {
        await updateWord(user.uid, editing.id, payload);
        toast.success('המילה עודכנה', word);
      } else {
        await createWord(user.uid, { ...payload, learned: false, learnedAt: null });
        toast.success('המילה נוספה', `${word} - ${translation}`);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'לא הצלחנו לשמור את המילה.');
    } finally {
      setSaving(false);
    }
  };

  const toggleLearned = async (w: VocabWord) => {
    if (!user) return;
    const next = !w.learned;
    try {
      await updateWord(user.uid, w.id, { learned: next, learnedAt: next ? todayKey() : null });
      if (next) toast.success('יפה, מילה שנלמדה', w.word);
    } catch {
      toast.error('לא הצלחנו לעדכן את המילה');
    }
  };

  const markManyLearned = async (ids: string[]) => {
    if (!user || ids.length === 0) return;
    try {
      await Promise.all(
        ids.map((id) => updateWord(user.uid, id, { learned: true, learnedAt: todayKey() })),
      );
      toast.success(
        'עודכן',
        `${ids.length === 1 ? 'מילה אחת סומנה' : `${ids.length} מילים סומנו`} כנלמדות.`,
      );
    } catch {
      toast.error('לא הצלחנו לעדכן את המילים');
    }
  };

  const confirmDelete = async () => {
    if (!user || !deleteTarget) return;
    setDeleting(true);
    try {
      await deleteWord(user.uid, deleteTarget.id);
      toast.success('המילה נמחקה', deleteTarget.word);
      setDeleteTarget(null);
    } catch {
      toast.error('לא הצלחנו למחוק את המילה');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="אוצר מילים באנגלית"
        subtitle="המילים שאתה עוד לא יודע, התרגום שלהן ומה שכבר נכנס לראש."
        action={
          <div className="flex gap-2">
            <Button
              variant="secondary"
              icon={<Play size={15} />}
              disabled={words.length < MIN_PRACTICE_WORDS}
              title={
                words.length < MIN_PRACTICE_WORDS
                  ? `צריך לפחות ${MIN_PRACTICE_WORDS} מילים כדי לתרגל`
                  : undefined
              }
              onClick={() => setPracticeOpen(true)}
            >
              תרגול
            </Button>
            <Button icon={<Plus size={16} />} onClick={openNew}>
              מילה חדשה
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="סך המילים"
          value={words.length}
          icon={<Languages size={17} />}
          accent="#8b5cf6"
          deltaLabel={words.length === 0 ? 'עוד לא הוספת מילים' : `${words.length === 1 ? 'מילה אחת' : `${words.length} מילים`} ברשימה`}
        />
        <StatCard
          label="ללמידה"
          value={learningCount}
          icon={<BookOpen size={17} />}
          accent="#f59e0b"
          deltaLabel={learningCount === 0 ? 'הכל נלמד' : 'מחכות לך'}
        />
        <StatCard
          label="נלמדו"
          value={learnedCount}
          icon={<GraduationCap size={17} />}
          accent="#10b981"
          deltaLabel={learnedCount === 0 ? 'עוד אף אחת' : 'כל הכבוד'}
        />
        <StatCard
          label="אחוז שנלמד"
          value={`${pct(learnedCount, Math.max(words.length, 1))}%`}
          icon={<Sparkles size={17} />}
          accent="#38bdf8"
          footer={<ProgressBar value={pct(learnedCount, Math.max(words.length, 1))} color="#10b981" />}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { value: 'learning', label: 'ללמידה' },
            { value: 'learned', label: 'נלמדו' },
            { value: 'all', label: 'הכל' },
          ]}
        />
        <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
          <span className="pointer-events-none absolute top-1/2 start-3 -translate-y-1/2 text-faint">
            <Search size={15} />
          </span>
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="חיפוש מילה או תרגום"
            aria-label="חיפוש מילה"
            className="ps-9"
          />
        </div>
        <Select
          value={category}
          onChange={(e) => setCategory(e.target.value as WordCategory | 'all')}
          aria-label="סינון לפי קטגוריה"
          className="sm:max-w-xs"
        >
          <option value="all">כל הקטגוריות</option>
          {WORD_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {WORD_CATEGORY_META[c].label}
            </option>
          ))}
        </Select>
        <span className="ms-auto text-xs text-faint">
          {filtered.length} {filtered.length === 1 ? 'מילה' : 'מילים'}
        </span>
      </div>

      {words.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Languages size={22} />}
            title="הרשימה עוד ריקה"
            message="כל פעם שאתה נתקל במילה באנגלית שאתה לא מכיר - הוסף אותה כאן עם התרגום, ותסמן אותה כנלמדה כשהיא נכנסת לראש."
            action={
              <Button icon={<Plus size={15} />} onClick={openNew}>
                הוסף את המילה הראשונה
              </Button>
            }
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            compact
            icon={<Search size={20} />}
            title="שום מילה לא תואמת לסינון"
            message="נסה סטטוס, קטגוריה או חיפוש אחרים."
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((w) => {
            const meta = WORD_CATEGORY_META[w.category] ?? WORD_CATEGORY_META.general;
            return (
              <Card key={w.id} hover className="flex flex-col gap-3">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p
                      dir="ltr"
                      className="truncate font-display text-xl font-semibold tracking-tight text-ink"
                    >
                      {w.word}
                    </p>
                    <p className="mt-1 truncate text-sm text-muted">{w.translation}</p>
                  </div>
                  <Badge color={meta.color} tint={meta.tint} dot>
                    {meta.label}
                  </Badge>
                </div>

                {w.example ? (
                  <p
                    dir="ltr"
                    className="rounded-xl border border-line bg-surface-2/60 px-3 py-2 text-start text-[12px] leading-relaxed text-muted italic"
                  >
                    {w.example}
                  </p>
                ) : null}

                {w.notes ? <p className="text-[12px] leading-relaxed text-faint">{w.notes}</p> : null}

                <div className="mt-auto flex items-center gap-1.5 pt-1">
                  <Button
                    size="sm"
                    variant={w.learned ? 'secondary' : 'primary'}
                    icon={w.learned ? <Undo2 size={14} /> : <Check size={14} />}
                    onClick={() => void toggleLearned(w)}
                  >
                    {w.learned ? 'החזר ללמידה' : 'יודע את זה'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Pencil size={14} />}
                    aria-label="ערוך מילה"
                    onClick={() => openEdit(w)}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Trash2 size={14} />}
                    aria-label="מחק מילה"
                    className="text-rose-bad hover:bg-rose-bad/10"
                    onClick={() => setDeleteTarget(w)}
                  />
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'עריכת מילה' : 'מילה חדשה'}
        description={editing ? undefined : 'מילה באנגלית שנתקלת בה ורוצה לזכור.'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              ביטול
            </Button>
            <Button onClick={() => void save()} loading={saving}>
              {editing ? 'שמור שינויים' : 'הוסף מילה'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="המילה באנגלית" required htmlFor="word-en">
              <Input
                id="word-en"
                dir="ltr"
                autoFocus
                placeholder="resilience"
                value={form.word}
                onChange={(e) => setForm({ ...form, word: e.target.value })}
              />
            </Field>
            <Field label="תרגום לעברית" required htmlFor="word-he">
              <Input
                id="word-he"
                placeholder="חוסן, עמידות"
                value={form.translation}
                onChange={(e) => setForm({ ...form, translation: e.target.value })}
              />
            </Field>
          </div>

          <Field label="משפט לדוגמה" hint="לא חובה" htmlFor="word-example">
            <Textarea
              id="word-example"
              dir="ltr"
              rows={2}
              placeholder="Her resilience got the team through a hard quarter."
              value={form.example}
              onChange={(e) => setForm({ ...form, example: e.target.value })}
            />
          </Field>

          <Field label="קטגוריה" htmlFor="word-category">
            <Select
              id="word-category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as WordCategory })}
            >
              {WORD_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {WORD_CATEGORY_META[c].label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="הערה" hint="לא חובה" htmlFor="word-notes">
            <Input
              id="word-notes"
              placeholder="איך לזכור, איפה נתקלת בה..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </Field>

          {formError ? (
            <p className="rounded-xl border border-rose-bad/35 bg-rose-bad/8 px-3.5 py-2.5 text-xs text-rose-bad">
              {formError}
            </p>
          ) : null}
        </div>
      </Modal>

      <PracticeGame
        open={practiceOpen}
        onClose={() => setPracticeOpen(false)}
        words={words}
        onMarkLearned={markManyLearned}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
        title="למחוק את המילה הזו?"
        message={`"${deleteTarget?.word ?? ''}" תימחק מאוצר המילים שלך לצמיתות.`}
        loading={deleting}
      />
    </div>
  );
}
