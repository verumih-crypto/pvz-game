import { Scene } from 'phaser';
import {
    BOARD, BOARDS, BoardRect, WATER, MAX_RAILS, CELL_W, CELL_H, SUN, CARD, SHOVEL, COMBAT, FROST_WIND, PLANTS, PLANT_SLOTS, PlantId,
    STAND, MOWER, ZOMBIES, ZombieId, cellCenter
} from '../settings';
import { LEVELS, LevelDef, TUTORIAL, unlockLevel } from '../levels';
import { DIFFICULTIES, DifficultyDef, getDifficulty } from '../difficulty';
import { Sun } from '../objects/Sun';
import { Plant } from '../objects/Plant';
import { Zombie } from '../objects/Zombie';
import { Pea } from '../objects/Pea';
import { playSound } from '../sounds';

// Сколько всего карточек растений может быть внизу (для места кнопки лопаты)
const PLANT_ORDER_LENGTH = 9;

// Высота картинки вагонетки (см. createMinecartTexture в Preloader.ts)
const CART_HEIGHT = 36;

// Вагонетка на рельсах (карта Дикого Запада): ездит по своей колонке сверху вниз
// и может возить одно растение
type Minecart = {
    // Колонка рельсы
    col: number;
    // Ряд, в котором вагонетка стоит сейчас
    row: number;
    sprite: Phaser.GameObjects.Image;
    // Растение внутри вагонетки (или null)
    plant: Plant | null;
};

// Холодный ветер в Ледяной пещере: дует по одному ряду справа налево
// и замораживает все растения на пути
type ColdWind = {
    // Ряд, по которому дует ветер
    row: number;
    // Где сейчас передний край ветра (он движется влево)
    front: number;
    // Растения, которые этот ветер уже заморозил
    hit: Set<Plant>;
    // Голубые полосы, которые летят по ряду
    bands: Phaser.GameObjects.Rectangle[];
};

// Газонокосилка в ряду: стоит слева от газона, пока зомби не подойдёт вплотную,
// потом едет вправо и сносит всех зомби в ряду. Работает один раз за бой.
type Mower = {
    row: number;
    sprite: Phaser.GameObjects.Image;
    // Поехала ли уже
    running: boolean;
    // Уехала за край и исчезла
    gone: boolean;
};

// Одна карточка растения внизу экрана
type PlantCard = {
    id: PlantId;
    container: Phaser.GameObjects.Container;
    bg: Phaser.GameObjects.Rectangle;
    image: Phaser.GameObjects.Image;
    cooldown: Phaser.GameObjects.Rectangle;
    costText: Phaser.GameObjects.Text;
    costSun: Phaser.GameObjects.Image;
};

// Сам бой: газон, солнце, растения, зомби и горошины.
export class Game extends Scene
{
    private sunAmount: number = SUN.startAmount;

    // Музыка двора: играет в обучении и на первых трёх уровнях
    private music?: Phaser.Sound.BaseSound;
    // Последний уровень (по счёту с нуля), где звучит музыка: 2 — это уровень 3
    private static readonly MUSIC_LAST_INDEX = 2;

    // Какой уровень сейчас играется
    private levelIndex = 0;
    private level: LevelDef = LEVELS[0];

    // Где на экране лежит сетка 9 × 5 для карты текущего уровня и размер её клетки
    private board: BoardRect = BOARD;

    // Затерянный город: солнечные клетки (ключ «колонка,ряд») и таймеры солнца
    // для растений, посаженных на них
    private sunTiles: Set<string> = new Set();
    private tileSunTimers: Map<Plant, number> = new Map();
    // Слой, на котором нарисованы золотые клетки (перерисовывается, когда Золотой лист добавил новую)
    private sunTilesGfx?: Phaser.GameObjects.Graphics;
    private cellW = CELL_W;
    private cellH = CELL_H;

    // Выбранная сложность (из настроек)
    private difficulty: DifficultyDef = DIFFICULTIES.normal;

    // Идёт ли обучение (тогда растения выдаются по одному, шаги ведёт подсказка)
    private isTutorial = false;
    // Растения, выбранные перед боем (с 7 уровня); null — берём все растения уровня
    private chosenPlants: PlantId[] | null = null;
    // Растения, которые доступны в этом бою (порядок карточек внизу)
    private plantList: PlantId[] = [];
    // Растения, которые в обучении уже выдали
    private unlockedPlants: PlantId[] = [];
    // Номер шага обучения (-1 — обучение не идёт)
    private tutorialStep = -1;
    private tutorialText?: Phaser.GameObjects.Text;
    // Зомби, которого ждёт текущий шаг обучения
    private tutorialZombie?: Zombie;
    private tutorialSpawned = false;
    // Ряд, в который нужно сажать по заданию обучения (подсвечен), или null
    private tutorialRow: number | null = null;
    private tutorialRowRect?: Phaser.GameObjects.Rectangle;
    // В каком ряду игрок посадил горохострела (туда придёт первый зомби)
    private peashooterRow = 2;

    // Летящие снаряды капусты (для уборки при выходе с экрана)
    private cabbages: Phaser.GameObjects.Image[] = [];

    private suns: Sun[] = [];
    private sunText!: Phaser.GameObjects.Text;
    private highlight!: Phaser.GameObjects.Rectangle;

    // Полупрозрачное растение-подсказка, которое показывается под курсором
    private preview!: Phaser.GameObjects.Image;

    private cards: PlantCard[] = [];
    private selectedPlant: PlantId | null = null;

    // Выбрана ли лопата (тогда щелчок по растению выкапывает его)
    private shovelMode = false;
    private shovelBg!: Phaser.GameObjects.Rectangle;

    // Когда карточка снова будет готова к посадке (время игры, мс)
    private cardReadyAt: Record<PlantId, number> = { sunflower: 0, peashooter: 0, wallnut: 0, potatomine: 0, cabbage: 0, icelettuce: 0, bopchoy: 0, spikeweed: 0, springbean: 0, cherrypop: 0, chilibean: 0, zaptail: 0, hotpotato: 0, sugarplum: 0, stunion: 0, stalia: 0, goldleaf: 0 };

    // Что стоит на газоне и кто идёт
    private plants: Plant[] = [];
    private zombies: Zombie[] = [];
    private peas: Pea[] = [];

    // Какие клетки уже заняты растением
    private occupied = new Set<string>();

    // Колонки с рельсами и сами вагонетки (только карта Дикого Запада)
    private railCols: number[] = [];
    private carts: Minecart[] = [];
    // Сколько раз за бой посадили Золотой лист: каждый раз его цена растёт на 25
    private goldLeafPlanted = 0;

    // Газонокосилки (по одной на каждый ряд)
    private mowers: Mower[] = [];

    // Холодный ветер (только Ледяная пещера): текущий ветер и ряд для следующего
    private wind: ColdWind | null = null;
    private windNextRow = 0;

    // Номер текущей волны и сколько зомби в ней уже вышло
    private waveIndex = -1;
    private waveSpawned = 0;

    // Все зомби уровня уже вышли?
    private allSpawned = false;

    // Бой уже проигран? Тогда не спавним больше ничего
    private gameOver = false;

    // Ускорение боя в 2 раза кнопкой (музыка при этом идёт как обычно)
    private speed2x = false;
    // Время игры в мс: идёт в 2 раза быстрее, пока включено ускорение
    private gameTime = 0;
    // Кнопка ускорения, чтобы подсвечивать её, когда ускорение включено
    private speedBg!: Phaser.GameObjects.Rectangle;
    private speedLabel!: Phaser.GameObjects.Text;

    // Шкала прогресса уровня сверху: заполняется по мере выхода зомби,
    // на ней отмечены волны (риски), последняя — золотая
    private progressFill?: Phaser.GameObjects.Rectangle;
    private progressHead?: Phaser.GameObjects.Arc;
    private progressLabel?: Phaser.GameObjects.Text;
    private progressBarX = 200;
    private progressBarW = 540;
    private progressTotalZombies = 0;
    private progressSpawnedZombies = 0;

    constructor ()
    {
        super('Game');
    }

    // Номер уровня (или признак обучения) и выбранные растения приходят из выбора уровней
    init (data: { level?: number; tutorial?: boolean; plants?: PlantId[] })
    {
        const index = data?.level ?? 0;
        this.levelIndex = Math.max(0, Math.min(index, LEVELS.length - 1));
        this.isTutorial = !!data?.tutorial;
        this.level = this.isTutorial ? TUTORIAL : LEVELS[this.levelIndex];

        // Растения, выбранные на экране выбора (берём только те, что есть на уровне)
        const picked = Array.isArray(data?.plants)
            ? data.plants.filter((id) => this.level.plants.includes(id)).slice(0, PLANT_SLOTS)
            : [];
        this.chosenPlants = !this.isTutorial && picked.length ? picked : null;

        // У каждой карты своя сетка: на пиратской она сдвинута под доски и воду
        this.board = BOARDS[this.level.map];
        this.cellW = (this.board.right - this.board.left) / this.board.cols;
        this.cellH = (this.board.bottom - this.board.top) / this.board.rows;
    }

    create ()
    {
        // На телефоне убираем меню по долгому нажатию
        this.input.mouse?.disableContextMenu();

        // Растения этого боя: выбранные перед боем или все растения уровня
        this.plantList = this.chosenPlants ?? [...this.level.plants];

        // Запоминаем уровень и растения, чтобы перезапуск после поражения начал его же
        this.registry.set('level', this.levelIndex);
        this.registry.set('tutorial', this.isTutorial);
        this.registry.set('plants', this.plantList);

        this.unlockedPlants = this.isTutorial ? [] : [...this.plantList];
        this.tutorialStep = -1;
        this.tutorialZombie = undefined;
        this.tutorialSpawned = false;
        this.tutorialRow = null;
        this.tutorialRowRect = undefined;
        this.tutorialText = undefined;
        this.peashooterRow = 2;

        // Сложность берём из настроек: обычная, лёгкая или сложная
        this.difficulty = DIFFICULTIES[getDifficulty()];

        // На старте солнца столько, сколько даёт выбранная сложность
        // (в обучении всегда обычное число, чтобы шаги шли как задумано)
        this.sunAmount = this.isTutorial ? SUN.startAmount : this.difficulty.startSun;
        this.cabbages = [];
        this.suns = [];
        this.plants = [];
        this.zombies = [];
        this.peas = [];
        this.cards = [];
        this.occupied.clear();
        this.railCols = [];
        this.carts = [];
        this.goldLeafPlanted = 0;
        this.mowers = [];
        this.wind = null;
        this.windNextRow = 0;

        // Затерянный город: запоминаем солнечные клетки (светлые плиты поля)
        this.sunTiles = new Set((this.level.sunTiles ?? []).map((tile) => `${tile.col},${tile.row}`));
        this.tileSunTimers.clear();
        this.sunTilesGfx = undefined;
        this.waveIndex = -1;
        this.waveSpawned = 0;
        this.allSpawned = false;
        this.gameOver = false;
        this.selectedPlant = null;
        this.shovelMode = false;
        // Ускорение в начале боя всегда выключено, время идёт как обычно
        this.speed2x = false;
        this.gameTime = 0;
        this.time.timeScale = 1;
        this.tweens.timeScale = 1;
        // Шкала прогресса уровня начинается с нуля
        this.progressFill = undefined;
        this.progressHead = undefined;
        this.progressLabel = undefined;
        this.progressSpawnedZombies = 0;
        this.progressTotalZombies = this.level.waves.reduce((sum, wave) => sum + wave.order.length, 0);
        this.cardReadyAt = { sunflower: 0, peashooter: 0, wallnut: 0, potatomine: 0, cabbage: 0, icelettuce: 0, bopchoy: 0, spikeweed: 0, springbean: 0, cherrypop: 0, chilibean: 0, zaptail: 0, hotpotato: 0, sugarplum: 0, stunion: 0, stalia: 0, goldleaf: 0 };

        // Фон уровня на весь экран (двор, Древний Египет или пиратские моря)
        // Картинка Египта большая (4048×1750), поэтому подгоняем её под размер экрана.
        // У пиратской карты фон с продолженным нижним краем (pirate-bg), чтобы сетка легла на доски.
        const backgroundKey = this.level.map === 'pirate' && this.textures.exists('pirate-bg')
            ? 'pirate-bg'
            : this.level.map === 'wildwest' && this.textures.exists('wild-west-bg')
                ? 'wild-west-bg'
                : this.level.map === 'frost' && this.textures.exists('frost-bg')
                    ? 'frost-bg'
                    : this.level.map === 'lostcity' && this.textures.exists('lostcity-bg')
                        ? 'lostcity-bg'
                        : this.level.map;
        this.add.image(this.scale.width / 2, this.scale.height / 2, backgroundKey)
            .setDisplaySize(this.scale.width, this.scale.height);

        this.drawBridges();
        this.drawRails();
        this.createCarts();
        this.drawGrid();
        this.drawSunTiles();
        this.createMowers();
        this.createHighlight();
        this.createSunCounter();
        this.createPlantCards();
        this.createShovelButton();
        this.createPauseButton();
        this.createSpeedButton();
        this.createProgressBar();

        // Клавиши P и Esc ставят игру на паузу
        this.input.keyboard?.on('keydown-P', () => this.pauseGame());
        this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());

        // Щелчок по газону сажает выбранное растение
        this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            this.onFieldClick(pointer.x, pointer.y);
        });

        if (this.isTutorial)
        {
            // В обучении солнце с неба не падает и волн нет — всё идёт по шагам
            this.startTutorial();
        }
        else
        {
            // Солнце падает по таймеру, плюс одно падает сразу
            this.time.addEvent({
                delay: SUN.fallInterval,
                loop: true,
                callback: () => this.spawnSun()
            });
            this.spawnSun();

            // Волны зомби идут по очереди, пока не кончатся все
            this.scheduleWave(0);

            // В Ледяной пещере каждые 2 минуты по одному ряду дует холодный ветер
            if (this.level.map === 'frost')
            {
                this.time.addEvent({
                    delay: FROST_WIND.interval,
                    loop: true,
                    callback: () => this.startColdWind()
                });
            }
        }

        // Музыка двора: с обучения до уровня 3 включительно.
        // Если браузер ещё не разрешил звук, запустим её после первого касания.
        this.music = undefined;
        if ((this.isTutorial || this.levelIndex <= Game.MUSIC_LAST_INDEX) && this.cache.audio.exists('front-lawn-theme'))
        {
            try
            {
                const music = this.sound.add('front-lawn-theme', { loop: true, volume: 0.35 });
                this.music = music;

                if (this.sound.locked)
                {
                    this.sound.once('unlocked', () => {
                        if (this.music === music) music.play();
                    });
                }
                else
                {
                    music.play();
                }
            }
            catch
            {
                // Звук не завёлся — играем без музыки
            }
        }

        // Убираем всё с поля при выходе с экрана
        this.events.once('shutdown', () => {
            this.music?.stop();
            this.music?.destroy();
            this.music = undefined;
            this.cabbages.forEach((cabbage) => cabbage.destroy());
            this.suns.forEach((sun) => sun.sprite.destroy());
            this.plants.forEach((plant) => plant.sprite.destroy());
            this.zombies.forEach((zombie) => zombie.sprite.destroy());
            this.peas.forEach((pea) => pea.destroy());
        });
    }

    // Лёгкая сетка клеток поверх газона.
    // По воде без моста сажать нельзя, поэтому такие клетки не рисуем.
    private drawGrid ()
    {
        const grid = this.add.graphics().setDepth(10);
        grid.lineStyle(1, 0xffffff, 0.18);

        for (let col = 0; col < this.board.cols; col++)
        {
            for (let row = 0; row < this.board.rows; row++)
            {
                if (!this.isCellUsable(col, row)) continue;

                grid.strokeRect(
                    this.board.left + col * this.cellW,
                    this.board.top + row * this.cellH,
                    this.cellW,
                    this.cellH
                );
            }
        }
    }

    // Затерянный город: солнечные клетки подсвечиваем тёплым золотым цветом,
    // чтобы было видно, куда сажать растение для лишнего солнца
    private drawSunTiles ()
    {
        if (!this.sunTiles.size) return;

        if (!this.sunTilesGfx || !this.sunTilesGfx.scene) this.sunTilesGfx = this.add.graphics().setDepth(9);
        const g = this.sunTilesGfx;
        g.clear();

        this.sunTiles.forEach((key) => {
            const [colStr, rowStr] = key.split(',');
            const col = Number(colStr);
            const row = Number(rowStr);
            const x = this.board.left + col * this.cellW;
            const y = this.board.top + row * this.cellH;
            const w = this.cellW - 4;
            const h = this.cellH - 4;

            // Яркая золотая плитка, чтобы её было хорошо видно на фоне карты
            g.fillStyle(0xffd23f, 0.4);
            g.fillRect(x + 2, y + 2, w, h);
            g.lineStyle(3, 0xffe46b, 0.95);
            g.strokeRect(x + 2, y + 2, w, h);

            // Блик-ромбик в центре плитки
            g.fillStyle(0xfff3a8, 0.75);
            g.fillTriangle(x + 2 + w / 2, y + 2 + h * 0.28, x + 2 + w * 0.68, y + 2 + h / 2, x + 2 + w / 2, y + 2 + h * 0.72);
            g.fillTriangle(x + 2 + w / 2, y + 2 + h * 0.28, x + 2 + w * 0.32, y + 2 + h / 2, x + 2 + w / 2, y + 2 + h * 0.72);
        });
    }

    // Мосты через воду: дощатый настил в тех рядах, где они есть (только пиратская карта)
    private drawBridges ()
    {
        if (this.level.map !== 'pirate' || !this.level.bridges) return;

        const g = this.add.graphics().setDepth(6);
        // Мост чуть заходит на берега с обеих сторон
        const x1 = this.board.left + this.cellW * WATER.from - 4;
        const x2 = this.board.left + this.cellW * (WATER.to + 1) + 4;

        this.level.bridges.forEach((row) => {
            const top = this.board.top + row * this.cellH + 9;
            const bottom = this.board.top + (row + 1) * this.cellH - 4;

            // Тень под мостом
            g.fillStyle(0x000000, 0.25);
            g.fillRect(x1 + 4, top + 6, x2 - x1, bottom - top);

            // Настил из досок
            g.fillStyle(0xb07a3e, 1);
            g.fillRect(x1, top, x2 - x1, bottom - top);

            // Щели между досками
            g.lineStyle(2, 0x6b4423, 0.7);
            for (let x = x1 + 10; x < x2; x += 13)
            {
                g.lineBetween(x, top + 3, x, bottom - 3);
            }

            // Перила сверху и снизу
            g.fillStyle(0x7d5228, 1);
            g.fillRect(x1, top - 5, x2 - x1, 6);
            g.fillRect(x1, bottom - 1, x2 - x1, 6);
            g.lineStyle(2, 0x47301a, 1);
            g.strokeRect(x1, top - 5, x2 - x1, bottom - top + 10);
        });
    }

    // Рельсы с вагонетками (карта Дикого Запада): две железные полосы со шпалами
    // сверху вниз по выбранным колонкам. Больше двух рельс не бывает.
    private drawRails ()
    {
        const cols = (this.level.rails ?? []).slice(0, MAX_RAILS);
        this.railCols = cols;
        if (!cols.length) return;

        const g = this.add.graphics().setDepth(7);

        cols.forEach((col) => {
            const cx = this.board.left + (col + 0.5) * this.cellW;
            const top = this.board.top + 2;
            const bottom = this.board.bottom - 2;

            // Шпалы (деревянные поперечины)
            for (let y = top; y <= bottom - 5; y += 14)
            {
                g.fillStyle(0x6b4423, 0.95);
                g.fillRect(cx - this.cellW * 0.44, y, this.cellW * 0.88, 5);
                g.fillStyle(0x9a6a3a, 0.9);
                g.fillRect(cx - this.cellW * 0.44, y, this.cellW * 0.88, 1.5);
            }

            // Две железные полосы
            [-0.26, 0.26].forEach((side) => {
                const x = cx + this.cellW * side;
                g.fillStyle(0x4a4f55, 1);
                g.fillRect(x - 2.5, top, 5, bottom - top);
                g.fillStyle(0xb9c0c8, 1);
                g.fillRect(x - 1, top, 2, bottom - top);
            });
        });
    }

    // Газонокосилки: по одной слева от каждого ряда, чуть левее газона
    private createMowers ()
    {
        this.mowers = [];

        for (let row = 0; row < this.board.rows; row++)
        {
            const x = this.board.left - MOWER.offsetX;
            // Глубина: нижние ряды поверх верхних; косилка поверх зомби своего ряда
            // (у зомби 30 + 2 * ряд), но под зомби любого ряда ниже
            const sprite = this.add.image(x, this.standY(row, MOWER.height), 'lawn-mower')
                .setDepth(31 + row * 2);

            // Подгоняем размер: высота — MOWER.height
            sprite.setScale(MOWER.height / sprite.height);

            this.mowers.push({ row, sprite, running: false, gone: false });
        }
    }

    // Газонокосилки: если зомби дошёл до левого края — косилка едет вправо
    // и сносит всех зомби в своём ряду. Потом исчезает до конца боя.
    private updateMowers (delta: number)
    {
        const triggerX = this.board.left - MOWER.trigger;
        const endX = this.board.right + 80;

        this.mowers.forEach((mower) => {
            if (mower.gone) return;

            // Ещё стоит на месте: проверяем, не подошёл ли зомби в её ряду
            if (!mower.running)
            {
                const danger = this.zombies.some((zombie) =>
                    !zombie.isDead && zombie.row === mower.row && zombie.sprite.x <= triggerX
                );
                if (!danger) return;

                // Поехали!
                mower.running = true;
                playSound('mower');

                // Мелко трясётся от мотора, пока едет
                this.tweens.add({
                    targets: mower.sprite,
                    y: mower.sprite.y - 2,
                    duration: 70,
                    yoyo: true,
                    repeat: -1
                });
            }

            // Едет вправо
            mower.sprite.x += (MOWER.speed * delta) / 1000;

            // Давит всех зомби в своём ряду, до кого дотянулась
            const frontX = mower.sprite.x + mower.sprite.displayWidth * MOWER.halfWidth;
            this.zombies.forEach((zombie) => {
                if (zombie.isDead || zombie.row !== mower.row) return;
                if (zombie.sprite.x <= frontX) zombie.takeDamage(MOWER.damage);
            });

            // Уехала за край поля — исчезает
            if (mower.sprite.x >= endX)
            {
                this.tweens.killTweensOf(mower.sprite);
                mower.sprite.destroy();
                mower.gone = true;
            }
        });
    }

    // Вагонетки на рельсах: по одной на каждую рельсу, сначала стоят в среднем ряду
    private createCarts ()
    {
        this.carts = this.railCols.map((col) => {
            const row = Math.floor(this.board.rows / 2);
            const x = this.board.left + (col + 0.5) * this.cellW;
            const sprite = this.add.image(x, this.standY(row, CART_HEIGHT), 'minecart').setDepth(26 + row);
            return { col, row, sprite, plant: null };
        });
    }

    // Y центра объекта высотой height, стоящего в ряду row
    // (низ объекта — на STAND.bottomGap выше нижнего края клетки)
    private standY (row: number, height: number)
    {
        return this.board.top + (row + 1) * this.cellH - STAND.bottomGap - height / 2;
    }

    // Вагонетка под щелчком (или null)
    private cartAt (x: number, y: number): Minecart | null
    {
        return this.carts.find((cart) => Math.abs(x - cart.sprite.x) <= 28 && Math.abs(y - cart.sprite.y) <= 22) ?? null;
    }

    // Перекатить вагонетку на следующий свободный ряд (по кругу).
    // Растение внутри едет вместе с ней.
    private moveCart (cart: Minecart)
    {
        const rows = this.board.rows;
        for (let step = 1; step <= rows; step++)
        {
            const nextRow = (cart.row + step) % rows;
            if (this.occupied.has(`${cart.col},${nextRow}`)) continue;
            this.setCartRow(cart, nextRow);
            return;
        }

        // Все клетки на рельсе заняты — вагонетка только покачивается
        const x = cart.sprite.x;
        this.tweens.add({
            targets: cart.sprite,
            x: x + 4,
            duration: 60,
            yoyo: true,
            repeat: 2,
            onComplete: () => cart.sprite.setX(x)
        });
    }

    // Поставить вагонетку в другой ряд: она плавно едет по рельсе, растение едет с ней
    private setCartRow (cart: Minecart, row: number)
    {
        const oldRow = cart.row;
        const plant = cart.plant;

        if (plant)
        {
            this.occupied.delete(`${cart.col},${oldRow}`);
            plant.row = row;
            plant.sprite.setDepth(25 + row);
            this.occupied.add(`${cart.col},${row}`);
        }

        cart.row = row;
        cart.sprite.setDepth(26 + row);

        this.tweens.add({
            targets: cart.sprite,
            y: this.standY(row, CART_HEIGHT),
            duration: 300,
            ease: 'Sine.InOut'
        });

        if (plant)
        {
            this.tweens.add({
                targets: plant.sprite,
                y: this.standY(row, PLANTS[plant.id].height),
                duration: 300,
                ease: 'Sine.InOut'
            });
        }
    }

    // Клетка над водой? (на пиратской карте средние колонки — вода)
    private isWaterCell (col: number)
    {
        if (this.level.map !== 'pirate') return false;
        return col >= WATER.from && col <= WATER.to;
    }

    // Есть ли в этом ряду мост через воду
    private hasBridge (row: number)
    {
        return !!this.level.bridges && this.level.bridges.includes(row);
    }

    // Можно ли ставить растение и ходить по клетке:
    // земля — всегда, вода — только если в ряду есть мост
    private isCellUsable (col: number, row: number)
    {
        return !this.isWaterCell(col) || this.hasBridge(row);
    }

    // Стоит ли в этой клетке вагонетка
    private hasCartAt (col: number, row: number)
    {
        return this.carts.some((cart) => cart.col === col && cart.row === row);
    }

    // Подмёрзшее растение в клетке (на него можно посадить горячую картошку)
    private chilledPlantAt (col: number, row: number): Plant | undefined
    {
        return this.plants.find((p) => p.col === col && p.row === row && p.isChilled);
    }

    // Можно ли посадить это растение в эту клетку:
    // вода без моста — нельзя, картошку-мину на мост — тоже нельзя,
    // на рельсы — нельзя: растение можно поставить только в вагонетку,
    // которая стоит на рельсе,
    // горячую картошку — только на подмёрзшее растение
    private canPlantAt (id: PlantId, col: number, row: number)
    {
        if (!this.isCellUsable(col, row)) return false;
        if (id === 'potatomine' && this.isWaterCell(col) && this.hasBridge(row)) return false;
        if (this.railCols.includes(col) && !this.hasCartAt(col, row)) return false;
        if (id === 'hotpotato' && !this.chilledPlantAt(col, row)) return false;
        // Золотой лист — только в Затерянном городе и только на обычную (не золотую) клетку
        if (id === 'goldleaf' && (!this.level.sunTiles || this.sunTiles.has(`${col},${row}`))) return false;
        return true;
    }

    // Ряды, в которых могут идти зомби: по воде без моста они не пройдут
    private zombieRows (): number[]
    {
        if (this.level.map !== 'pirate') {
            return Array.from({ length: this.board.rows }, (_, i) => i);
        }
        return this.level.bridges && this.level.bridges.length ? this.level.bridges : [2];
    }

    // Подсветка клетки под курсором
    private createHighlight ()
    {
        this.highlight = this.add.rectangle(0, 0, this.cellW - 2, this.cellH - 2, 0xffffff, 0.25)
            .setDepth(20)
            .setVisible(false);

        // Растение-подсказка: показывается полупрозрачным на свободной клетке под курсором
        this.preview = this.add.image(0, 0, PLANTS[this.plantList[0]].texture)
            .setDepth(29.5)
            .setAlpha(0.55)
            .setVisible(false);

        this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
            this.updateHighlightAt(pointer.x, pointer.y);
        });
    }

    // Подсветка клетки под курсором: белая — можно сажать, красная — клетка занята.
    // Если растение выбрано — на свободной клетке показываем его полупрозрачным.
    private updateHighlightAt (x: number, y: number)
    {
        const cell = this.cellAt(x, y);

        // Курсор вне газона — прячем подсветку и подсказку
        if (!cell)
        {
            this.highlight.setVisible(false);
            this.preview.setVisible(false);
            return;
        }

        const center = cellCenter(cell.col, cell.row, this.board);
        this.highlight.setPosition(center.x, center.y).setVisible(true);

        // Вода без моста: сажать и копать нельзя — красная подсветка
        if (!this.isCellUsable(cell.col, cell.row))
        {
            this.highlight.setFillStyle(0xff4a3d, 0.35);
            this.preview.setVisible(false);
            return;
        }

        // Выбрана лопата: занятую клетку подсвечиваем жёлтым — там можно копать
        if (this.shovelMode && !this.gameOver)
        {
            const busy = this.occupied.has(`${cell.col},${cell.row}`);
            this.highlight.setFillStyle(busy ? 0xffe95c : 0xffffff, busy ? 0.4 : 0.25);
            this.preview.setVisible(false);
            return;
        }

        // Растение не выбрано — просто белая подсветка клетки
        if (!this.selectedPlant || this.gameOver)
        {
            this.highlight.setFillStyle(0xffffff, 0.25);
            this.preview.setVisible(false);
            return;
        }

        // Клетка уже занята — красная подсветка, растение туда не поставить.
        // Горячую картошку как раз сажают на подмёрзшее растение — для неё клетка не помеха
        if (this.occupied.has(`${cell.col},${cell.row}`) && this.selectedPlant !== 'hotpotato')
        {
            this.highlight.setFillStyle(0xff4a3d, 0.35);
            this.preview.setVisible(false);
            return;
        }

        // Картошку-мину нельзя ставить на мост — красная подсветка
        if (!this.canPlantAt(this.selectedPlant, cell.col, cell.row))
        {
            this.highlight.setFillStyle(0xff4a3d, 0.35);
            this.preview.setVisible(false);
            return;
        }

        // Свободная клетка — белая подсветка и полупрозрачное растение там, где оно встанет
        this.highlight.setFillStyle(0xffffff, 0.25);

        const def = PLANTS[this.selectedPlant];
        const bottom = this.board.top + (cell.row + 1) * this.cellH - STAND.bottomGap;
        const plantY = bottom - def.height / 2;

        this.preview.setTexture(def.texture);
        this.preview.setScale(def.height / this.preview.height);
        this.preview.setPosition(center.x, plantY).setVisible(true);
    }

    // Счётчик солнца в левом верхнем углу
    private createSunCounter ()
    {
        this.add.rectangle(20, 20, 170, 52, 0x000000, 0.35)
            .setOrigin(0, 0).setDepth(30);

        this.add.image(48, 46, 'sun').setScale(0.6).setDepth(31);

        this.sunText = this.add.text(78, 46, `${this.sunAmount}`, {
            fontFamily: 'Arial Black', fontSize: 26, color: '#ffe95c',
            stroke: '#3b2b00', strokeThickness: 5
        }).setOrigin(0, 0.5).setDepth(31);
    }

    // Карточки растений внизу экрана
    private createPlantCards ()
    {
        const y = this.scale.height - CARD.marginBottom - CARD.height / 2;

        this.plantList.forEach((id, index) => {
            const def = PLANTS[id];
            const x = CARD.marginLeft + index * (CARD.width + CARD.gap) + CARD.width / 2;

            const container = this.add.container(x, y).setDepth(60);

            // Подложка карточки
            const bg = this.add.rectangle(0, 0, CARD.width, CARD.height, 0x6b4423, 0.95)
                .setStrokeStyle(3, 0xd9a441);

            // Картинка растения, вписанная в верх карточки
            const image = this.add.image(0, -8, def.texture);
            const fit = Math.min(68 / image.width, 56 / image.height);
            image.setScale(fit);

            // Цена внизу справа
            const costText = this.add.text(CARD.width / 2 - 10, CARD.height / 2 - 10, `${this.plantCost(id)}`, {
                fontFamily: 'Arial Black', fontSize: 18, color: '#ffe95c',
                stroke: '#3b2b00', strokeThickness: 4
            }).setOrigin(1, 0.5);

            const costSun = this.add.image(CARD.width / 2 - 14 - costText.width, CARD.height / 2 - 10, 'sun')
                .setScale(0.32);

            // Тёмная завеса «отдыха»: закрывает карточку сверху и тает со временем
            const cooldown = this.add.rectangle(-CARD.width / 2, -CARD.height / 2, CARD.width, CARD.height, 0x000000, 0.6)
                .setOrigin(0, 0)
                .setVisible(false);

            container.add([bg, image, costText, costSun, cooldown]);

            // Щелчок по карточке выбирает растение (пока карточка отдыхает — нельзя)
            container.setSize(CARD.width, CARD.height);
            container.setInteractive({ useHandCursor: true });
            container.on('pointerdown', () => {
                if (this.gameOver) return;
                if (!this.unlockedPlants.includes(id)) return;
                if (this.gameTime < this.cardReadyAt[id]) return;

                this.selectedPlant = this.selectedPlant === id ? null : id;
                this.shovelMode = false;
                this.refreshCards();
                this.refreshShovel();

                // Обновляем подсказку под курсором (курсор сейчас на карточке — она скроется)
                this.updateHighlightAt(this.input.activePointer.x, this.input.activePointer.y);
            });

            this.cards.push({ id, container, bg, image, cooldown, costText, costSun });
        });

        this.refreshCards();
    }

    // Обновляем вид карточек: хватает ли солнца и какое выбрано
    private refreshCards ()
    {
        this.cards.forEach((card) => {
            const unlocked = this.unlockedPlants.includes(card.id);
            card.container.setVisible(unlocked);
            if (!unlocked) return;

            const cost = this.plantCost(card.id);
            const affordable = this.sunAmount >= cost;
            const selected = this.selectedPlant === card.id;

            // Цена на карточке: у Золотого листа она растёт после каждой посадки
            if (card.costText.text !== `${cost}`)
            {
                card.costText.setText(`${cost}`);
                card.costSun.setX(CARD.width / 2 - 14 - card.costText.width);
            }

            card.image.setAlpha(affordable ? 1 : 0.45);
            card.container.setAlpha(affordable ? 1 : 0.7);
            card.bg.setFillStyle(0x6b4423, 0.95);
            card.bg.setStrokeStyle(selected ? 5 : 3, selected ? 0xffe95c : 0xd9a441);
        });

        this.updateCardCooldowns();
    }

    // Завеса «отдыха» на карточках тает, пока карточка не будет готова
    private updateCardCooldowns ()
    {
        const now = this.gameTime;

        this.cards.forEach((card) => {
            const def = PLANTS[card.id];
            const remaining = Math.max(0, this.cardReadyAt[card.id] - now);
            const fraction = remaining / def.recharge;

            if (fraction <= 0)
            {
                card.cooldown.setVisible(false);
            }
            else
            {
                card.cooldown.setVisible(true);
                card.cooldown.setDisplaySize(CARD.width, CARD.height * fraction);
            }
        });
    }

    // Щелчок по газону: выбранной лопатой копаем, выбранным растением — сажаем
    private onFieldClick (x: number, y: number)
    {
        if (this.gameOver) return;

        // Если щелчок по солнцу — его собирает само солнце (см. Sun.ts),
        // а вагонетка, поле и посадка не срабатывают.
        // Собираемое солнце уже «исчезло» (isGone), но 350 мс летит к счётчику —
        // поэтому смотрим, что оно ещё на экране (активно и не растаяло до конца)
        const onSun = this.suns.some((sun) => {
            const sprite = sun.sprite;
            if (!sprite.active || !sprite.visible || sprite.alpha <= 0) return false;
            return Math.abs(x - sprite.x) <= sprite.displayWidth / 2 && Math.abs(y - sprite.y) <= sprite.displayHeight / 2;
        });
        if (onSun) return;

        // Лопата: если в клетке что-то растёт — выкапываем
        if (this.shovelMode)
        {
            const cell = this.cellAt(x, y);
            if (cell) this.digAt(cell.col, cell.row);
            return;
        }

        // Растение не выбрано: щелчок по вагонетке перекатывает её на следующий ряд
        if (!this.selectedPlant)
        {
            const cart = this.cartAt(x, y);
            if (cart) this.moveCart(cart);
            return;
        }

        const cell = this.cellAt(x, y);
        if (!cell) return;

        // По воде без моста сажать нельзя, а мину — ещё и на мост
        if (!this.canPlantAt(this.selectedPlant, cell.col, cell.row)) return;

        // В обучении на шагах с зомби сажать можно только в подсвеченный ряд
        if (this.isTutorial && this.tutorialRow !== null && cell.row !== this.tutorialRow) return;

        // Нет солнца или клетка занята — ничего не делаем.
        // Исключение — горячая картошка: её сажают прямо на подмёрзшее растение
        // (проверку делает canPlantAt)
        if (this.sunAmount < this.plantCost(this.selectedPlant)) return;
        if (this.occupied.has(`${cell.col},${cell.row}`) && this.selectedPlant !== 'hotpotato') return;

        this.plant(this.selectedPlant, cell.col, cell.row);
    }

    // Кнопка лопаты справа от карточек растений
    private createShovelButton ()
    {
        const y = this.scale.height - CARD.marginBottom - CARD.height / 2;
        const x = CARD.marginLeft + PLANT_ORDER_LENGTH * (CARD.width + CARD.gap) + SHOVEL.gap + SHOVEL.slot / 2;

        const container = this.add.container(x, y).setDepth(60);

        const bg = this.add.rectangle(0, 0, SHOVEL.slot, SHOVEL.slot, 0x6b4423, 0.95)
            .setStrokeStyle(3, 0xd9a441);
        this.shovelBg = bg;

        const image = this.add.image(0, 0, 'shovel');
        image.setScale(Math.min(64 / image.width, 64 / image.height));

        container.add([bg, image]);

        // Щелчок по лопате включает и выключает её (растение при этом снимается с выбора)
        container.setSize(SHOVEL.slot, SHOVEL.slot);
        container.setInteractive({ useHandCursor: true });
        container.on('pointerdown', () => {
            if (this.gameOver) return;

            this.shovelMode = !this.shovelMode;
            this.selectedPlant = null;
            this.refreshCards();
            this.refreshShovel();
            this.updateHighlightAt(this.input.activePointer.x, this.input.activePointer.y);
        });

        this.refreshShovel();
    }

    // Вид кнопки лопаты: когда она выбрана — жёлтая рамка
    private refreshShovel ()
    {
        this.shovelBg.setStrokeStyle(this.shovelMode ? 5 : 3, this.shovelMode ? 0xffe95c : 0xd9a441);
    }

    // Выкопать растение из клетки: оно пропадает, клетка освобождается, солнце не возвращается
    private digAt (col: number, row: number)
    {
        if (!this.occupied.has(`${col},${row}`)) return;

        const target = this.plants.find((p) => p.col === col && p.row === row && !p.isDead);
        if (target) target.takeDamage(9999);

        playSound('dig');

        // После копания лопата убирается
        this.shovelMode = false;
        this.refreshShovel();
        this.updateHighlightAt(this.input.activePointer.x, this.input.activePointer.y);
    }

    // Кнопка паузы в правом верхнем углу
    private createPauseButton ()
    {
        const container = this.add.container(this.scale.width - 74, 46).setDepth(70);

        const bg = this.add.rectangle(0, 0, 108, 44, 0x000000, 0.4).setStrokeStyle(2, 0xffffff, 0.7);
        const label = this.add.text(0, 0, 'Пауза', {
            fontFamily: 'Arial Black', fontSize: 20, color: '#ffffff',
            stroke: '#000000', strokeThickness: 4
        }).setOrigin(0.5);

        container.add([bg, label]);
        container.setSize(108, 44);
        container.setInteractive({ useHandCursor: true });
        container.on('pointerdown', () => this.pauseGame());
    }

    // Кнопка ускорения боя в 2 раза (слева от кнопки паузы)
    private createSpeedButton ()
    {
        // Кнопка паузы занимает 108 точек у правого края; ставим эту на 10 точек левее
        const x = this.scale.width - 74 - 54 - 10 - 70;
        const y = 46;

        const container = this.add.container(x, y).setDepth(70);

        this.speedBg = this.add.rectangle(0, 0, 140, 44, 0x000000, 0.4).setStrokeStyle(2, 0xffffff, 0.7);
        this.speedLabel = this.add.text(0, 0, 'Скорость x2', {
            fontFamily: 'Arial Black', fontSize: 18, color: '#ffffff',
            stroke: '#000000', strokeThickness: 4
        }).setOrigin(0.5);

        container.add([this.speedBg, this.speedLabel]);
        container.setSize(140, 44);
        container.setInteractive({ useHandCursor: true });
        container.on('pointerdown', () => {
            if (this.gameOver) return;
            this.toggleSpeed();
        });

        this.refreshSpeedButton();
    }

    // Шкала прогресса уровня сверху экрана: полоска от левого края к правому
    // заполняется, пока выходят зомби; риски на ней — волны, последняя золотая
    private createProgressBar ()
    {
        // В обучении волн нет — шкала не нужна
        if (this.isTutorial || !this.level.waves.length) return;

        const x = this.progressBarX;
        const w = this.progressBarW;
        const y = 46;
        const total = this.progressTotalZombies;
        const waves = this.level.waves;

        // Подложка шкалы с тёмной рамкой
        const container = this.add.container(0, 0).setDepth(70);

        const bg = this.add.rectangle(x, y, w, 16, 0x000000, 0.45).setOrigin(0, 0.5)
            .setStrokeStyle(2, 0xffffff, 0.75);

        // Заполнение: растёт слева направо
        this.progressFill = this.add.rectangle(x + 2, y, 0, 10, 0xff6b3d, 0.95).setOrigin(0, 0.5);

        container.add([bg, this.progressFill]);

        // Риски волн: сколько зомби выходит к концу каждой волны — там и стоит отметка
        let passed = 0;
        waves.forEach((wave, index) => {
            passed += wave.order.length;
            const markX = x + (w * passed) / total;
            const isLast = index === waves.length - 1;

            // Последняя волна — золотая отметка повыше, остальные — белые
            const mark = this.add.rectangle(markX, y, isLast ? 4 : 3, isLast ? 30 : 24,
                isLast ? 0xffe95c : 0xffffff, isLast ? 1 : 0.85).setOrigin(0.5);
            container.add(mark);

            // Маленький флажок на последней отметке
            if (isLast)
            {
                const flag = this.add.triangle(markX + 6, y - 12, 0, 0, 12, 6, 0, 12, 0xff5a3c)
                    .setOrigin(0.5).setStrokeStyle(1, 0x3b1a00);
                container.add(flag);
            }
        });

        // Бегунок (красный кружок), который едет по шкале вместе с заполнением
        this.progressHead = this.add.circle(x + 2, y, 10, 0xff4a3d, 1)
            .setStrokeStyle(2, 0x2b0a06);
        container.add(this.progressHead);

        // Надпись «Волна 2 из 6» справа от шкалы
        this.progressLabel = this.add.text(x + w + 26, y, '', {
            fontFamily: 'Arial Black', fontSize: 18, color: '#ffffff',
            stroke: '#000000', strokeThickness: 4
        }).setOrigin(0, 0.5);
        container.add(this.progressLabel);

        this.updateProgressBar();
    }

    // Обновить шкалу прогресса: заполнение, бегунок и номер волны
    private updateProgressBar ()
    {
        if (!this.progressFill || !this.progressHead || !this.progressLabel) return;

        const w = this.progressBarW - 4;
        const total = Math.max(1, this.progressTotalZombies);
        const ratio = Math.min(1, this.progressSpawnedZombies / total);
        const fillW = Math.round(w * ratio);

        this.progressFill.setSize(fillW, 10);
        this.progressHead.setX(this.progressBarX + 2 + fillW);

        const wavesCount = this.level.waves.length;
        const current = Math.min(wavesCount, Math.max(1, this.waveIndex + 1));
        this.progressLabel.setText(`Волна ${current} из ${wavesCount}`);
    }

    // Включить или выключить ускорение боя в 2 раза
    private toggleSpeed ()
    {
        this.speed2x = !this.speed2x;

        // В 2 раза быстрее идут таймеры, волны, задержки и анимации;
        // скорость зомби, растений и солнц растёт в update за счёт ускоренного delta
        const factor = this.speed2x ? 2 : 1;
        this.time.timeScale = factor;
        this.tweens.timeScale = factor;

        playSound('pause');
        this.refreshSpeedButton();
    }

    // Вид кнопки ускорения: включено — жёлтая рамка и надпись
    private refreshSpeedButton ()
    {
        if (!this.speedBg || !this.speedLabel) return;

        if (this.speed2x)
        {
            this.speedBg.setFillStyle(0x6b4423, 0.85);
            this.speedBg.setStrokeStyle(3, 0xffe95c);
            this.speedLabel.setColor('#ffe95c');
        }
        else
        {
            this.speedBg.setFillStyle(0x000000, 0.4);
            this.speedBg.setStrokeStyle(2, 0xffffff, 0.7);
            this.speedLabel.setColor('#ffffff');
        }
    }

    // Поставить бой на паузу и показать поверх него экран паузы
    private pauseGame ()
    {
        if (this.gameOver || !this.scene.isActive()) return;

        playSound('pause');
        this.scene.launch('Pause');
        this.scene.pause();
    }

    // Сажаем растение в клетку
    private plant (id: PlantId, col: number, row: number)
    {
        const def = PLANTS[id];
        const center = cellCenter(col, row, this.board);

        // Низ растения на несколько пикселей выше нижнего края клетки
        const bottom = this.board.top + (row + 1) * this.cellH - STAND.bottomGap;
        const y = bottom - def.height / 2;

        // В обучении мина «закапывается» быстрее, чтобы не ждать долго
        const plant = new Plant(this, id, col, row, center.x, y, this.isTutorial ? 2500 : COMBAT.mineArmTime);
        const baseScale = def.height / plant.sprite.height;

        // Растение «вырастает» из земли
        plant.sprite.setScale(baseScale * 0.3);
        this.tweens.add({
            targets: plant.sprite,
            scale: baseScale,
            duration: 180,
            ease: 'Back.Out'
        });

        // Горячая картошка на подмёрзшем растении делит с ним клетку:
        // не занимает её и не освобождает, когда тает
        const shared = id === 'hotpotato' && this.occupied.has(`${col},${row}`);

        // Когда растение съели — освобождаем клетку
        // (ряд берём у самого растения: оно могло уехать в вагонетке)
        plant.onEaten = (byZombie) => {
            if (!shared) this.occupied.delete(`${plant.col},${plant.row}`);
            this.plants = this.plants.filter((p) => p !== plant);
            const cart = this.carts.find((c) => c.plant === plant);
            if (cart) cart.plant = null;

            // Чили-боб: зомби, который его доел, столбенеет и взрывается
            if (id === 'chilibean' && byZombie && !byZombie.isDead) this.chiliBeanEaten(byZombie);
        };

        // Если клетка на вагонетке — кладём растение в вагонетку:
        // оно ездит вместе с ней, а зомби его видят и едят, как обычное
        // (горячая картошка на растении в вагонетке просто лежит поверх него)
        const cart = shared ? undefined : this.carts.find((c) => c.col === col && c.row === row);
        if (cart)
        {
            cart.plant = plant;
            plant.inCart = true;
        }

        this.plants.push(plant);
        this.occupied.add(`${col},${row}`);
        this.spendSun(this.plantCost(id));

        // Золотой лист: следующая посадка будет дороже на 25 солнца
        if (id === 'goldleaf') this.goldLeafPlanted++;

        // Карточка уходит на «отдых»
        this.cardReadyAt[id] = this.gameTime + def.recharge;

        // Звук посадки
        playSound('plant');

        // Горячая картошка сразу растапливает лёд вокруг и тает сама
        if (id === 'hotpotato') this.igniteHotPotato(plant);

        // Золотой лист сразу делает клетку золотой и исчезает
        if (id === 'goldleaf') this.goldLeaf(plant);

        // После посадки выбор сбрасывается, подсказка прячется
        this.selectedPlant = null;
        this.preview.setVisible(false);
        this.highlight.setFillStyle(0xffffff, 0.25);
        this.refreshCards();

        // В обучении смотрим, тот ли это шаг
        if (this.isTutorial) this.onTutorialPlanted(id, row);
    }

    // Сколько стоит растение сейчас: у Золотого листа цена растёт с каждой посадкой
    // (первая — 25, потом 50, 75 и так далее)
    private plantCost (id: PlantId): number
    {
        if (id === 'goldleaf') return PLANTS.goldleaf.cost * (1 + this.goldLeafPlanted);
        return PLANTS[id].cost;
    }

    // Золотой лист: делает клетку, куда его посадили, золотой (она начинает давать солнце,
    // как подсолнух), потом сам тает и исчезает
    private goldLeaf (plant: Plant)
    {
        const key = `${plant.col},${plant.row}`;

        // Только в Затерянном городе и только если клетка ещё не золотая
        if (this.level.sunTiles && !this.sunTiles.has(key))
        {
            this.sunTiles.add(key);
            this.drawSunTiles();
        }

        // Золотой блик на клетке
        const glow = this.add.circle(plant.sprite.x, plant.sprite.y, this.cellW * 0.45, 0xffd23f, 0.5).setDepth(44);
        this.tweens.add({
            targets: glow,
            scale: 1.5,
            alpha: 0,
            duration: 450,
            onComplete: () => glow.destroy()
        });

        // Лист тает и исчезает — он одноразовый
        this.tweens.add({
            targets: plant.sprite,
            scale: plant.baseScale * 0.2,
            alpha: 0,
            duration: 420,
            onComplete: () => {
                if (!plant.isDead) plant.takeDamage(9999);
            }
        });
    }

    // Горячая картошка: растапливает лёд только у того растения, на котором сидит,
    // потом сама тает и исчезает
    private igniteHotPotato (plant: Plant)
    {
        // Тёплый оранжевый круг на клетке
        const glow = this.add.circle(plant.sprite.x, plant.sprite.y, this.cellW * 0.4, 0xffb347, 0.45).setDepth(44);
        this.tweens.add({
            targets: glow,
            scale: 1.5,
            alpha: 0,
            duration: 420,
            onComplete: () => glow.destroy()
        });

        // Тает только растение под картошкой (остальные в округе не трогаем)
        const under = this.plants.find((other) => other !== plant && !other.isDead && other.col === plant.col && other.row === plant.row);
        if (under && under.thawAll())
        {
            // Ледяные осколки на месте оттаявшего растения
            const puff = this.add.circle(under.sprite.x, under.sprite.y, 14, 0xbfefff, 0.8).setDepth(45);
            this.tweens.add({
                targets: puff,
                scale: 2,
                alpha: 0,
                duration: 260,
                onComplete: () => puff.destroy()
            });
        }

        playSound('warm');

        // Через мгновение картошка тает и исчезает
        this.time.delayedCall(600, () => {
            if (!plant.isDead) plant.takeDamage(9999);
        });
    }

    // Холодный ветер: дует по одному ряду справа налево и замораживает растения
    private startColdWind ()
    {
        if (this.level.map !== 'frost' || this.gameOver) return;

        // Ряд выбираем по кругу, чтобы ветер задевал все рядки
        const row = this.windNextRow % this.board.rows;
        this.windNextRow = (row + 1) % this.board.rows;

        const y = this.board.top + (row + 0.5) * this.cellH;
        const x = this.board.right + 80;

        // Две полупрозрачные ледяные полосы, которые летят по ряду
        const band = this.add.rectangle(x, y, 130, this.cellH * 0.9, 0xbfefff, 0.5).setDepth(46);
        const band2 = this.add.rectangle(x, y, 60, this.cellH * 0.5, 0xffffff, 0.5).setDepth(47);

        this.wind = { row, front: x, hit: new Set(), bands: [band, band2] };
        playSound('freeze');
    }

    // Каждый кадр: ветер летит влево и морозит растения, мимо которых проходит
    private updateColdWind (delta: number)
    {
        if (!this.wind) return;

        const wind = this.wind;
        wind.front -= (FROST_WIND.speed * delta) / 1000;
        wind.bands.forEach((band) => { band.x = wind.front; });

        this.plants.forEach((plant) => {
            if (plant.isDead || plant.row !== wind.row || wind.hit.has(plant)) return;
            if (plant.sprite.x < wind.front) return;
            wind.hit.add(plant);
            plant.addFreeze();
        });

        // Ветер улетел за левый край — убираем полосы
        if (wind.front < this.board.left - 90)
        {
            wind.bands.forEach((band) => band.destroy());
            this.wind = null;
        }
    }

    // Подмёрзшее растение справа, по которому можно стрелять, чтобы растопить лёд.
    // Это умеют только стреляющие растения: горохострел, капуста и электрохвост
    private hasChilledPlantAhead (plant: Plant): boolean
    {
        if (plant.id !== 'peashooter' && plant.id !== 'cabbage' && plant.id !== 'zaptail') return false;

        return this.plants.some((other) => {
            if (other === plant || !other.isChilled) return false;
            // Электрохвост бьёт в своём и соседнем ряду, остальные — только в своём
            if (plant.id === 'zaptail')
            {
                if (Math.abs(other.row - plant.row) > 1) return false;
            }
            else if (other.row !== plant.row) return false;
            return other.sprite.x > plant.sprite.x;
        });
    }

    // Свой выстрел попал в подмёрзшее растение — лёд трескается на одну стадию
    private thawPlant (plant: Plant, x: number, y: number)
    {
        if (!plant.thawOne()) return;

        // Ледяные брызги на месте попадания
        const shard = this.add.circle(x, y, 10, 0xbfefff, 0.85).setDepth(45);
        this.tweens.add({
            targets: shard,
            scale: 2,
            alpha: 0,
            duration: 220,
            onComplete: () => shard.destroy()
        });

        playSound('crack');
    }

    // Картошка-мина: если готовый зомби подошёл близко — взрыв
    private checkMines ()
    {
        this.plants.forEach((mine) => {
            if (mine.id !== 'potatomine' || !mine.armed || mine.isDead || mine.isFrozen) return;

            // Летающий зомби (на чайке) пролетает над миной — она на нём не взрывается
            const trigger = this.zombies.some((zombie) => {
                if (zombie.isDead || zombie.isFlying || zombie.row !== mine.row) return false;
                return Math.abs(zombie.sprite.x - mine.sprite.x) <= COMBAT.mineRange;
            });

            if (trigger) this.explodeMine(mine);
        });
    }

    // Расстояние от боп-чоя до ближнего края зомби (до его тела, а не до середины картинки).
    // Так удар достаёт зомби, который уже стоит вплотную к ореху на соседней клетке
    private bopDistance (plant: Plant, zombie: Zombie): number
    {
        return Math.abs(zombie.sprite.x - plant.sprite.x) - zombie.sprite.displayWidth * 0.3;
    }

    // Боп-чой бьёт кулаком ближайшего зомби в своём ряду рядом с собой (в 1,5 клетки от себя вперёд и назад)
    private punchBopChoy (plant: Plant)
    {
        const range = this.cellW * COMBAT.bopRangeCells + 0.5;

        let goal: Zombie | null = null;
        let best = Infinity;
        for (const zombie of this.zombies)
        {
            if (zombie.isDead || zombie.row !== plant.row) continue;
            const dist = this.bopDistance(plant, zombie);
            if (dist > range) continue;
            if (dist < best)
            {
                best = dist;
                goal = zombie;
            }
        }

        if (!goal) return;

        goal.takeDamage(COMBAT.bopDamage);

        // Короткий выпад кулаком
        const baseX = plant.sprite.x;
        this.tweens.add({
            targets: plant.sprite,
            x: baseX + 9,
            duration: 90,
            yoyo: true
        });

        playSound('splat');
    }

    // Ледяной салат: когда зомби подошёл близко — замораживает его и исчезает сам
    private checkIceLettuce ()
    {
        this.plants.forEach((lettuce) => {
            if (lettuce.id !== 'icelettuce' || lettuce.isDead || lettuce.isFrozen) return;

            // Ищем ближайшего живого зомби своего ряда, который ещё не прошёл салат.
            // Летающий зомби (на чайке) над салатом не замерзает — салат его не трогает
            let goal: Zombie | null = null;
            for (const zombie of this.zombies)
            {
                if (zombie.isDead || zombie.isFlying || zombie.row !== lettuce.row) continue;
                const dist = zombie.sprite.x - lettuce.sprite.x;
                // Срабатывает, даже если зомби уже стоит на клетке салата (левее его центра),
                // но не трогает зомби, который ушёл дальше влево
                if (dist < -this.cellW * 0.6 || dist > COMBAT.freezeRange) continue;
                if (!goal || zombie.sprite.x < goal.sprite.x) goal = zombie;
            }

            if (!goal) return;

            goal.freeze(COMBAT.freezeMs);
            lettuce.takeDamage(9999);

            // Голубая льдинка-вспышка
            const puff = this.add.circle(goal.sprite.x, goal.sprite.y, 16, 0xbfefff, 0.75).setDepth(45);
            this.tweens.add({
                targets: puff,
                scale: 2.4,
                alpha: 0,
                duration: 280,
                onComplete: () => puff.destroy()
            });

            playSound('freeze');
        });
    }

    // Колючка: ранит всех зомби, которые идут по её клетке
    private spikeAttack (plant: Plant)
    {
        const victims = this.zombies.filter((zombie) => {
            if (zombie.isDead || zombie.row !== plant.row) return false;
            return Math.abs(zombie.sprite.x - plant.sprite.x) <= COMBAT.spikeweedRange;
        });

        if (!victims.length) return;

        victims.forEach((zombie) => zombie.takeDamage(COMBAT.spikeweedDamage));

        // Колючки чуть подпрыгивают
        this.tweens.add({
            targets: plant.sprite,
            scaleX: plant.baseScale * 1.08,
            duration: 90,
            yoyo: true
        });

        playSound('splat');
    }

    // Пружинный боб подбрасывает одного зомби рядом и после этого отдыхает
    private launchByBean (plant: Plant)
    {
        let goal: Zombie | null = null;
        for (const zombie of this.zombies)
        {
            if (zombie.isDead || zombie.row !== plant.row) continue;
            const dist = zombie.sprite.x - plant.sprite.x;
            if (dist < -20 || dist > COMBAT.springRange) continue;
            if (!goal || zombie.sprite.x < goal.sprite.x) goal = zombie;
        }

        if (!goal) return;

        goal.launch();
        plant.rest(COMBAT.springRecharge);
        playSound('spring');
    }

    // Вишня-хлопушка: взрыв по площади 3×3 клетки вокруг себя.
    // Урон вдвое меньше вишнёвой бомбы (900 вместо 1800).
    private explodeCherryPop (plant: Plant)
    {
        const x = plant.sprite.x;
        const y = plant.sprite.y;
        // Половина ширины взрыва — полторы клетки (три клетки в ряд)
        const rangeX = this.cellW * 1.5;

        this.zombies.forEach((zombie) => {
            if (zombie.isDead) return;
            if (Math.abs(zombie.row - plant.row) > 1) return;
            if (Math.abs(zombie.sprite.x - x) > rangeX) return;
            zombie.takeDamage(COMBAT.cherryPopDamage);
        });

        // Вишня исчезает и освобождает клетку
        plant.takeDamage(9999);

        // Картинка «БУМ!» на весь взрыв (3×3 клетки) и вспышка с дымом
        this.showBoom(x, y, this.cellW * 2.8);
        const flash = this.add.circle(x, y, 34, 0xffe066, 0.95).setDepth(45);
        const fire = this.add.circle(x, y, 26, 0xff5a1a, 0.9).setDepth(44);
        const smoke = this.add.circle(x, y, 20, 0x333333, 0.45).setDepth(43);

        this.tweens.add({
            targets: flash,
            scale: 5.2,
            alpha: 0,
            duration: 380,
            onComplete: () => flash.destroy()
        });
        this.tweens.add({
            targets: fire,
            scale: 6.2,
            alpha: 0,
            duration: 460,
            onComplete: () => fire.destroy()
        });
        this.tweens.add({
            targets: smoke,
            scale: 4,
            alpha: 0,
            y: y - 30,
            duration: 620,
            onComplete: () => smoke.destroy()
        });

        playSound('explode');
    }

    // Электрохвост: молния бьёт ближайшего зомби в своём или соседнем ряду,
    // потом перескакивает ещё на одного зомби рядом. Урон вдвое слабее тростника-молнии.
    private zapTail (plant: Plant)
    {
        // Первая цель — ближайший живой зомби справа в своём или соседнем ряду
        let first: Zombie | null = null;
        for (const zombie of this.zombies)
        {
            if (zombie.isDead) continue;
            if (Math.abs(zombie.row - plant.row) > 1) continue;
            if (zombie.sprite.x <= plant.sprite.x) continue;
            if (!first || zombie.sprite.x < first.sprite.x) first = zombie;
        }

        // Ближе зомби (или вместо него) подмёрзшее растение — молния растапливает лёд
        let iceTarget: Plant | null = null;
        for (const other of this.plants)
        {
            if (other === plant || !other.isChilled) continue;
            if (Math.abs(other.row - plant.row) > 1) continue;
            if (other.sprite.x <= plant.sprite.x) continue;
            if (first && other.sprite.x >= first.sprite.x) continue;
            if (!iceTarget || other.sprite.x < iceTarget.sprite.x) iceTarget = other;
        }

        if (!first && !iceTarget) return;

        if (iceTarget)
        {
            this.thawPlant(iceTarget, iceTarget.sprite.x, iceTarget.sprite.y - 10);
            this.drawBolt(plant.sprite.x, plant.sprite.y - 18, iceTarget.sprite.x, iceTarget.sprite.y, null);

            // Растение чуть вздрагивает от разряда
            const hitX0 = plant.sprite.x;
            this.tweens.add({
                targets: plant.sprite,
                x: hitX0 + 3,
                duration: 60,
                yoyo: true,
                onComplete: () => plant.sprite.setX(hitX0)
            });

            playSound('zap');
            return;
        }

        // Дальше точно есть зомби-цель (иначе бы мы вышли выше)
        const target = first as Zombie;
        const startX = plant.sprite.x;
        const startY = plant.sprite.y - 18;
        const hitX = target.sprite.x;
        const hitY = target.sprite.y;

        target.takeDamage(COMBAT.zapDamage);

        // Молния перескакивает на одного зомби рядом с первым
        let second: Zombie | null = null;
        let bestDist: number = COMBAT.zapChainRange;
        for (const zombie of this.zombies)
        {
            if (zombie === target || zombie.isDead) continue;
            const dist = Math.hypot(zombie.sprite.x - hitX, zombie.sprite.y - hitY);
            if (dist > bestDist) continue;
            bestDist = dist;
            second = zombie;
        }
        if (second) second.takeDamage(COMBAT.zapDamage);

        // Рисуем молнию и вспышку
        this.drawBolt(startX, startY, hitX, hitY, second ? { x: second.sprite.x, y: second.sprite.y } : null);

        // Растение чуть вздрагивает от разряда
        const baseX = plant.sprite.x;
        this.tweens.add({
            targets: plant.sprite,
            x: baseX + 3,
            duration: 60,
            yoyo: true,
            onComplete: () => plant.sprite.setX(baseX)
        });

        playSound('zap');
    }

    // Нарисовать молнию: ломаная линия с изломами, которая быстро тает.
    // next — куда молния перескочила дальше (или null)
    private drawBolt (x1: number, y1: number, x2: number, y2: number, next: { x: number; y: number } | null)
    {
        const points: { x: number; y: number }[] = [{ x: x1, y: y1 }];

        const addJagged = (ax: number, ay: number, bx: number, by: number) => {
            const steps = 4;
            for (let i = 1; i <= steps; i++)
            {
                const t = i / steps;
                const jitter = i === steps ? 0 : 9;
                points.push({
                    x: ax + (bx - ax) * t + (Math.random() - 0.5) * jitter * 2,
                    y: ay + (by - ay) * t + (Math.random() - 0.5) * jitter * 2
                });
            }
        };

        addJagged(x1, y1, x2, y2);
        if (next) addJagged(x2, y2, next.x, next.y);

        const g = this.add.graphics().setDepth(52);

        // Голубое свечение и жёлтая сердцевина
        const strokeBolt = (width: number, color: number, alpha: number) => {
            g.lineStyle(width, color, alpha);
            g.beginPath();
            g.moveTo(points[0].x, points[0].y);
            for (let i = 1; i < points.length; i++) g.lineTo(points[i].x, points[i].y);
            g.strokePath();
        };
        strokeBolt(8, 0x9fe8ff, 0.4);
        strokeBolt(3, 0xfff27a, 1);

        const flash = this.add.circle(x2, y2, 12, 0xfff6a8, 0.85).setDepth(51);

        this.tweens.add({
            targets: [g, flash],
            alpha: 0,
            duration: 200,
            onComplete: () => {
                g.destroy();
                flash.destroy();
            }
        });
    }

    // Чили-боб: зомби, который его съел, сначала столбенеет на 1.5 с, потом взрывается.
    // Облако острого газа оглушает всех зомби позади него в том же ряду.
    private chiliBeanEaten (zombie: Zombie)
    {
        zombie.stun(COMBAT.chiliStun, 0xffb36b);

        this.time.delayedCall(COMBAT.chiliStun, () => {
            if (this.gameOver || zombie.isDead) return;

            const x = zombie.sprite.x;
            const y = zombie.sprite.y;
            const row = zombie.row;

            // Газ: зомби, которые идут позади (правее), оглушены
            this.zombies.forEach((other) => {
                if (other === zombie || other.isDead || other.row !== row) return;
                if (other.sprite.x < x - 4) return;
                other.stun(COMBAT.chiliGasStun, 0xa8d8a0);
            });

            // Зомби-едок взрывается
            zombie.takeDamage(9999);

            // Картинка «БУМ!», оранжевая вспышка и облако газа
            this.showBoom(x, y, this.cellW * 1.3);
            const flash = this.add.circle(x, y, 22, 0xffb347, 0.95).setDepth(45);
            const fire = this.add.circle(x, y, 15, 0xff5a1a, 0.9).setDepth(44);
            const gas = this.add.circle(x + 18, y, 26, 0xb4e08c, 0.4).setDepth(43);

            this.tweens.add({
                targets: flash,
                scale: 3.6,
                alpha: 0,
                duration: 320,
                onComplete: () => flash.destroy()
            });
            this.tweens.add({
                targets: fire,
                scale: 4.4,
                alpha: 0,
                duration: 400,
                onComplete: () => fire.destroy()
            });
            this.tweens.add({
                targets: gas,
                scale: 4,
                alpha: 0,
                x: x + 90,
                duration: 700,
                onComplete: () => gas.destroy()
            });

            playSound('explode');
        });
    }

    // Картинка «БУМ!» на месте взрыва: появляется, немного растёт и тает.
    // width — итоговая ширина картинки на экране в точках
    private showBoom (x: number, y: number, width: number)
    {
        if (!this.textures.exists('boom')) return;

        const boom = this.add.image(x, y, 'boom').setDepth(46);
        const fit = width / boom.width;
        boom.setScale(fit * 0.65);
        boom.setAngle(Math.round(Math.random() * 24 - 12));

        this.tweens.add({
            targets: boom,
            scale: fit,
            alpha: 0,
            duration: 420,
            ease: 'Quad.Out',
            onComplete: () => boom.destroy()
        });
    }

    // Взрыв мины: гибнут зомби рядом, мина исчезает, вспышка и звук
    private explodeMine (mine: Plant)
    {
        const x = mine.sprite.x;
        const y = mine.sprite.y;

        // Бьём всех зомби своего ряда в радиусе взрыва (летающих на чайке не задевает)
        this.zombies.forEach((zombie) => {
            if (zombie.isDead || zombie.isFlying || zombie.row !== mine.row) return;
            if (Math.abs(zombie.sprite.x - x) <= COMBAT.mineBlast)
            {
                zombie.takeDamage(COMBAT.mineDamage);
            }
        });

        // Мина исчезает и освобождает клетку
        mine.takeDamage(9999);

        // Картинка «БУМ!» и вспышка: быстро растут и тают
        this.showBoom(x, y, this.cellW * 1.15);
        const flash = this.add.circle(x, y, 18, 0xffd23d, 0.95).setDepth(45);
        const fire = this.add.circle(x, y, 12, 0xff7a1a, 0.9).setDepth(44);

        this.tweens.add({
            targets: flash,
            scale: 4.2,
            alpha: 0,
            duration: 320,
            onComplete: () => flash.destroy()
        });
        this.tweens.add({
            targets: fire,
            scale: 5.2,
            alpha: 0,
            duration: 420,
            onComplete: () => fire.destroy()
        });

        playSound('explode');
    }

    // Капуста-катапульта бросила кочан по ближнему зомби в своём ряду
    private launchCabbage (plant: Plant)
    {
        // Цель — ближайший живой зомби справа в том же ряду
        let goal: Zombie | null = null;
        for (const zombie of this.zombies)
        {
            if (zombie.isDead || zombie.row !== plant.row) continue;
            if (zombie.sprite.x <= plant.sprite.x) continue;
            if (!goal || zombie.sprite.x < goal.sprite.x) goal = zombie;
        }

        if (!goal) return;

        // Ближе зомби (или вместо него) подмёрзшее растение — кочан летит в него и разбивает лёд
        let iceTarget: Plant | null = null;
        for (const other of this.plants)
        {
            if (other === plant || !other.isChilled || other.row !== plant.row) continue;
            if (other.sprite.x <= plant.sprite.x) continue;
            if (other.sprite.x >= goal.sprite.x) continue;
            if (!iceTarget || other.sprite.x < iceTarget.sprite.x) iceTarget = other;
        }

        const fromX = plant.sprite.x + plant.sprite.displayWidth * 0.2;
        const fromY = plant.sprite.y - 26;
        const toX = iceTarget ? iceTarget.sprite.x : goal.sprite.x;
        const toY = iceTarget ? iceTarget.sprite.y : goal.sprite.y + 6;
        const arc = 110;

        const sprite = this.add.image(fromX, fromY, 'cabbage-ball').setDepth(50);
        this.cabbages.push(sprite);

        // Полет по дуге: координаты считаем сами, потом шлёпаем
        const flight = { t: 0 };
        this.tweens.add({
            targets: flight,
            t: 1,
            duration: COMBAT.cabbageFlightMs,
            ease: 'Linear',
            onUpdate: () => {
                if (!sprite.active) return;
                sprite.x = fromX + (toX - fromX) * flight.t;
                sprite.y = fromY + (toY - fromY) * flight.t - Math.sin(Math.PI * flight.t) * arc;
                sprite.angle += 8;
            },
            onComplete: () => {
                if (sprite.active)
                {
                    if (iceTarget) this.thawPlant(iceTarget, toX, toY);
                    else this.splashCabbage(toX, toY, plant.row);
                    sprite.destroy();
                }
                this.cabbages = this.cabbages.filter((c) => c !== sprite);
            }
        });

        playSound('shoot');
    }

    // Капуста упала: главный урон тому, в кого попала, и брызги соседям рядом
    private splashCabbage (x: number, y: number, row: number)
    {
        this.zombies.forEach((zombie) => {
            if (zombie.isDead || zombie.row !== row) return;
            const dist = Math.abs(zombie.sprite.x - x);
            if (dist <= 30)
            {
                zombie.takeDamage(COMBAT.cabbageDamage);
            }
            else if (dist <= COMBAT.cabbageSplashRadius)
            {
                zombie.takeDamage(COMBAT.cabbageSplash);
            }
        });

        // Зелёная клякса в месте падения
        const splat = this.add.circle(x, y, 10, 0x9be15d, 0.8).setDepth(45);
        this.tweens.add({
            targets: splat,
            scale: 2.2,
            alpha: 0,
            duration: 240,
            onComplete: () => splat.destroy()
        });

        playSound('splat');
    }

    // Горохострел выстрелил
    private spawnPea (plant: Plant)
    {
        const x = plant.sprite.x + plant.sprite.displayWidth * 0.35;
        const y = plant.sprite.y - 8;
        this.peas.push(new Pea(this, x, y, plant.row, this.board.right + 40));
        playSound('shoot');
    }

    // Сахарная слива кидает снежок в ближайшего зомби своего ряда:
    // зомби получает немного урона и на время становится вдвое медленнее
    private launchSnowball (plant: Plant)
    {
        // Цель — ближайший живой зомби справа в том же ряду
        let goal: Zombie | null = null;
        for (const zombie of this.zombies)
        {
            if (zombie.isDead || zombie.row !== plant.row) continue;
            if (zombie.sprite.x < plant.sprite.x - 10) continue;
            if (!goal || zombie.sprite.x < goal.sprite.x) goal = zombie;
        }

        if (!goal) return;

        const target = goal;
        const fromX = plant.sprite.x + plant.sprite.displayWidth * 0.25;
        const fromY = plant.sprite.y - plant.sprite.displayHeight * 0.3;

        // Снежок летит к зомби и тает при попадании
        const ball = this.add.circle(fromX, fromY, 8, 0xeaf9ff, 1).setDepth(50)
            .setStrokeStyle(2, 0x9fd8ff);

        this.tweens.add({
            targets: ball,
            x: target.sprite.x,
            y: target.sprite.y,
            duration: 240,
            onComplete: () => {
                ball.destroy();
                if (target.isDead) return;

                target.slow(COMBAT.snowSlowMs, COMBAT.snowSlowFactor);
                target.takeDamage(COMBAT.snowDamage);

                // Снежинки-вспышка на месте попадания
                const puff = this.add.circle(target.sprite.x, target.sprite.y, 12, 0xdff4ff, 0.8).setDepth(45);
                this.tweens.add({
                    targets: puff,
                    scale: 2,
                    alpha: 0,
                    duration: 240,
                    onComplete: () => puff.destroy()
                });

                playSound('freeze');
            }
        });
    }

    // Вонючка пышет зелёным газом вперёд в своём ряду:
    // все зомби на пути газа столбенеют на несколько секунд
    private stinkCloud (plant: Plant)
    {
        const fromX = plant.sprite.x + plant.sprite.displayWidth * 0.3;
        const goalX = fromX + COMBAT.stinkRange;

        // В облако попадают зомби своего ряда от носа вонючки до конца газа
        const victims = this.zombies.filter((zombie) => {
            if (zombie.isDead || zombie.row !== plant.row) return false;
            return zombie.sprite.x >= fromX - 20 && zombie.sprite.x <= goalX;
        });

        if (!victims.length) return;

        victims.forEach((zombie) => zombie.stun(COMBAT.stinkStunMs, 0x9be36a));

        // Зелёное облако газа: вылетает от вонючки вперёд и тает
        const width = COMBAT.stinkRange + 30;
        const cloud = this.add.ellipse(fromX + width / 2, plant.sprite.y, width, this.cellH * 0.7, 0x9be36a, 0.45).setDepth(48);
        const cloud2 = this.add.ellipse(fromX + width / 2, plant.sprite.y - 8, width * 0.7, this.cellH * 0.45, 0xc8f59b, 0.4).setDepth(49);
        this.tweens.add({
            targets: [cloud, cloud2],
            alpha: 0,
            scaleX: 1.12,
            duration: 650,
            onComplete: () => {
                cloud.destroy();
                cloud2.destroy();
            }
        });

        // Вонючка пыхтит: чуть надувается и возвращается обратно
        this.tweens.add({
            targets: plant.sprite,
            scaleX: plant.baseScale * 1.12,
            scaleY: plant.baseScale * 0.92,
            duration: 140,
            yoyo: true
        });

        playSound('stink');

        // Вонючка одноразовая: после первого вздоха сразу исчезает
        // (даём договорить короткой анимации пыха и убираем растение)
        this.time.delayedCall(160, () => {
            if (!plant.isDead) plant.takeDamage(9999);
        });
    }

    // Сталлия (из PvZ 2) пышет фиолетовым облаком на 3×3 клетки вокруг себя:
    // все зомби в облаке на время становятся вдвое медленнее, а сама Сталлия исчезает
    private staliaCloud (plant: Plant)
    {
        const range = this.cellW * COMBAT.staliaRangeCells;

        // Облако задевает зомби в своём и соседних рядах, не дальше одной клетки в стороны
        const victims = this.zombies.filter((zombie) => {
            if (zombie.isDead) return false;
            if (Math.abs(zombie.row - plant.row) > 1) return false;
            return Math.abs(zombie.sprite.x - plant.sprite.x) <= range;
        });

        if (!victims.length) return;

        victims.forEach((zombie) => zombie.slow(COMBAT.staliaSlowMs, COMBAT.staliaSlowFactor, 0xd9b3ff));

        // Фиолетовое облако на 3×3 клетки: расходятся и тают
        const w = range * 2;
        const h = this.cellH * 3;
        const cloud = this.add.ellipse(plant.sprite.x, plant.sprite.y, w, h, 0xb983ff, 0.4).setDepth(48);
        const cloud2 = this.add.ellipse(plant.sprite.x, plant.sprite.y - 6, w * 0.65, h * 0.6, 0xe0c8ff, 0.45).setDepth(49);
        this.tweens.add({
            targets: [cloud, cloud2],
            alpha: 0,
            scaleX: 1.18,
            scaleY: 1.18,
            duration: 750,
            onComplete: () => {
                cloud.destroy();
                cloud2.destroy();
            }
        });

        // Сталлия пыхтит и исчезает — она одноразовая
        this.tweens.add({
            targets: plant.sprite,
            scaleX: plant.baseScale * 1.15,
            scaleY: plant.baseScale * 0.9,
            duration: 140,
            yoyo: true
        });
        playSound('stink');

        this.time.delayedCall(180, () => {
            if (!plant.isDead) plant.takeDamage(9999);
        });
    }

    // Затерянный город: если на солнечной клетке стоит растение,
    // клетка сама даёт солнце, как подсолнух
    private updateSunTiles (delta: number)
    {
        if (!this.sunTiles.size) return;

        // Убираем из памяти погибшие растения
        this.tileSunTimers.forEach((_, plant) => {
            if (plant.isDead) this.tileSunTimers.delete(plant);
        });

        this.plants.forEach((plant) => {
            // Картошка делит клетку с другим растением — она солнце не включает
            if (plant.isDead || plant.inCart || plant.id === 'hotpotato') return;
            if (!this.sunTiles.has(`${plant.col},${plant.row}`)) return;

            // Золотая клетка даёт солнце раз в 20 секунд (первое — тоже через 20 секунд)
            const timer = (this.tileSunTimers.get(plant) ?? COMBAT.tileSunInterval) - delta;
            if (timer > 0)
            {
                this.tileSunTimers.set(plant, timer);
                return;
            }

            this.tileSunTimers.set(plant, COMBAT.tileSunInterval);
            this.tileSun(plant);
        });
    }

    // Солнечная клетка дала солнце: над плитой вспыхивает золотой блик и появляется солнце
    private tileSun (plant: Plant)
    {
        const x = this.board.left + (plant.col + 0.5) * this.cellW;
        const y = this.board.top + (plant.row + 0.5) * this.cellH;

        const glow = this.add.circle(x, y, this.cellW * 0.35, 0xffe46b, 0.55).setDepth(24);
        this.tweens.add({
            targets: glow,
            scale: 1.8,
            alpha: 0,
            duration: 420,
            onComplete: () => glow.destroy()
        });

        this.giveSun(plant);
    }

    // Подсолнух дал солнце
    private giveSun (plant: Plant)
    {
        const sun = new Sun(
            this,
            plant.sprite.x,
            plant.sprite.y + 16,
            () => this.addSun(SUN.value),
            plant.sprite.y - 28
        );
        this.suns.push(sun);
    }

    // Куда попал щелчок — какая это клетка (или ничего)
    private cellAt (x: number, y: number)
    {
        const b = this.board;
        if (x < b.left || x > b.right || y < b.top || y > b.bottom)
        {
            return null;
        }

        return {
            col: Math.floor((x - b.left) / this.cellW),
            row: Math.floor((y - b.top) / this.cellH)
        };
    }

    // Новое солнце падает с неба (только на клетки, где можно сажать)
    private spawnSun ()
    {
        if (this.gameOver) return;

        // Собираем все клетки, куда можно сажать (на пиратской карте — не вода без моста)
        const cells: { col: number; row: number }[] = [];
        for (let col = 0; col < this.board.cols; col++)
        {
            for (let row = 0; row < this.board.rows; row++)
            {
                if (this.isCellUsable(col, row)) cells.push({ col, row });
            }
        }

        const cell = cells[Math.floor(Math.random() * cells.length)];
        const center = cellCenter(cell.col, cell.row, this.board);

        // Небольшой разброс внутри клетки
        const x = center.x + (Math.random() - 0.5) * this.cellW * 0.6;
        const landingY = center.y + (Math.random() - 0.5) * this.cellH * 0.4;

        this.suns.push(new Sun(this, x, landingY, () => this.addSun(SUN.value)));
    }

    // Запуск волны с номером index: ждём паузу, показываем надпись, начинаем выпускать зомби
    private scheduleWave (index: number)
    {
        if (this.gameOver) return;

        // Волны кончились — осталось только победить оставшихся зомби
        if (index >= this.level.waves.length)
        {
            this.allSpawned = true;
            return;
        }

        const wave = this.level.waves[index];

        // На сложной сложности паузы короче, на лёгкой — длиннее
        const pauseMs = this.isTutorial ? wave.pauseBefore : wave.pauseBefore * this.difficulty.delayMul;
        this.time.delayedCall(pauseMs, () => {
            if (this.gameOver) return;

            this.waveIndex = index;
            this.waveSpawned = 0;
            this.showWaveTitle(index);
            this.spawnNextInWave();
        });
    }

    // Выпускаем следующего зомби из текущей волны, а когда она кончилась — зовём следующую
    private spawnNextInWave ()
    {
        if (this.gameOver) return;

        const wave = this.level.waves[this.waveIndex];
        if (!wave) return;

        if (this.waveSpawned >= wave.order.length)
        {
            this.scheduleWave(this.waveIndex + 1);
            return;
        }

        this.spawnZombie(wave.order[this.waveSpawned]);
        this.waveSpawned++;
        // Шкала прогресса уровня сдвигается с каждым вышедшим зомби
        this.progressSpawnedZombies++;

        if (this.waveSpawned >= wave.order.length)
        {
            // Это был последний зомби волны — через паузу начнётся следующая
            this.scheduleWave(this.waveIndex + 1);
        }
        else
        {
            const intervalMs = this.isTutorial ? wave.interval : wave.interval * this.difficulty.delayMul;
            this.time.delayedCall(intervalMs, () => this.spawnNextInWave());
        }
    }

    // Надпись в начале волны: «Волна 1», «Волна 2» или «Последняя волна!»
    private showWaveTitle (index: number)
    {
        playSound('wave');

        const isLast = index === this.level.waves.length - 1;
        const text = isLast ? 'Последняя волна!' : `Волна ${index + 1}`;

        const title = this.add.text(this.scale.width / 2, 96, text, {
            fontFamily: 'Arial Black', fontSize: 44, color: '#ff4a3d',
            stroke: '#2b0a06', strokeThickness: 8
        }).setOrigin(0.5).setDepth(80).setScale(0.6).setAlpha(0);

        // Надпись появляется, держится и тает
        this.tweens.add({
            targets: title,
            alpha: 1,
            scale: 1,
            duration: 260,
            ease: 'Back.Out',
            onComplete: () => {
                this.time.delayedCall(1400, () => {
                    this.tweens.add({
                        targets: title,
                        alpha: 0,
                        duration: 400,
                        onComplete: () => title.destroy()
                    });
                });
            }
        });
    }

    // Новый зомби выходит справа (row можно задать — так делает обучение)
    private spawnZombie (id: ZombieId, row?: number)
    {
        if (this.gameOver) return;

        const def = ZOMBIES[id];
        // Ряд выбираем только из тех, где есть проход: по воде без моста зомби не пройдут.
        // Летающий зомби (на чайке) перелетает воду, поэтому может выйти в любом ряду.
        const rows = this.zombieRows();
        const zombieRow = row ?? (def.flying
            ? Math.floor(Math.random() * this.board.rows)
            : rows[Math.floor(Math.random() * rows.length)]);

        // Ноги зомби на несколько пикселей выше нижнего края клетки — картинка ставится по низу
        const bottom = this.board.top + (zombieRow + 1) * this.cellH - STAND.bottomGap;
        const y = bottom - def.height / 2;

        const zombie = new Zombie(this, id, zombieRow, this.board.right + 40, y, this.board.left);

        // На выбранной сложности зомби крепче/слабее и идут быстрее/медленнее
        if (!this.isTutorial)
        {
            zombie.hp = Math.round(zombie.hp * this.difficulty.hpMul);
            zombie.speed = zombie.speed * this.difficulty.speedMul;
        }

        this.zombies.push(zombie);
    }

    // Начислить солнце и обновить счётчик
    private addSun (amount: number)
    {
        this.sunAmount += amount;
        this.updateSunText();
        playSound('sun');

        // В обучении сбор солнца — это второй шаг
        if (this.isTutorial && this.tutorialStep === 1) this.runTutorialStep(2);

        // Счётчик «подпрыгивает» — видно, что солнце пришло
        this.tweens.add({
            targets: this.sunText,
            scale: 1.25,
            duration: 120,
            yoyo: true
        });
    }

    // Потратить солнце на растение
    private spendSun (amount: number)
    {
        this.sunAmount -= amount;
        this.updateSunText();
    }

    private updateSunText ()
    {
        this.sunText.setText(`${this.sunAmount}`);
        this.refreshCards();
    }

    // ===== Обучение =====

    // Начать обучение: подсказка сверху и первый шаг
    private startTutorial ()
    {
        this.tutorialText = this.add.text(this.scale.width / 2, 64, '', {
            fontFamily: 'Arial', fontSize: 22, color: '#ffffff',
            align: 'center', wordWrap: { width: 640 },
            stroke: '#000000', strokeThickness: 4,
            backgroundColor: 'rgba(0,0,0,0.55)',
            padding: { x: 12, y: 8 }
        }).setOrigin(0.5).setDepth(75);

        // Подсветка ряда, в который нужно сажать (появляется не на всех шагах)
        const rowY = this.board.top + this.cellH * 2.5;
        this.tutorialRowRect = this.add.rectangle(
            (this.board.left + this.board.right) / 2, rowY, this.board.right - this.board.left, this.cellH,
            0xffe95c, 0.22
        ).setDepth(15).setVisible(false);

        this.runTutorialStep(0);
    }

    // Текст подсказки обучения
    private setTutorialText (text: string)
    {
        this.tutorialText?.setText(text);
    }

    // Выдать растение в обучении и дать солнца на него, если не хватает
    private unlockTutorialPlant (id: PlantId)
    {
        if (!this.unlockedPlants.includes(id)) this.unlockedPlants.push(id);

        const cost = PLANTS[id].cost;
        if (this.sunAmount < cost)
        {
            this.sunAmount = cost;
            this.updateSunText();
        }

        this.refreshCards();
    }

    // Подсветить ряд для посадки (null — снять подсветку)
    private setTutorialRow (row: number | null)
    {
        this.tutorialRow = row;
        if (!this.tutorialRowRect) return;

        if (row === null)
        {
            this.tutorialRowRect.setVisible(false);
            return;
        }

        const rowY = this.board.top + this.cellH * (row + 0.5);
        this.tutorialRowRect.setPosition((this.board.left + this.board.right) / 2, rowY).setVisible(true);
    }

    // Выпустить зомби-задание в заданном ряду и запомнить его
    private spawnTutorialZombie (id: ZombieId, row: number)
    {
        if (this.gameOver) return;

        const before = this.zombies.length;
        this.spawnZombie(id, row);
        this.tutorialZombie = this.zombies[before];
        this.tutorialSpawned = true;
    }

    // Выполнить шаг обучения
    private runTutorialStep (step: number)
    {
        if (this.gameOver) return;

        this.tutorialStep = step;
        this.tutorialZombie = undefined;
        this.tutorialSpawned = false;
        this.setTutorialRow(null);

        // Выбор растения сбрасываем, чтобы игрок сам выбрал новое
        this.selectedPlant = null;
        this.refreshCards();

        switch (step)
        {
            case 0:
                this.unlockTutorialPlant('sunflower');
                this.setTutorialText('Привет! Это твой двор. Сначала посади подсолнух: щёлкни по его карточке внизу, потом по свободной клетке газона.');
                break;

            case 1:
                this.setTutorialText('Отлично! Подсолнух даёт солнце. Щёлкни по солнышку, когда оно появится.');
                break;

            case 2:
                this.unlockTutorialPlant('peashooter');
                this.setTutorialText('Теперь посади горохострела — он стреляет по зомби.');
                break;

            case 3:
                this.setTutorialText('Справа идёт зомби. Горохострел сам будет в него стрелять — подожди немного.');
                this.time.delayedCall(900, () => {
                    if (this.tutorialStep === 3) this.spawnTutorialZombie('zombie', this.peashooterRow);
                });
                break;

            case 4: {
                // Зомби идёт в ряд горохострела — подсвечиваем его для стены-ореха
                this.unlockTutorialPlant('wallnut');
                this.setTutorialRow(this.peashooterRow);
                this.setTutorialText('Молодец! Поставь стену-орех в подсвеченный ряд — она задержит зомби.');
                this.time.delayedCall(700, () => {
                    if (this.tutorialStep === 4) this.spawnTutorialZombie('zombie', this.peashooterRow);
                });
                break;
            }

            case 5: {
                // Прошлые зомби-задания убираем, чтобы не мешали
                this.zombies.forEach((z) => {
                    if (!z.isDead) z.takeDamage(9999);
                });

                // Ряд для мины — любой, где нет горохострела
                const row = this.peashooterRow === 0 ? 1 : 0;
                this.unlockTutorialPlant('potatomine');
                this.setTutorialRow(row);
                this.setTutorialText('Отлично! Теперь картошка-мина. Посади её в подсвеченный ряд — она взорвётся, когда зомби подойдёт близко.');
                this.time.delayedCall(700, () => {
                    if (this.tutorialStep === 5) this.spawnTutorialZombie('zombie', row);
                });
                break;
            }

            case 6: {
                // Ряд для капусты — третий, свободный от прошлых заданий
                const row = this.peashooterRow === 4 ? 3 : 4;
                this.unlockTutorialPlant('cabbage');
                this.setTutorialRow(row);
                this.setTutorialText('И последнее — капуста-катапульта. Посади её в подсвеченный ряд, она сама разберётся с зомби.');
                this.time.delayedCall(700, () => {
                    if (this.tutorialStep === 6) this.spawnTutorialZombie('zombie', row);
                });
                break;
            }

            default:
                // Все шаги пройдены
                this.setTutorialRow(null);
                this.setTutorialText('Ты молодец! Ты научился сажать растения и побеждать зомби.');
                this.time.delayedCall(2600, () => {
                    if (!this.gameOver)
                    {
                        this.gameOver = true;
                        playSound('win');
                        this.scene.start('Win', { tutorial: true });
                    }
                });
                break;
        }
    }

    // Игрок посадил растение в обучении — проверяем, тот ли это шаг
    private onTutorialPlanted (id: PlantId, row: number)
    {
        if (id === 'peashooter') this.peashooterRow = row;

        if (this.tutorialStep === 0 && id === 'sunflower') this.runTutorialStep(1);
        else if (this.tutorialStep === 2 && id === 'peashooter') this.runTutorialStep(3);
        else if (this.tutorialStep === 4 && id === 'wallnut') this.runTutorialStep(5);
        else if (this.tutorialStep === 6 && id === 'cabbage') this.runTutorialStep(7);
    }

    // Каждый кадр в обучении: ждём, пока зомби-задание погибнет
    private updateTutorial ()
    {
        const waitZombie = this.tutorialStep === 3 || this.tutorialStep === 5 || this.tutorialStep === 6;
        if (!waitZombie) return;

        if (this.tutorialSpawned && this.tutorialZombie && this.tutorialZombie.isDead)
        {
            this.runTutorialStep(this.tutorialStep + 1);
        }
    }

    // Зомби доел орех или дошёл до дома?
    private endGame ()
    {
        if (this.gameOver) return;
        this.gameOver = true;
        playSound('lose');
        this.scene.start('GameOver');
    }

    // Все зомби побеждены — победа
    private winGame ()
    {
        if (this.gameOver) return;
        this.gameOver = true;
        // Уровень пройден — открываем следующий
        unlockLevel(this.levelIndex + 1);
        playSound('win');
        this.scene.start('Win');
    }

    update (_time: number, delta: number)
    {
        if (this.gameOver) return;

        // Ускорение боя: весь бой идёт в 2 раза быстрее (музыка не ускоряется)
        if (this.speed2x) delta *= 2;
        this.gameTime += delta;

        // Карточки отдыхают и постепенно становятся готовыми
        this.updateCardCooldowns();

        // Шкала прогресса уровня
        this.updateProgressBar();

        // 1. Растения: подсолнухи дают солнце, горохострелы стреляют
        this.plants.forEach((plant) => {
            // Боп-чой бьёт только того, кто рядом; колючка — того, кто идёт по её клетке;
            // пружинный боб — того, кто подошёл вплотную; остальные — зомби справа в своём ряду
            const zombieAhead = plant.id === 'bopchoy'
                ? this.zombies.some((zombie) => {
                    if (zombie.isDead || zombie.row !== plant.row) return false;
                    return this.bopDistance(plant, zombie) <= this.cellW * COMBAT.bopRangeCells + 0.5;
                })
                : plant.id === 'spikeweed'
                    ? this.zombies.some((zombie) => {
                        if (zombie.isDead || zombie.row !== plant.row) return false;
                        return Math.abs(zombie.sprite.x - plant.sprite.x) <= COMBAT.spikeweedRange;
                    })
                    : plant.id === 'springbean'
                        ? this.zombies.some((zombie) => {
                            if (zombie.isDead || zombie.row !== plant.row) return false;
                            const dist = zombie.sprite.x - plant.sprite.x;
                            return dist >= -20 && dist <= COMBAT.springRange;
                        })
                        : plant.id === 'zaptail'
                            ? this.zombies.some((zombie) => {
                                if (zombie.isDead) return false;
                                // Бьёт в своём или соседнем ряду, только вперёд (вправо)
                                if (Math.abs(zombie.row - plant.row) > 1) return false;
                                return zombie.sprite.x > plant.sprite.x;
                            })
                        : plant.id === 'stunion'
                            ? this.zombies.some((zombie) => {
                                if (zombie.isDead || zombie.row !== plant.row) return false;
                                // Пышет газом только вперёд, на своё расстояние
                                const dist = zombie.sprite.x - plant.sprite.x;
                                return dist >= -10 && dist <= COMBAT.stinkRange;
                            })
                        : plant.id === 'stalia'
                            ? this.zombies.some((zombie) => {
                                if (zombie.isDead || zombie.row !== plant.row) return false;
                                // Сталлия срабатывает, только когда зомби в её ряду дошёл до неё
                                // и уже кусает её (дотянулся ртом до растения)
                                if (zombie.sprite.x < plant.sprite.x) return false;
                                const rightEdge = plant.sprite.x + plant.sprite.displayWidth * 0.35;
                                return zombie.biteX <= rightEdge;
                            })
                        : this.zombies.some(
                            (zombie) => zombie.row === plant.row && zombie.sprite.x > plant.sprite.x
                        );

            // Стреляющие растения бьют и по своему подмёрзшему растению, чтобы растопить лёд
            // (сахарная слива и вонючка льда не топят — они бьют только зомби)
            const hasZombieAhead = zombieAhead || (plant.id !== 'sugarplum' && plant.id !== 'stunion' && plant.id !== 'stalia' && this.hasChilledPlantAhead(plant));

            plant.update(
                delta,
                hasZombieAhead,
                () => {
                    if (plant.id === 'cabbage') this.launchCabbage(plant);
                    else if (plant.id === 'bopchoy') this.punchBopChoy(plant);
                    else if (plant.id === 'spikeweed') this.spikeAttack(plant);
                    else if (plant.id === 'springbean') this.launchByBean(plant);
                    else if (plant.id === 'cherrypop') this.explodeCherryPop(plant);
                    else if (plant.id === 'zaptail') this.zapTail(plant);
                    else if (plant.id === 'sugarplum') this.launchSnowball(plant);
                    else if (plant.id === 'stunion') this.stinkCloud(plant);
                    else if (plant.id === 'stalia') this.staliaCloud(plant);
                    else this.spawnPea(plant);
                },
                () => this.giveSun(plant)
            );
        });

        // 1а. Затерянный город: солнечные клетки под растениями дают солнце
        this.updateSunTiles(delta);

        // 1б. Картошка-мина: ждёт зомби и взрывается
        this.checkMines();

        // 1в. Ледяной салат: замораживает зомби рядом
        this.checkIceLettuce();

        // 1г. Газонокосилки: срабатывают, когда зомби дошёл до левого края
        this.updateMowers(delta);

        // 1д. Холодный ветер в Ледяной пещере
        this.updateColdWind(delta);

        // 2. Зомби: идут или едят растение на пути
        this.zombies.forEach((zombie) => {
            // Ищем растение в своём ряду, до которого зомби уже дотянулся ртом.
            // Колючку зомби не едят — просто идут по ней.
            // Зомби на чайке пролетает над миной и ледяным салатом — не ест их.
            // Едим только то, что впереди (слева): растение позади зомби он не замечает
            const target = this.plants.find((plant) => {
                if (plant.row !== zombie.row || plant.isDead || plant.id === 'spikeweed') return false;
                if (zombie.isFlying && (plant.id === 'potatomine' || plant.id === 'icelettuce')) return false;
                if (plant.sprite.x > zombie.sprite.x) return false;
                const rightEdge = plant.sprite.x + plant.sprite.displayWidth * 0.35;
                return zombie.biteX <= rightEdge;
            });

            const adapter = target
                ? {
                    x: target.sprite.x,
                    width: target.sprite.displayWidth,
                    takeDamage: (n: number) => target.takeDamage(n, zombie)
                }
                : null;

            const reachedHouse = zombie.update(delta, adapter);

            if (reachedHouse)
            {
                this.endGame();
            }
        });

        // 3. Горошины: летят и бьют зомби
        this.peas.forEach((pea) => {
            pea.update(delta);

            if (pea.isDead) return;

            const hitZombie = this.zombies.find((zombie) => {
                if (zombie.row !== pea.row || zombie.isDead) return false;
                const half = zombie.sprite.displayWidth * 0.3;
                return pea.sprite.x >= zombie.sprite.x - half && pea.sprite.x <= zombie.sprite.x + half;
            });

            // Подмёрзшее растение на пути: горошина разбивает лёд на одну стадию
            const hitPlant = this.plants.find((plant) => {
                if (plant.row !== pea.row || !plant.isChilled) return false;
                const half = plant.sprite.displayWidth * 0.4;
                return pea.sprite.x >= plant.sprite.x - half && pea.sprite.x <= plant.sprite.x + half;
            });

            // Если на пути и зомби, и растение подо льдом — бьём то, что левее
            if (hitPlant && (!hitZombie || hitPlant.sprite.x < hitZombie.sprite.x))
            {
                this.thawPlant(hitPlant, pea.sprite.x, pea.sprite.y);
                pea.destroy();
            }
            else if (hitZombie)
            {
                hitZombie.takeDamage(COMBAT.peaDamage);
                pea.destroy();
            }
        });

        // 4. Солнца
        this.suns.forEach((sun) => sun.update(delta));

        // Убираем умерших и исчезнувших
        this.suns = this.suns.filter((sun) => !sun.isGone);
        this.zombies = this.zombies.filter((zombie) => !zombie.isDead);
        this.peas = this.peas.filter((pea) => !pea.isDead);
        this.plants = this.plants.filter((plant) => !plant.isDead);

        // Шаги обучения: ждём, пока зомби-задание погибнет
        if (this.isTutorial) this.updateTutorial();

        // Все зомби вышли и побеждены — победа (в обучении победа своя)
        if (!this.isTutorial && this.allSpawned && this.zombies.length === 0)
        {
            this.winGame();
        }
    }
}
