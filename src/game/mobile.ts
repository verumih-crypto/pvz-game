// Помощь телефонам: разворот игры на весь экран по первому касанию и кнопка полного экрана.
// На компьютере ничего не делает.

// Открыто ли на сенсорном устройстве (телефон, планшет)
export function isTouchDevice (): boolean
{
    return typeof window !== 'undefined' && (navigator.maxTouchPoints > 0 || 'ontouchstart' in window);
}

// По касанию разворачиваем игру на весь экран и просим горизонтальную ориентацию.
// iPhone Safari полноэкранный режим для сайтов не умеет — там просто ничего не произойдёт.
export function enterFullscreenOnTouch (): void
{
    if (!isTouchDevice() || document.fullscreenElement) return;

    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
    const request = el.requestFullscreen?.bind(el) ?? el.webkitRequestFullscreen?.bind(el);
    if (!request) return;

    try
    {
        const result = request() as Promise<void> | void;

        if (result && typeof (result as Promise<void>).then === 'function')
        {
            (result as Promise<void>).then(() => {
                const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
                orientation?.lock?.('landscape').catch(() => { /* браузер не дал — не страшно */ });
            }).catch(() => { /* браузер не дал — не страшно */ });
        }
    }
    catch
    {
        // Не получилось — играем как есть
    }
}

// Кнопка «Полноэкранный режим» (как F11 на компьютере):
// если игра уже на весь экран — выходит из него, иначе разворачивает игру.
export function toggleFullscreen (): void
{
    if (document.fullscreenElement)
    {
        const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> | void };
        try
        {
            const result = doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.();
            if (result && typeof (result as Promise<void>).then === 'function')
            {
                (result as Promise<void>).catch(() => { /* не получилось — не страшно */ });
            }
        }
        catch
        {
            // Не получилось — играем как есть
        }
        return;
    }

    enterFullscreenOnTouch();
}
