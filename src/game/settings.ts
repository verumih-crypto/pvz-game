// Все числа игры в одном месте: газон, солнце, растения, зомби.
// Меняй здесь — игра поменяется сразу.

// Карта уровня: обычный двор, Древний Египет, Пиратские моря, Дикий Запад,
// Ледяная пещера или Затерянный город (на пиратской карте посередине вода, через неё перекинуты мосты;
// на Диком Западе по клеткам идут рельсы с вагонетками;
// в Ледяной пещере раз в 2 минуты по одному ряду дует холодный ветер;
// в Затерянном городе светлые клетки — солнечные, они дают солнце, как подсолнух)
export type MapId = 'lawn' | 'egypt' | 'pirate' | 'wildwest' | 'frost' | 'lostcity';

// Прямоугольник сетки 9 × 5 на экране игры (1200 × 519)
export type BoardRect = {
    left: number;
    top: number;
    right: number;
    bottom: number;
    cols: number;
    rows: number;
};

// Границы газона на картинке двора (замерены по самому газону: 1200 × 519)
export const BOARD: BoardRect = {
    left: 337,
    top: 148,
    right: 759,
    bottom: 427,
    cols: 9,
    rows: 5
};

// Где сетка 9 × 5 лежит на каждой карте
// (на пиратской: 5 клеток на левом корабле, 3 клетки воды и 1 клетка на правом корабле;
// на Диком Западе: песчаные плиты между повозкой слева и площадью справа)
export const BOARDS: Record<MapId, BoardRect> = {
    lawn: BOARD,
    egypt: BOARD,
    pirate: { left: 314, top: 124, right: 782, bottom: 421, cols: 9, rows: 5 },
    wildwest: { left: 324, top: 120, right: 765, bottom: 416, cols: 9, rows: 5 },
    frost: { left: 322, top: 123, right: 774, bottom: 422, cols: 9, rows: 5 },
    // Затерянный город: светлые каменные плиты 9 × 5 (замерено по картинке 1200 × 467)
    lostcity: { left: 324, top: 120, right: 773, bottom: 417, cols: 9, rows: 5 }
};

// Холодный ветер в Ледяной пещере: каждые 2 минуты дует по одному ряду,
// замораживает растение за 3 стадии. Полностью замёрзшее растение ничего не делает.
// Без нового ветра лёд постепенно тает.
export const FROST_WIND = {
    // Как часто дует ветер (мс): 2 минуты
    interval: 120000,
    // Сколько стадий заморозки нужно, чтобы растение замёрзло насмерть
    stages: 3,
    // Скорость ветра справа налево по ряду (пикселей в секунду)
    speed: 160,
    // Сколько миллисекунд держится одна стадия, если ветра больше нет
    thawMs: 20000
} as const;

// Сколько рельс с вагонетками может быть на карте максимум
// (рельсы идут сверху вниз по выбранным колонкам сетки)
export const MAX_RAILS = 2;

// Колонки с водой на пиратской карте (считая с нуля)
export const WATER = {
    from: 5,
    to: 7
} as const;

// Ширина и высота одной клетки газона (для обычного поля)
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
    fallSpeed: 90,
    // Размер солнышка на поле (картинка 80 px, 0.62 — заметно меньше)
    scale: 0.62
} as const;

// Растения: имя, картинка, цена, запас здоровья и высота на газоне
// Высота чуть больше клетки — так растение смотрится «как в PvZ»
export type PlantId = 'sunflower' | 'peashooter' | 'wallnut' | 'potatomine' | 'cabbage' | 'icelettuce' | 'bopchoy' | 'spikeweed' | 'springbean' | 'cherrypop' | 'chilibean' | 'zaptail' | 'hotpotato' | 'sugarplum' | 'stunion';

export const PLANTS: Record<PlantId, { name: string; texture: string; cost: number; hp: number; height: number; recharge: number }> = {
    sunflower: { name: 'Подсолнух', texture: 'sunflower', cost: 50, hp: 60, height: 74, recharge: 5000 },
    peashooter: { name: 'Горохострел', texture: 'peashooter', cost: 100, hp: 60, height: 68, recharge: 5000 },
    wallnut: { name: 'Стена-орех', texture: 'wallnut', cost: 50, hp: 320, height: 58, recharge: 10000 },
    potatomine: { name: 'Картошка-мина', texture: 'potato-mine', cost: 25, hp: 60, height: 54, recharge: 20000 },
    cabbage: { name: 'Капуста-катапульта', texture: 'cabbage', cost: 100, hp: 60, height: 70, recharge: 7500 },
    // Бесплатный салат: замораживает первого зомби рядом и исчезает
    icelettuce: { name: 'Ледяной салат', texture: 'ice-lettuce', cost: 0, hp: 60, height: 42, recharge: 8000 },
    // Боксёр-близнец бонк-чоя: в 2 раза дешевле (75) и в 2 раза слабее (удар 20, здоровье 150)
    bopchoy: { name: 'Боп-чой', texture: 'bop-choy', cost: 75, hp: 150, height: 50, recharge: 5000 },
    // Колючка: лежит на земле, зомби её не едят, но она ранит всех, кто идёт по её клетке
    spikeweed: { name: 'Колючка', texture: 'spikeweed', cost: 100, hp: 100, height: 38, recharge: 7500 },
    // Пружинный боб: подбрасывает одного зомби рядом и после этого отдыхает
    springbean: { name: 'Пружинный боб', texture: 'spring-bean', cost: 50, hp: 60, height: 62, recharge: 8000 },
    // Вишня-хлопушка: в 2 раза дешевле и слабее вишнёвой бомбы — взрывается по площади 3×3
    cherrypop: { name: 'Вишня-хлопушка', texture: 'cherry-pop', cost: 75, hp: 60, height: 58, recharge: 25000 },
    // Чили-боб: одноразовый. Зомби его съедает, столбенеет, потом взрывается,
    // а облако газа оглушает зомби позади него в том же ряду
    chilibean: { name: 'Чили-боб', texture: 'chili-bean', cost: 50, hp: 60, height: 54, recharge: 20000 },
    // Электрохвост: бьёт молнией зомби в своём или соседнем ряду, молния перескакивает
    // ещё на одного рядом. Вдвое слабее и вдвое дешевле тростника-молнии (125 солнца, урон 10)
    zaptail: { name: 'Электрохвост', texture: 'zaptail', cost: 60, hp: 60, height: 62, recharge: 5000 },
    // Горячая картошка: одноразовая. Сразу растапливает весь лёд у растений в 3×3 клетках
    // вокруг себя, потом сама тает и исчезает (нужна в Ледяной пещере против ветра)
    hotpotato: { name: 'Горячая картошка', texture: 'hot-potato', cost: 0, hp: 60, height: 34, recharge: 8000 },
    // Сахарная слива (холодное растение, не мёрзнет): кидает снежки — зомби получает немного урона
    // и на время становится вдвое медленнее (нужна в Ледяной пещере)
    sugarplum: { name: 'Сахарная слива', texture: 'sugar-plum', cost: 125, hp: 60, height: 56, recharge: 7500 },
    // Вонючка: одноразовая. Пышет зелёным газом вперёд в своём ряду и оглушает зомби,
    // после первого вздоха сразу исчезает
    stunion: { name: 'Вонючка', texture: 'stunion', cost: 75, hp: 60, height: 68, recharge: 8000 }
};

// Холодные растения: мороз им не страшен (холодный ветер их не замораживает)
export const COLD_PLANTS: PlantId[] = ['icelettuce', 'sugarplum'];

// Порядок карточек по умолчанию (полный список всех растений)
export const PLANT_ORDER: PlantId[] = ['sunflower', 'peashooter', 'wallnut', 'potatomine', 'cabbage', 'icelettuce', 'bopchoy', 'spikeweed', 'springbean', 'cherrypop', 'chilibean', 'zaptail', 'hotpotato', 'sugarplum', 'stunion'];

// Сколько растений игрок может взять с собой на уровень (выбор растений с 7 уровня)
export const PLANT_SLOTS = 6;

// Лопата: кнопка справа от карточек, чтобы выкапывать растения
export const SHOVEL = {
    slot: 78,
    gap: 14
} as const;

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
    // Золотая клетка Затерянного города даёт солнце раз в 20 секунд
    tileSunInterval: 20000,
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
    mineDamage: 9999,
    // Как часто капуста-катапульта бросает капусту (мс)
    cabbageInterval: 2600,
    // Урон прямого попадания капусты
    cabbageDamage: 40,
    // Урон брызг соседним зомби
    cabbageSplash: 20,
    // Радиус брызг капусты (пикселей)
    cabbageSplashRadius: 55,
    // Сколько летит капуста (мс)
    cabbageFlightMs: 850,
    // На каком расстоянии от ледяного салата зомби замерзает (пикселей)
    freezeRange: 66,
    // Сколько зомби стоит замороженным (мс)
    freezeMs: 8000,
    // Боп-чой: как часто бьёт кулаком (мс)
    bopInterval: 600,
    // Урон одного удара боп-чоя (в 2 раза слабее бонк-чоя, у того 40)
    bopDamage: 20,
    // На каком расстоянии боп-чой достаёт зомби (в клетках): 1,5 клетки от себя вперёд и столько же назад
    bopRangeCells: 1.5,
    // Колючка: урон, как часто ранит и на каком расстоянии от себя задевает зомби (пикселей)
    spikeweedDamage: 20,
    spikeweedInterval: 1000,
    spikeweedRange: 30,
    // Пружинный боб: на каком расстоянии впереди подбрасывает зомби и сколько потом отдыхает (мс)
    springRange: 58,
    springRecharge: 8000,
    // Вишнёвая бомба (образец для сравнения): 150 солнца, 1800 урона по площади 3×3.
    // Вишня-хлопушка в 2 раза дешевле (75) и в 2 раза слабее (900), зато быстрее готова снова.
    cherryBombDamage: 1800,
    // Сколько урона наносит взрыв вишни-хлопушки
    cherryPopDamage: 900,
    // Сколько горит фитиль перед взрывом (мс)
    cherryPopFuse: 1000,
    // Чили-боб: сколько зомби столбенеет после того, как съел боб, прежде чем взорваться (мс)
    chiliStun: 1500,
    // Чили-боб: сколько газ оглушает зомби позади него в том же ряду (мс)
    chiliGasStun: 7500,
    // Электрохвост: как часто бьёт молнией (мс), урон одного разряда
    // (вдвое меньше тростника-молнии: у того 10) и на каком расстоянии от первого
    // зомби молния перескакивает на соседнего (пикселей)
    zapInterval: 1500,
    zapDamage: 5,
    zapChainRange: 90,
    // Сахарная слива: как часто кидает снежок (мс), урон снежка,
    // сколько зомби остаётся замедленным (мс) и во сколько раз он медленнее
    snowInterval: 2000,
    snowDamage: 8,
    snowSlowMs: 4000,
    snowSlowFactor: 0.5,
    // Вонючка (одноразовая): сколько она собирается с духом, как только зомби
    // подошёл (мс), сколько зомби столбенеет (мс) и на каком расстоянии
    // впереди в своём ряду достаёт газ (пикселей)
    stinkFirstDelay: 900,
    stinkInterval: 7000,
    stinkStunMs: 5000,
    stinkRange: 150
} as const;

// Зомби: имя, картинка, здоровье, скорость (пикселей в секунду) и высота
export type ZombieId = 'zombie' | 'zombie-cone' | 'zombie-bucket' | 'zombie-seagull';

export const ZOMBIES: Record<ZombieId, { name: string; texture: string; hp: number; speed: number; height: number; flying?: boolean }> = {
    zombie: { name: 'Зомби', texture: 'zombie', hp: 100, speed: 12, height: 86 },
    'zombie-cone': { name: 'Зомби в конусе', texture: 'zombie-cone', hp: 200, speed: 12, height: 86 },
    'zombie-bucket': { name: 'Зомби в ведре', texture: 'zombie-bucket', hp: 350, speed: 10, height: 86 },
    // Зомби на чайке: летит над водой и растениями, на левом берегу падает и идёт пешком
    'zombie-seagull': { name: 'Зомби на чайке', texture: 'seagull-zombie', hp: 100, speed: 16, height: 118, flying: true }
};

// Как стоит на клетке растение и зомби: их низ (ноги) чуть выше нижнего края клетки
export const STAND = {
    // Насколько низ растения и ноги зомби выше нижнего края клетки (пикселей)
    bottomGap: 5
} as const;

// Газонокосилка: одна на ряд, стоит слева от газона.
// Когда зомби доходит до левого края, косилка выезжает вправо и сносит всех в ряду.
export const MOWER = {
    // Высота картинки
    height: 46,
    // Насколько её центр левее левого края газона (пикселей)
    offsetX: 26,
    // Скорость, с которой она едет (пикселей в секунду)
    speed: 560,
    // На каком расстоянии левее края газона зомби её запускает (пикселей)
    trigger: 10,
    // Насколько правый край картинки дальше центра (доля ширины)
    halfWidth: 0.5,
    // Урон зомби, попавшему под косилку
    damage: 9999
} as const;

// Центр клетки по её номеру (колонка и ряд считаются с нуля)
// board — сетка нужной карты (по умолчанию обычный двор)
export function cellCenter(col: number, row: number, board: BoardRect = BOARD) {
    const w = (board.right - board.left) / board.cols;
    const h = (board.bottom - board.top) / board.rows;
    return {
        x: board.left + w * (col + 0.5),
        y: board.top + h * (row + 0.5)
    };
}
