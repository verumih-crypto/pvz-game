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

// Растения: имя, картинка, цена и высота на газоне
// Высота чуть больше клетки — так растение смотрится «как в PvZ»
export type PlantId = 'sunflower' | 'peashooter' | 'wallnut';

export const PLANTS: Record<PlantId, { name: string; texture: string; cost: number; height: number }> = {
    sunflower: { name: 'Подсолнух', texture: 'sunflower', cost: 50, height: 74 },
    peashooter: { name: 'Горохострел', texture: 'peashooter', cost: 100, height: 68 },
    wallnut: { name: 'Стена-орех', texture: 'wallnut', cost: 50, height: 58 }
};

// Порядок карточек внизу экрана
export const PLANT_ORDER: PlantId[] = ['sunflower', 'peashooter', 'wallnut'];

// Карточки растений внизу экрана
export const CARD = {
    width: 96,
    height: 82,
    gap: 8,
    marginBottom: 8,
    marginLeft: 16
} as const;

// Центр клетки газона по её номеру (колонка и ряд считаются с нуля)
export function cellCenter(col: number, row: number) {
    return {
        x: BOARD.left + CELL_W * (col + 0.5),
        y: BOARD.top + CELL_H * (row + 0.5)
    };
}
