// Все числа игры в одном месте: газон, солнце, растения, зомби.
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
    // Сколько миллисекунд солнце лежит, если по нему не щёлкнули
    lifeMs: 9000,
    // Скорость падения (пикселей в секунду)
    fallSpeed: 90
} as const;

// Растения: имя, картинка, цена, запас здоровья и высота на газоне
// Высота чуть больше клетки — так растение смотрится «как в PvZ»
export type PlantId = 'sunflower' | 'peashooter' | 'wallnut' | 'potatomine';

export const PLANTS: Record<PlantId, { name: string; texture: string; cost: number; hp: number; height: number; recharge: number }> = {
    sunflower: { name: 'Подсолнух', texture: 'sunflower', cost: 50, hp: 60, height: 74, recharge: 5000 },
    peashooter: { name: 'Горохострел', texture: 'peashooter', cost: 100, hp: 60, height: 68, recharge: 5000 },
    wallnut: { name: 'Стена-орех', texture: 'wallnut', cost: 50, hp: 320, height: 58, recharge: 10000 },
    potatomine: { name: 'Картошка-мина', texture: 'potato-mine', cost: 25, hp: 60, height: 54, recharge: 20000 }
};

// Порядок карточек внизу экрана
export const PLANT_ORDER: PlantId[] = ['sunflower', 'peashooter', 'wallnut', 'potatomine'];

// Карточки растений внизу экрана
export const CARD = {
    width: 96,
    height: 82,
    gap: 8,
    marginBottom: 8,
    marginLeft: 16
} as const;

// Бой: выстрелы, копание солнца, укусы зомби
export const COMBAT = {
    // Сколько времени проходит между выстрелами горохострела (мс)
    fireInterval: 1500,
    // Урон одного гороха
    peaDamage: 20,
    // Скорость гороха (пикселей в секунду)
    peaSpeed: 330,
    // Как часто подсолнух даёт солнце (мс)
    sunInterval: 9000,
    // Первое солнце подсолнуха приходит раньше
    firstSunDelay: 5000,
    // Урон одного укуса зомби
    biteDamage: 15,
    // Как часто зомби кусает (мс)
    biteInterval: 700,
    // Сколько картошка-мина «закапывается» перед тем, как стать опасной (мс)
    mineArmTime: 10000,
    // На каком расстоянии от мины зомби подрывает её (пикселей)
    mineRange: 55,
    // Радиус взрыва: кто в нём стоит, тот погибает (пикселей)
    mineBlast: 70,
    // Урон взрыва (зомби в радиусе погибают сразу)
    mineDamage: 9999
} as const;

// Зомби: имя, картинка, здоровье, скорость (пикселей в секунду) и высота
export type ZombieId = 'zombie' | 'zombie-cone' | 'zombie-bucket';

export const ZOMBIES: Record<ZombieId, { name: string; texture: string; hp: number; speed: number; height: number }> = {
    zombie: { name: 'Зомби', texture: 'zombie', hp: 100, speed: 12, height: 86 },
    'zombie-cone': { name: 'Зомби в конусе', texture: 'zombie-cone', hp: 200, speed: 12, height: 86 },
    'zombie-bucket': { name: 'Зомби в ведре', texture: 'zombie-bucket', hp: 350, speed: 10, height: 86 }
};

// Волна зомби: кто идёт, как часто и сколько ждать перед ней
export type ZombieWave = {
    // Кто выходит в этой волне по порядку
    order: ZombieId[];
    // Промежуток между зомби в волне (мс)
    interval: number;
    // Пауза перед началом волны (мс), считается от последнего зомби прошлой волны
    pauseBefore: number;
};

// Волны уровня: идут по порядку, с каждой волной зомби больше и они крепче
export const ZOMBIE_SPAWN = {
    waves: [
        {
            // Волна 1: три обычных зомби
            order: ['zombie', 'zombie', 'zombie'],
            interval: 9000,
            pauseBefore: 9000
        },
        {
            // Волна 2: четыре зомби, один в конусе
            order: ['zombie', 'zombie-cone', 'zombie', 'zombie'],
            interval: 8000,
            pauseBefore: 14000
        },
        {
            // Волна 3 (последняя): пять зомби, конусы и ведро
            order: ['zombie-cone', 'zombie', 'zombie-bucket', 'zombie-cone', 'zombie'],
            interval: 7000,
            pauseBefore: 14000
        }
    ] as ZombieWave[]
} as const;

// Как стоит на клетке растение и зомби: их низ (ноги) чуть выше нижнего края клетки
export const STAND = {
    // Насколько низ растения и ноги зомби выше нижнего края клетки (пикселей)
    bottomGap: 5
} as const;

// Центр клетки газона по её номеру (колонка и ряд считаются с нуля)
export function cellCenter(col: number, row: number) {
    return {
        x: BOARD.left + CELL_W * (col + 0.5),
        y: BOARD.top + CELL_H * (row + 0.5)
    };
}
