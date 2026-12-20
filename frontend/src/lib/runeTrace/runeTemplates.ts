export type Point = { x: number; y: number };

export type RuneTemplate = {
  id: string;
  strokes: Point[][];
};

const circlePoints = (radius: number, count: number, cx = 0.5, cy = 0.5): Point[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
    };
  });

export const runeTemplates: Record<string, RuneTemplate> = {
  fireball_rune_v1: {
    id: "fireball_rune_v1",
    strokes: [
      circlePoints(0.28, 48),
      [
        { x: 0.5, y: 0.18 },
        { x: 0.64, y: 0.48 },
        { x: 0.5, y: 0.82 },
        { x: 0.36, y: 0.48 },
        { x: 0.5, y: 0.18 },
      ],
      [
        { x: 0.43, y: 0.45 },
        { x: 0.58, y: 0.45 },
        { x: 0.49, y: 0.62 },
        { x: 0.62, y: 0.62 },
      ],
    ],
  },
};
