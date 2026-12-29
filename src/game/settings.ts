// Все числа игры в одном месте: газон, солнце, стоимость растений.
// Меняй здесь — игра поменяется сразу.

// Границы газона на картинке двора (замерены по самому газону: 1200 × 519)
export const BOARD = {
    left: 337,
    top: 148,
    right: 759,
    bottom: 427,
    cols: 9,
    rows: 5
} as const;

// Ширина и высота одной клетки газона
export const CELL_W = (BOARD.right - BOARD.left) / BOARD.cols;
export const CELL_H = (BOARD.bottom - BOARD.top) / BOARD.rows;

// Солнце
export const SUN = {
    // Сколько солнца у игрока на старте
    startAmount: 50,
    // Сколько даёт одно солнце
    value: 25,
    // Как часто падает солнце (миллисекунды)
    fallInterval: 8000,
    // Сколько секунд солнце лежит, если по нему не щёлкнули
    lifeMs: 9000,
    // Скорость падения (пикселей в секунду)
    fallSpeed: 90
} as const;

// Центр клетки газона по её номеру (колонка и ряд считаются с нуля)
export function cellCenter(col: number, row: number) {
    return {
        x: BOARD.left + CELL_W * (col + 0.5),
        y: BOARD.top + CELL_H * (row + 0.5)
    };
}
