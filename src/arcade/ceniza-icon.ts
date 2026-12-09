// The menu's icon for Sal y Ceniza: a zombie's head melting into a puddle, with a grain of salt.
// Kept apart from the game's art so the menu downloads only this.
import { createPixels, setPixel } from 'nacatamalon/pixels';

export const drawCenizaIcon = () => {
    const rows = [
        '....HHHHHHHH....',
        '...HHHHHHHHHH...',
        '..HSSSSSSSSSSH..',
        '..SSSSSSSSSSSS..',
        '..SEESSSSSSEES..',
        '..SEgSSSSSSEgS..',
        '..SSSSSSSSSSSS..',
        '..SSSSSdSSSSSS..',
        '..SSSMMMMMMSSS..',
        '..SSSMTMTMMSSS..',
        '..SSSSMMMMSSSS..',
        '..WSSSSSSSSSSW..',
        '..W.SSWSSSWS.W..',
        '..W..SW.SWS..W..',
        '.WWW..W..W..WWW.',
        'PPPPPPPPPPPPPPPP',
        '.PPPPPPPPPPPPPP.',
    ];
    const pal: Record<string, string> = { H: '#1d1917', S: '#7c8c72', E: '#141a12', g: '#c6ff4a', d: '#4f604b', M: '#1a0d0d', T: '#b9b59a', W: '#9cff2a', P: '#1d2a14' };
    const p = createPixels(16, rows.length);
    rows.forEach((r, y) => [...r].forEach((ch, x) => pal[ch] && setPixel(p, x, y, pal[ch]!)));
    return p;
};
