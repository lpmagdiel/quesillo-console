// A small reader for MaxMind DB files (.mmdb), enough to look up an IP's country in the free
// DB-IP country database. No dependencies: the file is read once into memory (about 8 MB) and
// each lookup walks its binary search tree, a few microseconds.
// Format: https://maxmind.github.io/MaxMind-DB/
import { readFileSync } from 'node:fs';
import { isIPv4, isIPv6 } from 'node:net';

const MARKER = Buffer.from('\xAB\xCD\xEFMaxMind.com', 'latin1');

export const abrirMmdb = (ruta) => {
    const buf = readFileSync(ruta);
    const inicioMeta = buf.lastIndexOf(MARKER);
    if (inicioMeta < 0) throw new Error('no es un archivo .mmdb: ' + ruta);

    /** Decodes the value at `pos` of a data section that starts at `base`. Returns [value, next position]. */
    const leer = (base, pos) => {
        const ctrl = buf[pos++];
        let tipo = ctrl >> 5;
        if (tipo === 1) {
            // a pointer to another place in the data section
            const ss = (ctrl >> 3) & 3;
            const v = ctrl & 7;
            let p;
            if (ss === 0) p = (v << 8) | buf[pos];
            else if (ss === 1) p = ((v << 16) | buf.readUInt16BE(pos)) + 2048;
            else if (ss === 2) p = ((v << 24) | buf.readUIntBE(pos, 3)) + 526336;
            else p = buf.readUInt32BE(pos);
            return [leer(base, base + p)[0], pos + ss + 1];
        }
        if (tipo === 0) tipo = 7 + buf[pos++];
        let tam = ctrl & 0x1f;
        if (tam === 29) tam = 29 + buf[pos++];
        else if (tam === 30) (tam = 285 + buf.readUInt16BE(pos)), (pos += 2);
        else if (tam === 31) (tam = 65821 + buf.readUIntBE(pos, 3)), (pos += 3);
        switch (tipo) {
            case 2: return [buf.toString('utf8', pos, pos + tam), pos + tam];
            case 3: return [buf.readDoubleBE(pos), pos + 8];
            case 4: return [buf.subarray(pos, pos + tam), pos + tam];
            case 5: case 6: case 9: case 10: case 8: {
                let n = 0;
                for (let i = 0; i < tam; i++) n = n * 256 + buf[pos + i];
                return [n, pos + tam];
            }
            case 7: {
                const obj = {};
                for (let i = 0; i < tam; i++) {
                    const [k, p1] = leer(base, pos);
                    const [v, p2] = leer(base, p1);
                    obj[k] = v;
                    pos = p2;
                }
                return [obj, pos];
            }
            case 11: {
                const arr = [];
                for (let i = 0; i < tam; i++) {
                    const [v, p1] = leer(base, pos);
                    arr.push(v);
                    pos = p1;
                }
                return [arr, pos];
            }
            case 14: return [tam !== 0, pos];
            case 15: return [buf.readFloatBE(pos), pos + 4];
            default: throw new Error('tipo de dato mmdb desconocido: ' + tipo);
        }
    };

    const meta = leer(inicioMeta + MARKER.length, inicioMeta + MARKER.length)[0];
    const nodos = meta.node_count;
    const bits = meta.record_size;
    const bytesNodo = bits / 4;
    const inicioDatos = nodos * bytesNodo + 16;

    const registro = (nodo, lado) => {
        const o = nodo * bytesNodo;
        if (bits === 24) return buf.readUIntBE(o + lado * 3, 3);
        if (bits === 32) return buf.readUInt32BE(o + lado * 4);
        // 28 bits: the middle byte's high nibble belongs to the left record, the low to the right
        const medio = buf[o + 3];
        return lado === 0 ? ((medio & 0xf0) << 20) | buf.readUIntBE(o, 3) : ((medio & 0x0f) << 24) | buf.readUIntBE(o + 4, 3);
    };

    /** The IP as its bits, most significant first. */
    const bitsDe = (ip) => {
        if (isIPv4(ip)) return ip.split('.').map(Number);
        if (!isIPv6(ip)) return null;
        // an IPv4 written as IPv6 (::ffff:1.2.3.4), as Node often reports it
        const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
        if (v4) return v4[1].split('.').map(Number);
        const [cabeza, cola = ''] = ip.split('::');
        const a = cabeza ? cabeza.split(':') : [];
        const b = cola ? cola.split(':') : [];
        const grupos = ip.includes('::') ? [...a, ...Array(8 - a.length - b.length).fill('0'), ...b] : a;
        const bytes = [];
        for (const g of grupos) {
            const n = parseInt(g || '0', 16);
            bytes.push(n >> 8, n & 255);
        }
        return bytes;
    };

    // IPv4 addresses live under ::/96 of an IPv6 tree: find that node once
    let nodoV4 = 0;
    if (meta.ip_version === 6) for (let i = 0; i < 96 && nodoV4 < nodos; i++) nodoV4 = registro(nodoV4, 0);

    /** The record stored for an IP (an object), or null when the database doesn't have it. */
    const buscar = (ip) => {
        const bytes = bitsDe(ip);
        if (!bytes) return null;
        let nodo = bytes.length === 4 ? nodoV4 : 0;
        for (let i = 0; i < bytes.length * 8 && nodo < nodos; i++) nodo = registro(nodo, (bytes[i >> 3] >> (7 - (i & 7))) & 1);
        if (nodo <= nodos) return null;
        return leer(inicioDatos, inicioDatos + (nodo - nodos - 16))[0];
    };

    return { meta, buscar };
};
