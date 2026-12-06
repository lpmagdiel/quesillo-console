import { createScene, createSprite, createText, getColor, useActions, useKeyboard, usePointer, useScene, useUpdate } from 'nacatamalon';
import { MOBILE } from '../layout';
import { createPixelTexture } from 'nacatamalon/pixels';
import { makeTextures } from '../art/textures';
import { VIRUSES, ZONES } from '../data';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import { memoryStore, newRun, remembered } from '../store';
import { createRng, generateMap, paintMap } from '../world/map';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { TITLE_THEME, composeSong } from '../music';

export const Title = () => {
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const tex = makeTextures();
    const scene = useScene();
    useBackgroundMusic(composeSong(TITLE_THEME, 3));
    const keys = useKeyboard();
    const pointer = usePointer();

    // a slice of tissue behind the title
    const seed = 1337;
    const map = generateMap(createRng(seed), Math.ceil(SCREEN_W / 8), Math.ceil(SCREEN_H / 8));
    createSprite({ texture: createPixelTexture(paintMap(map, ZONES[0]!, seed), { key: 'title-bg' }), anchor: { x: 0, y: 0 }, transform: { y: -MENU_PAD }, tint: '#808080' });
    createSprite({ width: SCREEN_W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: -MENU_PAD }, tint: 'rgba(11,7,16,0.55)' });

    const shadow = createText({ text: 'LINFOCITO T', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2 + 2, y: 20 }, tint: '#3a1030' });
    const title = createText({ text: 'LINFOCITO T', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 18 }, tint: '#e8f6ff' });
    createText({ text: 'Defensa del cuerpo humano', anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 46 }, tint: '#ff9090' });

    const hero = createSprite({ texture: tex.tcell, transform: { x: SCREEN_W / 2, y: 86, scaleX: 2, scaleY: 2 } });

    // the rogues' gallery: what the cell already remembers is in colour
    const step = 44;
    const startX = SCREEN_W / 2 - ((VIRUSES.length - 1) * step) / 2;
    const gallery = VIRUSES.map((v, i) => {
        const known = remembered(v.id) > 0;
        const sprite = createSprite({ texture: tex.virus[v.id]!, transform: { x: startX + i * step, y: 130 }, tint: known ? '#ffffff' : '#2a2038' });
        createText({ text: known ? v.name : '???', style: { maxWidth: 42, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: startX + i * step, y: 146 }, tint: known ? '#fff070' : '#6a6080', font: 'nacatamalon:thin' });
        return sprite;
    });

    const known = VIRUSES.filter((v) => remembered(v.id) > 0).length;
    createText({
        text: 'Memoria inmunológica: ' + known + '/' + VIRUSES.length + (memoryStore.state.bestLevel ? '   ·   Mejor nivel: ' + memoryStore.state.bestLevel : ''),
        anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 166 }, tint: '#8cff8c', font: 'nacatamalon:thin',
    });
    createText({
        text: MOBILE ? 'Cruceta: mover   A: disparar   B: impulso' : 'Mover: WASD  Disparar: ratón/espacio  Impulso: Shift',
        anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 180 }, tint: '#a8c8dc', font: 'nacatamalon:thin',
    });
    const crtText = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 191 }, tint: '#6a6080', font: 'nacatamalon:thin' });
    const press = createText({ text: MOBILE ? 'PULSA START O A' : 'PULSA ENTER PARA EMPEZAR', anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 203 }, tint: '#ffffff' });

    let confirmErase = false;
    useUpdate((delta, time) => {
        hero.transform.y = 86 + Math.sin(time * 2) * 3;
        hero.transform.scaleX = 2 + Math.sin(time * 5) * 0.08;
        hero.transform.scaleY = 2 - Math.sin(time * 5) * 0.08;
        gallery.forEach((s, i) => {
            s.transform.rotation = Math.sin(time + i) * 0.4;
            s.transform.y = 130 + Math.sin(time * 1.5 + i) * 2;
        });
        title.tint = getColor(Math.sin(time * 3) > 0.9 ? '#ffffff' : '#e8f6ff');
        shadow.transform.y = 20;
        press.visible = Math.floor(time * 2) % 2 === 0;
        crtText.text = confirmErase
            ? '¿Borrar la memoria inmunológica? Pulsa B otra vez'
            : MOBILE
              ? 'B: volver al menú   ·   SELECT: música ' + (memoryStore.state.music ? 'sí' : 'no')
              : 'C: CRT ' + (memoryStore.state.crt ? 'sí' : 'no') + '  M: música ' + (memoryStore.state.music ? 'sí' : 'no') + '  B: borrar  Shift: menú';

        if (keys.justPressed('c')) {
            memoryStore.set((s) => {
                s.crt = !s.crt;
            });
            scene.restart('Title');
            return;
        }
        if (keys.justPressed('b')) {
            if (confirmErase) {
                memoryStore.set((s) => {
                    s.memory = {};
                    s.bestLevel = 0;
                });
                scene.restart('Title');
                return;
            }
            confirmErase = true;
        }
        if (actions.justPressed('dash')) {
            scene.change('Menu');
            return;
        }
        if (actions.justPressed('fire') || actions.justPressed('pause') || (!MOBILE && pointer.justPressed())) {
            newRun();
            scene.change('Level', { props: { level: 1 } });
        }
    });

    return createScene();
};
