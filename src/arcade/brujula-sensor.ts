// Brújula del Corsario's compass: which way the phone is pointing, in degrees clockwise from north
// (0 north, 90 east), so turning round on the spot turns the boat.
//
// The heading is worked out from the phone's whole orientation (alpha, beta and gamma) and not from
// alpha alone, so it holds both with the phone lying flat (where the top edge points) and held up in
// front of the face (where the back points), and everything in between: it follows the screen's
// "up" edge plus the direction out of the back, laid flat on the ground.
//
// - Android (Chrome) sends `deviceorientationabsolute`, measured from the real north. The plain
//   `deviceorientation` there is measured from wherever the phone was at the start.
// - iPhone (Safari) only gives readings after the player allows "Motion & Orientation", asked from a
//   tap (`armar()` waits for the next one). Its alpha starts wherever the phone was, but each reading
//   carries `webkitCompassHeading`, the real north, which is used to set the offset while the phone
//   is fairly flat (the compass there is steadiest then).
// - Every browser wants HTTPS (or localhost) for the sensors; on a plain http:// address on the
//   local network nothing ever arrives and the game steers with the d-pad.

type TDOE = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };
type TEvent = DeviceOrientationEvent & { webkitCompassHeading?: number };

export type TEstadoBrujula = 'apagado' | 'pidiendo' | 'listo' | 'negado' | 'sin-sensor';

const RAD = Math.PI / 180;

export const brujula = {
    estado: 'apagado' as TEstadoBrujula,
    /** Where the phone points now, 0 to 360, clockwise from north (the real one when `absoluto`). */
    rumbo: 0,
    /** Whether `rumbo` is measured from the real north (or from wherever the phone started). */
    absoluto: false,
    /** Whether any reading has come in. */
    vivo: false,
    /** How many readings have arrived (the game uses it to tell a live sensor from a dead one). */
    lecturas: 0,
};

const DOE = typeof window !== 'undefined' ? (window as unknown as { DeviceOrientationEvent?: TDOE }).DeviceOrientationEvent : undefined;

export const hayBrujula = () => typeof DOE === 'function' && (window.isSecureContext ?? true);
export const pidePermisoBrujula = () => typeof DOE?.requestPermission === 'function';

/** The screen's "up" edge in the phone's own frame (x right, y top edge, z out of the screen). */
const arribaPantalla = (): [number, number] => {
    const giro = (screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0) as number;
    if (giro === 90) return [-1, 0];
    if (giro === -90 || giro === 270) return [1, 0];
    if (giro === 180) return [0, -1];
    return [0, 1];
};

/**
 * Heading in degrees from the orientation angles: the screen's up edge minus the screen's facing
 * (so out of the back), turned into the world (x east, y north) and laid flat. Undefined when that
 * vector stands straight up or down (the phone tipped back past upright, a rare instant).
 */
export const rumboDe = (alpha: number, beta: number, gamma: number): number | undefined => {
    const cA = Math.cos(alpha * RAD), sA = Math.sin(alpha * RAD);
    const cB = Math.cos(beta * RAD), sB = Math.sin(beta * RAD);
    const cG = Math.cos(gamma * RAD), sG = Math.sin(gamma * RAD);
    const [ux, uy] = arribaPantalla();
    // d = up edge - screen normal
    const dx = ux, dy = uy, dz = -1;
    const x = (cA * cG - sA * sB * sG) * dx + -cB * sA * dy + (cG * sA * sB + cA * sG) * dz;
    const y = (cG * sA + cA * sB * sG) * dx + cA * cB * dy + (sA * sG - cA * cG * sB) * dz;
    if (Math.hypot(x, y) < 0.08) return undefined;
    return ((Math.atan2(x, y) / RAD) % 360 + 360) % 360;
};

/** The offset that turns iPhone's start-relative heading into the real north (smoothed). */
let desvio: number | null = null;
let ultimoAbsoluto = 0;

const tomar = (e: TEvent, esAbsoluto: boolean) => {
    if (e.alpha === null || e.beta === null || e.gamma === null) return;
    // Android sends both events: once the absolute one is coming, the other is ignored
    if (!esAbsoluto && performance.now() - ultimoAbsoluto < 1500) return;
    const r = rumboDe(e.alpha, e.beta, e.gamma);
    if (r === undefined) return;
    let rumbo = r;
    let absoluto = esAbsoluto;
    const wch = e.webkitCompassHeading;
    if (!esAbsoluto && typeof wch === 'number' && !Number.isNaN(wch) && wch >= 0) {
        if (Math.abs(e.beta) < 55) {
            let d = wch - r;
            d = ((d % 360) + 540) % 360 - 180;
            if (desvio === null) desvio = d;
            else {
                let dd = d - desvio;
                dd = ((dd % 360) + 540) % 360 - 180;
                desvio += dd * 0.1;
            }
        }
        if (desvio !== null) {
            rumbo = (((r + desvio) % 360) + 360) % 360;
            absoluto = true;
        }
    }
    if (esAbsoluto) ultimoAbsoluto = performance.now();
    brujula.rumbo = rumbo;
    brujula.absoluto = absoluto;
    brujula.vivo = true;
    brujula.lecturas++;
    brujula.estado = 'listo';
};

let escuchando = false;
const escuchar = () => {
    if (escuchando) return;
    escuchando = true;
    window.addEventListener('deviceorientation', (e) => tomar(e as TEvent, false));
    if ('ondeviceorientationabsolute' in window) window.addEventListener('deviceorientationabsolute' as 'deviceorientation', (e) => tomar(e as TEvent, true));
};

const encender = async () => {
    if (brujula.estado === 'listo' || brujula.estado === 'pidiendo') return;
    if (!hayBrujula()) {
        brujula.estado = 'sin-sensor';
        return;
    }
    brujula.estado = 'pidiendo';
    try {
        if (pidePermisoBrujula()) {
            const r = await DOE!.requestPermission!();
            if (r !== 'granted') {
                brujula.estado = 'negado';
                return;
            }
        }
    } catch {
        brujula.estado = 'negado';
        return;
    }
    escuchar();
    // a desktop has the event but never sends a reading
    setTimeout(() => {
        if (!brujula.vivo) brujula.estado = 'sin-sensor';
    }, 1500);
};

let armado: (() => void) | null = null;
/** Asks for the sensor at the player's next tap, click or key (where no permission is needed, now). */
export const armarBrujula = () => {
    if (brujula.estado === 'listo' || brujula.estado === 'pidiendo') return;
    if (!hayBrujula()) {
        brujula.estado = 'sin-sensor';
        return;
    }
    if (!pidePermisoBrujula()) {
        void encender();
        return;
    }
    if (armado) return;
    const una = () => {
        desarmarBrujula();
        void encender();
    };
    for (const ev of ['touchend', 'click', 'keyup'] as const) window.addEventListener(ev, una, { capture: true });
    armado = () => {
        for (const ev of ['touchend', 'click', 'keyup'] as const) window.removeEventListener(ev, una, { capture: true });
    };
};
export const desarmarBrujula = () => {
    armado?.();
    armado = null;
};

/** The shortest turn from angle a to angle b, in degrees (-180 to 180). */
export const giroCorto = (a: number, b: number) => ((((b - a) % 360) + 540) % 360) - 180;
