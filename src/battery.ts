// The console's power LED follows the phone's real battery, through the Battery Status API.
// Chrome, Edge, Opera and Samsung Internet (Android, desktop) have it; Safari (iPhone, Mac) and
// Firefox do not, and there the LED just stays green like a plain power light.

type TBatteryManager = EventTarget & { level: number; charging: boolean };

export const battery = { supported: false, level: 1, charging: false };

const nav = navigator as Navigator & { getBattery?: () => Promise<TBatteryManager> };
if (typeof nav.getBattery === 'function') {
    nav.getBattery()
        .then((b) => {
            const read = () => {
                // some browsers answer without a real number: then it is a plain power light
                const ok = typeof b.level === 'number' && Number.isFinite(b.level);
                battery.supported = ok;
                battery.level = ok ? b.level : 1;
                battery.charging = ok && !!b.charging;
            };
            read();
            b.addEventListener('levelchange', read);
            b.addEventListener('chargingchange', read);
        })
        .catch(() => {});
}

/** The LED's colour for a charge from 0 to 1: red, orange, yellow, green. */
export const ledColor = (level: number) => (level > 0.75 ? '#4cd964' : level > 0.5 ? '#ffd43b' : level > 0.25 ? '#ff9f1a' : '#ff3b3b');
