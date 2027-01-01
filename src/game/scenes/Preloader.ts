import { Scene } from 'phaser';

// Экран загрузки: показывает полоску, пока грузятся картинки, потом идёт в меню.
export class Preloader extends Scene
{
    constructor ()
    {
        super('Preloader');
    }

    init ()
    {
        // Тёмная подложка и простая полоска загрузки
        this.cameras.main.setBackgroundColor(0x20361b);

        const barWidth = 400;
        const centerX = this.scale.width / 2;
        const centerY = this.scale.height / 2;

        this.add.rectangle(centerX, centerY, barWidth + 8, 32).setStrokeStyle(2, 0xffffff);

        const bar = this.add.rectangle(centerX - barWidth / 2 + 2, centerY, 4, 24, 0x9be15d).setOrigin(0, 0.5);

        this.add.text(centerX, centerY - 50, 'Загружаем двор…', {
            fontFamily: 'Arial', fontSize: 24, color: '#ffffff'
        }).setOrigin(0.5);

        this.load.on('progress', (progress: number) => {
            bar.width = 4 + (barWidth - 8) * progress;
        });
    }

    preload ()
    {
        // Картинки игры лежат в папке public/assets
        this.load.setPath('assets');
        this.load.image('lawn', 'lawn.png');
        this.load.image('egypt', 'egypt.webp');
        this.load.image('pirate', 'pirate.png');
        this.load.image('wildwest', 'wild-west.png');
        this.load.image('frost', 'frost-caves.png');
        this.load.image('lostcity', 'lost-city.png');

        // Растения
        this.load.image('sunflower', 'sunflower.png');
        this.load.image('peashooter', 'peashooter.png');
        this.load.image('wallnut', 'wallnut.png');
        this.load.image('potato-mine', 'potato-mine.png');
        this.load.image('cabbage', 'cabbage-pult.png');
        this.load.image('ice-lettuce', 'ice-lettuce.png');
        this.load.image('bop-choy', 'bop-choy.png');
        this.load.image('spikeweed', 'spikeweed.png');
        this.load.image('spring-bean', 'spring-bean.png');
        this.load.image('cherry-pop', 'cherry-pop.png');
        this.load.image('chili-bean', 'chili-bean.png');
        this.load.image('zaptail', 'zaptail.png');
        this.load.image('hot-potato', 'hot-potato.png');
        this.load.image('sugar-plum', 'sugar-plum.png');
        this.load.image('stunion', 'stunion.png');
        this.load.image('stalia', 'stalia.png');
        this.load.image('gold-leaf', 'gold-leaf.png');

        // Музыка двора (играет в обучении и на первых трёх уровнях)
        this.load.audio('front-lawn-theme', 'front-lawn-theme.ogg');

        // Лопата для выкапывания растений
        this.load.image('shovel', 'shovel.png');
        this.load.image('lawn-mower', 'lawn-mower.png');

        // Зомби (пока просто загружены, в бой пойдут позже)
        this.load.image('zombie', 'zombie.png');
        this.load.image('zombie-cone', 'zombie-cone.png');
        this.load.image('zombie-bucket', 'zombie-bucket.png');
        this.load.image('seagull-zombie', 'seagull-zombie.png');
    }

    create ()
    {
        this.createSunTexture();
        this.createPeaTexture();
        this.createCabbageTexture();
        this.createPirateBackground();
        this.createWildWestBackground();
        this.createFrostBackground();
        this.createLostCityBackground();
        this.createMinecartTexture();
        this.scene.start('MainMenu');
    }

    // Фон пиратской карты: картинка 1000 × 389 растягивается на экран 1200 × 519.
    // Чтобы сетка 9 × 5 легла ровно на доски и не залезала под карточки,
    // продолжаем нижний край карты вниз (до высоты 430) — так сетка аккуратно ложится на доски.
    private createPirateBackground ()
    {
        const source = this.textures.get('pirate').getSourceImage() as HTMLImageElement;
        const w = source.naturalWidth;
        const h = source.naturalHeight;
        const extra = 41;

        const texture = this.textures.createCanvas('pirate-bg', w, h + extra);
        if (!texture) return;

        const ctx = texture.context;
        ctx.drawImage(source, 0, 0);

        // Нижнюю полоску карты растягиваем вниз — шва почти не видно
        ctx.drawImage(source, 0, h - 10, w, 10, 0, h, w, extra);
        texture.refresh();
    }

    // Фон Дикого Запада: картинка 1200 × 467 растягивается на экран 1200 × 519.
    // Чтобы сетка легла ровно на песчаные плиты и карта не обрывалась сверху экрана,
    // продолжаем нижний край карты вниз (до высоты 519).
    private createWildWestBackground ()
    {
        const source = this.textures.get('wildwest').getSourceImage() as HTMLImageElement;
        const w = source.naturalWidth;
        const h = source.naturalHeight;
        const extra = 519 - h;
        if (extra <= 0) return;

        const texture = this.textures.createCanvas('wild-west-bg', w, h + extra);
        if (!texture) return;

        const ctx = texture.context;
        ctx.drawImage(source, 0, 0);

        // Нижнюю полоску карты (песок и доски) растягиваем вниз — шва почти не видно
        ctx.drawImage(source, 0, h - 10, w, 10, 0, h, w, extra);
        texture.refresh();
    }

    // Фон Ледяной пещеры: картинка 1974 × 768 растягивается на ширину 1200 (высота 467).
    // Продолжаем нижний край карты вниз до высоты 519, как на Диком Западе.
    private createFrostBackground ()
    {
        const source = this.textures.get('frost').getSourceImage() as HTMLImageElement;
        const w = source.naturalWidth;
        const h = source.naturalHeight;
        const extra = 52;

        const texture = this.textures.createCanvas('frost-bg', w, h + extra);
        if (!texture) return;

        const ctx = texture.context;
        ctx.drawImage(source, 0, 0);

        // Нижнюю полоску льда и снега растягиваем вниз — шва почти не видно
        ctx.drawImage(source, 0, h - 10, w, 10, 0, h, w, extra);
        texture.refresh();
    }

    // Фон Затерянного города: картинка 1200 × 467 растягивается на экран 1200 × 519.
    // Чтобы сетка легла ровно на каменные плиты, продолжаем нижний край карты вниз
    // (до высоты 519) — так же, как на Диком Западе.
    private createLostCityBackground ()
    {
        const source = this.textures.get('lostcity').getSourceImage() as HTMLImageElement;
        const w = source.naturalWidth;
        const h = source.naturalHeight;
        const extra = 519 - h;
        if (extra <= 0) return;

        const texture = this.textures.createCanvas('lostcity-bg', w, h + extra);
        if (!texture) return;

        const ctx = texture.context;
        ctx.drawImage(source, 0, 0);

        // Нижнюю полоску карты (листва и камни) растягиваем вниз — шва почти не видно
        ctx.drawImage(source, 0, h - 10, w, 10, 0, h, w, extra);
        texture.refresh();
    }

    // Вагонетка на рельсах: деревянный ящик на колёсах с железными обручами.
    // Рисуем кодом, картинка не нужна.
    private createMinecartTexture ()
    {
        const w = 56;
        const h = 36;
        const g = this.make.graphics({ x: 0, y: 0 }, false);

        // Колёса
        g.fillStyle(0x1c1a18, 1);
        g.fillCircle(16, 28, 7);
        g.fillCircle(40, 28, 7);
        g.fillStyle(0x2e2a26, 1);
        g.fillCircle(16, 28, 5.5);
        g.fillCircle(40, 28, 5.5);
        g.fillStyle(0x9aa0a6, 1);
        g.fillCircle(16, 28, 2.5);
        g.fillCircle(40, 28, 2.5);

        // Деревянный корпус
        g.fillStyle(0x9a622e, 1);
        g.fillRect(3, 8, 50, 17);
        g.lineStyle(2, 0x6b4423, 1);
        for (let x = 13; x <= 45; x += 11)
        {
            g.lineBetween(x, 11, x, 24);
        }

        // Железные обручи и днище
        g.fillStyle(0x7c838c, 1);
        g.fillRect(8, 7, 4, 19);
        g.fillRect(44, 7, 4, 19);
        g.fillStyle(0x5c626a, 1);
        g.fillRect(1, 24, 54, 5);

        // Верхний железный борт
        g.fillStyle(0x6f757d, 1);
        g.fillRect(0, 3, 56, 7);
        g.fillStyle(0xb9c0c8, 1);
        g.fillRect(0, 3, 56, 2);
        g.lineStyle(2, 0x3d4248, 1);
        g.strokeRect(0, 3, 56, 7);

        // Заклёпки
        g.fillStyle(0xd7dde3, 1);
        g.fillCircle(10, 13, 1.6);
        g.fillCircle(46, 13, 1.6);

        g.generateTexture('minecart', w, h);
        g.destroy();
    }

    // Снаряд капусты: зелёный кочан. Рисуем кодом, картинка не нужна.
    private createCabbageTexture ()
    {
        const size = 28;
        const c = size / 2;
        const g = this.make.graphics({ x: 0, y: 0 }, false);

        g.fillStyle(0x8bd94a, 1);
        g.fillCircle(c, c, 11);
        g.lineStyle(2, 0x2f6b12, 1);
        g.strokeCircle(c, c, 11);
        g.lineStyle(2, 0x5fa82a, 1);
        g.strokeCircle(c - 1, c - 1, 5);
        g.fillStyle(0xd6ff9e, 0.9);
        g.fillCircle(c - 4, c - 4, 2.5);

        g.generateTexture('cabbage-ball', size, size);
        g.destroy();
    }

    // Горошина: зелёный шарик. Рисуем кодом, картинка не нужна.
    private createPeaTexture ()
    {
        const size = 18;
        const c = size / 2;
        const g = this.make.graphics({ x: 0, y: 0 }, false);

        g.fillStyle(0x8bd94a, 1);
        g.fillCircle(c, c, 7);
        g.lineStyle(2, 0x2f6b12, 1);
        g.strokeCircle(c, c, 7);
        g.fillStyle(0xd6ff9e, 0.9);
        g.fillCircle(c - 2, c - 2, 2.5);

        g.generateTexture('pea', size, size);
        g.destroy();
    }

    // Рисуем солнце кодом: жёлтый круг с лучами. Позже заменим картинкой.
    private createSunTexture ()
    {
        const size = 80;
        const center = size / 2;
        const g = this.make.graphics({ x: 0, y: 0 }, false);

        // Лучи
        g.fillStyle(0xffd53d, 1);
        for (let i = 0; i < 12; i++)
        {
            const angle = (Math.PI * 2 * i) / 12;
            const x1 = center + Math.cos(angle - 0.14) * 22;
            const y1 = center + Math.sin(angle - 0.14) * 22;
            const x2 = center + Math.cos(angle + 0.14) * 22;
            const y2 = center + Math.sin(angle + 0.14) * 22;
            const x3 = center + Math.cos(angle) * 38;
            const y3 = center + Math.sin(angle) * 38;
            g.fillTriangle(x1, y1, x2, y2, x3, y3);
        }

        // Сам круг
        g.fillStyle(0xffe95c, 1);
        g.fillCircle(center, center, 24);
        g.lineStyle(3, 0xffb300, 1);
        g.strokeCircle(center, center, 24);

        g.generateTexture('sun', size, size);
        g.destroy();
    }
}
