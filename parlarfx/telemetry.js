export const providers = [
    "FX-LP",
    "METAL-LP",
    "CFD-LP",
    "Hisse-LP",
    "Kripto-LP",
];
const external = (m) => m.route === "ws" || m.route === "rest";
const local = (m) => m.route === "sim" || m.route === "weekend";
const timestamp = (m) => (local(m) ? m.at : m.sourceAt || m.at);
// One rolling counter per instrument. The external input and product LPs
// inspect the same accepted quotes, even if multiple views are open.
class TickWindow {
    arrivals = [];
    counter;
    source = "";
    total = 0;
    read(m, now, live, commit) {
        const source = !live ? "" : local(m) ? "local" : "external";
        if (commit) {
            const change = m.tickCount - (this.counter ?? m.tickCount);
            if (source !== this.source || change < 0) {
                this.arrivals = [];
                this.total = 0;
            }
            if (source && change > 0) {
                this.arrivals.push({ time: now, count: change });
                this.total += change;
            }
            this.counter = m.tickCount;
            this.source = source;
        }
        while (this.arrivals.length && this.arrivals[0].time <= now - 1000)
            this.total -= this.arrivals.shift().count;
        return source && source === this.source ? this.total : 0;
    }
}
export class Channel {
    history = [];
    since = 0;
    route = "";
    sample(now, rate, route, delay, age) {
        if (this.route !== route) {
            this.since = route ? now : 0;
            this.route = route;
        }
        const time = Math.floor(now / 1000) * 1000;
        const sample = { time, rate, delay, age };
        if (this.history.at(-1)?.time === time)
            this.history[this.history.length - 1] = sample;
        else
            this.history.push(sample);
        while (this.history.length && this.history[0].time < time - 900000)
            this.history.shift();
    }
    duration(now) {
        return this.since ? Math.max(0, now - this.since) : null;
    }
}
export class Telemetry {
    windows = new Map();
    channels = Array.from({ length: providers.length + 1 }, () => new Channel());
    // The last row covers the shared external input. It is never added to the five outputs.
    read(s, markets, active, now, offline, commit = false) {
        const rates = new Map();
        for (const m of markets) {
            let window = this.windows.get(m.i);
            if (!window)
                this.windows.set(m.i, (window = new TickWindow()));
            const live = !offline && s.lpOn[m.lp] && active(m);
            rates.set(m.i, window.read(m, now, live, commit));
        }
        return this.channels.map((ch, i) => {
            const feed = i === providers.length;
            const group = markets.filter((m) => (feed ? m.external : m.lp === i));
            const on = feed ? s.hybrid && s.feedOn && !s.weekend : s.lpOn[i];
            const live = group.filter((m) => on && !offline && s.lpOn[m.lp] && active(m) && (!feed || external(m)));
            const source = live
                .filter(external)
                .sort((a, b) => b.receivedAt - a.receivedAt)[0];
            const recent = Math.max(0, ...group.map((m) => (feed ? m.sourceAt : timestamp(m))));
            const age = recent ? Math.max(0, now - recent) : null;
            const delay = source && source.receivedAt && source.receivedAt >= source.sourceAt
                ? source.receivedAt - source.sourceAt
                : null;
            const route = live.length
                ? source
                    ? live.some((m) => m.route === "ws")
                        ? "WebSocket"
                        : "REST"
                    : "Yerel"
                : "";
            const status = !on
                ? feed && s.weekend && s.feedOn
                    ? "Hafta sonu"
                    : "Kapalı"
                : offline
                    ? "Geçiş"
                    : !live.length
                        ? group.every((m) => m.route === "closed")
                            ? "Seans dışı"
                            : "Bekliyor"
                        : live.length < group.length
                            ? "Kısmi"
                            : "Bağlı";
            const symbols = group.map((m) => {
                const last = feed ? m.sourceAt : timestamp(m);
                const activeNow = live.includes(m);
                const age = last ? Math.max(0, now - last) : null;
                const rate = activeNow ? (rates.get(m.i) ?? 0) : 0;
                const status = !on || !s.lpOn[m.lp]
                    ? "Kapalı"
                    : offline
                        ? "Geçiş"
                        : m.route === "closed"
                            ? "Seans dışı"
                            : activeNow
                                ? rate
                                    ? "Akışta"
                                    : "Güncel"
                                : m.route === "wait" ||
                                    age === null ||
                                    s.ready?.[m.lp] === false
                                    ? "Bekliyor"
                                    : "Gecikti";
                return { name: m.name, age, rate, status, last };
            });
            const rate = symbols.reduce((sum, m) => sum + m.rate, 0);
            if (commit)
                ch.sample(now, rate, route, delay, age);
            return {
                i,
                name: providers[i] ?? "WebSocket-LP",
                group,
                live,
                route,
                status,
                on,
                age,
                recent,
                delay,
                symbols,
                rate,
                duration: route ? ch.duration(now) : null,
                history: ch.history,
            };
        });
    }
}
// Sum both legs separately in integer cents. The engine supplies USD value per lot.
export function exposure(positions, markets, active) {
    const rows = markets
        .flatMap((m) => {
        const list = positions.filter((p) => p.i === m.i);
        if (!list.length)
            return [];
        const lots = (buy) => list.reduce((n, p) => n + (p.buy === buy ? Math.round(p.lot * 100) : 0), 0) / 100;
        const buy = lots(true), sell = lots(false);
        const long = Math.round(m.unitExposure * buy * 100 + 1e-7), short = Math.round(m.unitExposure * sell * 100 + 1e-7);
        const pnl = list.reduce((n, p) => n + Math.round(p.profit * 100), 0);
        const stale = !active(m) ||
            (m.name === "EURGBP" &&
                !["EURUSD", "GBPUSD"].every((name) => markets.some((q) => q.name === name && active(q))));
        return [
            {
                m,
                buy,
                sell,
                net: Math.round((buy - sell) * 100) / 100,
                long,
                short,
                gross: long + short,
                usd: long - short,
                pnl,
                stale,
            },
        ];
    })
        .sort((a, b) => b.gross - a.gross || a.m.i - b.m.i);
    const long = rows.reduce((n, r) => n + r.long, 0), short = rows.reduce((n, r) => n + r.short, 0);
    return {
        rows,
        long,
        short,
        gross: long + short,
        net: long - short,
        stale: rows.some((r) => r.stale),
    };
}
