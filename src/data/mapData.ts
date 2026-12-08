export const TILE_SIZE = 48;
export const MAP_COLS = 30;
export const MAP_ROWS = 30;

// 0=floor 1=wall 2=desk 3=shelf 4=window 5=plant 7=exit
export const MAP_TILES: number[][] = (() => {
  const m: number[][] = [];
  for (let r = 0; r < MAP_ROWS; r++) {
    const row: number[] = [];
    for (let c = 0; c < MAP_COLS; c++) {
      if (r === 0 || r === MAP_ROWS - 1 || c === 0 || c === MAP_COLS - 1) {
        row.push(1);
      } else if (
        (r === 5 && c >= 2 && c <= 4) ||
        (r === 5 && c >= 25 && c <= 27) ||
        (r === 14 && c >= 2 && c <= 4) ||
        (r === 14 && c >= 25 && c <= 27) ||
        (r === 23 && c >= 2 && c <= 4) ||
        (r === 23 && c >= 25 && c <= 27)
      ) {
        row.push(3);
      } else if (
        (r === 1 && c >= 8 && c <= 11) ||
        (r === 1 && c >= 18 && c <= 21)
      ) {
        row.push(4);
      } else if (
        (r === 10 && c === 14) || (r === 10 && c === 15) ||
        (r === 19 && c === 14) || (r === 19 && c === 15)
      ) {
        row.push(5);
      } else if (
        (r === 8 && c >= 7 && c <= 9) ||
        (r === 8 && c >= 20 && c <= 22) ||
        (r === 17 && c >= 7 && c <= 9) ||
        (r === 17 && c >= 20 && c <= 22) ||
        (r === 25 && c >= 7 && c <= 9) ||
        (r === 25 && c >= 20 && c <= 22)
      ) {
        row.push(2);
      } else if (r === 1 && c >= 14 && c <= 15) {
        row.push(7);
      } else {
        row.push(0);
      }
    }
    m.push(row);
  }
  return m;
})();

export type ChestData = {
  id: number;
  col: number;
  row: number;
  opened: boolean;
  sectionIndex: number;
  label: string;
};

// Espalhados pelo mapa grande aberto; jogador explora livremente.
export const INITIAL_CHESTS: ChestData[] = [
  { id: 0, col: 7,  row: 26, opened: false, sectionIndex: 0, label: 'Baú 1' },
  { id: 1, col: 22, row: 24, opened: false, sectionIndex: 1, label: 'Baú 2' },
  { id: 2, col: 5,  row: 20, opened: false, sectionIndex: 2, label: 'Baú 3' },
  { id: 3, col: 24, row: 18, opened: false, sectionIndex: 3, label: 'Baú 4' },
  { id: 4, col: 14, row: 15, opened: false, sectionIndex: 4, label: 'Baú 5' },
  { id: 5, col: 5,  row: 12, opened: false, sectionIndex: 5, label: 'Baú 6' },
  { id: 6, col: 24, row: 10, opened: false, sectionIndex: 6, label: 'Baú 7' },
  { id: 7, col: 10, row: 7,  opened: false, sectionIndex: 7, label: 'Baú 8' },
  { id: 8, col: 19, row: 5,  opened: false, sectionIndex: 8, label: 'Baú 9' },
  { id: 9, col: 14, row: 3,  opened: false, sectionIndex: 9, label: 'Baú 10' },
];