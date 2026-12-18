export const host = "https://biquote.io";
const groups = [
    ["EURUSD", "GBPUSD", "USDJPY", "USDCHF", "USDCAD", "EURGBP"],
    ["XAUUSD", "XAGUSD"],
    ["USOIL", "UKOIL"],
    ["AAPL", "NVDA", "TSLA", "MSFT", "AMD"],
    ["BTCUSD", "ETHUSD", "SOLUSD"],
];
export const symbols = groups.flat();
export const enabledSymbols = (flags = []) => groups.flatMap((g, i) => (flags[i] === false ? [] : g));
export function parseTick(raw, key, stream, now = Date.now()) {
    if (!raw || typeof raw !== "object")
        return;
    const symbol = String(raw.symbol || key).toUpperCase(), bid = Number(raw.bid), ask = Number(raw.ask);
    const at = Date.parse(raw.timestamp || raw.lastQuoteAt);
    if (!symbols.includes(symbol) ||
        !Number.isFinite(bid) ||
        !Number.isFinite(ask) ||
        bid <= 0 ||
        ask < bid ||
        ask > 1e7 ||
        !Number.isFinite(at) ||
        at > now + 5000)
        return;
    return {
        symbol,
        bid,
        ask,
        at,
        stream,
        closed: String(raw.marketState).toLowerCase() === "closed",
        stale: raw.stale === true ||
            Number(raw.quoteAgeSeconds) > 15 ||
            now - at > 15000,
    };
}
let backoff = 0;
export async function latest(signal, timeout = 6000, names = symbols) {
    if (signal.aborted || !names.length || Date.now() < backoff)
        return [];
    const url = new URL(host + "/api/latest");
    for (const name of names)
        url.searchParams.append("symbols", name);
    const request = new AbortController(), cancel = () => request.abort();
    signal.addEventListener("abort", cancel, { once: true });
    const timer = setTimeout(cancel, timeout);
    try {
        const res = await fetch(url, {
            credentials: "omit",
            cache: "no-store",
            signal: request.signal,
        });
        if (res.status === 429 || res.status === 503)
            backoff =
                Date.now() +
                    Math.max(60, Number(res.headers.get("Retry-After")) || 0) * 1000;
        if (!res.ok)
            return [];
        const body = await res.json(), ticks = [];
        for (const [key, item] of Object.entries(body?.data || body?.ticks || body || {})) {
            const t = parseTick(item, key, false);
            if (t && names.includes(t.symbol))
                ticks.push(t);
        }
        return ticks;
    }
    catch {
        return [];
    }
    finally {
        clearTimeout(timer);
        signal.removeEventListener("abort", cancel);
    }
}
export class Biquote {
    deliver;
    session;
    hub;
    subscribed = false;
    timer = 0;
    retry = 0;
    failures = 0;
    pending = [];
    streamAt = 0;
    restAt = 0;
    pollAt = 0;
    misses = 0;
    inFlight = false;
    desired = [];
    last = new Map();
    constructor(deliver) {
        this.deliver = deliver;
    }
    get channel() {
        if (!this.session)
            return "off";
        if (Date.now() - this.streamAt < 10000)
            return "ws";
        if (Date.now() - this.restAt < 12000)
            return "rest";
        return "wait";
    }
    note(t) {
        // A closed instrument must not trigger continuous REST fallback for its peers.
        this.last.set(t.symbol, t.closed
            ? Date.now() + 50000
            : Math.max(t.at, this.last.get(t.symbol) || 0));
    }
    setEnabled(on, initial = [], flags = []) {
        const names = on ? enabledSymbols(flags) : [];
        const old = this.desired;
        if (old.join() === names.join())
            return;
        this.desired = names;
        if (!names.length) {
            this.session?.abort();
            this.session = undefined;
            this.pending = [];
            this.last.clear();
            this.streamAt =
                this.restAt =
                    this.pollAt =
                        this.misses =
                            this.failures =
                                0;
            this.inFlight = this.subscribed = false;
            clearTimeout(this.retry);
            clearInterval(this.timer);
            const prev = this.hub;
            this.hub = undefined;
            prev?.stop().catch(() => { });
            return;
        }
        if (this.session) {
            const off = old.filter((k) => !names.includes(k)), added = names.filter((k) => !old.includes(k));
            this.pending = this.pending.filter((t) => names.includes(t.symbol));
            off.forEach((k) => this.last.delete(k));
            const hub = this.hub;
            if (hub && this.subscribed) {
                if (off.length)
                    void hub.invoke("Unsubscribe", off).catch(() => { });
                if (added.length)
                    void hub.invoke("Subscribe", added).catch(() => { });
            }
            if (added.length)
                this.pollAt = 0;
            return;
        }
        const s = (this.session = new AbortController());
        if (initial.length) {
            this.restAt = this.pollAt = Date.now();
            initial.forEach((t) => this.note(t));
        }
        else
            void this.poll(s);
        void this.connect(s);
        this.timer = window.setInterval(() => {
            if (this.session !== s)
                return;
            const now = Date.now(), gap = this.desired.some((k) => now - (this.last.get(k) || 0) > 10000);
            const interval = this.channel !== "ws" || gap
                ? Math.min(30000, 4000 * 2 ** this.misses)
                : 60000;
            if (now - this.pollAt >= interval)
                void this.poll(s);
        }, 2000);
    }
    flush() {
        if (this.pending.length)
            this.deliver(this.pending.splice(0));
    }
    async poll(s) {
        if (this.inFlight)
            return;
        this.inFlight = true;
        this.pollAt = Date.now();
        const names = this.desired;
        const ticks = await latest(s.signal, 6000, names);
        if (this.session !== s)
            return;
        this.inFlight = false;
        if (ticks.length) {
            this.restAt = Date.now();
            this.misses = 0;
            for (const t of ticks)
                if (this.desired.includes(t.symbol)) {
                    this.note(t);
                    this.pending.push(t);
                }
        }
        else {
            this.restAt = 0;
            this.misses = Math.min(4, this.misses + 1);
        }
    }
    async connect(s) {
        if (this.session !== s || typeof signalR === "undefined")
            return;
        const hub = (this.hub = new signalR.HubConnectionBuilder()
            .withUrl(host + "/hubs/tick", {
            withCredentials: false,
            transport: signalR.HttpTransportType.WebSockets,
            skipNegotiation: true,
        })
            .configureLogging(signalR.LogLevel.None)
            .build());
        const retry = () => {
            if (s !== this.session || this.hub !== hub)
                return;
            this.hub = undefined;
            this.streamAt = 0;
            this.subscribed = false;
            void this.poll(s);
            this.retry = window.setTimeout(() => this.connect(s), Math.min(45000, 2000 * 2 ** Math.min(5, this.failures++)));
        };
        hub.onclose(retry);
        hub.on("ReceiveTick", (raw) => {
            if (s !== this.session || this.hub !== hub)
                return;
            const t = parseTick(raw, "", true);
            if (!t || !this.desired.includes(t.symbol))
                return;
            this.failures = 0;
            this.streamAt = Date.now();
            this.note(t);
            this.pending.push(t);
            if (this.pending.length >= 128)
                this.flush();
        });
        try {
            await hub.start();
            if (s !== this.session || this.hub !== hub) {
                await hub.stop();
                return;
            }
            this.subscribed = true;
            await hub.invoke("Subscribe", this.desired);
        }
        catch {
            retry();
            await hub.stop().catch(() => { });
        }
    }
}
