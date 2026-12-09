// A short tap the hand can feel when a finger lands on one of the console's buttons.
// Android (Chrome, Firefox) has navigator.vibrate. Safari on the iPhone has no vibrate, but from
// iOS 17.4 it gives a haptic tick when a switch checkbox (<input type="checkbox" switch>) is
// toggled, even by a click from code inside a touch. Apple closed that door in iOS 26.5, so on a
// newer iPhone this simply does nothing.
import { CANVAS_W } from './layout';

/** A touch area of the console: its centre, size and the action it holds. */
export type TZonaTactil = { x: number; y: number; w: number; h: number; action: string };

/** The console's buttons, written by the Shell scene each time it is built. */
export const zonasTactiles: TZonaTactil[] = [];

const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const VIBRA = typeof navigator.vibrate === 'function';

let interruptor: HTMLLabelElement | null = null;
const interruptorIOS = () => {
    if (interruptor) return interruptor;
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
    interruptor = label;
    return label;
};

/** One short haptic tap, where the phone allows it. */
export const vibrar = () => {
    try {
        if (VIBRA) navigator.vibrate(10);
        else if (IOS) interruptorIOS().click();
    } catch {
        // a browser that refuses: no tap, the game goes on
    }
};

const zonaEn = (cx: number, cy: number) => {
    const canvas = document.querySelector<HTMLCanvasElement>('#app canvas');
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return null;
    // the console is scaled the same both ways, so one factor turns the page into canvas pixels
    const k = CANVAS_W / rect.width;
    const x = (cx - rect.left) * k;
    const y = (cy - rect.top) * k;
    return zonasTactiles.find((z) => Math.abs(x - z.x) <= z.w / 2 && Math.abs(y - z.y) <= z.h / 2)?.action ?? null;
};

let escuchando = false;
/**
 * Listens to the fingers on the page itself, not the game loop: a tap the moment a finger lands
 * (iOS only allows its switch inside the touch) and again when it slides onto another button,
 * never again while it is held.
 */
export const activarHaptica = () => {
    if (escuchando) return;
    escuchando = true;
    const dedos = new Map<number, string | null>();
    const opts = { capture: true, passive: true } as const;
    addEventListener(
        'pointerdown',
        (e) => {
            if (e.pointerType === 'mouse') return;
            const zona = zonaEn(e.clientX, e.clientY);
            dedos.set(e.pointerId, zona);
            if (zona) vibrar();
        },
        opts,
    );
    addEventListener(
        'pointermove',
        (e) => {
            if (!dedos.has(e.pointerId)) return;
            const zona = zonaEn(e.clientX, e.clientY);
            if (zona === dedos.get(e.pointerId)) return;
            dedos.set(e.pointerId, zona);
            if (zona) vibrar();
        },
        opts,
    );
    const fuera = (e: PointerEvent) => dedos.delete(e.pointerId);
    addEventListener('pointerup', fuera, opts);
    addEventListener('pointercancel', fuera, opts);
};
