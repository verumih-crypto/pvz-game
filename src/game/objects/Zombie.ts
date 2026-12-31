import { Scene, GameObjects } from 'phaser';
import { COMBAT, BOARD, ZOMBIES, ZombieId } from '../settings';
import { playSound } from '../sounds';

// Зомби идёт влево по своему ряду. Если на пути растение — останавливается и ест его.
export class Zombie
{
    readonly row: number;
    readonly sprite: GameObjects.Image;

    hp: number;
    speed: number;

    private scene: Scene;
    private biteTimer = 0;
    private dying = false;
    // Сколько миллисекунд зомби ещё стоит оглушённым и какого цвета вспышка
    private frozenMs = 0;
    private frozenTint = 0x99ddff;
    // Замедление от сахарной сливы: сколько ещё действует и во сколько раз медленнее зомби
    private slowMs = 0;
    private slowFactor = 1;
    // Где левый край поля: дойдя туда, зомби выигрывает
    private houseX: number;
    // Летающий зомби (на чайке): пока летит — не ест растения и перелетает воду
    private flying: boolean;
    // Где зомби стоит по высоте, когда идёт по земле (летящий чуть поднят)
    private groundY: number;
    // Где левый берег (X): долетев туда, чайка отпускает зомби, или null
    private landX: number | null;

    constructor (scene: Scene, id: ZombieId, row: number, x: number, y: number, boardLeft: number = BOARD.left, landX: number | null = null)
    {
        this.scene = scene;
        this.row = row;
        this.houseX = boardLeft;
        this.landX = landX;

        const def = ZOMBIES[id];
        this.hp = def.hp;
        this.speed = def.speed;
        this.flying = !!def.flying;
        this.groundY = y;

        // Летящий зомби висит чуть выше земли
        if (this.flying) y -= 10;

        // Глубина зависит от ряда: нижние ряды рисуются поверх верхних.
        // Шаг 2, чтобы косилка (31 + 2 * ряд) в своём ряду была поверх зомби,
        // а зомби из ряда ниже — поверх косилки из ряда выше
        this.sprite = scene.add.image(x, y, def.texture).setDepth(30 + row * 2);

        // Подгоняем размер: высота зомби — def.height
        this.sprite.setScale(def.height / this.sprite.height);

        // Зомби идёт чуть-чуть «вразвалку»
        scene.tweens.add({
            targets: this.sprite,
            angle: { from: -2, to: 2 },
            duration: 900,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.InOut'
        });

        // Летящий зомби плавно покачивается вверх-вниз
        if (this.flying)
        {
            scene.tweens.add({
                targets: this.sprite,
                y: { from: y - 5, to: y + 4 },
                duration: 650,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.InOut'
            });
        }
    }

    // Летит ли зомби сейчас над водой и растениями
    get isFlying ()
    {
        return this.flying;
    }

    // Чайка отпустила зомби на берег: он опускается на землю и идёт как обычный
    private land ()
    {
        this.flying = false;

        const sprite = this.sprite;
        this.scene.tweens.killTweensOf(sprite);
        sprite.setAngle(0);

        // Плавно опускается на землю, потом снова начинает покачиваться при ходьбе
        this.scene.tweens.add({
            targets: sprite,
            y: this.groundY,
            duration: 240,
            ease: 'Bounce.Out',
            onComplete: () => {
                if (this.dying) return;
                this.scene.tweens.add({
                    targets: sprite,
                    angle: { from: -2, to: 2 },
                    duration: 900,
                    yoyo: true,
                    repeat: -1,
                    ease: 'Sine.InOut'
                });
            }
        });
    }

    // Где у зомби рот (левая часть картинки — он смотрит влево)
    get biteX ()
    {
        return this.sprite.x - this.sprite.displayWidth * 0.3;
    }

    // Заморозить зомби: он стоит на месте и не кусается, пока не растает
    freeze (ms: number)
    {
        this.stun(ms, 0x99ddff);
    }

    // Оглушить зомби на ms миллисекунд: он стоит столбом и не кусается.
    // tint — цвет, в который окрашивается зомби (лёд — голубой, чили-боб — оранжевый)
    stun (ms: number, tint: number = 0x99ddff)
    {
        if (this.dying) return;

        this.frozenMs = Math.max(this.frozenMs, ms);
        this.frozenTint = tint;
        this.sprite.setTint(tint);
    }

    get isFrozen ()
    {
        return this.frozenMs > 0;
    }

    // Замедлить зомби на ms миллисекунд (factor 0.5 — вдвое медленнее)
    slow (ms: number, factor: number = 0.5)
    {
        if (this.dying) return;

        this.slowMs = Math.max(this.slowMs, ms);
        this.slowFactor = factor;

        // Если зомби не заморожен — окрашиваем его в холодный синий цвет
        if (this.frozenMs <= 0) this.sprite.setTint(0xbfe8ff);
    }

    // Замедлен ли зомби сейчас
    get isSlowed ()
    {
        return this.slowMs > 0;
    }

    // Каждый кадр: идёт или ест. Возвращает true, если дошёл до дома.
    update (delta: number, targetPlant: { x: number; width: number; takeDamage: (n: number) => void } | null): boolean
    {
        if (this.dying) return false;

        // Замороженный зомби стоит столбом
        if (this.frozenMs > 0)
        {
            this.frozenMs -= delta;
            if (this.frozenMs > 0) return false;

            this.frozenMs = 0;
            // После льда зомби остаётся синим, если на нём ещё висит замедление
            if (this.slowMs > 0) this.sprite.setTint(0xbfe8ff);
            else this.sprite.clearTint();
        }

        // Замедление от сахарной сливы со временем проходит
        if (this.slowMs > 0)
        {
            this.slowMs -= delta;
            if (this.slowMs <= 0)
            {
                this.slowMs = 0;
                this.slowFactor = 1;
                this.sprite.clearTint();
            }
        }

        // Летающий зомби: летит над водой и растениями, пока не долетит до берега
        if (this.flying)
        {
            this.sprite.x -= (this.speed * this.slowFactor * delta) / 1000;

            if (this.landX !== null && this.sprite.x <= this.landX) this.land();

            return this.sprite.x < this.houseX - 30;
        }

        if (targetPlant)
        {
            // Есть что жевать — стоим и кусаем (под замедлением — реже)
            this.biteTimer += delta * this.slowFactor;

            if (this.biteTimer >= COMBAT.biteInterval)
            {
                this.biteTimer = 0;
                targetPlant.takeDamage(COMBAT.biteDamage);
                playSound('bite');
            }

            return false;
        }

        this.biteTimer = 0;
        this.sprite.x -= (this.speed * this.slowFactor * delta) / 1000;

        // Дошёл до левого края газона — проигрыш
        return this.sprite.x < this.houseX - 30;
    }

    // Пружинный боб подбрасывает зомби: он улетает вверх-вправо и пропадает
    launch ()
    {
        if (this.dying) return;
        this.dying = true;

        const sprite = this.sprite;

        // Убираем покачивание, чтобы полёт был ровным
        this.scene.tweens.killTweensOf(sprite);

        this.scene.tweens.add({
            targets: sprite,
            x: sprite.x + 200,
            y: sprite.y - 280,
            angle: 360,
            alpha: 0,
            duration: 700,
            ease: 'Cubic.Out',
            onComplete: () => sprite.destroy()
        });
    }

    // Попадание гороха
    takeDamage (amount: number)
    {
        if (this.dying) return;

        this.hp -= amount;

        this.sprite.setTint(0xff9999);
        this.scene.time.delayedCall(80, () => {
            if (this.dying) return;
            // Замороженный зомби после вспышки снова становится голубым,
            // замедленный — холодно-синим
            if (this.frozenMs > 0) this.sprite.setTint(this.frozenTint);
            else if (this.slowMs > 0) this.sprite.setTint(0xbfe8ff);
            else this.sprite.clearTint();
        });

        if (this.hp <= 0)
        {
            this.dying = true;

            // Зомби падает и исчезает
            this.scene.tweens.add({
                targets: this.sprite,
                angle: -80,
                alpha: 0,
                y: this.sprite.y + 14,
                duration: 450,
                onComplete: () => this.sprite.destroy()
            });
        }
    }

    get isDead ()
    {
        return this.dying;
    }
}
