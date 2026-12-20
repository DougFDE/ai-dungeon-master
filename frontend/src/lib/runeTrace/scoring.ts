import type { Point, RuneTemplate } from "./runeTemplates";

export type RuneScoreBreakdown = {
  accuracy: number;
  completion: number;
  speed: number;
  score: number;
  success: boolean;
};

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

const flatten = (strokes: Point[][]): Point[] => strokes.flat();

// Score a player's rune trace against the template by accuracy, completion, and speed, returning a breakdown plus a 0-100 final score and success flag.
export function scoreRuneTrace(params: {
  template: RuneTemplate;
  drawnStrokes: Point[][];
  timeLimitMs: number;
  remainingMs: number;
  accuracyWeight: number;
  completionWeight: number;
  speedWeight: number;
}) : RuneScoreBreakdown {
  const templatePoints = flatten(params.template.strokes);
  const drawnPoints = flatten(params.drawnStrokes);

  if (drawnPoints.length === 0) {
    return {
      accuracy: 0,
      completion: 0,
      speed: 0,
      score: 0,
      success: false,
    };
  }

  const threshold = 0.08;

  const completionHits = templatePoints.filter((target) =>
    drawnPoints.some((drawn) => distance(target, drawn) <= threshold),
  ).length;
  const completion = Math.round((completionHits / templatePoints.length) * 100);

  const accurateDrawn = drawnPoints.filter((drawn) =>
    templatePoints.some((target) => distance(target, drawn) <= threshold),
  ).length;
  const accuracy = Math.round((accurateDrawn / drawnPoints.length) * 100);

  const speed = Math.max(0, Math.min(100, Math.round((params.remainingMs / params.timeLimitMs) * 100)));

  const score = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        accuracy * params.accuracyWeight +
          completion * params.completionWeight +
          speed * params.speedWeight,
      ),
    ),
  );

  return {
    accuracy,
    completion,
    speed,
    score,
    success: score >= 40,
  };
}
