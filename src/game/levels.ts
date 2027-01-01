// Уровни игры: какие растения доступны и какие волны зомби идут.
// Открытые уровни хранятся в памяти браузера (localStorage).

import { PlantId, ZombieId, MapId } from './settings';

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
    // Картинка-фон уровня
    map: MapId;
    // Растения, которые можно сажать на этом уровне (и порядок карточек)
    plants: PlantId[];
    // Нужно ли перед боем выбирать растения (с 7 уровня)
    pickPlants?: boolean;
    // Волны зомби по порядку
    waves: ZombieWave[];
    // Только для пиратской карты: ряды, в которых через воду перекинут мост.
    // По воде без моста не посадить растение и не пройти зомби.
    bridges?: number[];
    // Только для карты Дикого Запада: колонки, по которым сверху вниз идут рельсы
    // с вагонетками (не больше двух — см. MAX_RAILS в settings.ts).
    rails?: number[];
    // Только для Затерянного города: солнечные клетки (светлые плиты).
    // Если посадить на такую клетку растение, она сама даёт солнце, как подсолнух.
    sunTiles?: { col: number; row: number }[];
};

// Солнечные клетки Затерянного города: несколько золотых клеток вразброс по полю
// (не шахматка). Если посадить на такую клетку растение, она сама даёт солнце, как подсолнух
export const SUN_TILES: { col: number; row: number }[] = [
    { col: 1, row: 0 },
    { col: 5, row: 1 },
    { col: 8, row: 0 },
    { col: 2, row: 2 },
    { col: 6, row: 3 },
    { col: 3, row: 4 }
];

// Все уровни игры. Первый открыт всегда, следующие — после победы на прошлом.
export const LEVELS: LevelDef[] = [
    {
        // Уровень 1: знакомство с игрой
        name: 'Первый двор',
        map: 'lawn',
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
        map: 'lawn',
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
        map: 'lawn',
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
    },
    {
        // Уровень 4: новый фон — Древний Египет, зомби идут плотнее
        name: 'Древний Египет',
        map: 'egypt',
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage'],
        waves: [
            {
                order: ['zombie', 'zombie', 'zombie'],
                interval: 8000,
                pauseBefore: 8000
            },
            {
                order: ['zombie-cone', 'zombie', 'zombie', 'zombie-cone'],
                interval: 8000,
                pauseBefore: 11000
            },
            {
                order: ['zombie', 'zombie-cone', 'zombie-bucket', 'zombie'],
                interval: 7500,
                pauseBefore: 11000
            },
            {
                order: ['zombie-bucket', 'zombie', 'zombie-cone', 'zombie', 'zombie-bucket', 'zombie'],
                interval: 7000,
                pauseBefore: 11000
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie'],
                interval: 6500,
                pauseBefore: 11000
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone'],
                interval: 6000,
                pauseBefore: 11000
            }
        ]
    },
    {
        // Уровень 5: тем же пескам Египта помогают ледяной салат и капуста
        name: 'Пески и лёд',
        map: 'egypt',
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage', 'icelettuce'],
        waves: [
            {
                order: ['zombie', 'zombie', 'zombie'],
                interval: 8000,
                pauseBefore: 8000
            },
            {
                order: ['zombie', 'zombie-cone', 'zombie', 'zombie-cone'],
                interval: 7500,
                pauseBefore: 11000
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone'],
                interval: 7000,
                pauseBefore: 11000
            },
            {
                order: ['zombie-bucket', 'zombie', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie', 'zombie-cone'],
                interval: 6500,
                pauseBefore: 11000
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie'],
                interval: 6000,
                pauseBefore: 11000
            },
            {
                order: ['zombie-bucket', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone'],
                interval: 5500,
                pauseBefore: 11000
            }
        ]
    },
    {
        // Уровень 6: самое большое войско в Древнем Египте
        name: 'Фараоновы полчища',
        map: 'egypt',
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage', 'icelettuce', 'bopchoy', 'spikeweed'],
        waves: [
            {
                order: ['zombie', 'zombie-cone', 'zombie', 'zombie'],
                interval: 7500,
                pauseBefore: 8000
            },
            {
                order: ['zombie-cone', 'zombie', 'zombie', 'zombie-bucket', 'zombie-cone'],
                interval: 7000,
                pauseBefore: 10500
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone'],
                interval: 6500,
                pauseBefore: 10500
            },
            {
                order: ['zombie', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie', 'zombie-bucket', 'zombie-cone'],
                interval: 6000,
                pauseBefore: 10500
            },
            {
                order: ['zombie-bucket', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket'],
                interval: 5500,
                pauseBefore: 10500
            },
            {
                order: ['zombie', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone', 'zombie-bucket'],
                interval: 5200,
                pauseBefore: 10500
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-cone', 'zombie-bucket', 'zombie-cone'],
                interval: 5000,
                pauseBefore: 10500
            }
        ]
    },
    {
        // Уровень 7: пиратская карта, мост только посередине — зомби идут в один ряд
        name: 'Пиратская бухта',
        map: 'pirate',
        pickPlants: true,
        bridges: [2],
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage', 'spikeweed', 'springbean', 'cherrypop'],
        waves: [
            {
                order: ['zombie', 'zombie'],
                interval: 8500,
                pauseBefore: 8000
            },
            {
                order: ['zombie', 'zombie-cone', 'zombie-seagull'],
                interval: 8000,
                pauseBefore: 11000
            },
            {
                order: ['zombie-cone', 'zombie-seagull', 'zombie-bucket', 'zombie-cone'],
                interval: 7500,
                pauseBefore: 11000
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie'],
                interval: 7000,
                pauseBefore: 11000
            },
            {
                order: ['zombie-seagull', 'zombie-bucket', 'zombie-bucket', 'zombie-cone', 'zombie-seagull', 'zombie-bucket', 'zombie-cone'],
                interval: 6500,
                pauseBefore: 11000
            }
        ]
    },
    {
        // Уровень 8: два моста — через второй и четвёртый ряды
        name: 'Два моста',
        map: 'pirate',
        pickPlants: true,
        bridges: [1, 3],
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage', 'icelettuce', 'spikeweed', 'springbean', 'cherrypop'],
        waves: [
            {
                order: ['zombie', 'zombie', 'zombie'],
                interval: 8000,
                pauseBefore: 8000
            },
            {
                order: ['zombie-cone', 'zombie', 'zombie-cone'],
                interval: 8000,
                pauseBefore: 11000
            },
            {
                order: ['zombie', 'zombie-seagull', 'zombie-bucket', 'zombie-cone', 'zombie'],
                interval: 7500,
                pauseBefore: 11000
            },
            {
                order: ['zombie-bucket', 'zombie-seagull', 'zombie-cone', 'zombie-seagull', 'zombie-bucket', 'zombie-cone'],
                interval: 7000,
                pauseBefore: 11000
            },
            {
                order: ['zombie-seagull', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-seagull', 'zombie-bucket', 'zombie-cone'],
                interval: 6500,
                pauseBefore: 11000
            },
            {
                order: ['zombie-bucket', 'zombie-seagull', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-seagull', 'zombie-cone', 'zombie-bucket'],
                interval: 6000,
                pauseBefore: 11000
            }
        ]
    },
    {
        // Уровень 9: три моста — через первый, третий и пятый ряды; самое большое войско
        name: 'Три моста',
        map: 'pirate',
        pickPlants: true,
        bridges: [0, 2, 4],
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage', 'icelettuce', 'bopchoy', 'spikeweed', 'springbean', 'cherrypop'],
        waves: [
            {
                order: ['zombie', 'zombie-cone', 'zombie'],
                interval: 8000,
                pauseBefore: 8000
            },
            {
                order: ['zombie-cone', 'zombie', 'zombie-bucket', 'zombie-cone'],
                interval: 7000,
                pauseBefore: 10500
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone'],
                interval: 6500,
                pauseBefore: 10500
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone'],
                interval: 6000,
                pauseBefore: 10500
            },
            {
                order: ['zombie-bucket', 'zombie-seagull', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-seagull', 'zombie-bucket'],
                interval: 5500,
                pauseBefore: 10500
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone'],
                interval: 5200,
                pauseBefore: 10500
            },
            {
                order: ['zombie-bucket', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-bucket', 'zombie-cone'],
                interval: 5000,
                pauseBefore: 10500
            }
        ]
    },
    {
        // Уровень 10: карта Дикого Запада, одна рельса с вагонеткой — привыкаем к ней
        name: 'Дикий Запад',
        map: 'wildwest',
        pickPlants: true,
        rails: [2],
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage', 'icelettuce', 'spikeweed', 'springbean', 'chilibean', 'zaptail'],
        waves: [
            {
                order: ['zombie', 'zombie'],
                interval: 8500,
                pauseBefore: 8000
            },
            {
                order: ['zombie', 'zombie-cone', 'zombie'],
                interval: 8000,
                pauseBefore: 11000
            },
            {
                order: ['zombie-cone', 'zombie', 'zombie-bucket', 'zombie-cone'],
                interval: 7500,
                pauseBefore: 11000
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie', 'zombie-cone'],
                interval: 7000,
                pauseBefore: 11000
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie'],
                interval: 6500,
                pauseBefore: 11000
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone', 'zombie-bucket'],
                interval: 6000,
                pauseBefore: 11000
            }
        ]
    },
    {
        // Уровень 11: две рельсы с вагонетками — можно возить растения по двум колонкам
        name: 'Две вагонетки',
        map: 'wildwest',
        pickPlants: true,
        rails: [2, 6],
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage', 'icelettuce', 'bopchoy', 'spikeweed', 'cherrypop', 'chilibean', 'zaptail'],
        waves: [
            {
                order: ['zombie', 'zombie', 'zombie'],
                interval: 8000,
                pauseBefore: 8000
            },
            {
                order: ['zombie-cone', 'zombie', 'zombie-cone'],
                interval: 8000,
                pauseBefore: 10500
            },
            {
                order: ['zombie', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone'],
                interval: 7500,
                pauseBefore: 10500
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone'],
                interval: 7000,
                pauseBefore: 10500
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone'],
                interval: 6500,
                pauseBefore: 10500
            },
            {
                order: ['zombie-bucket', 'zombie', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie'],
                interval: 6000,
                pauseBefore: 10500
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket'],
                interval: 5500,
                pauseBefore: 10500
            }
        ]
    },
    {
        // Уровень 12: самое большое войско Дикого Запада, две рельсы и все растения
        name: 'Последний поезд',
        map: 'wildwest',
        pickPlants: true,
        rails: [1, 6],
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage', 'icelettuce', 'bopchoy', 'spikeweed', 'springbean', 'cherrypop', 'chilibean', 'zaptail', 'stalia'],
        waves: [
            {
                order: ['zombie', 'zombie-cone', 'zombie'],
                interval: 8000,
                pauseBefore: 8000
            },
            {
                order: ['zombie-cone', 'zombie', 'zombie-bucket', 'zombie-cone'],
                interval: 7000,
                pauseBefore: 10000
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone'],
                interval: 6500,
                pauseBefore: 10000
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone'],
                interval: 6000,
                pauseBefore: 10000
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie'],
                interval: 5800,
                pauseBefore: 10000
            },
            {
                order: ['zombie-bucket', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie'],
                interval: 5500,
                pauseBefore: 10000
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket'],
                interval: 5200,
                pauseBefore: 10000
            },
            {
                order: ['zombie-bucket', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket'],
                interval: 5000,
                pauseBefore: 10000
            }
        ]
    },
    {
        // Уровень 13: Ледяная пещера. Раз в 2 минуты по одному ряду дует холодный ветер
        name: 'Ледяная пещера',
        map: 'frost',
        pickPlants: true,
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage', 'icelettuce', 'hotpotato', 'sugarplum', 'stunion', 'spikeweed', 'cherrypop', 'chilibean', 'zaptail'],
        waves: [
            {
                order: ['zombie', 'zombie'],
                interval: 8500,
                pauseBefore: 8000
            },
            {
                order: ['zombie', 'zombie-cone', 'zombie'],
                interval: 8000,
                pauseBefore: 11000
            },
            {
                order: ['zombie-cone', 'zombie', 'zombie-bucket', 'zombie-cone'],
                interval: 7500,
                pauseBefore: 11000
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie', 'zombie-cone'],
                interval: 7000,
                pauseBefore: 11000
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie'],
                interval: 6500,
                pauseBefore: 11000
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone', 'zombie-bucket'],
                interval: 6000,
                pauseBefore: 11000
            }
        ]
    },
    {
        // Уровень 14: ветер застаёт всё больше зомби — толпа растёт
        name: 'Студёный ветер',
        map: 'frost',
        pickPlants: true,
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage', 'icelettuce', 'hotpotato', 'sugarplum', 'stunion', 'bopchoy', 'spikeweed', 'springbean', 'cherrypop', 'chilibean', 'zaptail'],
        waves: [
            {
                order: ['zombie', 'zombie', 'zombie'],
                interval: 8000,
                pauseBefore: 8000
            },
            {
                order: ['zombie-cone', 'zombie', 'zombie-cone'],
                interval: 8000,
                pauseBefore: 10500
            },
            {
                order: ['zombie', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone'],
                interval: 7500,
                pauseBefore: 10500
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone'],
                interval: 7000,
                pauseBefore: 10500
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone'],
                interval: 6500,
                pauseBefore: 10500
            },
            {
                order: ['zombie-bucket', 'zombie', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie'],
                interval: 6000,
                pauseBefore: 10500
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket'],
                interval: 5500,
                pauseBefore: 10500
            }
        ]
    },
    {
        // Уровень 15: самое большое войско в Ледяной пещере
        name: 'Вечная мерзлота',
        map: 'frost',
        pickPlants: true,
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage', 'icelettuce', 'hotpotato', 'sugarplum', 'stunion', 'bopchoy', 'spikeweed', 'springbean', 'cherrypop', 'chilibean', 'zaptail'],
        waves: [
            {
                order: ['zombie', 'zombie-cone', 'zombie'],
                interval: 8000,
                pauseBefore: 8000
            },
            {
                order: ['zombie-cone', 'zombie', 'zombie-bucket', 'zombie-cone'],
                interval: 7000,
                pauseBefore: 10000
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone'],
                interval: 6500,
                pauseBefore: 10000
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone'],
                interval: 6000,
                pauseBefore: 10000
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie'],
                interval: 5800,
                pauseBefore: 10000
            },
            {
                order: ['zombie-bucket', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie'],
                interval: 5500,
                pauseBefore: 10000
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket'],
                interval: 5200,
                pauseBefore: 10000
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone'],
                interval: 5000,
                pauseBefore: 10000
            }
        ]
    },
    {
        // Уровень 16: Затерянный город. Светлые плиты — солнечные: посаженное на них
        // растение заставляет клетку давать солнце
        name: 'Затерянный город',
        map: 'lostcity',
        pickPlants: true,
        sunTiles: SUN_TILES,
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage', 'icelettuce', 'bopchoy', 'spikeweed', 'springbean', 'cherrypop', 'chilibean', 'zaptail', 'stalia', 'goldleaf'],
        waves: [
            {
                order: ['zombie', 'zombie'],
                interval: 8500,
                pauseBefore: 8000
            },
            {
                order: ['zombie', 'zombie-cone', 'zombie'],
                interval: 8000,
                pauseBefore: 11000
            },
            {
                order: ['zombie-cone', 'zombie', 'zombie-bucket', 'zombie-cone'],
                interval: 7500,
                pauseBefore: 11000
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie', 'zombie-cone'],
                interval: 7000,
                pauseBefore: 11000
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie'],
                interval: 6500,
                pauseBefore: 11000
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone', 'zombie-bucket'],
                interval: 6000,
                pauseBefore: 11000
            }
        ]
    },
    {
        // Уровень 17: солнечных плит столько же, а зомби больше
        name: 'Храм солнца',
        map: 'lostcity',
        pickPlants: true,
        sunTiles: SUN_TILES,
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage', 'icelettuce', 'bopchoy', 'spikeweed', 'springbean', 'cherrypop', 'chilibean', 'zaptail', 'stalia', 'goldleaf'],
        waves: [
            {
                order: ['zombie', 'zombie', 'zombie'],
                interval: 8000,
                pauseBefore: 8000
            },
            {
                order: ['zombie-cone', 'zombie', 'zombie-cone'],
                interval: 8000,
                pauseBefore: 10500
            },
            {
                order: ['zombie', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone'],
                interval: 7500,
                pauseBefore: 10500
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone'],
                interval: 7000,
                pauseBefore: 10500
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone'],
                interval: 6500,
                pauseBefore: 10500
            },
            {
                order: ['zombie-bucket', 'zombie', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie'],
                interval: 6000,
                pauseBefore: 10500
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket'],
                interval: 5500,
                pauseBefore: 10500
            }
        ]
    },
    {
        // Уровень 18: самое большое войско Затерянного города
        name: 'Золотые сокровища',
        map: 'lostcity',
        pickPlants: true,
        sunTiles: SUN_TILES,
        plants: ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage', 'icelettuce', 'bopchoy', 'spikeweed', 'springbean', 'cherrypop', 'chilibean', 'zaptail', 'stalia', 'goldleaf'],
        waves: [
            {
                order: ['zombie', 'zombie-cone', 'zombie'],
                interval: 8000,
                pauseBefore: 8000
            },
            {
                order: ['zombie-cone', 'zombie', 'zombie-bucket', 'zombie-cone'],
                interval: 7000,
                pauseBefore: 10000
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie', 'zombie-cone'],
                interval: 6500,
                pauseBefore: 10000
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone'],
                interval: 6000,
                pauseBefore: 10000
            },
            {
                order: ['zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie'],
                interval: 5800,
                pauseBefore: 10000
            },
            {
                order: ['zombie-bucket', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie'],
                interval: 5500,
                pauseBefore: 10000
            },
            {
                order: ['zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket'],
                interval: 5200,
                pauseBefore: 10000
            },
            {
                order: ['zombie-bucket', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-bucket', 'zombie-cone', 'zombie-bucket', 'zombie-cone', 'zombie-bucket'],
                interval: 5000,
                pauseBefore: 10000
            }
        ]
    }
];

// Обучение: пять растений выдаются по одному, шаги ведёт сам бой (Game.ts)
export const TUTORIAL: LevelDef = {
    name: 'Как играть',
    map: 'lawn',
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
