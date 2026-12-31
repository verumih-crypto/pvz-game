// Сложность игры: три варианта, переключаются в настройках.
// Выбранная сложность хранится в памяти браузера (localStorage).

// Названия сложностей
export type DifficultyId = 'easy' | 'normal' | 'hard';

// Как сложность меняет игру:
// hpMul — во сколько раз больше/меньше здоровья у зомби
// speedMul — во сколько раз быстрее/медленнее идут зомби
// delayMul — во сколько раз длиннее/короче паузы между зомби и волнами
// startSun — сколько солнца у игрока на старте
export type DifficultyDef = {
    name: string;
    hpMul: number;
    speedMul: number;
    delayMul: number;
    startSun: number;
};

export const DIFFICULTIES: Record<DifficultyId, DifficultyDef> = {
    easy: { name: 'Лёгкая', hpMul: 0.75, speedMul: 0.85, delayMul: 1.3, startSun: 75 },
    normal: { name: 'Обычная', hpMul: 1, speedMul: 1, delayMul: 1, startSun: 50 },
    hard: { name: 'Сложная', hpMul: 1.35, speedMul: 1.2, delayMul: 0.75, startSun: 25 }
};

// Порядок кнопок в настройках
export const DIFFICULTY_ORDER: DifficultyId[] = ['easy', 'normal', 'hard'];

// Ключ в памяти браузера
const DIFFICULTY_KEY = 'pvz-difficulty';

// Какая сложность выбрана сейчас (по умолчанию — обычная)
export function getDifficulty (): DifficultyId
{
    try
    {
        const saved = localStorage.getItem(DIFFICULTY_KEY) as DifficultyId | null;
        if (saved && saved in DIFFICULTIES) return saved;
    }
    catch
    {
        // Если браузер не даёт прочитать — берём обычную
    }
    return 'normal';
}

// Запомнить выбранную сложность
export function setDifficulty (id: DifficultyId)
{
    try
    {
        localStorage.setItem(DIFFICULTY_KEY, id);
    }
    catch
    {
        // Если браузер не даёт запомнить — просто ничего не делаем
    }
}
