// Shaking the phone, read from its motion sensor (DeviceMotionEvent). Each shake is a burst of
// acceleration: it is caught at its peak, with the moment of that peak (on the page's clock, so a
// song can say which beat was being heard then) and how hard it was, in m/s².
//
// iPhone (Safari) only gives the sensor after the player allows it, and the request has to be made
// while answering a tap: `armar()` waits for the next touch, click or key and asks then. Every
// browser also wants HTTPS (or localhost): over a plain http:// address on the local network it
// never sends anything, and the game is played with the buttons. Same flow as tilt.ts.

type TDME = typeof DeviceMotionEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };

export type TEstadoMovimiento = 'apagado' | 'pidiendo' | 'listo' | 'negado' | 'sin-sensor';

/** One shake: when its peak came (seconds on the page's clock) and how hard it was (m/s²). */
export type TSacudida = { t: number; fuerza: number };

/** Below this the phone counts as still; above it a shake begins. */
const ON = 7;
const OFF = 3.5;
/** A shake is over this long after it began, even if the phone keeps moving. */
const MAX_LEN = 0.16;
/**
 * After a shake, how long the next one is not listened to: stopping the phone after a shake is a
 * burst too, and must not count as a second shake.
 */
const REFRACTARIO = 0.22;

export const movimiento = {
    estado: 'apagado' as TEstadoMovimiento,
    /** Whether any reading has come in. */
    vivo: false,
    /** How hard the phone is moving now, m/s², smoothed: for a meter on screen. */
    nivel: 0,
    /** When the phone was last moving (above OFF), seconds on the page's clock. */
    ultimoMovimiento: -99,
};

/** The shakes caught since the game last took them. */
const cola: TSacudida[] = [];
/** Takes the shakes caught since the last call (in the order they came). */
export const tomarSacudidas = (): TSacudida[] => cola.splice(0, cola.length);

const DME = typeof window !== 'undefined' ? (window as unknown as { DeviceMotionEvent?: TDME }).DeviceMotionEvent : undefined;

/** Whether this browser has the motion sensor at all (a desktop often has the event but no data). */
export const haySensorMovimiento = () => typeof DME === 'function' && (window.isSecureContext ?? true);
/** Whether the sensor must be asked for, from a tap (iPhone and iPad). */
export const pidePermisoMovimiento = () => typeof DME?.requestPermission === 'function';

// gravity, followed slowly, for phones that only give the acceleration with gravity in it
const grav = { x: 0, y: 0, z: 0, ok: false };
const gesto = { on: false, inicio: 0, pico: 0, tPico: 0 };
let ultimo = -99;

const leer = (e: DeviceMotionEvent) => {
    const now = (e.timeStamp || performance.now()) / 1000;
    let x: number;
    let y: number;
    let z: number;
    const a = e.acceleration;
    if (a && a.x !== null && a.y !== null && a.z !== null) {
        x = a.x;
        y = a.y;
        z = a.z;
    } else {
        const g = e.accelerationIncludingGravity;
        if (!g || g.x === null || g.y === null || g.z === null) return;
        if (!grav.ok) Object.assign(grav, { x: g.x, y: g.y, z: g.z, ok: true });
        grav.x += (g.x - grav.x) * 0.08;
        grav.y += (g.y - grav.y) * 0.08;
        grav.z += (g.z - grav.z) * 0.08;
        x = g.x - grav.x;
        y = g.y - grav.y;
        z = g.z - grav.z;
    }
    const m = Math.hypot(x, y, z);
    if (!Number.isFinite(m)) return;
    movimiento.vivo = true;
    movimiento.estado = 'listo';
    movimiento.nivel = Math.max(m, movimiento.nivel * 0.8);
    if (m > OFF) movimiento.ultimoMovimiento = now;
    if (!gesto.on) {
        if (m > ON && now - ultimo > REFRACTARIO) Object.assign(gesto, { on: true, inicio: now, pico: m, tPico: now });
        return;
    }
    if (m > gesto.pico) {
        gesto.pico = m;
        gesto.tPico = now;
    }
    if (m < OFF || now - gesto.inicio > MAX_LEN) {
        gesto.on = false;
        ultimo = gesto.tPico;
        cola.push({ t: gesto.tPico, fuerza: gesto.pico });
        if (cola.length > 32) cola.shift();
    }
};

let escuchando = false;
const escuchar = () => {
    if (escuchando) return;
    escuchando = true;
    window.addEventListener('devicemotion', leer);
};

const encender = async () => {
    if (movimiento.estado === 'listo' || movimiento.estado === 'pidiendo') return;
    if (!haySensorMovimiento()) {
        movimiento.estado = 'sin-sensor';
        return;
    }
    movimiento.estado = 'pidiendo';
    try {
        if (pidePermisoMovimiento()) {
            const r = await DME!.requestPermission!();
            if (r !== 'granted') {
                movimiento.estado = 'negado';
                return;
            }
        }
    } catch {
        // asked outside a tap, or the browser refused: let the next tap try again
        movimiento.estado = 'negado';
        return;
    }
    escuchar();
    // a desktop has the event but never sends a reading: give it a moment
    setTimeout(() => {
        if (!movimiento.vivo) movimiento.estado = 'sin-sensor';
    }, 1500);
};

let armado: (() => void) | null = null;
/**
 * Asks for the sensor at the player's next tap, click or key (the only moment iPhone lets a page
 * ask). Where no permission is needed it starts straight away.
 */
export const armarMovimiento = () => {
    if (movimiento.estado === 'listo' || movimiento.estado === 'pidiendo') return;
    if (!haySensorMovimiento()) {
        movimiento.estado = 'sin-sensor';
        return;
    }
    if (!pidePermisoMovimiento()) {
        void encender();
        return;
    }
    if (armado) return;
    const una = () => {
        desarmarMovimiento();
        void encender();
    };
    for (const ev of ['touchend', 'click', 'keyup'] as const) window.addEventListener(ev, una, { capture: true });
    armado = () => {
        for (const ev of ['touchend', 'click', 'keyup'] as const) window.removeEventListener(ev, una, { capture: true });
    };
};
export const desarmarMovimiento = () => {
    armado?.();
    armado = null;
};

/** For headless tests: a shake as if the sensor had caught it. */
export const sacudidaFalsa = (fuerza: number, t = performance.now() / 1000) => {
    movimiento.vivo = true;
    movimiento.estado = 'listo';
    movimiento.nivel = Math.max(movimiento.nivel, fuerza);
    movimiento.ultimoMovimiento = t;
    cola.push({ t, fuerza });
};

/** Lets the meter fall back when no reading comes (call once a frame). */
export const enfriar = (dt: number) => {
    movimiento.nivel *= Math.pow(0.02, dt);
};
