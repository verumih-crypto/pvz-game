import { Scene, GameObjects } from 'phaser';
import { COLD_PLANTS, COMBAT, FROST_WIND, PLANTS, PlantId } from '../settings';
import type { Zombie } from './Zombie';

// Растение на газоне: само по себе растёт (подсолнух даёт солнце),
// стреляет по зомби (горохострел) и получает укусы (орех).
export class Plant
{
    readonly id: PlantId;
    readonly col: number;
    // Ряд может меняться: растение в вагонетке ездит вместе с ней
    row: number;
    readonly sprite: GameObjects.Image;

    // Растение стоит в вагонетке на рельсах: зомби его не едят, оно ездит вместе с вагонеткой
    inCart = false;

    hp: number;

    // Картошка-мина: готова ли она взорваться (пока копается — нет)
    armed = false;

    // Пружинный боб: готов ли подбросить зомби (после запуска отдыхает)
    springReady = true;

    // Заморозка холодным ветром (Ледяная пещера): стадия от 0 до FROST_WIND.stages.
    // Полностью замёрзшее растение (3 стадии) ничего не делает.
    freezeStage = 0;
    // Сколько осталось до таяния одной стадии (мс)
    private thawTimer = 0;
    // Льдина поверх растения (видна, пока оно замёрзло)
    private ice?: GameObjects.Rectangle;

    // Обычный размер растения на поле (к нему возвращаемся после анимаций)
    readonly baseScale: number;

    private scene: Scene;
    private timer: number;
    private dead = false;

    // Вызывается, когда растение съели — игра убирает его с клетки.
    // byZombie — тот зомби, который его доел (нужен чили-бобу)
    onEaten?: (byZombie?: Zombie) => void;

    // mineArmMs — сколько ждать взрыва мине (в обучении это время короче)
    constructor (scene: Scene, id: PlantId, col: number, row: number, x: number, y: number, mineArmMs: number = COMBAT.mineArmTime)
    {
        this.scene = scene;
        this.id = id;
        this.col = col;
        this.row = row;

        const def = PLANTS[id];
        this.hp = def.hp;

        // Сколько ждать до первого действия
        this.timer = id === 'sunflower'
            ? COMBAT.firstSunDelay
            : id === 'potatomine'
                ? mineArmMs
                : id === 'cabbage'
                    ? COMBAT.cabbageInterval
                    : id === 'bopchoy'
                        ? COMBAT.bopInterval
                        : id === 'spikeweed'
                            ? COMBAT.spikeweedInterval
                            : id === 'zaptail'
                                ? COMBAT.zapInterval
                                : id === 'sugarplum'
                                    ? COMBAT.snowInterval
                                    : id === 'stunion' ? COMBAT.stinkFirstDelay : COMBAT.fireInterval;

        // Ледяной салат, чили-боб и пружинный боб сами ничего не делают по таймеру:
        // их проверяет бой (checkIceLettuce и т.д.). Пружинный боб готов сразу
        if (id === 'icelettuce' || id === 'springbean' || id === 'chilibean' || id === 'hotpotato' || id === 'stalia') this.timer = 0;

        // Вишня-хлопушка: сначала горит фитиль
        if (id === 'cherrypop') this.timer = COMBAT.cherryPopFuse;

        this.sprite = scene.add.image(x, y, def.texture).setDepth(25 + row);
        this.baseScale = def.height / this.sprite.height;
        this.sprite.setScale(this.baseScale);

        // Пока мина не готова, она серая и чуть прижата к земле
        if (id === 'potatomine')
        {
            this.sprite.setTint(0x999999);
        }
    }

    // Каждый кадр: подсолнух копит солнце, горохострел стреляет
    update (delta: number, hasZombieAhead: boolean, shoot: () => void, giveSun: () => void)
    {
        if (this.dead) return;

        // Лёд подтаивает, если ветра больше нет
        if (this.freezeStage > 0)
        {
            this.thawTimer -= delta;
            if (this.thawTimer <= 0)
            {
                this.freezeStage = Math.max(0, this.freezeStage - 1);
                this.thawTimer = FROST_WIND.thawMs;
                this.refreshFreezeView();
            }
        }

        // Замёрзло насмерть — растение ничего не делает
        if (this.freezeStage >= FROST_WIND.stages) return;

        if (this.id === 'wallnut' || this.id === 'icelettuce' || this.id === 'chilibean' || this.id === 'hotpotato' || this.id === 'goldleaf')
        {
            return;
        }

        // Вишня-хлопушка: горит фитиль, потом взрывается (один раз)
        if (this.id === 'cherrypop')
        {
            this.timer -= delta;
            if (this.timer > 0) return;

            this.timer = Number.MAX_SAFE_INTEGER;
            shoot();
            return;
        }

        // Пружинный боб: пока отдыхает — сжат и не действует; готов — подбрасывает зомби рядом
        if (this.id === 'springbean')
        {
            if (!this.springReady)
            {
                this.timer -= delta;
                if (this.timer > 0) return;

                this.springReady = true;
                this.timer = 0;
                this.refreshTint();
                this.scene.tweens.add({
                    targets: this.sprite,
                    scaleY: this.baseScale,
                    duration: 220,
                    ease: 'Back.Out'
                });
                return;
            }

            if (hasZombieAhead) shoot();
            return;
        }

        // Картошка-мина: ждёт, потом «взводится» — светлеет и подпрыгивает
        if (this.id === 'potatomine')
        {
            if (this.armed) return;

            this.timer -= delta;
            if (this.timer > 0) return;

            this.armed = true;
            this.refreshTint();
            this.scene.tweens.add({
                targets: this.sprite,
                scaleY: this.sprite.scaleY * 1.12,
                duration: 120,
                yoyo: true
            });
            return;
        }

        this.timer -= delta;
        if (this.timer > 0) return;

        if (this.id === 'sunflower')
        {
            this.timer = COMBAT.sunInterval;
            giveSun();
        }
        else
        {
            // Горохострел, капуста и боп-чой ждут зомби рядом
            if (hasZombieAhead)
            {
                this.timer = this.id === 'cabbage'
                    ? COMBAT.cabbageInterval
                    : this.id === 'bopchoy'
                        ? COMBAT.bopInterval
                        : this.id === 'spikeweed'
                            ? COMBAT.spikeweedInterval
                            : this.id === 'zaptail'
                                ? COMBAT.zapInterval
                                : this.id === 'sugarplum'
                                    ? COMBAT.snowInterval
                                    : this.id === 'stunion' ? COMBAT.stinkInterval : COMBAT.fireInterval;
                shoot();
            }
            else
            {
                // Проверяем почаще, не появился ли зомби
                this.timer = 150;
            }
        }
    }

    // Пружинный боб сжался после запуска зомби и отдыхает ms миллисекунд
    rest (ms: number)
    {
        this.springReady = false;
        this.timer = ms;
        this.sprite.setTint(0x9aa89a);

        this.scene.tweens.add({
            targets: this.sprite,
            scaleY: this.baseScale * 0.55,
            duration: 160,
            ease: 'Quad.Out'
        });
    }

    // Заморозить ещё на одну стадию (холодный ветер).
    // Холодные растения (COLD_PLANTS) не мёрзнут: они сами ледяные
    addFreeze ()
    {
        if (this.dead || COLD_PLANTS.includes(this.id)) return;

        this.freezeStage = Math.min(FROST_WIND.stages, this.freezeStage + 1);
        this.thawTimer = FROST_WIND.thawMs;
        this.refreshFreezeView();
    }

    // Пока растение подмёрзло (лёд есть, но ещё не насмерть) — его можно размораживать выстрелами
    get isChilled ()
    {
        return !this.dead && this.freezeStage > 0;
    }

    // Растение попало под выстрел своих — лёд трескается на одну стадию.
    // Возвращает true, если лёд действительно снялся
    thawOne ()
    {
        if (this.dead || this.freezeStage <= 0) return false;

        this.freezeStage -= 1;
        this.thawTimer = FROST_WIND.thawMs;
        this.refreshFreezeView();
        return true;
    }

    // Замёрзло ли растение полностью (тогда оно ничего не делает)
    get isFrozen ()
    {
        return this.freezeStage >= FROST_WIND.stages;
    }

    // Растение сразу оттаяло целиком (горячая картошка) — снимаем весь лёд.
    // Возвращает true, если лёд действительно был
    thawAll ()
    {
        if (this.dead || this.freezeStage <= 0) return false;

        this.freezeStage = 0;
        this.thawTimer = 0;
        this.refreshFreezeView();
        return true;
    }

    // Показать лёд по стадии заморозки: синева и полупрозрачная льдина поверх
    private refreshFreezeView ()
    {
        if (this.dead) return;

        if (this.freezeStage <= 0)
        {
            if (this.ice)
            {
                this.ice.destroy();
                this.ice = undefined;
            }
            this.refreshTint();
            return;
        }

        if (!this.ice)
        {
            this.ice = this.scene.add.rectangle(this.sprite.x, this.sprite.y, 1, 1, 0x9fe3ff, 0.3)
                .setDepth(this.sprite.depth + 0.5)
                .setStrokeStyle(2, 0xffffff, 0.7);
        }

        this.ice.setPosition(this.sprite.x, this.sprite.y);
        this.ice.setSize(this.sprite.displayWidth * 0.85, this.sprite.displayHeight * 0.85);
        this.ice.setAlpha(0.12 + this.freezeStage * 0.1);
        this.refreshTint();
    }

    // Вернуть цвет растения: серый у неготовой мины, синий при заморозке
    private refreshTint ()
    {
        if (this.id === 'potatomine' && !this.armed)
        {
            this.sprite.setTint(this.freezeStage > 0 ? 0x9fd0e8 : 0x999999);
        }
        else if (this.freezeStage >= FROST_WIND.stages) this.sprite.setTint(0x7cc9ff);
        else if (this.freezeStage === 2) this.sprite.setTint(0xa8e0ff);
        else if (this.freezeStage === 1) this.sprite.setTint(0xcfeaff);
        else this.sprite.clearTint();
    }

    // Зомби укусил растение (byZombie — кто именно, если это укус зомби)
    takeDamage (amount: number, byZombie?: Zombie)
    {
        if (this.dead) return;

        this.hp -= amount;

        // Короткая вспышка — видно, что укусили
        this.sprite.setTint(0xff8888);
        this.scene.time.delayedCall(90, () => {
            if (this.dead) return;
            this.refreshTint();
        });

        if (this.hp <= 0)
        {
            this.dead = true;
            if (this.ice)
            {
                this.ice.destroy();
                this.ice = undefined;
            }
            this.sprite.destroy();
            if (this.onEaten) this.onEaten(byZombie);
        }
    }

    get isDead ()
    {
        return this.dead;
    }
}
