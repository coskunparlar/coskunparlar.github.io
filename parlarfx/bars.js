import { host, symbols } from "./biquote.js";
export const periods = [
    "M1",
    "M5",
    "M15",
    "M30",
    "H1",
    "H4",
    "D1",
    "W1",
    "MN1",
];
const minutes = [1, 5, 15, 30, 60, 240, 1440, 10080, 43200];
const tz = 10800000;
export function bucket(at, period) {
    const local = at + tz;
    if (period === 8) {
        const d = new Date(local);
        return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - tz;
    }
    const adjust = period === 7 ? 3 * 86400000 : 0;
    const span = minutes[period] * 60000;
    return Math.floor((local + adjust) / span) * span - adjust - tz;
}
function previous(at, p) {
    return bucket(at - 1, p);
}
function merge(a, bar) {
    const last = a.at(-1);
    if (!last || last.at < bar.at) {
        a.push({ ...bar });
        if (a.length > 215)
            a.shift();
    }
    else if (last.at === bar.at) {
        last.close = bar.close;
        last.high = Math.max(last.high, bar.high);
        last.low = Math.min(last.low, bar.low);
        last.volume += bar.volume;
    }
}
// Warm-up bars are synthetic. Generate the recent history from a single minute path,
// then append only received bid updates. No timer is allowed to create a candle.
function warmup(m, start) {
    const all = periods.map(() => []);
    const anchors = [
        0.46, 0.41, 0.51, 0.38, 0.43, 0.31, 0.37, 0.29, 0.19, 0.16, 0.26, 0.23,
        0.31, 0.25, 0.39, 0.37, 0.48, 0.46, 0.62, 0.59, 0.51, 0.58, 0.49, 0.42,
        0.53, 0.52, 0.67, 0.78, 0.72, 0.81, 0.68, 0.63, 0.71, 0.6, 0.57, 0.67, 0.71,
    ];
    let seed = 1733 + m.i * 311;
    const rnd = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
    };
    const width = [
        0.0036, 0.005, 0.64, 0.004, 0.004, 0.0038, 25, 0.98, 28, 1.2, 2.2, 2.6, 2.2,
        2.6, 8, 6, 16, 14, 15, 1450, 68, 3.5,
    ][m.i];
    const round = (x) => +(Math.round(x / m.tick) * m.tick).toFixed(m.d);
    const curve = (k) => {
        const t = k / 4, base = Math.floor(t), f = t - base;
        const level = (j) => anchors[((j % 36) + 36) % 36] ?? 0.5;
        const v = (1 - f) * (base === 36 ? 0.71 : level(base)) +
            f * (base === 35 ? 0.71 : level(base + 1));
        return round(m.start +
            width *
                ((v - 0.71) * (m.i % 2 ? -1 : 1) +
                    (m.i === 6 ? 0 : Math.sin(k / 11 + m.i) * 0.12) +
                    (rnd() - 0.5) * 0.08));
    };
    const end = bucket(start, 0);
    let last = curve(-72);
    for (let k = -71; k <= 144; k++) {
        let target = k === 144 ? m.start : curve(k);
        for (let j = 15; j >= 1; j--) {
            const at = end - ((144 - k) * 15 + j) * 60000;
            const close = j === 1
                ? target
                : round(last + (target - last) / j + (rnd() - 0.5) * width * 0.025);
            const c = {
                at,
                open: last,
                close,
                high: round(Math.max(last, close) + rnd() * width * 0.008),
                low: round(Math.min(last, close) - rnd() * width * 0.008),
                volume: 20 + Math.round(rnd() * 85),
            };
            all.forEach((a, p) => merge(a, { ...c, at: bucket(at, p) }));
            last = close;
        }
    }
    for (const [p, a] of all.entries()) {
        while (a.length < 215) {
            const close = a[0].open, d = width * Math.sqrt(minutes[p] / 15) * 0.06;
            const open = round(close + (rnd() - 0.5) * d * 2 + (m.start - close) * 0.09);
            a.unshift({
                at: previous(a[0].at, p),
                open,
                close,
                high: round(Math.max(open, close) + rnd() * d * 0.6),
                low: round(Math.min(open, close) - rnd() * d * 0.6),
                volume: minutes[p] * (20 + rnd() * 80),
            });
        }
    }
    return all;
}
const intervals = ["1m", "5m", "15m", "30m", "1h", "4h", "1d", "1d", "1d"];
export const synthetic = (m) => m.route === "sim" || m.route === "weekend";
const periodStart = (at, p, sim) => !sim && (p === 5 || p === 6)
    ? Math.floor(at / (minutes[p] * 60000)) * minutes[p] * 60000
    : bucket(at, p);
export function readHistory(data, symbol, p, now) {
    if (!Array.isArray(data?.bars) ||
        String(data.symbol).toUpperCase() !== symbol)
        return [];
    const items = [];
    for (const b of data.bars) {
        if (!b)
            continue;
        const at = Date.parse(b.openTime), open = Number(b.open), close = Number(b.close), low = Number(b.low), high = Number(b.high);
        if (![at, open, close, low, high].every(Number.isFinite) ||
            at > now + 5000 ||
            low <= 0 ||
            high > 1e7 ||
            low > Math.min(open, close) ||
            high < Math.max(open, close))
            continue;
        const volume = Number(b.tickVolume ?? b.volume);
        items.push({
            at: periodStart(at, p, false),
            open,
            close,
            high,
            low,
            volume: Number.isFinite(volume) && volume > 0 ? volume : 0,
        });
    }
    const out = [];
    for (const bar of items.sort((a, b) => a.at - b.at))
        merge(out, bar);
    return out;
}
export class Series {
    created;
    live = [];
    complete = new Map();
    origins = [];
    archive = new Map();
    retry = new Map();
    loading = new Map();
    stamps = [];
    constructor(created, cache = "") {
        this.created = created;
        try {
            const data = JSON.parse(cache);
            if (data.created === created && Array.isArray(data.live)) {
                this.live = data.live;
                this.stamps = data.stamps;
                this.origins = data.origins || [];
            }
        }
        catch { }
    }
    stop() {
        this.loading.forEach((c) => c.abort());
        this.loading.clear();
    }
    async history(m, period, onLoad) {
        if (synthetic(m) || !symbols.includes(m.name))
            return;
        const p = periods.indexOf(period), key = m.name + period;
        if (this.loading.has(key) || Date.now() < (this.retry.get(key) || 0))
            return;
        const c = new AbortController();
        this.loading.set(key, c);
        const end = setTimeout(() => c.abort(), 7000);
        try {
            const res = await fetch(host +
                "/api/" +
                m.name +
                "/ohlc?interval=" +
                intervals[p] +
                "&limit=" +
                (p > 6 ? 1000 : 215), { credentials: "omit", signal: c.signal });
            if (!res.ok)
                throw Error();
            const bars = readHistory(await res.json(), m.name, p, Date.now());
            if (!bars.length)
                throw Error();
            if (this.loading.get(key) !== c)
                return;
            this.archive.set(key, bars);
            this.retry.set(key, Date.now() + 300000);
            onLoad();
        }
        catch {
            if (this.loading.get(key) === c)
                this.retry.set(key, Date.now() + 60000);
        }
        finally {
            clearTimeout(end);
            if (this.loading.get(key) === c)
                this.loading.delete(key);
        }
    }
    push(m) {
        const mode = synthetic(m) ? "sim" : "market";
        if (this.origins[m.i] !== mode) {
            this.origins[m.i] = mode;
            this.live[m.i] = periods.map(() => []);
            this.stamps[m.i] = 0;
            this.complete.delete(m.i);
            for (const p of periods)
                this.retry.delete(m.name + p);
        }
        if (!m.at ||
            m.route === "wait" ||
            m.route === "closed" ||
            m.route === "stale")
            return;
        if ((this.stamps[m.i] || 0) >= m.at)
            return;
        this.stamps[m.i] = m.at;
        const live = (this.live[m.i] ??= periods.map(() => []));
        const total = this.complete.get(m.i);
        periods.forEach((_, p) => {
            const price = m.bid;
            const bar = {
                at: periodStart(m.at, p, synthetic(m)),
                open: price,
                close: price,
                high: price,
                low: price,
                volume: 1,
            };
            merge(live[p], bar);
            if (total)
                merge(total[p], bar);
        });
    }
    get(m, period) {
        if (!synthetic(m)) {
            const p = periods.indexOf(period);
            const received = this.live[m.i]?.[p] || [];
            const stored = this.archive.get(m.name + period) || [];
            if (!stored.length)
                return received;
            const merged = new Map(stored.map((bar) => [bar.at, bar]));
            for (const b of received) {
                const a = merged.get(b.at);
                merged.set(b.at, !a
                    ? b
                    : {
                        ...b,
                        open: a.open,
                        high: Math.max(a.high, b.high),
                        low: Math.min(a.low, b.low),
                        volume: Math.max(a.volume, b.volume),
                    });
            }
            return [...merged.values()].sort((a, b) => a.at - b.at).slice(-215);
        }
        let all = this.complete.get(m.i);
        if (!all) {
            all = warmup({ ...m, start: m.baseBid || m.start }, this.live[m.i]?.[0]?.[0]?.at || m.at || this.created);
            this.live[m.i]?.forEach((a, p) => a.forEach((bar) => merge(all[p], bar)));
            this.complete.set(m.i, all);
        }
        return all[periods.indexOf(period)];
    }
    serialize() {
        return JSON.stringify({
            created: this.created,
            live: this.live,
            stamps: this.stamps,
            origins: this.origins,
        });
    }
}
