import { Scene, GameObjects } from 'phaser';
import { COMBAT, PLANTS, PlantId } from '../settings';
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
                            : id === 'zaptail' ? COMBAT.zapInterval : COMBAT.fireInterval;

        // Ледяной салат, чили-боб и пружинный боб сами ничего не делают по таймеру:
        // их проверяет бой (checkIceLettuce и т.д.). Пружинный боб готов сразу
        if (id === 'icelettuce' || id === 'springbean' || id === 'chilibean') this.timer = 0;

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

        if (this.id === 'wallnut' || this.id === 'icelettuce' || this.id === 'chilibean')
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
                this.sprite.clearTint();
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
            this.sprite.clearTint();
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
                            : this.id === 'zaptail' ? COMBAT.zapInterval : COMBAT.fireInterval;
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

    // Зомби укусил растение (byZombie — кто именно, если это укус зомби)
    takeDamage (amount: number, byZombie?: Zombie)
    {
        if (this.dead) return;

        this.hp -= amount;

        // Короткая вспышка — видно, что укусили
        this.sprite.setTint(0xff8888);
        this.scene.time.delayedCall(90, () => {
            if (this.dead) return;
            // У мины, которая ещё не готова, возвращаем серый цвет
            if (this.id === 'potatomine' && !this.armed) this.sprite.setTint(0x999999);
            else this.sprite.clearTint();
        });

        if (this.hp <= 0)
        {
            this.dead = true;
            this.sprite.destroy();
            if (this.onEaten) this.onEaten(byZombie);
        }
    }

    get isDead ()
    {
        return this.dead;
    }
}
