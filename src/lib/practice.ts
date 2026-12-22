import type { VocabWord } from './types';

export type QuizDirection = 'he2en' | 'en2he';
export type QuizMode = QuizDirection | 'mixed';

export const QUIZ_LENGTH = 10;

/** Three distractors plus the answer, so a round needs four distinct words. */
export const MIN_PRACTICE_WORDS = 4;

export interface QuizQuestion {
  wordId: string;
  direction: QuizDirection;
  prompt: string;
  answer: string;
  options: string[];
  word: VocabWord;
}

export interface Answer {
  wordId: string;
  picked: string;
  correct: boolean;
}

function shuffle<T>(input: readonly T[]): T[] {
  const a = [...input];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function buildQuiz(
  words: readonly VocabWord[],
  mode: QuizMode,
  length: number = QUIZ_LENGTH,
): QuizQuestion[] {
  if (words.length < MIN_PRACTICE_WORDS) return [];

  // Words still being learned come first; learned ones only fill the round.
  const pool = [
    ...shuffle(words.filter((w) => !w.learned)),
    ...shuffle(words.filter((w) => w.learned)),
  ].slice(0, length);

  return pool.map((word) => {
    const direction: QuizDirection =
      mode === 'mixed' ? (Math.random() < 0.5 ? 'he2en' : 'en2he') : mode;
    const valueOf = (w: VocabWord) => (direction === 'he2en' ? w.word : w.translation).trim();

    const answer = valueOf(word);
    const prompt = (direction === 'he2en' ? word.translation : word.word).trim();

    // Dedupe by value, not by id: two words may share a translation.
    const distractors = shuffle([
      ...new Set(
        words
          .filter((w) => w.id !== word.id)
          .map(valueOf)
          .filter((v) => v && v.toLowerCase() !== answer.toLowerCase()),
      ),
    ]).slice(0, 3);

    return {
      wordId: word.id,
      direction,
      prompt,
      answer,
      options: shuffle([answer, ...distractors]),
      word,
    };
  });
}

export function scoreOf(answers: readonly Answer[]): number {
  if (answers.length === 0) return 0;
  return Math.round((answers.filter((a) => a.correct).length / answers.length) * 100);
}

/** Longest run of correct answers in the round. */
export function bestStreak(answers: readonly Answer[]): number {
  let best = 0;
  let run = 0;
  for (const a of answers) {
    run = a.correct ? run + 1 : 0;
    if (run > best) best = run;
  }
  return best;
}
