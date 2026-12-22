import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, RotateCcw, Sparkles, Target, Trophy, X as XIcon, Zap } from 'lucide-react';
import type { VocabWord } from '@/lib/types';
import {
  MIN_PRACTICE_WORDS,
  bestStreak,
  buildQuiz,
  scoreOf,
  type Answer,
  type QuizMode,
} from '@/lib/practice';
import { cn } from '@/lib/utils';
import { Button, Card, EmptyState, Modal, ProgressBar, Segmented } from '@/components/ui';

const MODES: { value: QuizMode; label: string }[] = [
  { value: 'he2en', label: 'עברית ← אנגלית' },
  { value: 'en2he', label: 'אנגלית ← עברית' },
  { value: 'mixed', label: 'מעורב' },
];

export function PracticeGame({
  open,
  onClose,
  words,
  onMarkLearned,
}: {
  open: boolean;
  onClose: () => void;
  words: readonly VocabWord[];
  onMarkLearned: (ids: string[]) => Promise<void>;
}) {
  const [mode, setMode] = useState<QuizMode>('he2en');
  const [round, setRound] = useState(0); // bumped to reshuffle
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [saving, setSaving] = useState(false);

  const questions = useMemo(
    () => (open ? buildQuiz(words, mode) : []),
    // `round` restarts the game with a fresh shuffle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, words, mode, round],
  );

  const restart = useCallback(() => {
    setIndex(0);
    setPicked(null);
    setAnswers([]);
    setRound((r) => r + 1);
  }, []);

  // A new game whenever the modal opens or the direction changes.
  useEffect(() => {
    setIndex(0);
    setPicked(null);
    setAnswers([]);
  }, [open, mode]);

  const question = questions[index];
  const finished = questions.length > 0 && index >= questions.length;

  const choose = (option: string) => {
    if (picked || !question) return;
    setPicked(option);
    setAnswers((prev) => [
      ...prev,
      { wordId: question.wordId, picked: option, correct: option === question.answer },
    ]);
  };

  const next = () => {
    setPicked(null);
    setIndex((i) => i + 1);
  };

  // Enter advances once an answer is showing; 1-4 pick an option.
  useEffect(() => {
    if (!open || finished || !question) return;
    const onKey = (e: KeyboardEvent) => {
      if (picked) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          next();
        }
        return;
      }
      const n = Number(e.key);
      if (n >= 1 && n <= question.options.length) choose(question.options[n - 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const correctIds = answers.filter((a) => a.correct).map((a) => a.wordId);
  const unlearnedCorrect = correctIds.filter(
    (id) => !words.find((w) => w.id === id)?.learned,
  );

  const markLearned = async () => {
    setSaving(true);
    try {
      await onMarkLearned(unlearnedCorrect);
    } finally {
      setSaving(false);
    }
  };

  const tooFewWords = words.length < MIN_PRACTICE_WORDS;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title="תרגול מילים"
      description={
        tooFewWords || finished ? undefined : `שאלה ${index + 1} מתוך ${questions.length}`
      }
    >
      {tooFewWords ? (
        <EmptyState
          compact
          icon={<Target size={20} />}
          title="צריך עוד קצת מילים"
          message={`כדי לשחק צריך לפחות ${MIN_PRACTICE_WORDS} מילים ברשימה - שלוש מהן משמשות כתשובות המסיחות. חסרות עוד ${MIN_PRACTICE_WORDS - words.length}.`}
        />
      ) : finished ? (
        <Results
          answers={answers}
          words={words}
          pendingLearned={unlearnedCorrect.length}
          saving={saving}
          onMarkLearned={() => void markLearned()}
          onRestart={restart}
          onClose={onClose}
        />
      ) : question ? (
        <div className="flex flex-col gap-5">
          <ProgressBar value={(index / questions.length) * 100} color="#8b5cf6" />

          <div className="flex items-center justify-center gap-2">
            <Segmented value={mode} onChange={setMode} options={MODES} />
          </div>

          <div
            key={`${round}-${index}`}
            className="animate-flip-in rounded-2xl border border-line bg-surface-2/60 px-5 py-8 text-center"
          >
            <p className="text-[11px] font-semibold tracking-wide text-faint uppercase">
              {question.direction === 'he2en' ? 'מה המילה באנגלית?' : 'מה התרגום לעברית?'}
            </p>
            <p
              dir={question.direction === 'he2en' ? 'rtl' : 'ltr'}
              className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink"
            >
              {question.prompt}
            </p>
          </div>

          <div className="grid gap-2.5">
            {question.options.map((option, i) => {
              const isAnswer = option === question.answer;
              const isPicked = option === picked;
              const reveal = picked !== null;
              return (
                <button
                  key={option}
                  onClick={() => choose(option)}
                  disabled={reveal}
                  dir={question.direction === 'he2en' ? 'ltr' : 'rtl'}
                  className={cn(
                    'flex items-center gap-3 rounded-xl border px-4 py-3 text-start transition-all duration-200',
                    'focus-visible:ring-focus disabled:cursor-default',
                    !reveal && 'border-line hover:border-line-strong hover:bg-surface-hover cursor-pointer',
                    reveal && isAnswer && 'border-mint-500/50 bg-mint-500/10',
                    reveal && isPicked && !isAnswer && 'animate-shake border-rose-bad/50 bg-rose-bad/10',
                    reveal && !isAnswer && !isPicked && 'border-line opacity-45',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-6 shrink-0 place-items-center rounded-lg text-[11px] font-bold',
                      reveal && isAnswer && 'bg-mint-500/20 text-mint-500',
                      reveal && isPicked && !isAnswer && 'bg-rose-bad/20 text-rose-bad',
                      (!reveal || (!isAnswer && !isPicked)) && 'bg-surface-hover text-faint',
                    )}
                  >
                    {reveal && isAnswer ? (
                      <Check size={13} />
                    ) : reveal && isPicked ? (
                      <XIcon size={13} />
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                    {option}
                  </span>
                </button>
              );
            })}
          </div>

          {picked ? (
            <div className="animate-pop flex flex-col gap-3">
              {question.word.example ? (
                <p
                  dir="ltr"
                  className="rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5 text-start text-xs leading-relaxed text-muted italic"
                >
                  {question.word.example}
                </p>
              ) : null}
              <Button full onClick={next}>
                {index + 1 === questions.length ? 'לתוצאות' : 'הבא'}
              </Button>
            </div>
          ) : (
            <p className="text-center text-[11px] text-faint">
              אפשר גם להקיש על המקשים 1-{question.options.length}
            </p>
          )}
        </div>
      ) : null}
    </Modal>
  );
}

function Results({
  answers,
  words,
  pendingLearned,
  saving,
  onMarkLearned,
  onRestart,
  onClose,
}: {
  answers: readonly Answer[];
  words: readonly VocabWord[];
  pendingLearned: number;
  saving: boolean;
  onMarkLearned: () => void;
  onRestart: () => void;
  onClose: () => void;
}) {
  const score = scoreOf(answers);
  const right = answers.filter((a) => a.correct).length;
  const streak = bestStreak(answers);
  const missed = answers
    .filter((a) => !a.correct)
    .map((a) => words.find((w) => w.id === a.wordId))
    .filter((w): w is VocabWord => Boolean(w));

  const headline =
    score === 100 ? 'מושלם!' : score >= 70 ? 'יפה מאוד' : score >= 40 ? 'לא רע' : 'יש מה לתרגל';

  return (
    <div className="flex flex-col gap-5">
      <div className="animate-pop flex flex-col items-center gap-3 py-2 text-center">
        <span
          className="grid size-16 place-items-center rounded-2xl"
          style={{ background: '#8b5cf622', color: '#a78bfa' }}
        >
          <Trophy size={28} />
        </span>
        <div>
          <p className="font-display text-2xl font-semibold tracking-tight text-ink">{headline}</p>
          <p className="mt-1 text-sm text-muted">
            {right} מתוך {answers.length} נכונות
          </p>
        </div>
        <p className="gradient-text font-display text-4xl font-bold">{score}%</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card className="flex items-center gap-3 py-3">
          <span
            className="grid size-9 shrink-0 place-items-center rounded-xl"
            style={{ background: '#10b98122', color: '#10b981' }}
          >
            <Zap size={16} />
          </span>
          <div className="min-w-0">
            <p className="text-lg font-semibold text-ink">{streak}</p>
            <p className="truncate text-[11px] text-faint">רצף הכי ארוך</p>
          </div>
        </Card>
        <Card className="flex items-center gap-3 py-3">
          <span
            className="grid size-9 shrink-0 place-items-center rounded-xl"
            style={{ background: '#f43f5e22', color: '#f43f5e' }}
          >
            <Target size={16} />
          </span>
          <div className="min-w-0">
            <p className="text-lg font-semibold text-ink">{missed.length}</p>
            <p className="truncate text-[11px] text-faint">לחזור עליהן</p>
          </div>
        </Card>
      </div>

      {missed.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold text-muted">המילים שפספסת</p>
          <div className="flex flex-col gap-1.5">
            {missed.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5"
              >
                <span dir="ltr" className="truncate text-sm font-semibold text-ink">
                  {w.word}
                </span>
                <span className="truncate text-xs text-muted">{w.translation}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        {pendingLearned > 0 ? (
          <Button
            full
            icon={<Sparkles size={15} />}
            loading={saving}
            onClick={onMarkLearned}
          >
            סמן {pendingLearned} מילים שענית נכון כנלמדות
          </Button>
        ) : null}
        {/* Grid, not flex: Button is shrink-0, so two w-full buttons in a
            flex row overflow instead of sharing the width. */}
        <div className="grid grid-cols-2 gap-2">
          <Button full variant="secondary" icon={<RotateCcw size={15} />} onClick={onRestart}>
            סיבוב נוסף
          </Button>
          <Button full variant="ghost" onClick={onClose}>
            סגור
          </Button>
        </div>
      </div>
    </div>
  );
}
