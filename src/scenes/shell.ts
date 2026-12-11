// The handheld console around the screen on a phone: a casing painted in code with a hole where
// the game shows through, a d-pad, A and B, select and start, and a speaker grille.
import { createScene, createSprite, createText, getColor, useActions, useGame, usePointer, useScene, useSpawn, useOverlay, useTouchAction, useUpdate } from 'nacatamalon';
import type { TTexture } from 'nacatamalon';
import { createPixelTexture, createPixels, drawLine, fillCircle, fillPolygon, fillRect, setPixel } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { CANVAS_W, LANDSCAPE, SX, SY, controles, joystick } from '../layout';
import { SCREEN_H, SCREEN_W } from '../screen';
import { battery, ledColor } from '../battery';
import { cambiarOrientacion } from '../orientacion';
import { activarHaptica, zonasTactiles } from '../haptica';

const BODY = [0xf0, 0xc4, 0x19];
const BODY_LIGHT = [0xfa, 0xde, 0x62];
const BODY_DARK = [0xc4, 0x94, 0x0a];
const BEZEL = [0x2c, 0x28, 0x3c];
const BEZEL_LIGHT = [0x44, 0x3e, 0x58];
const BUTTON = '#3e3652';
const BUTTON_LIGHT = '#5e5478';
const BUTTON_DARK = '#241e32';

/** Distance outside a rounded rectangle with a radius per corner (tl, tr, br, bl); <= 0 inside. */
const roundRect = (x: number, y: number, x0: number, y0: number, x1: number, y1: number, r: [number, number, number, number]) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return 1;
    const corners: Array<[number, number, number]> = [
        [x0 + r[0], y0 + r[0], r[0]],
        [x1 - r[1], y0 + r[1], r[1]],
        [x1 - r[2], y1 - r[2], r[2]],
        [x0 + r[3], y1 - r[3], r[3]],
    ];
    const [tl, tr, br, bl] = corners;
    const test = (c: [number, number, number], inX: boolean, inY: boolean) => (inX && inY ? Math.hypot(x - c[0], y - c[1]) - c[2] : -1);
    return Math.max(
        test(tl!, x < tl![0], y < tl![1]),
        test(tr!, x > tr![0], y < tr![1]),
        test(br!, x > br![0], y > br![1]),
        test(bl!, x < bl![0], y > bl![1]),
    );
};

/** The dark glass around the screen. On its side it hugs the screen and the controls sit in the wings. */
const BEZEL_BOX = LANDSCAPE ? { x0: SX - 14, y0: SY - 26, x1: SX + SCREEN_W + 13, y1: SY + SCREEN_H + 30 } : { x0: 8, y0: 10, x1: CANVAS_W - 9, y1: SY + SCREEN_H + 44 };

type TLayout = ReturnType<typeof layoutFor>;

const paintCasing = (CANVAS_H: number, L: TLayout): TPixels => {
    const p = createPixels(CANVAS_W, CANVAS_H);
    const { DPAD, A, B, SPEAKER, STICK, k: K, s: S } = L;
    const d = p.data;
    const put = (x: number, y: number, c: number[]) => {
        const i = (y * CANVAS_W + x) * 4;
        d[i] = c[0]!;
        d[i + 1] = c[1]!;
        d[i + 2] = c[2]!;
        d[i + 3] = 255;
    };
    const bezel: [number, number, number, number] = [10, 10, 40, 10];
    for (let y = 0; y < CANVAS_H; y++) {
        for (let x = 0; x < CANVAS_W; x++) {
            // the body fills the whole phone; a seam runs across under the screen
            let c = BODY;
            if (y === L.seam) c = BODY_DARK;
            else if (L.seam >= 0 && y === L.seam + 1) c = BODY_LIGHT;
            // the dark glass around the screen
            const b = roundRect(x + 0.5, y + 0.5, BEZEL_BOX.x0, BEZEL_BOX.y0, BEZEL_BOX.x1, BEZEL_BOX.y1, bezel);
            if (b <= 0) c = b > -2 ? BEZEL_LIGHT : BEZEL;
            // the screen itself is a hole: the game shows through it
            if (x >= SX && x < SX + SCREEN_W && y >= SY && y < SY + SCREEN_H) continue;
            put(x, y, c);
        }
    }
    // a thin frame right around the screen
    const frame = '#18141f';
    fillRect(p, SX - 1, SY - 1, SCREEN_W + 2, 1, frame);
    fillRect(p, SX - 1, SY + SCREEN_H, SCREEN_W + 2, 1, frame);
    fillRect(p, SX - 1, SY - 1, 1, SCREEN_H + 2, frame);
    fillRect(p, SX + SCREEN_W, SY - 1, 1, SCREEN_H + 2, frame);
    // shallow wells the controls sit in
    fillCircle(p, DPAD.x + 2, DPAD.y + 3, Math.round(50 * K), '#d8aa12');
    fillCircle(p, A.x + 2, A.y + 3, Math.round(31 * K), '#d8aa12');
    // the stick's socket
    fillCircle(p, STICK.x + 2, STICK.y + 3, Math.round(46 * S), '#d8aa12');
    fillCircle(p, STICK.x, STICK.y, Math.round(40 * S), '#241e32');
    fillCircle(p, STICK.x, STICK.y, Math.round(38 * S), '#332b45');
    for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        fillCircle(p, Math.round(STICK.x + Math.cos(a) * 31 * S), Math.round(STICK.y + Math.sin(a) * 31 * S), 1, '#5e5478');
    }
    fillCircle(p, B.x + 2, B.y + 3, Math.round(31 * K), '#d8aa12');
    // speaker grille: rows of holes, cut on a slant
    for (let row = 0; row < 7 && SPEAKER && SPEAKER.y + row * (LANDSCAPE ? 8 : 10) < CANVAS_H - 4; row++) {
        for (let col = 0; col < 7; col++) {
            if (row + col < 3 || row + col > 10) continue;
            const hx = SPEAKER.x + col * (LANDSCAPE ? 8 : 10) - row * 2;
            const hy = SPEAKER.y + row * (LANDSCAPE ? 8 : 10);
            fillCircle(p, hx, hy, 2, '#7a5804');
            setPixel(p, hx - 1, hy - 1, '#5a4002');
        }
    }
    return p;
};

/** Where the controls go on its side: d-pad over the stick on the left, A and B on the right, like a PSP. */
const wideLayout = () => {
    const wing = BEZEL_BOX.x0;
    const lx = Math.round(wing / 2);
    const rx = CANVAS_W - lx;
    return {
        seam: -1,
        // smaller controls on its side: the wings are narrow and the thumbs reach less
        k: Math.min(0.8, (wing - 8) / 92),
        s: 0.8,
        DPAD: { x: lx, y: 92 },
        STICK: { x: lx, y: 206 },
        A: { x: rx + 14, y: 146 },
        B: { x: rx - 18, y: 196 },
        SELECT: { x: rx - 22, y: 30 },
        START: { x: rx + 20, y: 30 },
        GIRO: { x: rx + 14, y: 72 },
        SPEAKER: { x: rx - 30, y: 240 },
    };
};

/** Where the controls go for a phone of this height: in the room under the screen, low enough for thumbs. */
const layoutFor = (h: number) => {
    if (LANDSCAPE) return wideLayout();
    // select and start sit right under the screen, away from the thumbs
    const pillsY = BEZEL_BOX.y1 + 48;
    const top = pillsY + 42;
    const room = h - top;
    // d-pad row and stick share the room evenly: the same gap above, between and below
    const g = Math.max(14, Math.min(96, (room - 120 - 104) / 3));
    const cy = top + g + 60;
    const stickY = Math.min(h - 56, cy + 60 + g + 52);
    const low = stickY;
    return {
        seam: BEZEL_BOX.y1 + 24,
        k: K,
        s: 1,
        DPAD: { x: 100, y: cy },
        STICK: { x: 96, y: stickY },
        A: { x: 342, y: cy - 22 },
        B: { x: 268, y: cy + 20 },
        SELECT: { x: 130, y: pillsY },
        START: { x: 210, y: pillsY },
        GIRO: { x: 290, y: pillsY },
        SPEAKER: { x: 318, y: Math.min(h - 84, stickY - 24) },
    };
};

/** The d-pad and the A/B buttons are drawn this much bigger than their pictures. */
const K = 1.15;

const paintDpad = (): TPixels => {
    const p = createPixels(92, 92);
    const arm = 28;
    const c = 46;
    // shadow, body, top light
    fillRect(p, c - arm / 2 + 2, 2 + 2, arm, 88, BUTTON_DARK);
    fillRect(p, 2 + 2, c - arm / 2 + 2, 88, arm, BUTTON_DARK);
    fillRect(p, c - arm / 2, 2, arm, 88, BUTTON);
    fillRect(p, 2, c - arm / 2, 88, arm, BUTTON);
    fillRect(p, c - arm / 2, 2, arm, 2, BUTTON_LIGHT);
    fillRect(p, 2, c - arm / 2, 2, arm, BUTTON_LIGHT);
    fillCircle(p, c, c, 8, BUTTON_DARK);
    fillCircle(p, c, c, 6, BUTTON);
    // arrows
    const arrow = '#6e6488';
    fillPolygon(p, [{ x: c, y: 9 }, { x: c - 6, y: 17 }, { x: c + 6, y: 17 }], arrow);
    fillPolygon(p, [{ x: c, y: 83 }, { x: c - 6, y: 75 }, { x: c + 6, y: 75 }], arrow);
    fillPolygon(p, [{ x: 9, y: c }, { x: 17, y: c - 6 }, { x: 17, y: c + 6 }], arrow);
    fillPolygon(p, [{ x: 83, y: c }, { x: 75, y: c - 6 }, { x: 75, y: c + 6 }], arrow);
    return p;
};

const paintRound = (): TPixels => {
    const p = createPixels(56, 56);
    fillCircle(p, 29, 30, 25, BUTTON_DARK);
    fillCircle(p, 27, 27, 25, BUTTON);
    fillCircle(p, 22, 21, 12, BUTTON_LIGHT);
    fillCircle(p, 27, 27, 17, BUTTON);
    setPixel(p, 16, 14, '#8a80a8');
    setPixel(p, 17, 13, '#8a80a8');
    return p;
};

const paintPill = (): TPixels => {
    const p = createPixels(44, 16);
    fillCircle(p, 8, 9, 6, BUTTON_DARK);
    fillCircle(p, 36, 9, 6, BUTTON_DARK);
    fillRect(p, 8, 3, 28, 13, BUTTON_DARK);
    fillCircle(p, 8, 7, 6, BUTTON);
    fillCircle(p, 35, 7, 6, BUTTON);
    fillRect(p, 8, 1, 27, 13, BUTTON);
    drawLine(p, 8, 2, 34, 2, BUTTON_LIGHT);
    return p;
};

const paintKnob = (): TPixels => {
    const p = createPixels(44, 44);
    fillCircle(p, 23, 24, 19, BUTTON_DARK);
    fillCircle(p, 21, 21, 19, BUTTON);
    fillCircle(p, 21, 21, 14, '#4a4262');
    fillCircle(p, 17, 16, 5, BUTTON_LIGHT);
    // grip ridges
    for (const r of [6, 10]) {
        for (let i = 0; i < 12; i++) {
            const a = (i * Math.PI) / 6;
            setPixel(p, Math.round(21 + Math.cos(a) * r), Math.round(21 + Math.sin(a) * r), BUTTON_DARK);
        }
    }
    return p;
};

/** An invisible touch area (bigger than the drawing, for thumbs) that holds an action. */
const TouchZone = ({ x, y, width, height, action }: { x: number; y: number; width: number; height: number; action: string }) => {
    createSprite({ width, height, tint: 'rgba(0,0,0,0)', transform: { x, y }, zIndex: 50 });
    useTouchAction(action);
    // the same area, so the page can give a haptic tap when a finger lands on it
    zonasTactiles.push({ x, y, w: width, h: height, action });
};

export const Shell = () => {
    // drawn over the screen effects: a game's bloom or CRT stays inside the screen, the casing never glows
    useOverlay();
    const actions = useActions();
    const game = useGame();
    const scene = useScene();
    // the canvas follows the phone's shape: built again for a new one (rotated, resized)
    const H = game.getHeight();
    game.onResized(({ height }) => {
        if (height !== H) scene.restart('Shell');
    });
    const L = layoutFor(H);
    const { DPAD, A, B, SELECT, START, GIRO, STICK, k: K, s: S } = L;
    controles.length = 0;
    controles.push({ x: DPAD.x, y: DPAD.y, r: 62 * K }, { x: STICK.x, y: STICK.y, r: 56 * S }, { x: A.x, y: A.y, r: 38 * K / 1.15 }, { x: B.x, y: B.y, r: 38 * K / 1.15 }, { x: SELECT.x, y: SELECT.y, r: 28 }, { x: START.x, y: START.y, r: 28 }, { x: GIRO.x, y: GIRO.y, r: 28 });
    const pointer = usePointer();
    createSprite({ texture: createPixelTexture(paintCasing(H, L), { key: 'shell-casing-' + H }), anchor: { x: 0, y: 0 } });

    // name plate under the screen, one colour a letter
    const name = 'QUESILLO CONSOLE';
    const colors = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa', '#f783ac', '#ffffff', '', '#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa', '#f783ac'];
    const plateY = SY + SCREEN_H + (LANDSCAPE ? 8 : 14);
    const letterW = 16;
    const startX = CANVAS_W / 2 - (name.length * letterW) / 2 + letterW / 2;
    [...name].forEach((ch, i) => {
        if (ch !== ' ') createText({ text: ch, style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: startX + i * letterW, y: plateY }, tint: colors[i]! });
    });
    // power light
    const led = createSprite({ width: 5, height: 5, tint: '#4cd964', transform: { x: SX + 4, y: SY - 11 } });
    const ledText = createText({ text: 'energía', transform: { x: SX + 10, y: SY - 15 }, tint: '#8a84a0', font: 'nacatamalon:thin' });
    const ledColors = new Map<string, ReturnType<typeof getColor>>();
    const tintFor = (c: string) => {
        if (!ledColors.has(c)) ledColors.set(c, getColor(c));
        return ledColors.get(c)!;
    };
    if (!LANDSCAPE) createText({ text: 'consola de bolsillo  ·  13 juegos', anchor: { x: 0.5, y: 0 }, transform: { x: CANVAS_W / 2, y: BEZEL_BOX.y1 + 8 }, tint: '#b8880a', font: 'nacatamalon:thin' });

    const dpadTex: TTexture = createPixelTexture(paintDpad(), { key: 'shell-dpad' });
    const roundTex: TTexture = createPixelTexture(paintRound(), { key: 'shell-round' });
    const pillTex: TTexture = createPixelTexture(paintPill(), { key: 'shell-pill' });

    const dpad = createSprite({ texture: dpadTex, transform: { x: DPAD.x, y: DPAD.y, scaleX: K, scaleY: K } });
    const knob = createSprite({ texture: createPixelTexture(paintKnob(), { key: 'shell-knob' }), transform: { x: STICK.x, y: STICK.y, scaleX: S, scaleY: S }, zIndex: 2 });
    let stickFinger: number | null = null;
    joystick.active = false;
    const a = createSprite({ texture: roundTex, transform: { x: A.x, y: A.y, scaleX: K, scaleY: K } });
    const b = createSprite({ texture: roundTex, transform: { x: B.x, y: B.y, scaleX: K, scaleY: K } });
    const select = createSprite({ texture: pillTex, transform: { x: SELECT.x, y: SELECT.y, rotation: -0.45 } });
    const start = createSprite({ texture: pillTex, transform: { x: START.x, y: START.y, rotation: -0.45 } });
    const giro = createSprite({ texture: pillTex, transform: { x: GIRO.x, y: GIRO.y, rotation: -0.45 } });

    const label = (text: string, x: number, y: number, color = '#8a6406') =>
        createText({ text, anchor: { x: 0.5, y: 0 }, transform: { x, y }, tint: color, font: 'nacatamalon:thin' });
    // the letters sit on the buttons themselves
    const letter = (text: string) => createText({ text, style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, tint: '#8a80a8', zIndex: 1 });
    const aText = letter('A');
    const bText = letter('B');
    label('música', SELECT.x + 4, SELECT.y + 16);
    label('pausa', START.x + 4, START.y + 16);
    label(LANDSCAPE ? 'vertical' : 'horizontal', GIRO.x + 4, GIRO.y + 16);
    label('joystick', STICK.x, STICK.y + Math.round(46 * S));

    // thumbs need room: the touch areas are bigger than what is drawn
    zonasTactiles.length = 0;
    activarHaptica();
    const zone = useSpawn(TouchZone);
    const f = K / 1.15;
    zone({ x: DPAD.x, y: DPAD.y - 36 * f, width: 50 * f, height: 56 * f, action: 'up' });
    zone({ x: DPAD.x, y: DPAD.y + 36 * f, width: 50 * f, height: 56 * f, action: 'down' });
    zone({ x: DPAD.x - 36 * f, y: DPAD.y, width: 56 * f, height: 50 * f, action: 'left' });
    zone({ x: DPAD.x + 36 * f, y: DPAD.y, width: 56 * f, height: 50 * f, action: 'right' });
    const big = LANDSCAPE ? 58 : 76;
    zone({ x: A.x, y: A.y, width: big, height: big, action: 'fire' });
    zone({ x: B.x, y: B.y, width: big, height: big, action: 'dash' });
    zone({ x: SELECT.x, y: SELECT.y, width: 64, height: 44, action: 'music' });
    zone({ x: START.x, y: START.y, width: 64, height: 44, action: 'pause' });
    zone({ x: GIRO.x, y: GIRO.y, width: 64, height: 40, action: 'girar' });

    const pressed = getColor('#b8b0d0');
    const idle = getColor('#ffffff');
    useUpdate((_, time) => {
        const press = (s: typeof a, on: boolean, bx: number, by: number) => {
            s.transform.x = bx + (on ? 1 : 0);
            s.transform.y = by + (on ? 2 : 0);
            s.tint = on ? pressed : idle;
        };
        press(a, actions.isDown('fire'), A.x, A.y);
        press(b, actions.isDown('dash'), B.x, B.y);
        aText.transform.x = a.transform.x;
        aText.transform.y = a.transform.y;
        bText.transform.x = b.transform.x;
        bText.transform.y = b.transform.y;
        press(select, actions.isDown('music'), SELECT.x, SELECT.y);
        press(start, actions.isDown('pause'), START.x, START.y);
        press(giro, actions.isDown('girar'), GIRO.x, GIRO.y);
        // the console the other way round: the page loads again laid out for it
        if (actions.justReleased('girar')) cambiarOrientacion();
        // the d-pad tilts toward the arm being pressed
        const dx = (actions.isDown('right') ? 1 : 0) - (actions.isDown('left') ? 1 : 0);
        const dy = (actions.isDown('down') ? 1 : 0) - (actions.isDown('up') ? 1 : 0);
        dpad.transform.x = DPAD.x + dx * 2;
        dpad.transform.y = DPAD.y + dy * 2;
        // the power light shows the battery: red, orange, yellow, green; it breathes while charging
        const c = tintFor(ledColor(battery.level));
        led.tint = { r: c.r, g: c.g, b: c.b, a: battery.charging ? 0.55 + Math.sin(time * 4) * 0.45 : battery.level <= 0.1 && Math.floor(time * 2) % 2 ? 0.25 : 1 };
        ledText.text = battery.supported && Number.isFinite(battery.level) ? 'energía ' + Math.round(battery.level * 100) + '%' + (battery.charging ? ' · cargando' : '') : 'energía';

        // the virtual stick: a finger that lands on it drives it until it lifts, even off the socket
        const fingers = pointer.touches();
        let finger = stickFinger === null ? undefined : fingers.find((f) => f.pointerId === stickFinger);
        if (!finger) {
            stickFinger = null;
            finger = fingers.find((f) => Math.hypot(f.screenX - STICK.x, f.screenY - STICK.y) < 52 * S);
            if (finger) stickFinger = finger.pointerId;
        }
        const reach = 30 * S;
        if (finger) {
            const rx = finger.screenX - STICK.x;
            const ry = finger.screenY - STICK.y;
            const len = Math.hypot(rx, ry);
            let dx = rx;
            let dy = ry;
            if (len > reach) {
                dx *= reach / len;
                dy *= reach / len;
            }
            knob.transform.x = STICK.x + dx;
            knob.transform.y = STICK.y + dy;
            // a small dead zone in the middle, then the full range
            const amount = Math.min(1, len / reach);
            const live = amount < 0.15 ? 0 : (amount - 0.15) / 0.85;
            joystick.x = len > 0 ? (rx / len) * live : 0;
            joystick.y = len > 0 ? (ry / len) * live : 0;
            joystick.active = live > 0;
            knob.tint = pressed;
        } else {
            knob.transform.x += (STICK.x - knob.transform.x) * 0.5;
            knob.transform.y += (STICK.y - knob.transform.y) * 0.5;
            joystick.x = 0;
            joystick.y = 0;
            joystick.active = false;
            knob.tint = idle;
        }
    });
    return createScene();
};
