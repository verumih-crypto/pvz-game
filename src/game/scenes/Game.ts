import { Scene } from 'phaser';
import {
    BOARD, CELL_W, CELL_H, SUN, CARD, COMBAT, PLANTS, PLANT_ORDER, PlantId,
    ZOMBIE_SPAWN, STAND, ZOMBIES, ZombieId, cellCenter
} from '../settings';
import { Sun } from '../objects/Sun';
import { Plant } from '../objects/Plant';
import { Zombie } from '../objects/Zombie';
import { Pea } from '../objects/Pea';
import { playSound } from '../sounds';

// Одна карточка растения внизу экрана
type PlantCard = {
    id: PlantId;
    container: Phaser.GameObjects.Container;
    bg: Phaser.GameObjects.Rectangle;
    image: Phaser.GameObjects.Image;
    cooldown: Phaser.GameObjects.Rectangle;
};

// Сам бой: газон, солнце, растения, зомби и горошины.
export class Game extends Scene
{
    private sunAmount = SUN.startAmount;
    private suns: Sun[] = [];
    private sunText!: Phaser.GameObjects.Text;
    private highlight!: Phaser.GameObjects.Rectangle;

    // Полупрозрачное растение-подсказка, которое показывается под курсором
    private preview!: Phaser.GameObjects.Image;

    private cards: PlantCard[] = [];
    private selectedPlant: PlantId | null = null;

    // Когда карточка снова будет готова к посадке (время игры, мс)
    private cardReadyAt: Record<PlantId, number> = { sunflower: 0, peashooter: 0, wallnut: 0, potatomine: 0 };

    // Что стоит на газоне и кто идёт
    private plants: Plant[] = [];
    private zombies: Zombie[] = [];
    private peas: Pea[] = [];

    // Какие клетки уже заняты растением
    private occupied = new Set<string>();

    // Номер текущей волны и сколько зомби в ней уже вышло
    private waveIndex = -1;
    private waveSpawned = 0;

    // Все зомби уровня уже вышли?
    private allSpawned = false;

    // Бой уже проигран? Тогда не спавним больше ничего
    private gameOver = false;

    constructor ()
    {
        super('Game');
    }

    create ()
    {
        this.sunAmount = SUN.startAmount;
        this.suns = [];
        this.plants = [];
        this.zombies = [];
        this.peas = [];
        this.cards = [];
        this.occupied.clear();
        this.waveIndex = -1;
        this.waveSpawned = 0;
        this.allSpawned = false;
        this.gameOver = false;
        this.selectedPlant = null;
        this.cardReadyAt = { sunflower: 0, peashooter: 0, wallnut: 0, potatomine: 0 };

        // Двор на весь экран
        this.add.image(this.scale.width / 2, this.scale.height / 2, 'lawn');

        this.drawGrid();
        this.createHighlight();
        this.createSunCounter();
        this.createPlantCards();

        // Щелчок по газону сажает выбранное растение
        this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            this.onFieldClick(pointer.x, pointer.y);
        });

        // Солнце падает по таймеру, плюс одно падает сразу
        this.time.addEvent({
            delay: SUN.fallInterval,
            loop: true,
            callback: () => this.spawnSun()
        });
        this.spawnSun();

        // Волны зомби идут по очереди, пока не кончатся все
        this.scheduleWave(0);

        // Убираем всё с поля при выходе с экрана
        this.events.once('shutdown', () => {
            this.suns.forEach((sun) => sun.sprite.destroy());
            this.plants.forEach((plant) => plant.sprite.destroy());
            this.zombies.forEach((zombie) => zombie.sprite.destroy());
            this.peas.forEach((pea) => pea.destroy());
        });
    }

    // Лёгкая сетка клеток поверх газона
    private drawGrid ()
    {
        const grid = this.add.graphics().setDepth(10);
        grid.lineStyle(1, 0xffffff, 0.22);

        for (let col = 0; col <= BOARD.cols; col++)
        {
            const x = BOARD.left + col * CELL_W;
            grid.lineBetween(x, BOARD.top, x, BOARD.bottom);
        }

        for (let row = 0; row <= BOARD.rows; row++)
        {
            const y = BOARD.top + row * CELL_H;
            grid.lineBetween(BOARD.left, y, BOARD.right, y);
        }
    }

    // Подсветка клетки под курсором
    private createHighlight ()
    {
        this.highlight = this.add.rectangle(0, 0, CELL_W - 2, CELL_H - 2, 0xffffff, 0.25)
            .setDepth(20)
            .setVisible(false);

        // Растение-подсказка: показывается полупрозрачным на свободной клетке под курсором
        this.preview = this.add.image(0, 0, PLANTS[PLANT_ORDER[0]].texture)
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

        const center = cellCenter(cell.col, cell.row);
        this.highlight.setPosition(center.x, center.y).setVisible(true);

        // Растение не выбрано — просто белая подсветка клетки
        if (!this.selectedPlant || this.gameOver)
        {
            this.highlight.setFillStyle(0xffffff, 0.25);
            this.preview.setVisible(false);
            return;
        }

        // Клетка уже занята — красная подсветка, растение туда не поставить
        if (this.occupied.has(`${cell.col},${cell.row}`))
        {
            this.highlight.setFillStyle(0xff4a3d, 0.35);
            this.preview.setVisible(false);
            return;
        }

        // Свободная клетка — белая подсветка и полупрозрачное растение там, где оно встанет
        this.highlight.setFillStyle(0xffffff, 0.25);

        const def = PLANTS[this.selectedPlant];
        const bottom = BOARD.top + (cell.row + 1) * CELL_H - STAND.bottomGap;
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

        PLANT_ORDER.forEach((id, index) => {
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
            const costText = this.add.text(CARD.width / 2 - 10, CARD.height / 2 - 10, `${def.cost}`, {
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
                if (this.time.now < this.cardReadyAt[id]) return;

                this.selectedPlant = this.selectedPlant === id ? null : id;
                this.refreshCards();

                // Обновляем подсказку под курсором (курсор сейчас на карточке — она скроется)
                this.updateHighlightAt(this.input.activePointer.x, this.input.activePointer.y);
            });

            this.cards.push({ id, container, bg, image, cooldown });
        });

        this.refreshCards();
    }

    // Обновляем вид карточек: хватает ли солнца и какое выбрано
    private refreshCards ()
    {
        this.cards.forEach((card) => {
            const def = PLANTS[card.id];
            const affordable = this.sunAmount >= def.cost;
            const selected = this.selectedPlant === card.id;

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
        const now = this.time.now;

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

    // Щелчок по газону: если что-то выбрано — сажаем
    private onFieldClick (x: number, y: number)
    {
        if (this.gameOver || !this.selectedPlant) return;

        const cell = this.cellAt(x, y);
        if (!cell) return;

        const def = PLANTS[this.selectedPlant];

        // Нет солнца или клетка занята — ничего не делаем
        if (this.sunAmount < def.cost) return;
        if (this.occupied.has(`${cell.col},${cell.row}`)) return;

        this.plant(this.selectedPlant, cell.col, cell.row);
    }

    // Сажаем растение в клетку
    private plant (id: PlantId, col: number, row: number)
    {
        const def = PLANTS[id];
        const center = cellCenter(col, row);

        // Низ растения на несколько пикселей выше нижнего края клетки
        const bottom = BOARD.top + (row + 1) * CELL_H - STAND.bottomGap;
        const y = bottom - def.height / 2;

        const plant = new Plant(this, id, col, row, center.x, y);
        const baseScale = def.height / plant.sprite.height;

        // Растение «вырастает» из земли
        plant.sprite.setScale(baseScale * 0.3);
        this.tweens.add({
            targets: plant.sprite,
            scale: baseScale,
            duration: 180,
            ease: 'Back.Out'
        });

        // Когда растение съели — освобождаем клетку
        plant.onEaten = () => {
            this.occupied.delete(`${col},${row}`);
            this.plants = this.plants.filter((p) => p !== plant);
        };

        this.plants.push(plant);
        this.occupied.add(`${col},${row}`);
        this.spendSun(def.cost);

        // Карточка уходит на «отдых»
        this.cardReadyAt[id] = this.time.now + def.recharge;

        // Звук посадки
        playSound('plant');

        // После посадки выбор сбрасывается, подсказка прячется
        this.selectedPlant = null;
        this.preview.setVisible(false);
        this.highlight.setFillStyle(0xffffff, 0.25);
        this.refreshCards();
    }

    // Картошка-мина: если готовый зомби подошёл близко — взрыв
    private checkMines ()
    {
        this.plants.forEach((mine) => {
            if (mine.id !== 'potatomine' || !mine.armed || mine.isDead) return;

            const trigger = this.zombies.some((zombie) => {
                if (zombie.isDead || zombie.row !== mine.row) return false;
                return Math.abs(zombie.sprite.x - mine.sprite.x) <= COMBAT.mineRange;
            });

            if (trigger) this.explodeMine(mine);
        });
    }

    // Взрыв мины: гибнут зомби рядом, мина исчезает, вспышка и звук
    private explodeMine (mine: Plant)
    {
        const x = mine.sprite.x;
        const y = mine.sprite.y;

        // Бьём всех зомби своего ряда в радиусе взрыва
        this.zombies.forEach((zombie) => {
            if (zombie.isDead || zombie.row !== mine.row) return;
            if (Math.abs(zombie.sprite.x - x) <= COMBAT.mineBlast)
            {
                zombie.takeDamage(COMBAT.mineDamage);
            }
        });

        // Мина исчезает и освобождает клетку
        mine.takeDamage(9999);

        // Вспышка взрыва: яркий круг быстро растёт и тает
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

    // Горохострел выстрелил
    private spawnPea (plant: Plant)
    {
        const x = plant.sprite.x + plant.sprite.displayWidth * 0.35;
        const y = plant.sprite.y - 8;
        this.peas.push(new Pea(this, x, y, plant.row));
        playSound('shoot');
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
        if (x < BOARD.left || x > BOARD.right || y < BOARD.top || y > BOARD.bottom)
        {
            return null;
        }

        return {
            col: Math.floor((x - BOARD.left) / CELL_W),
            row: Math.floor((y - BOARD.top) / CELL_H)
        };
    }

    // Новое солнце падает с неба
    private spawnSun ()
    {
        if (this.gameOver) return;

        // Случайная точка в пределах газона
        const minX = BOARD.left + CELL_W;
        const maxX = BOARD.right - CELL_W;
        const minY = BOARD.top + CELL_H * 0.5;
        const maxY = BOARD.bottom - CELL_H * 0.5;

        const x = minX + Math.random() * (maxX - minX);
        const landingY = minY + Math.random() * (maxY - minY);

        this.suns.push(new Sun(this, x, landingY, () => this.addSun(SUN.value)));
    }

    // Запуск волны с номером index: ждём паузу, показываем надпись, начинаем выпускать зомби
    private scheduleWave (index: number)
    {
        if (this.gameOver) return;

        // Волны кончились — осталось только победить оставшихся зомби
        if (index >= ZOMBIE_SPAWN.waves.length)
        {
            this.allSpawned = true;
            return;
        }

        const wave = ZOMBIE_SPAWN.waves[index];

        this.time.delayedCall(wave.pauseBefore, () => {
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

        const wave = ZOMBIE_SPAWN.waves[this.waveIndex];
        if (!wave) return;

        if (this.waveSpawned >= wave.order.length)
        {
            this.scheduleWave(this.waveIndex + 1);
            return;
        }

        this.spawnZombie(wave.order[this.waveSpawned]);
        this.waveSpawned++;

        if (this.waveSpawned >= wave.order.length)
        {
            // Это был последний зомби волны — через паузу начнётся следующая
            this.scheduleWave(this.waveIndex + 1);
        }
        else
        {
            this.time.delayedCall(wave.interval, () => this.spawnNextInWave());
        }
    }

    // Надпись в начале волны: «Волна 1», «Волна 2» или «Последняя волна!»
    private showWaveTitle (index: number)
    {
        playSound('wave');

        const isLast = index === ZOMBIE_SPAWN.waves.length - 1;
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

    // Новый зомби выходит справа
    private spawnZombie (id: ZombieId)
    {
        if (this.gameOver) return;

        const row = Math.floor(Math.random() * BOARD.rows);

        // Ноги зомби на несколько пикселей выше нижнего края клетки — картинка ставится по низу
        const def = ZOMBIES[id];
        const bottom = BOARD.top + (row + 1) * CELL_H - STAND.bottomGap;
        const y = bottom - def.height / 2;

        this.zombies.push(new Zombie(this, id, row, BOARD.right + 40, y));
    }

    // Начислить солнце и обновить счётчик
    private addSun (amount: number)
    {
        this.sunAmount += amount;
        this.updateSunText();
        playSound('sun');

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
        playSound('win');
        this.scene.start('Win');
    }

    update (_time: number, delta: number)
    {
        if (this.gameOver) return;

        // Карточки отдыхают и постепенно становятся готовыми
        this.updateCardCooldowns();

        // 1. Растения: подсолнухи дают солнце, горохострелы стреляют
        this.plants.forEach((plant) => {
            const hasZombieAhead = this.zombies.some(
                (zombie) => zombie.row === plant.row && zombie.sprite.x > plant.sprite.x
            );

            plant.update(
                delta,
                hasZombieAhead,
                () => this.spawnPea(plant),
                () => this.giveSun(plant)
            );
        });

        // 1б. Картошка-мина: ждёт зомби и взрывается
        this.checkMines();

        // 2. Зомби: идут или едят растение на пути
        this.zombies.forEach((zombie) => {
            // Ищем растение в своём ряду, до которого зомби уже дотянулся ртом
            const target = this.plants.find((plant) => {
                if (plant.row !== zombie.row || plant.isDead) return false;
                const rightEdge = plant.sprite.x + plant.sprite.displayWidth * 0.35;
                return zombie.biteX <= rightEdge;
            });

            const adapter = target
                ? {
                    x: target.sprite.x,
                    width: target.sprite.displayWidth,
                    takeDamage: (n: number) => target.takeDamage(n)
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

            if (hitZombie)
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

        // Все зомби вышли и побеждены — победа
        if (this.allSpawned && this.zombies.length === 0)
        {
            this.winGame();
        }
    }
}
