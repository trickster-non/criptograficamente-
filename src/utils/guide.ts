import type { ChestData } from '../data/mapData';

// Centro do portal de saída (tiles 14 e 15 da linha 1).
export const EXIT_POINT = { label: 'Portal de saída', col: 14.5, row: 1 } as const;

export type GuideTarget = {
  label: string;
  /** Ângulo em graus no sistema da tela (0 = direita, 90 = baixo). */
  angle: number;
  /** Direção por extenso, para leitores de tela e legendas. */
  direction: string;
  isExit: boolean;
};

const DIRECTIONS = [
  'à direita',
  'abaixo à direita',
  'abaixo',
  'abaixo à esquerda',
  'à esquerda',
  'acima à esquerda',
  'acima',
  'acima à direita',
];

export function directionLabel(angle: number): string {
  const index = ((Math.round(angle / 45) % 8) + 8) % 8;
  return DIRECTIONS[index];
}

/** Seta de um ponto do mapa até o próximo baú; sem baú, aponta para o portal. */
export function guideTo(fromCol: number, fromRow: number, next: ChestData | undefined): GuideTarget {
  const target = next ? { label: next.label, col: next.col, row: next.row } : EXIT_POINT;
  const angle = (Math.atan2(target.row - fromRow, target.col - fromCol) * 180) / Math.PI;
  return { label: target.label, angle, direction: directionLabel(angle), isExit: !next };
}
