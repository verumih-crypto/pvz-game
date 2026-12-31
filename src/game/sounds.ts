// Простые звуки игры без файлов: браузер сам «пищит» через встроенный синтезатор.
// Звук включается после первого щелчка по экрану (так требует браузер).

type SoundName = 'plant' | 'shoot' | 'sun' | 'bite' | 'wave' | 'win' | 'lose' | 'explode' | 'splat' | 'dig' | 'pause' | 'freeze' | 'crack' | 'warm' | 'spring' | 'zap' | 'mower' | 'stink';

let ctx: AudioContext | null = null;

// Звуковой «пульт» браузера; создаётся один раз при первом щелчке
function audio (): AudioContext | null
{
    if (typeof window === 'undefined') return null;

    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;

    if (!ctx) ctx = new Ctor();
    if (ctx.state === 'suspended') void ctx.resume();

    return ctx;
}

// Браузер не даёт звучать без действия игрока — ловим первый щелчок
if (typeof document !== 'undefined')
{
    document.addEventListener('pointerdown', () => audio(), { once: true });
}

// Один «писк»: высота плавно меняется от freqFrom до freqTo
function beep (freqFrom: number, freqTo: number, duration: number, type: OscillatorType, volume: number, delay = 0)
{
    const ac = audio();
    if (!ac) return;

    const start = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), start + duration);

    // Громкость: быстро появляется и плавно тает
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain).connect(ac.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
}

// Короткий хруст (для укуса): шум, а не писк
function crunch (volume: number)
{
    const ac = audio();
    if (!ac) return;

    const duration = 0.07;
    const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * duration), ac.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < data.length; i++)
    {
        // Шум затухает к концу
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }

    const source = ac.createBufferSource();
    const gain = ac.createGain();

    source.buffer = buffer;
    gain.gain.value = volume;

    source.connect(gain).connect(ac.destination);
    source.start();
}

// Укус не чаще, чем раз в 150 мс — чтобы несколько зомби не трещали наперебой
let lastBiteAt = 0;

// Проиграть звук по названию
export function playSound (name: SoundName)
{
    switch (name)
    {
        case 'plant':
            // Глухой «плюх» посадки
            beep(180, 90, 0.12, 'triangle', 0.35);
            break;

        case 'shoot':
            // Короткое «пиу» горошины
            beep(780, 320, 0.09, 'square', 0.1);
            break;

        case 'sun':
            // Звонкий «дзинь» сбора солнца
            beep(880, 880, 0.09, 'sine', 0.22);
            beep(1320, 1320, 0.14, 'sine', 0.22, 0.08);
            break;

        case 'bite':
        {
            const now = performance.now();
            if (now - lastBiteAt < 150) break;
            lastBiteAt = now;
            crunch(0.22);
            break;
        }

        case 'wave':
            // Тревожный гудок начала волны
            beep(220, 220, 0.25, 'sawtooth', 0.16);
            beep(330, 330, 0.35, 'sawtooth', 0.16, 0.22);
            break;

        case 'win':
            // Весёлая гамма при победе
            [523, 659, 784, 1046].forEach((freq, i) => {
                beep(freq, freq, 0.22, 'triangle', 0.2, i * 0.15);
            });
            break;

        case 'lose':
            // Грустный спуск при поражении
            beep(300, 60, 0.7, 'sawtooth', 0.2);
            break;

        case 'explode':
            // Взрыв мины: низкий гул и хруст
            beep(160, 35, 0.4, 'sawtooth', 0.3);
            crunch(0.35);
            break;

        case 'splat':
            // Шлепок капусты
            beep(260, 80, 0.12, 'triangle', 0.28);
            break;

        case 'dig':
            // Копание лопатой: глухой плюх и хруст земли
            beep(150, 70, 0.14, 'triangle', 0.3);
            crunch(0.3);
            break;

        case 'pause':
            // Короткий щелчок паузы
            beep(520, 520, 0.07, 'sine', 0.18);
            beep(390, 390, 0.09, 'sine', 0.18, 0.07);
            break;

        case 'freeze':
            // Ледяной звон заморозки
            beep(1500, 2300, 0.12, 'sine', 0.2);
            beep(2200, 1200, 0.22, 'triangle', 0.16, 0.08);
            break;

        case 'warm':
            // Горячая картошка: тёплый «пых» и шипение
            beep(300, 700, 0.2, 'triangle', 0.22);
            crunch(0.2);
            break;

        case 'crack':
            // Лёд треснул: короткий звонкий хруст
            beep(1900, 900, 0.09, 'triangle', 0.2);
            crunch(0.12);
            break;

        case 'spring':
            // Пружина: зомби подлетает вверх
            beep(240, 620, 0.18, 'sine', 0.24);
            beep(500, 180, 0.16, 'triangle', 0.18, 0.1);
            break;

        case 'zap':
            // Разряд молнии: резкий высокий треск
            beep(1700, 260, 0.1, 'sawtooth', 0.16);
            beep(700, 1400, 0.12, 'square', 0.08, 0.06);
            crunch(0.14);
            break;

        case 'mower':
            // Газонокосилка: тарахтит мотор
            beep(90, 160, 0.5, 'sawtooth', 0.22);
            beep(140, 110, 0.5, 'square', 0.1, 0.15);
            crunch(0.3);
            break;

        case 'stink':
            // Вонючка пыхтит газом: низкое «пфф» с хрипом
            beep(170, 80, 0.36, 'sawtooth', 0.18);
            beep(260, 140, 0.3, 'triangle', 0.12, 0.08);
            crunch(0.14);
            break;
    }
}
