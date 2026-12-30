// Уровни игры: какие растения доступны и какие волны зомби идут.
// Открытые уровни хранятся в памяти браузера (localStorage).

import { PlantId, ZombieId } from './settings';

// Волна зомби: кто идёт, как часто и сколько ждать перед ней
export type ZombieWave = {
    // Кто выходит в этой волне по порядку
    order: ZombieId[];
    // Промежуток между зомби в волне (мс)
    interval: number;
    // Пауза перед началом волны (мс), считается от последнего зомби прошлой волны
    pauseBefore: number;
};

// Описание одного уровня
export type LevelDef = {
    // Название уровня для выбора уровней
    name: string;
    // Растения, которые можно сажать на этом уровне (и порядок карточек)
    plants: PlantId[];
    // Волны зомби по порядку
    waves: ZombieWave[];
};

// Все уровни игры. Первый открыт всегда, следующие — после победы на прошлом.
export const LEVELS: LevelDef[] = [
    {
        // Уровень 1: знакомство с игрой
        name: 'Первый двор',
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine'],
        waves: [
            {
                order: ['zombie', 'zombie', 'zombie'],
                interval: 9000,
                pauseBefore: 9000
            },
            {
                order: ['zombie', 'zombie-cone', 'zombie', 'zombie'],
                interval: 8000,
                pauseBefore: 14000
            },
            {
                order: ['zombie-cone', 'zombie', 'zombie-bucket', 'zombie-cone', 'zombie'],
                interval: 7000,
                pauseBefore: 14000
            }
        ]
    },
    {
        // Уровень 2: появляется капуста-катапульта
        name: 'Капустный день',
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage'],
        waves: [
            {
                order: ['zombie', 'zombie'],
                interval: 9000,
                pauseBefore: 8000
            },
            {
                order: ['zombie', 'zombie-cone', 'zombie'],
                interval: 8500,
                pauseBefore: 12000
            },
            {
                order: ['zombie-cone', 'zombie', 'zombie-cone', 'zombie'],
                interval: 8000,
                pauseBefore: 12000
            },
            {
                order: ['zombie', 'zombie-bucket', 'zombie-cone', 'zombie', 'zombie-cone'],
                interval: 7000,
                pauseBefore: 12000
            }
        ]
    },
    {
        // Уровень 3: большая толпа зомби
        name: 'Большая толпа',
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage'],
        waves: [
            {
                order: ['zombie', 'zombie', 'zombie'],
                interval: 8000,
                pauseBefore: 8000
            },
            {
                order: ['zombie-cone', 'zombie', 'zombie-cone', 'zombie'],
                interval: 8000,
                pauseBefore: 11000
            },
            {
                order: ['zombie', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone'],
                interval: 7500,
                pauseBefore: 11000
            },
            {
                order: ['zombie-bucket', 'zombie', 'zombie-cone', 'zombie', 'zombie-cone'],
                interval: 7000,
                pauseBefore: 11000
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone'],
                interval: 6500,
                pauseBefore: 11000
            }
        ]
    }
];

// Обучение: пять растений выдаются по одному, шаги ведёт сам бой (Game.ts)
export const TUTORIAL: LevelDef = {
    name: 'Как играть',
    plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage'],
    waves: []
};

// Ключ в памяти браузера: сколько уровней уже открыто
const UNLOCK_KEY = 'pvz-unlocked';

// Сколько уровней открыто (минимум один, максимум — сколько всего)
export function unlockedCount (): number
{
    try
    {
        const saved = Number(localStorage.getItem(UNLOCK_KEY));
        if (!saved || saved < 1) return 1;
        return Math.min(saved, LEVELS.length);
    }
    catch
    {
        return 1;
    }
}

// Открыть уровень (если он ещё закрыт) и запомнить это в браузере
export function unlockLevel (index: number)
{
    const need = Math.min(index + 1, LEVELS.length);
    if (need <= unlockedCount()) return;

    try
    {
        localStorage.setItem(UNLOCK_KEY, `${need}`);
    }
    catch
    {
        // Если браузер не даёт запомнить — просто ничего не делаем
    }
}
