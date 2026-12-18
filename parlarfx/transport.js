import { endpoint } from "./runtime.js";
import { Biquote, latest, enabledSymbols } from "./biquote.js";
const prefix = endpoint ? "tl3:" : "parlarfx:market1:";
export function saved(key) {
    try {
        return sessionStorage.getItem(prefix + key) || "";
    }
    catch {
        return "";
    }
}
let warned = false;
export function save(key, value) {
    try {
        sessionStorage.setItem(prefix + key, value);
    }
    catch {
        if (!warned) {
            warned = true;
            window.dispatchEvent(new Event("storage-unavailable"));
        }
    }
}
export const remote = Boolean(endpoint);
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
export class Transport {
    receive;
    offline;
    bridge;
    feed = new Biquote((ticks) => {
        if (this.bridge)
            this.localFrame(this.bridge.Push(JSON.stringify(ticks)));
    });
    socket;
    interrupted = false;
    waitUntil = 0;
    session = saved("key") || randomId();
    delay = 500;
    constructor(receive, offline) {
        this.receive = receive;
        this.offline = offline;
    }
    async start(report) {
        if (remote) {
            report?.("server");
            save("key", this.session);
            this.connect();
            return;
        }
        const old = saved("state");
        let request = true, names = enabledSymbols();
        try {
            const prev = old && JSON.parse(old);
            if (prev?.quotes?.length === 22) {
                request = prev.feedOn !== false;
                names = enabledSymbols(prev.lpOn);
            }
        }
        catch { }
        const initial = request
            ? latest(new AbortController().signal, 2800, names)
            : Promise.resolve([]);
        const modulePath = "./runtime/dotnet.js";
        const { dotnet } = await import(modulePath);
        report?.("runtime");
        const runtime = await dotnet.create();
        const { Bridge } = (await runtime.getAssemblyExports("Trading.Browser.dll"));
        this.bridge = Bridge;
        report?.("quotes");
        const ticks = await initial;
        report?.("session");
        this.localFrame(Bridge.StartMarket(old, JSON.stringify(ticks)), ticks);
        let pulse = Date.now();
        window.setInterval(() => {
            this.feed.flush();
            if (Date.now() - pulse >= 500) {
                this.localFrame(Bridge.Send(""));
                pulse = Date.now();
            }
        }, 150);
        window.addEventListener("pagehide", () => this.feed.setEnabled(false));
        window.addEventListener("pageshow", (e) => {
            if (e.persisted)
                this.localFrame(Bridge.Send(""));
        });
    }
    localFrame(payload, initial = []) {
        const frame = JSON.parse(payload);
        this.feed.setEnabled(frame.state.feedOn && !frame.state.weekend, initial, frame.state.lpOn);
        save("state", JSON.stringify(frame.state));
        this.receive(frame);
    }
    submit(command) {
        const text = JSON.stringify({ ...command, key: randomId() });
        if (this.bridge) {
            this.feed.flush();
            this.localFrame(this.bridge.Send(text));
            return true;
        }
        if (this.socket?.readyState !== WebSocket.OPEN || this.interrupted)
            return false;
        this.socket.send(text);
        return true;
    }
    connect() {
        const url = new URL(endpoint, location.href);
        if (url.protocol === "https:")
            url.protocol = "wss:";
        if (url.protocol === "http:")
            url.protocol = "ws:";
        const socket = (this.socket = new WebSocket(url));
        let last = Date.now();
        const watchdog = window.setInterval(() => {
            if (Date.now() - last > 6000)
                socket.close();
        }, 1000);
        socket.onopen = () => socket.send(this.session);
        socket.onmessage = (event) => {
            const f = JSON.parse(event.data);
            last = Date.now();
            this.delay = 500;
            this.interrupted = false;
            this.waitUntil = last + Math.max(0, f.state.until[0] - f.state.now);
            this.receive(f);
        };
        socket.onclose = () => {
            clearInterval(watchdog);
            this.interrupted = true;
            this.offline();
            const wait = Math.max(this.delay, this.waitUntil - Date.now() + 50);
            setTimeout(() => this.connect(), wait);
            this.delay = Math.min(this.delay * 2, 5000);
        };
    }
}
