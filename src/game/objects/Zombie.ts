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
    // Сколько миллисекунд зомби ещё стоит замороженным
    private frozenMs = 0;
    // Где левый край поля: дойдя туда, зомби выигрывает
    private houseX: number;

    constructor (scene: Scene, id: ZombieId, row: number, x: number, y: number, boardLeft: number = BOARD.left)
    {
        this.scene = scene;
        this.row = row;
        this.houseX = boardLeft;

        const def = ZOMBIES[id];
        this.hp = def.hp;
        this.speed = def.speed;

        this.sprite = scene.add.image(x, y, def.texture).setDepth(30 + row);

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
    }

    // Где у зомби рот (левая часть картинки — он смотрит влево)
    get biteX ()
    {
        return this.sprite.x - this.sprite.displayWidth * 0.3;
    }

    // Заморозить зомби: он стоит на месте и не кусается, пока не растает
    freeze (ms: number)
    {
        if (this.dying) return;

        this.frozenMs = Math.max(this.frozenMs, ms);
        this.sprite.setTint(0x99ddff);
    }

    get isFrozen ()
    {
        return this.frozenMs > 0;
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
            this.sprite.clearTint();
        }

        if (targetPlant)
        {
            // Есть что жевать — стоим и кусаем
            this.biteTimer += delta;

            if (this.biteTimer >= COMBAT.biteInterval)
            {
                this.biteTimer = 0;
                targetPlant.takeDamage(COMBAT.biteDamage);
                playSound('bite');
            }

            return false;
        }

        this.biteTimer = 0;
        this.sprite.x -= (this.speed * delta) / 1000;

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
            // Замороженный зомби после вспышки снова становится голубым
            if (this.frozenMs > 0) this.sprite.setTint(0x99ddff);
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
