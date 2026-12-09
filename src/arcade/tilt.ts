// Aiming by tilting the phone. It reads the phone's orientation (DeviceOrientationEvent) and turns
// it into where gravity points in the phone's own frame, which stays smooth even where the beta and
// gamma angles jump (past upright, for one). Tilting the phone's right edge down aims right; raising
// its top towards you aims up, like pointing the back of the phone at the sky.
//
// iPhone (Safari) only gives the sensor after the player allows it, and the request has to be made
// while answering a tap: `armar()` waits for the next touch, click or key and asks then. Every
// browser also wants HTTPS (or localhost) for the sensor: over a plain http:// address on the local
// network it never says anything, and the game falls back to the d-pad.

type TDOE = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };

export type TEstadoSensor = 'apagado' | 'pidiendo' | 'listo' | 'negado' | 'sin-sensor';

const deg = 180 / Math.PI;

export const sensor = {
    estado: 'apagado' as TEstadoSensor,
    /** The tilt now, in degrees: right edge down is +x, top raised is +y. */
    x: 0,
    y: 0,
    /** The tilt that counts as the middle of the screen (set by `centrar`). */
    x0: 0,
    y0: 0,
    /** Whether any reading has come in. */
    vivo: false,
};

const DOE = (typeof window !== 'undefined' ? (window as unknown as { DeviceOrientationEvent?: TDOE }).DeviceOrientationEvent : undefined);

/** Whether this browser has the orientation sensor at all (a desktop often has the event but no data). */
export const haySensor = () => typeof DOE === 'function' && (window.isSecureContext ?? true);
/** Whether the sensor must be asked for, from a tap (iPhone and iPad). */
export const pidePermiso = () => typeof DOE?.requestPermission === 'function';

const leer = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    const b = e.beta / deg;
    const g = e.gamma / deg;
    // "up" in the phone's frame (x right, y to the top edge, z out of the screen)
    let ux = -Math.sin(g) * Math.cos(b);
    let uy = Math.sin(b);
    // held sideways, the screen's own axes are turned
    const giro = (screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0) as number;
    if (giro === 90) [ux, uy] = [uy, -ux];
    else if (giro === -90 || giro === 270) [ux, uy] = [-uy, ux];
    else if (giro === 180) [ux, uy] = [-ux, -uy];
    sensor.x = Math.asin(Math.max(-1, Math.min(1, -ux))) * deg;
    sensor.y = Math.asin(Math.max(-1, Math.min(1, uy))) * deg;
    if (!sensor.vivo) {
        sensor.vivo = true;
        sensor.x0 = sensor.x;
        sensor.y0 = sensor.y;
    }
    sensor.estado = 'listo';
};

let escuchando = false;
const escuchar = () => {
    if (escuchando) return;
    escuchando = true;
    window.addEventListener('deviceorientation', leer);
};

/** Starts the sensor (from inside a tap on iPhone). Settles on 'listo', 'negado' or 'sin-sensor'. */
const encender = async () => {
    if (sensor.estado === 'listo' || sensor.estado === 'pidiendo') return;
    if (!haySensor()) {
        sensor.estado = 'sin-sensor';
        return;
    }
    sensor.estado = 'pidiendo';
    try {
        if (pidePermiso()) {
            const r = await DOE!.requestPermission!();
            if (r !== 'granted') {
                sensor.estado = 'negado';
                return;
            }
        }
    } catch {
        // asked outside a tap, or the browser refused: let the next tap try again
        sensor.estado = 'negado';
        return;
    }
    escuchar();
    // a desktop has the event but never sends a reading: give it a moment
    setTimeout(() => {
        if (!sensor.vivo) sensor.estado = 'sin-sensor';
    }, 1200);
};

let armado: (() => void) | null = null;
/**
 * Asks for the sensor at the player's next tap, click or key (the only moment iPhone lets a page
 * ask). Where no permission is needed it starts straight away.
 */
export const armar = () => {
    if (sensor.estado === 'listo' || sensor.estado === 'pidiendo') return;
    if (!haySensor()) {
        sensor.estado = 'sin-sensor';
        return;
    }
    if (!pidePermiso()) {
        void encender();
        return;
    }
    if (armado) return;
    const una = () => {
        desarmar();
        void encender();
    };
    for (const ev of ['touchend', 'click', 'keyup'] as const) window.addEventListener(ev, una, { capture: true });
    armado = () => {
        for (const ev of ['touchend', 'click', 'keyup'] as const) window.removeEventListener(ev, una, { capture: true });
    };
};
export const desarmar = () => {
    armado?.();
    armado = null;
};

/** The tilt now becomes the middle of the screen. */
export const centrar = () => {
    sensor.x0 = sensor.x;
    sensor.y0 = sensor.y;
};

/**
 * Where the tilt aims, from -1 to 1 each way (beyond 1 past the edges). `rango` is how many degrees
 * reach from the middle to an edge.
 */
export const apunte = (rangoX: number, rangoY: number, invertir = false) => {
    let dx = sensor.x - sensor.x0;
    if (dx > 180) dx -= 360;
    if (dx < -180) dx += 360;
    const dy = (sensor.y - sensor.y0) * (invertir ? -1 : 1);
    return { x: dx / rangoX, y: -dy / rangoY };
};
