import { splash } from "./boot.js";
import { Traffic } from "./traffic.js";
import { Telemetry, providers } from "./telemetry.js";
import { journalSource, glyph, tile, navigation, monitoring, symbolTable, topology, progressBars, risk, sections, } from "./operations.js";
import { marginChange } from "./types.js";
import { Transport, remote, save, saved } from "./transport.js";
import { Series, periods, synthetic } from "./bars.js";
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const dialog = $("#modal");
// Retain keyboard focus and scroll offsets when quotes change.
function sync(el, html) {
    const next = document.createElement("template");
    next.innerHTML = html;
    function diff(old, fresh) {
        if (old.isEqualNode(fresh))
            return;
        if (old.nodeType === 3) {
            old.nodeValue = fresh.nodeValue;
            return;
        }
        if (old instanceof Element && fresh instanceof Element) {
            for (const a of [...old.attributes])
                if (!fresh.hasAttribute(a.name))
                    old.removeAttribute(a.name);
            for (const a of [...fresh.attributes])
                if (old.getAttribute(a.name) !== a.value)
                    old.setAttribute(a.name, a.value);
        }
        while (old.childNodes.length > fresh.childNodes.length)
            old.removeChild(old.lastChild);
        Array.from(fresh.childNodes).forEach((node, index) => {
            const target = old.childNodes[index];
            if (!target)
                old.appendChild(node.cloneNode(true));
            else if (target.nodeName !== node.nodeName)
                old.replaceChild(node.cloneNode(true), target);
            else
                diff(target, node);
        });
    }
    diff(el, next.content);
}
const paths = {
    chart: "M5 3v4m0 9v5M2.5 7h5v9h-5zM13 2v2m0 9v5M10.5 4h5v9h-5zM20 7v4m0 8v3m-2-11h4v8h-4z",
    ops: "M9 3h6v5H9zM2 16h6v5H2zM16 16h6v5h-6zM12 8v4M5 16v-4h14v4",
    sun: "M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10M12 1v2M12 21v2M1 12h2M21 12h2M4.2 4.2l1.5 1.5M18.3 18.3l1.5 1.5M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5",
    moon: "M20.8 14.2A9.2 9.2 0 0 1 9.8 3.1a9.2 9.2 0 1 0 11 11.1Z",
    signal: "M3 19v-3m5 3v-7m5 7V8m5 11V4",
    user: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-1a8 6 0 0 1 16 0v1",
    down: "m6 9 6 6 6-6",
    up: "m6 15 6-6 6 6",
    search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
    star: "m12 2 3 6.5 7 1-5 5 1.3 7-6.3-3.4-6.3 3.4 1.3-7-5-5 7-1Z",
    x: "M6 6l12 12M18 6 6 18",
    add: "M5 12h14M12 5v14",
    minus: "M5 12h14",
    reset: "M4 11a8 8 0 1 1 2 7M4 4v7h7",
    line: "M2 18l6-7 5 3 9-10",
    bar: "M5 5v15M2 15h3m0-5h3M13 3v14m-3-6h3m0-5h3m4 2v14m-3-7h3m0-4h3",
    area: "M2 20V14l6-5 5 3 9-8v16Z",
    expand: "M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5",
    shrink: "M3 8h5V3m8 0v5h5M8 21v-5H3m13 5v-5h5",
    cross: "M12 2v7m0 6v7M2 12h7m6 0h7M12 12h.01",
    cursor: "M5 3l15 11-7 1-4 6z",
    trend: "M6 18 18 6M6 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0M22 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
    horizontal: "M2 12h8m4 0h8m-8 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
    fib: "M3 4h18M3 9h13M3 14h16M3 20h18",
    text: "M5 6V4h14v2M12 4v16M9 20h6",
    ruler: "m2 16 14-14 6 6-14 14zM6 12l4 4m0-8 2 2m2-6 4 4",
    trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7",
    eye: "M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    hide: "M3 3l18 18M9 5q7-1 13 7l-3 4M5 8l-3 4q7 10 15 6m-8-8 5 5",
    gear: "M3 6h7m4 0h7M3 12h2m4 0h12M3 18h10m4 0h4M14 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0M9 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0m8 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
    list: "M4 6h1m4 0h12M4 12h1m4 0h12M4 18h1m4 0h12",
    ind: "M3 16h3c6 0 4-13 10-13h2M5 10h10m0 4 6 7m-6 0 6-7",
    history: "M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l4 2",
    info: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 16v-5m0-3h.01",
    exit: "M10 4H4v16h6m0-8h11m-4-4 4 4-4 4",
    server: "M3 4h18v6H3zM3 14h18v6H3zM6 7h.1M6 17h.1",
    activity: "M2 12h5l3-8 4 16 3-8h5",
    swap: "M3 8h17l-4-4M21 16H4l4 4",
    play: "M6 3v18l15-9z",
    metal: "M3 18l3-8h8l3 8zM6 10l4-4h8l3 8-4 4m-3-8 4-4",
    oil: "M12 2C9 8 5 10 5 15a7 7 0 0 0 14 0c0-5-4-7-7-13Z",
    ok: "M4 12l5 5L20 6",
    dots: "M5 12h.1M12 12h.1M19 12h.1",
    time: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
};
function icon(k, fill = false) {
    return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="${fill ? "currentColor" : "none"}" stroke="currentColor" stroke-width="${k == "signal" ? 2.8 : 1.7}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`;
}
$$("[data-i]").forEach((e) => (e.innerHTML = icon(e.dataset.i)));
const version = document.querySelector('meta[name="application-version"]').content;
let light = document.documentElement.dataset.theme === "light";
function updateTheme() {
    const btn = $("#theme");
    document.documentElement.dataset.theme = light ? "light" : "dark";
    document.querySelector('meta[name="theme-color"]').content =
        light ? "#ffffff" : "#10151e";
    btn.title = light ? "Koyu temaya geç" : "Açık temaya geç";
    btn.setAttribute("aria-label", btn.title);
    btn.innerHTML = icon(light ? "moon" : "sun");
}
updateTheme();
$(".preview").title = "ParlarFX v" + version;
const button = (a, t, cl = "", d = "") => `<button data-action="${a}" data-id="${d}" class="${cl}">${t}</button>`;
const ib = (a, k, title, cl = "", id = "") => `<button data-action="${a}" data-id="${id}" class="icon ${cl}" title="${title}" aria-label="${title}">${icon(k)}</button>`;
const money = (n, d = 2) => Number(n).toLocaleString("tr-TR", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
}), num = (n, d = 2) => Number(n).toFixed(d), signed = (n, d = 2) => (n > 0 ? "+" : "") + money(n, d), tone = (n) => (n >= 0 ? "up" : "dn"), esc = (s) => String(s).replace(/[&<>"']/g, (v) => "&#" + v.charCodeAt(0) + ";");
const lps = providers, groups = ["FX", "Spot", "CFD", "Hisse", "Kripto"];
let section = 0, selectedLP = 1, intervalMinutes = 15, expanded = false, metrics = new Telemetry();
const traffic = new Traffic();
let paused = false;
try {
    paused = localStorage.getItem("parlarfx.motion") === "paused";
}
catch { }
document.addEventListener("visibilitychange", () => {
    if (document.hidden)
        traffic.stop();
    else if (booted && page === "ops" && section === 2)
        renderOps();
});
const compact = matchMedia("(max-width: 960px)");
compact.addEventListener("change", () => {
    if (booted && page === "ops")
        renderOps();
});
let markets = [], m, state, series, connected = false, booted = false, pending = null;
let period = "M15", mode = "chart", draw = "cross", chartLines = [], start = null, cross = null, showLines = true, showVol = true, ma = false, zoom = 1, lot = "0.01", tab = 0, opTab = 0, page = "terminal", filter = -1, starMode = false, stars = [0, 2, 6, 7], query = "", searching = false, positions = [], deals = [], rejects = [], balance = 100000, lpOn = lps.map(() => true), backup = [false, false], switching = [false, false], rates = lps.map(() => 0), timer;
const now = () => state.now + Math.max(0, Date.now() - received);
let received = 0;
const age = (a) => Math.max(0, now() - (synthetic(a) ? a.at : a.sourceAt || a.at));
const seconds = (ms) => Math.floor(ms / 1000) + " sn";
const unavailable = () => !connected || switching[0];
const active = (a) => !unavailable() &&
    lpOn[a.lp] &&
    state.ready[a.lp] &&
    a.at > 0 &&
    (synthetic(a)
        ? age(a) <= 3000
        : (a.route === "ws" || a.route === "rest") && age(a) <= 15000);
function sourceName(a) {
    if (!lpOn[a.lp])
        return "LP kapalı";
    if (a.route === "weekend")
        return "Hafta sonu";
    if (a.route === "sim")
        return a.external ? "Fiyat motoru" : "Simülasyon";
    if (a.route === "closed")
        return "Piyasa kapalı";
    if (a.route === "wait")
        return "Bekliyor";
    if (!active(a))
        return "Fiyat bekleniyor";
    return a.route === "ws" ? "WebSocket-LP" : "REST";
}
const lpTotal = () => lps.length + Number(state.hybrid);
const lpCount = () => lpOn.filter(Boolean).length + Number(state.hybrid && state.feedOn);
const wsMarkets = () => markets.filter((a) => a.external);
function webState() {
    if (!state.feedOn)
        return "Kapalı";
    if (!lpOn.some(Boolean))
        return "Beklemede";
    if (state.weekend)
        return "Hafta sonu";
    if (unavailable())
        return "Geçiş";
    return transport.feed.channel === "ws"
        ? "Bağlı"
        : transport.feed.channel === "rest"
            ? "REST"
            : "Bekliyor";
}
function webRow() {
    if (!state.hybrid)
        return "";
    const items = wsMarkets(), enabled = items.filter(active).length;
    const last = state.feedOn && !state.weekend
        ? Math.max(0, ...items.map((a) => a.sourceAt))
        : 0;
    const status = webState();
    return `<tr class="feed-row"><td>${button("feedInfo", tile(5) + "WebSocket-LP", "name")}</td><td>${chip(status, !state.feedOn ? false : status === "Bağlı" ? true : "wait")}</td><td>${last ? clock(last) : "—"}</td><td>${state.feedOn && !state.weekend && enabled ? spark(items.find(active).lp) : "—"}</td><td>${state.feedOn && !state.weekend ? enabled : 0} / ${items.length}</td><td>${ib("feedInfo", "gear", "WebSocket-LP ayrıntıları")}</td><td><button role="switch" aria-checked="${state.feedOn}" class="switch ${state.feedOn ? "on" : ""}" aria-label="WebSocket-LP aktif" data-action="toggleFeed" title="${state.feedOn ? "Kapat ve fiyat motoruna geç" : "WebSocket-LP bağlantısını aç"}"></button></td></tr>`;
}
function lpLast(i) {
    const at = Math.max(...markets.filter((a) => a.lp === i).map((a) => a.at));
    return at ? clock(at) : "—";
}
function lpStatus(i) {
    if (!lpOn[i])
        return chip("Kapalı", false);
    if (unavailable())
        return chip("Geçiş", "wait");
    const group = markets.filter((a) => a.lp === i);
    if (group.every((a) => a.route === "closed"))
        return chip("Seans dışı", "wait");
    const n = group.filter(active).length;
    return n === group.length
        ? chip("Bağlı")
        : chip(n ? "Kısmi" : "Bekliyor", "wait");
}
function watchLabel(a) {
    const sim = !a.external;
    const info = !lpOn[a.lp]
        ? ""
        : sim
            ? "Sim"
            : a.route === "closed"
                ? "Kapalı"
                : !active(a) && !unavailable()
                    ? "Bekliyor"
                    : a.lp >= 3
                        ? a.desc.split(" · ")[0].split(" / ")[0]
                        : "";
    return `<span class="label">${asset(a)}<span class="quote-name">${a.name}${info ? `<small>${info}</small>` : ""}</span></span>`;
}
const spread = (a) => Math.round((a.ask - a.bid) / a.point);
const pnl = (p) => p.profit;
const totals = () => state.account;
const clock = (ms = Date.now()) => new Date(ms).toLocaleTimeString("tr-TR", { timeZone: "Europe/Istanbul" });
function reason(a) {
    if (unavailable())
        return "Yeniden bağlanıyor…";
    if (!lpOn[a.lp])
        return (lps[a.lp] +
            " kapalı" +
            (a.at ? " · Son fiyat " + seconds(age(a)) + " önce" : ""));
    if (a.route === "closed")
        return "Piyasa kapalı · Son fiyat";
    if (a.route === "wait")
        return "WebSocket-LP · Güncel fiyat bekleniyor…";
    if (a.route === "stale" || (!synthetic(a) && age(a) > 15000))
        return "Fiyat gecikti · İşlem duraklatıldı";
    if (!state.ready[a.lp])
        return "İlk fiyat bekleniyor…";
    if (!active(a))
        return "Güncel fiyat yok";
    return "";
}
const badges = {
    AAPL: "A",
    NVDA: "N",
    TSLA: "T",
    MSFT: "M",
    AMD: "A",
    BTCUSD: "₿",
    ETHUSD: "♦",
    SOLUSD: "≋",
};
function asset(a) {
    if (a.lp >= 3)
        return `<span class="asset ticker ${a.name}" aria-hidden="true">${badges[a.name]}</span>`;
    if (!a.lp)
        return `<span class="flags"><span class="flag ${a.name.slice(0, 3)}"></span><span class="flag ${a.name.slice(3)}"></span></span>`;
    return `<span class="asset ${a.i > 9 ? "oil" : a.i % 2 ? "silver" : "gold"}">${icon(a.i > 9 ? "oil" : "metal", a.i > 9)}</span>`;
}
const label = (a) => `<span class="label">${asset(a)}${a.name}</span>`, price = (a, n) => num(n, a.d), bid = (a) => a.bid, ask = (a) => a.ask;
const quotePrice = (a, n) => lpOn[a.lp] && a.at && a.route !== "wait" ? price(a, n) : "—";
function toast(s) {
    clearTimeout(timer);
    $("#hint").textContent = s;
    $("#hint").hidden = false;
    timer = setTimeout(() => ($("#hint").hidden = true), 3200);
}
function showMenu(e, html) {
    const menu = $("#menu");
    menu.innerHTML = html;
    menu.hidden = false;
    const r = e.getBoundingClientRect();
    menu.style.top =
        Math.max(5, Math.min(r.bottom + 6, innerHeight - menu.offsetHeight - 8)) +
            "px";
    menu.style.left =
        Math.max(5, Math.min(innerWidth - menu.offsetWidth - 6, r.left)) + "px";
}
function modal(t, body, canClose = true) {
    let el = dialog;
    el.innerHTML = `<div class="cardTitle"><h2>${t}</h2>${canClose ? ib("cancel", "x", "Pencereyi kapat") : ""}</div><div class="inside">${body}</div>`;
    el.oncancel = (e) => {
        if (!canClose)
            e.preventDefault();
    };
    if (!el.open)
        el.showModal();
}
function closeDialog() {
    dialog.close();
    dialog.innerHTML = "";
}
function field(key, title, v = "", placeholder = "") {
    return `<label class="field">${title}<input autocomplete="off" id="${key}" inputmode="decimal" value="${esc(v)}" placeholder="${placeholder}"></label>`;
}
function lines(items) {
    return `<div>${items.map(([a, b]) => `<div class="line"><span>${a}</span><b>${b}</b></div>`).join("")}</div>`;
}
function renderWatch() {
    $("#filter").innerHTML = searching
        ? '<input id="query" aria-label="Sembol ara" placeholder="Sembol ara" value="' +
            esc(query) +
            '">'
        : ["Tümü", ...groups]
            .map((s, i) => button("filter", s, i - 1 == filter ? "active" : "", i - 1))
            .join("");
    $("#stars").innerHTML = icon("star", starMode);
    $("#stars").classList.toggle("yellow", starMode);
    renderQuotes();
}
function renderQuotes() {
    sync($("#quotes"), [...markets]
        .sort((a, b) => Number(b.external) - Number(a.external))
        .filter((a) => (filter < 0 || a.lp == filter) &&
        (!starMode || stars.includes(a.i)) &&
        (!query ||
            (a.name + " " + a.desc)
                .toLowerCase()
                .includes(query.toLowerCase())))
        .map((a) => {
        const on = active(a), color = on ? tone(a.sign) : "muted";
        return `<button class="symbols ${a.i == m.i ? "selected" : ""}" data-action="choose" data-id="${a.i}" title="${a.desc} · ${lps[a.lp]} · ${sourceName(a)}">${watchLabel(a)}<span class="${color}">${quotePrice(a, bid(a))}</span><span class="${color}">${quotePrice(a, ask(a))}</span><span>${on ? spread(a) : !lpOn[a.lp] ? "Kapalı" : "—"}</span></button>`;
    })
        .join("") || '<div class="empty">Eşleşen sembol yok</div>');
}
const modes = { chart: "Mum", bar: "OHLC bar", line: "Çizgi", area: "Alan" };
function chartTools() {
    $("#charttools").innerHTML =
        button("symbol", asset(m) + m.name + icon("down"), "selector") +
            '<span class="vline"></span><div class="tools periods">' +
            periods
                .slice(0, 7)
                .map((p) => button("period", p, period === p ? "active" : "", p))
                .join("") +
            button("periods", (periods.indexOf(period) >
                (innerWidth <= 420
                    ? 0
                    : innerWidth <= 710
                        ? 1
                        : innerWidth <= 920
                            ? 4
                            : innerWidth <= 1050
                                ? 2
                                : innerWidth <= 1170
                                    ? 4
                                    : 6)
                ? period
                : "") + icon("down"), "", "") +
            '</div><span class="vline"></span>' +
            button("mode", icon(mode) + '<i data-i="down">' + icon("down") + "</i>", "chartic") +
            ib("ind", "ind", "Göstergeler", "hide-sm " + (ma ? "yellow" : "")) +
            '<span class="spacer"></span>' +
            ib("watch", "list", "Piyasa İzleme", "mobileonly") +
            button("order", icon("add") + "Yeni emir", "primary") +
            ib("focus", document.body.classList.contains("focus") ? "shrink" : "expand", "Grafiği büyüt / küçült", "hide-sm");
    $("#charttools [data-action=mode]").setAttribute("aria-label", "Grafik türü");
    $("#charttools [data-action=periods]").setAttribute("aria-label", "Tüm periyotlar");
    $("#drawtools").innerHTML = [
        ["cross", "Artı imleç"],
        ["cursor", "İmleç"],
        [],
        ["trend", "Trend çizgisi"],
        ["horizontal", "Yatay çizgi"],
        ["fib", "Fibonacci düzeltmesi"],
        ["text", "Metin ekle"],
        ["ruler", "Fiyat farkını ölç"],
        [],
        ["eye", "İşaretleri göster / gizle"],
        ["trash", "Çizimleri temizle"],
    ]
        .map(([k, v]) => k
        ? ib("draw", k == "eye" && !showLines ? "hide" : k, v, draw == k ? "active" : "", k)
        : '<span class="rule"></span>')
        .join("");
    $("#zoom").innerHTML =
        ib("zoom", "minus", "Uzaklaştır", "", "-1") +
            ib("zoom", "add", "Yakınlaştır", "", "1") +
            ib("zoom", "reset", "Görünümü sıfırla", "", "0");
    $("#quick").innerHTML =
        `<button class="qbtn sell" data-action="sell" ${active(m) ? "" : "disabled"}><small>SELL</small><strong>${price(m, bid(m))}</strong></button><div class="lot">${ib("lot", "minus", "Lot azalt", "", "-1")}<input id="lot" aria-label="İşlem hacmi" inputmode="decimal" value="${esc(lot)}">${ib("lot", "add", "Lot artır", "", "1")}</div><button class="qbtn buy" data-action="buy" ${active(m) ? "" : "disabled"}><small>BUY</small><strong>${price(m, ask(m))}</strong></button>`;
    refreshPrices();
}
function refreshPrices() {
    const disabled = !active(m);
    for (const selector of [
        "[data-action=order]",
        "[data-action=sell]",
        "[data-action=buy]",
    ]) {
        const el = $(selector);
        el.disabled = disabled;
        el.title = reason(m);
    }
    $("#quick .sell strong").textContent = quotePrice(m, m.bid);
    $("#quick .buy strong").textContent = quotePrice(m, m.ask);
    $("#plotmessage").textContent = reason(m);
}
function prices() {
    return series.get(m, period);
}
let frames = 0;
function schedule() {
    cancelAnimationFrame(frames);
    frames = requestAnimationFrame(plot);
}
function plot() {
    if (!booted || page != "terminal")
        return;
    const canvas = $("#chart"), W = canvas.clientWidth, H = canvas.clientHeight, ctx = canvas.getContext("2d"), dpr = Math.min(devicePixelRatio || 1, 2);
    if (!W || H < 140)
        return;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);
    const up = light ? "#00816b" : "#21bfa2", down = light ? "#cf344c" : "#f36070", gold = light ? "#966000" : "#f6b853", gray = light ? "#4a627b" : "#93a3b8", grid = light ? "#e2e9f2" : "#1e2836", small = W < 620, axis = small ? 62 : 77, w = W - axis, b = H - 26, vh = showVol ? Math.max(28, b * 0.112) : 0, top = Math.max(b * 0.072, small ? Math.min(106, b * 0.44) : 36), floor = b - vh - 7;
    if (!synthetic(m) &&
        lpOn[m.lp] &&
        !unavailable() &&
        state.feedOn &&
        !state.weekend)
        void series.history(m, period, schedule);
    const arr = prices().slice(-Math.max(22, Math.round(Math.min(145, w / 5.6) / zoom))), n = arr.length;
    const title = `<b>${m.desc} · ${period}</b><span class="feed-tag ${active(m) && !synthetic(m) ? "on" : ""}">${sourceName(m)}</span>`;
    $("#ohlc").innerHTML = title;
    if (!n)
        return;
    const lo = Math.min(...arr.map((p) => p.low)), hi = Math.max(...arr.map((p) => p.high));
    const pad = Math.max(0, (m.tick * 12 - (hi - lo)) / 2);
    const min = lo - pad, max = hi + pad, range = Math.max(max - min, m.tick), dx = (w * 0.936) / Math.max(n, 22), x = (i) => (i + 0.55 + Math.max(0, 22 - n)) * dx, y = (p) => floor - ((p - min) / range) * (floor - top), font = small ? 11 : 12;
    function text(t, xx, yy, c = gray, z = font, align = "left", bold = false) {
        ctx.font = (bold ? "700 " : "") + z + "px Inter, sans-serif";
        ctx.textAlign = align;
        ctx.textBaseline = "middle";
        ctx.fillStyle = c;
        ctx.fillText(t, xx, yy);
    }
    function line(x0, y0, x1, y1, c = grid, d = [], sw = 1) {
        ctx.beginPath();
        ctx.setLineDash(d);
        ctx.moveTo(Math.round(x0) + 0.5, Math.round(y0) + 0.5);
        ctx.lineTo(Math.round(x1) + 0.5, Math.round(y1) + 0.5);
        ctx.lineWidth = sw;
        ctx.strokeStyle = c;
        ctx.stroke();
        ctx.setLineDash([]);
    }
    function rect(x, y, w, h, c, r = 3) {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fill();
    }
    let rough = range / Math.max(3, (floor - top) / 54), k = 10 ** Math.floor(Math.log10(rough)), step = [1, 2, 2.5, 4, 5, 10].find((n) => n * k >= rough) * k;
    for (let p = Math.ceil((min - (vh / (floor - top)) * range) / step) * step; y(p) > 0; p += step) {
        if (y(p) > b - 5 || y(p) < 8)
            continue;
        line(0, y(p), w, y(p));
        if (Math.abs(y(p) - y(m.bid)) > 20)
            text(price(m, p), w + axis / 2, y(p), gray, font, "center");
    }
    let stride = [1, 2, 4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192].find((k) => k * dx >= 78) || 192, unit = [1, 5, 15, 30, 60, 240, 1440, 10080, 43200][periods.indexOf(period)], at = new Date(arr.at(-1).at + 10800000);
    const stamp = (i) => {
        const tt = new Date(arr[i].at + 10800000);
        return unit < 240
            ? tt.toISOString().substring(11, 16)
            : tt.toLocaleDateString("tr-TR", {
                day: "2-digit",
                month: "short",
                timeZone: "UTC",
            });
    };
    for (let i = n - 1 - (Math.round(+at / 60000 / unit) % stride); i >= 0 && x(i) > 25; i -= stride) {
        line(x(i), 0, x(i), b);
        text(stamp(i), x(i), b + 13, gray, font, "center");
    }
    line(w, 0, w, b, light ? "#c5d2df" : "#283442");
    line(0, b, W, b, light ? "#c5d2df" : "#283442");
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, b);
    ctx.clip();
    if (!active(m))
        ctx.globalAlpha = 0.56;
    const vmax = Math.max(1, ...arr.map((a) => a.volume));
    const candleWidth = Math.max(1.4, Math.floor(dx * 0.72));
    arr.forEach((p, i) => {
        const c = p.close >= p.open ? up : down, xx = Math.round(x(i)), yy = Math.min(y(p.open), y(p.close)), height = Math.max(Math.abs(y(p.open) - y(p.close)), 1.25);
        if (showVol) {
            ctx.fillStyle = c + "54";
            ctx.fillRect(xx - Math.floor(candleWidth / 2), b - 2, candleWidth, (-p.volume / vmax) * vh);
        }
        if (mode == "chart" || mode == "bar") {
            line(xx, y(p.high), xx, y(p.low), c, [], mode == "bar" ? 1.4 : 1);
            if (mode == "chart") {
                ctx.fillStyle = c;
                ctx.fillRect(xx - Math.floor(candleWidth / 2), yy, candleWidth, height);
            }
            else {
                line(xx - dx * 0.39, y(p.open), xx, y(p.open), c, [], 1.5);
                line(xx, y(p.close), xx + dx * 0.39, y(p.close), c, [], 1.5);
            }
        }
    });
    if (mode == "line" || mode == "area" || ma) {
        function series(isMA) {
            ctx.beginPath();
            arr.forEach((p, i) => {
                if (isMA && i < 8)
                    return;
                const v = isMA
                    ? arr.slice(i - 8, i + 1).reduce((s, a) => s + a.close, 0) / 9
                    : p.close;
                ctx.lineTo(x(i), y(v));
            });
            ctx.strokeStyle = isMA ? gold : up;
            ctx.lineWidth = 1.8;
            ctx.stroke();
            if (mode == "area" && !isMA) {
                ctx.lineTo(x(n - 1), b);
                ctx.lineTo(x(0), b);
                ctx.closePath();
                let gradient = ctx.createLinearGradient(0, 0, 0, b);
                gradient.addColorStop(0, "#21bfa258");
                gradient.addColorStop(1, "#21bfa204");
                ctx.fillStyle = gradient;
                ctx.fill();
            }
        }
        if (mode == "line" || mode == "area")
            series(false);
        if (ma)
            series(true);
    }
    ctx.globalAlpha = 1;
    const drawOne = (ob) => {
        let a = ob.x * w, bb = ob.y * b, d = ob.xx * w, e = ob.yy * b;
        if (ob.type == "horizontal")
            line(0, bb, w, bb, gold, [5, 4]);
        if (ob.type == "text")
            text(ob.t, a, bb, gold, 14);
        if (ob.type == "trend" || ob.type == "ruler") {
            line(a, bb, d, e, gold, [], 1.6);
            if (ob.type == "ruler")
                text(price(m, ((bb - e) * range) / (floor - top)), d, e - 14, gold, 13);
        }
        if (ob.type == "fib")
            [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1].forEach((f) => {
                let yy = bb + (e - bb) * f;
                line(a, yy, d, yy, gold, [3, 2]);
                text((f * 100).toFixed(1) + "%", a + 3, yy - 9, gold, 11);
            });
    };
    if (showLines) {
        chartLines.forEach(drawOne);
        if (start && cross)
            drawOne({ ...start, xx: cross.x / w, yy: cross.y / b });
    }
    ctx.restore();
    if (showLines)
        positions
            .filter((p) => p.i == m.i)
            .slice(0, 3)
            .forEach((p) => {
            let yy = y(p.open), c = p.buy ? up : down;
            if (yy > 20 && yy < b - 10 && Math.abs(yy - y(m.bid)) > 23) {
                line(0, yy, w, yy, c + "90", [6, 5]);
                rect(10, yy - 11, 124, 22, light
                    ? p.buy
                        ? "#d6f4eb"
                        : "#ffe7ea"
                    : p.buy
                        ? "#123b36"
                        : "#40232f");
                text((p.buy ? "BUY  " : "SELL  ") +
                    num(p.lot) +
                    "   " +
                    price(m, p.open), 72, yy, c, 11, "center", true);
            }
        });
    if (lpOn[m.lp] && m.at && m.route !== "wait") {
        let yy = y(m.bid), c = active(m)
            ? arr.at(-1).close >= arr.at(-1).open
                ? up
                : down
            : gray;
        line(0, yy, w, yy, c, [3, 3]);
        rect(w, yy - 11, axis, 22, c);
        text(price(m, m.bid), w + axis / 2, yy, light ? "#ffffff" : "#051b1c", font, "center", true);
    }
    let point = arr.at(-1);
    if (cross && draw != "cursor" && cross.x < w && cross.y < b) {
        const i = Math.max(0, Math.min(n - 1, Math.floor(cross.x / dx) - Math.max(0, 22 - n)));
        point = arr[i];
        line(x(i), 0, x(i), b, "#8798ab", [4, 4]);
        line(0, cross.y, w, cross.y, "#8798ab", [4, 4]);
        rect(w, cross.y - 10, axis, 20, "#455269");
        text(price(m, min + ((floor - cross.y) / (floor - top)) * range), w + axis / 2, cross.y, "white", font, "center");
        let left = Math.min(w - 62, Math.max(0, x(i) - 31));
        rect(left, b + 1, 62, 23, "#455269");
        text(stamp(i), left + 31, b + 13, "white", font, "center");
    }
    $("#ohlc").innerHTML =
        `${title}<div>${["open", "high", "low", "close"].map((k, i) => `<span class="${tone(point.close - point.open)}"><em>${"AYDK"[i]}</em>${price(m, point[k])}</span>`).join("")}</div>${ma ? '<span class="yellow">MA 9</span>' : ""}`;
}
const coords = (e) => {
    let r = $("#chart").getBoundingClientRect();
    return { x: e.clientX - r.x, y: e.clientY - r.y };
};
$("#chart").onpointermove = (e) => {
    cross = coords(e);
    schedule();
};
$("#chart").onpointerleave = () => {
    cross = null;
    schedule();
};
$("#chart").onclick = (e) => {
    const c = e.currentTarget, pt = coords(e), w = c.clientWidth - (c.clientWidth < 620 ? 62 : 77), b = c.clientHeight - 26;
    if (pt.x > w || pt.y > b || ["cursor", "cross"].includes(draw))
        return;
    let item = { type: draw, x: pt.x / w, y: pt.y / b };
    if (draw == "text") {
        modal("Grafik notu", '<form id="chartNote"><label class="field">Metin<input autocomplete="off" maxlength="70" id="noteText" required></label><div class="row">' +
            '<button type="button" data-action="cancel" class="secondary">Vazgeç</button>' +
            '<button type="submit" class="primary">Ekle</button></div></form>');
        const input = $("#noteText");
        input.focus();
        $("#chartNote").onsubmit = (event) => {
            event.preventDefault();
            if (!input.value.trim()) {
                input.focus();
                return;
            }
            chartLines.push({ ...item, t: input.value.trim() });
            closeDialog();
            schedule();
        };
    }
    else if (draw == "horizontal")
        chartLines.push(item);
    else if (!start) {
        start = item;
        return;
    }
    else
        chartLines.push({ ...start, xx: item.x, yy: item.y });
    start = null;
    draw = "cross";
    showLines = true;
    chartTools();
    schedule();
};
new ResizeObserver(schedule).observe($("#plot"));
function table(titles, body, cl = "") {
    return `<div class="scroll"><table class="${cl}"><thead><tr>${titles.map((a) => `<th>${a}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table></div>`;
}
const type = (p) => `<span class="tradeType ${p.buy ? "up" : "dn"}">${p.buy ? "BUY" : "SELL"}</span>`;
const empty = (s) => `<div class="empty">${s}</div>`;
function tabs(names, selected, a) {
    return `<div class="tabs">${names.map((n, i) => button(a, n, i === selected ? "active" : "", i)).join("")}</div>`;
}
function journal() {
    const ops = page === "ops";
    const rows = state.events.map((e) => {
        const name = journalSource(e.source, ops);
        const body = ops ? e.message : (e.client ?? e.message);
        return ('<tr><td class="id">' +
            esc(e.t) +
            "</td><td>" +
            esc(name) +
            "</td><td>" +
            esc(body) +
            "</td></tr>");
    });
    return table(["Saat", "Kaynak", "Olay"], rows.join(""), "left");
}
function historyTable(isOps = false) {
    if (!deals.length)
        return empty("Henüz işlem yok");
    return table([
        "Sembol",
        "İşlem",
        "Pozisyon",
        "Saat",
        "Tür",
        "Yön",
        "Lot",
        "Fiyat",
        ...(isOps ? [] : ["Kâr / Zarar"]),
        "Durum",
    ], deals
        .map((p) => `<tr><td>${label(markets[p.i])}</td><td class="id">#${p.id}</td><td>#${p.positionId}</td><td>${esc(p.t)}</td><td>${esc(p.kind)}</td><td>${type(p)}</td><td>${num(p.lot)}</td><td>${price(markets[p.i], p.px)}</td>${isOps ? "" : `<td>${p.profit == null ? "—" : signed(p.profit)}</td>`}<td><span class="pill up">Gerçekleşti</span></td></tr>`)
        .join(""));
}
function renderBook() {
    let b = $("#book"), sum = totals();
    let body = tab === 0
        ? positions.length
            ? table([
                "Sembol",
                "Pozisyon",
                "Saat",
                "Yön",
                "Lot",
                "Açılış fiyatı",
                "S / L",
                "T / P",
                "Güncel fiyat",
                "Swap",
                "Kâr / Zarar",
                "",
            ], positions
                .map((p) => {
                const a = markets[p.i];
                return `<tr><td>${label(a)}</td><td class="id">#${p.id}</td><td class="id">${esc(p.t)}</td><td>${type(p)}</td><td>${num(p.lot)}</td><td>${price(a, p.open)}</td><td class="muted">${p.sl ? price(a, p.sl) : "—"}</td><td class="muted">${p.tp ? price(a, p.tp) : "—"}</td><td class="${active(a) ? "" : "yellow"}" title="Son fiyat · ${clock(a.at)}">${price(a, p.buy ? bid(a) : ask(a))}${active(a) ? "" : '<span class="age"> · ' + seconds(age(a)) + "</span>"}</td><td>0.00</td><td class="${tone(pnl(p))}"><b>${signed(pnl(p))}</b></td><td>${ib("closepos", "x", "Pozisyonu kapat", "xbtn", p.id)}</td></tr>`;
            })
                .join(""), "open")
            : empty("Açık pozisyon yok")
        : tab == 1
            ? empty("Bekleyen emir yok")
            : tab == 2
                ? switching[1]
                    ? empty("History yeniden bağlanıyor…")
                    : historyTable()
                : journal();
    const balances = [
        ["Bakiye", money(balance) + " USD"],
        ["Varlık", money(sum.eq)],
        ["Teminat", money(sum.used)],
        ["Serbest teminat", money(sum.free)],
        [
            "Teminat seviyesi",
            sum.used ? "%" + money((sum.eq / sum.used) * 100) : "—",
        ],
        ["Açık K/Z", signed(sum.floating) + " USD", tone(sum.floating)],
    ];
    sync(b, `<div class="sheethead">${tabs(['Pozisyonlar <span class="count">' + positions.length + "</span>", "Emirler", "Geçmiş", "Günlük"], tab, "tab")}${sum.risk ? '<strong class="risk">' + sum.risk + "</strong>" : ""}${ib("collapse", b.classList.contains("collapsed") ? "up" : "down", "Hesap panelini aç / kapat")}</div>${body}<div class="metrics">${balances.map((v) => `<div class="metric"><div>${v[0]}</div><b class="${v[2] || ""}">${v[1]}</b></div>`).join("")}</div>`);
}
// Keep bounded, real bid traces for the overview without extra HTTP calls.
const traces = new Map();
function trackPrice(a) {
    const sim = synthetic(a);
    if (!active(a)) {
        traces.delete(a.name);
        return;
    }
    const line = traces.get(a.name);
    if (!line || line.sim !== sim)
        traces.set(a.name, { prices: [a.bid], stamp: a.at, sim });
    else if (line.stamp !== a.at) {
        line.stamp = a.at;
        line.prices.push(a.bid);
        if (line.prices.length > 38)
            line.prices.shift();
    }
}
function spark(i) {
    const a = markets.find((m) => m.lp === i && active(m)) ??
        markets[[0, 6, 12, 14, 19][i]];
    if (!active(a))
        return '<span class="muted">—</span>';
    const points = traces.get(a.name)?.prices ?? [];
    if (points.length < 2)
        return '<span class="muted">—</span>';
    const lo = Math.min(...points), span = Math.max(a.tick, Math.max(...points) - lo);
    const pts = points.map((v, j) => [
        (j * 111) / (points.length - 1),
        active(a) ? 28 - (24 * (v - lo)) / span : 26,
    ]);
    const d = pts.map((p) => p.join(",")).join(" "), color = active(a) ? "var(--up)" : "var(--mut)";
    return `<svg class="spark" viewBox="0 0 111 32" aria-label="${a.name} · son ${points.length} fiyat"><title>${a.name} · Son ${points.length} fiyat</title><path d="M0,31 L${d} L111,31Z" fill="${color}" fill-opacity=".11"/><polyline points="${d}" stroke="${color}" stroke-width="1.6" fill="none"/></svg>`;
}
const chip = (t, state = true) => `<span class="chip ${state === true ? "up" : state === false ? "dn inactive" : "stand"}"><i class="dot"></i>${t}</span>`;
function monitor() {
    const left = Math.max(0, (state.until[0] - now()) / 1000);
    const finished = state.completed[0] > 0 && now() - state.completed[0] < 10000;
    const line = unavailable()
        ? "Yeniden bağlanıyor" + (left > 0 ? " · " + money(left, 1) + " sn" : "")
        : finished
            ? "Bağlantı kuruldu · 5,5 sn"
            : "Bağlı";
    return `<section class="monitor ${unavailable() ? "restarting" : ""}" aria-label="Terminal izleme">
 <div class="liveState">${icon("signal")}<div><b>Terminal</b><span>${line}</span></div></div>
 ${[markets[6], markets[0]].map((a) => `<div class="monQuote"><span>${a.name}</span><b class="${active(a) ? tone(a.sign) : "yellow"}">${quotePrice(a, a.bid)}</b> ${active(a) || !a.at ? "" : "<small>" + seconds(age(a)) + "</small>"}</div>`).join("")}
 <div class="monTickets"><span>Açık pozisyon</span><b>${positions.length} pozisyon · ${new Set(positions.map((p) => p.i)).size} sembol</b></div>
 ${button("terminal", icon("chart") + "Terminali aç", "secondary")}
 ${progressBars(state, now())}</section>`;
}
const lpSnapshot = () => metrics.read(state, markets, active, now(), unavailable());
const dialogSymbols = (i) => `<div data-symbol-lp="${i}">${symbolTable(lpSnapshot()[i])}</div>`;
function renderOps() {
    if (section !== 2)
        traffic.stop();
    const count = markets.filter(active).length;
    const nav = navigation(section, count, markets.length);
    const renderSection = (view) => sync($("#operations"), nav + '<div class="op-content">' + view + "</div>");
    if (section) {
        const ctx = {
            state,
            markets,
            active,
            groups: lpSnapshot(),
            offline: unavailable(),
            time: now(),
            disconnected: !connected,
            selected: selectedLP,
            period: intervalMinutes,
            expanded,
            paused,
            web: webState(),
        };
        renderSection(section === 1
            ? monitoring(ctx)
            : section === 2
                ? topology(ctx, compact.matches)
                : risk(ctx));
        if (section === 2)
            traffic.refresh($("#operations"), ctx, compact.matches);
        return;
    }
    let html = `<div class="ophead"><h1>Genel bakış</h1><span class="spacer"></span>${button("reset", icon("reset") + "Hesabı sıfırla", "secondary")}</div>${monitor()}<div class="panels"><section class="panel"><div class="cardTitle"><h2>${icon("activity")}Likidite sağlayıcıları</h2><span>${lpCount()} / ${lpTotal()} aktif</span></div>`;
    html += table([
        "Sağlayıcı",
        "Durum",
        "Son fiyat",
        "Fiyat eğrisi",
        "Sembol",
        "Ayar",
        "Aktif",
    ], webRow() +
        lps
            .map((name, i) => `<tr><td>${button("lp", tile(i) + name, "name", i)}</td><td>${lpStatus(i)}</td><td>${lpLast(i)}</td><td>${spark(i)}</td><td>${markets.filter((a) => a.lp === i && active(a)).length} / ${markets.filter((a) => a.lp === i).length}</td><td>${ib("lp", "gear", name + " ayarları", "", i)}</td><td><button role="switch" aria-checked="${lpOn[i]}" class="switch ${lpOn[i] ? "on" : ""}" aria-label="${name} aktif" data-action="toggleLP" data-id="${i}"></button></td></tr>`)
            .join(""), "provider");
    html += `<div class="lpfoot"><span>Fiyat alan sembol <strong>${markets.filter(active).length} / ${markets.length}</strong></span><span>Gateway <strong class="${count ? "up" : "dn"}">${count ? "Bağlı" : "Fiyat yok"}</strong></span></div></section>
 <section class="panel op-cluster"><div class="cardTitle"><h2>${icon("ops")}MT5 Cluster</h2><span>${switching.some(Boolean) ? "Geçiş sürüyor" : "Senkronize"}</span></div><div class="cluster"><div class="cl-head"><span>Servis</span><span>İstanbul · Ana</span><span>Ankara · DRC</span></div>${["Trade", "History", "Access"].map((s, i) => `<div class="clusterRow"><strong>${icon("server")}${s}</strong>${[false, true].map((isB) => (switching[i] ? chip("Geçiş", "wait") : i === 2 ? chip("Bağlı") : backup[i] === isB ? chip("Aktif") : chip("Yedek", "stand"))).join("")}</div>`).join("")}</div><div class="cta">${[0, 1].map((i) => button("switch", icon("swap") + (i ? "History" : "Trade") + " " + (backup[i] ? "Failback" : "Failover"), "secondary", i)).join("")}</div><button class="op-jump" data-action="section" data-id="2">${glyph("net")}Ağ topolojisini görüntüle</button></section></div><div class="panel" id="opsbook"><div class="sheethead">${tabs(['Gerçekleşenler <span class="count">' + deals.length + "</span>", 'Retler <span class="count">' + rejects.length + "</span>", "Sistem günlüğü"], opTab, "opTab")}</div>`;
    html +=
        opTab === 0
            ? historyTable(true)
            : opTab === 1
                ? rejects.length
                    ? table([
                        "Sembol",
                        "Emir",
                        "Saat",
                        "Yön",
                        "Lot",
                        "Kaynak",
                        "Kod",
                        "Neden",
                    ], rejects
                        .map((p) => `<tr><td>${label(markets[p.i])}</td><td>#${p.id}</td><td>${esc(p.t)}</td><td>${type(p)}</td><td>${p.lot}</td><td>${p.code == 10021 ? "Gateway" : "Risk"}</td><td>${p.code}</td><td class="dn">${esc(p.why)}</td></tr>`)
                        .join(""))
                    : empty("Reddedilen emir yok")
                : journal();
    renderSection(html + "</div>");
    $$("[data-action=switch]").forEach((b) => {
        const i = Number(b.dataset.id);
        const gate = !state.hybrid && i === 0 && lpOn.some((on, j) => on && !state.ready[j]);
        b.disabled = switching[i] || unavailable() || gate;
        b.title = gate ? "İlk fiyat bekleniyor" : "";
    });
    $$("[data-action=toggleLP],[data-action=lp],[data-action=toggleFeed]").forEach((b) => (b.disabled = unavailable()));
}
function render() {
    $("#connection").innerHTML =
        icon("signal") +
            "<span>" +
            (unavailable() ? "Bağlanıyor…" : "Bağlı") +
            "</span>";
    $("#connection").classList.toggle("reconnecting", unavailable() ||
        (state.feedOn && !state.weekend && webState() === "Bekliyor"));
    if (page == "terminal") {
        renderWatch();
        chartTools();
        schedule();
        renderBook();
    }
    else
        renderOps();
}
function navigate(t) {
    if (t !== "ops")
        traffic.stop();
    expanded = false;
    page = t;
    $("#terminal").hidden = page != "terminal";
    $("#operations").hidden = page != "ops";
    $("#opsNav").classList.toggle("active", page == "ops");
    $("#termNav").classList.toggle("active", page == "terminal");
    $("#watch").classList.remove("show");
    document.body.classList.remove("focus");
    render();
}
let buySide = true;
function ticket(buy = true) {
    if (!active(m))
        return;
    buySide = buy;
    modal("Yeni emir", `<div class="row">${label(m)}<span class="meta">Piyasa emri</span></div><div class="row">${button("side", "SELL · " + price(m, bid(m)), "selection sell " + (!buy ? "active" : ""), 0)}${button("side", "BUY · " + price(m, ask(m)), "selection " + (buy ? "active" : ""), 1)}</div>${field("qty", "Hacim (lot)", lot)}<div class="row">${field("stop", "Stop Loss", "", "İsteğe bağlı")}${field("target", "Take Profit", "", "İsteğe bağlı")}</div><div id="estimate"></div><p class="note">Demo emri · ${sourceName(m)} · Komisyon yok.</p>${button("send", "Emri önizle", "purchase wide")}`);
    estimate();
}
function read(key) {
    const value = $(key).value.trim().replace(",", ".");
    if (!value)
        return key === "#qty" ? NaN : 0;
    if (!/^[+-]?(?:[0-9]+(?:[.][0-9]*)?|[.][0-9]+)$/.test(value))
        return NaN;
    const n = Number(value);
    return Math.abs(n) <= 100000000 ? n : NaN;
}
function estimate() {
    if (!dialog.open || !$("#qty"))
        return;
    const v = read("#qty"), valid = v >= 0.01 &&
        Number.isFinite(v) &&
        v <= m.max &&
        Math.abs(v * 100 - Math.round(v * 100)) < 1e-8, delta = valid ? marginChange(m, buySide, v) : 0;
    $("#estimate").innerHTML = lines([
        ["Kaldıraç", "1:10"],
        ...(m.lp === 3
            ? [
                ["Hisse karşılığı", valid ? money(v * m.size, 0) + " adet" : "—"],
            ]
            : []),
        ...(m.lp === 4
            ? [
                [
                    "Miktar",
                    valid ? num(v * m.size) + " " + m.name.slice(0, 3) : "—",
                ],
            ]
            : []),
        ["Teminat değişimi", valid ? signed(delta) + " USD" : "—"],
        [
            "İşlem sonrası teminat",
            valid ? money(totals().used + delta) + " USD" : "—",
        ],
        ["Serbest teminat", money(totals().free) + " USD"],
    ]);
    const send = $("#modal [data-action=send]");
    send.textContent =
        reason(m) ||
            (pending
                ? "Gönderiliyor…"
                : (buySide ? "BUY" : "SELL") + " · Demo emri gönder");
    send.disabled = !!pending || !active(m);
    send.className = "wide " + (buySide ? "purchase" : "danger");
    $$(".selection").forEach((b, i) => (b.textContent = i
        ? "BUY · " + price(m, m.ask)
        : "SELL · " + price(m, m.bid)));
}
function send() {
    const v = read("#qty"), sl = read("#stop"), tp = read("#target");
    if (![v, sl, tp].every(Number.isFinite)) {
        const bad = ["#qty", "#stop", "#target"].find((id) => !Number.isFinite(read(id)));
        const el = $(bad);
        el.setCustomValidity("Sayısal değer gir");
        el.reportValidity();
        return;
    }
    submit({ op: "order", i: m.i, lot: v, buy: buySide, sl, tp });
}
function fail(i) {
    if (switching[i])
        return;
    const type = i === 0 ? "Trade" : "History", dir = backup[i] ? "İstanbul" : "Ankara", action = backup[i] ? "Failback" : "Failover";
    modal(type + " " + action, `<p>${type} servisi ${dir} merkezine alınacak. ${i === 0 ? "Terminal kısa süreliğine bağlantıyı kaybedecek. Açık pozisyonlar korunacak." : "Geçmiş sorguları kısa süre duracak. İşlem bağlantısı açık kalacak."}</p>${lines([
        ["Kaynak", backup[i] ? "Ankara · DRC" : "İstanbul · Ana"],
        ["Hedef", dir],
        ["Senkronizasyon", "Hazır"],
    ])}<div class="row">${button("cancel", "Vazgeç", "secondary")}${button("switchyes", "Geçişi başlat", "primary", i)}</div>`);
}
function act(a, id, el) {
    const i = Number(id), menu = (items) => showMenu(el, items.join(""));
    switch (a) {
        case "theme":
            light = !light;
            try {
                localStorage.setItem("parlarfx.theme", light ? "light" : "dark");
            }
            catch { }
            updateTheme();
            repaint();
            break;
        case "info":
            modal("ParlarFX", (state.hybrid
                ? `<p>Emirler yalnızca demo hesabında işlenir. WebSocket-LP hafta içi biquote gösterge fiyatlarını alır. Fiyatlar gecikebilir.</p><p>Cumartesi ve pazar Türkiye saatiyle ParlarFX motoru çalışır. Dört vadeli sembol her zaman simüle edilir. Her LP yalnızca kendi grubunu durdurur. Operasyonlar bölümünden WebSocket-LP’yi kapatıp tüm açık gruplarda simülasyona geçebilirsin.</p>`
                : "<p>Demo hesabı ve fiyatlar sunucuda simüle edilir.</p>") +
                lines([
                    ["Sürüm", "v" + version],
                    ["Motor", remote ? ".NET · WebSocket" : ".NET · Tarayıcı"],
                    ["Oturum", remote ? "Sunucu belleği" : "Bu sekme"],
                ]) +
                button("cancel", "Anladım", "primary wide"));
            break;
        case "connection": {
            const status = page === "ops"
                ? [
                    [
                        "Trade",
                        switching[0] ? "Geçişte" : backup[0] ? "Ankara" : "İstanbul",
                    ],
                    [
                        "History",
                        switching[1] ? "Geçişte" : backup[1] ? "Ankara" : "İstanbul",
                    ],
                    ["Fiyat sağlayıcıları", lpCount() + " / " + lpTotal() + " aktif"],
                ]
                : [
                    [
                        "İşlem bağlantısı",
                        unavailable() ? "Yeniden bağlanıyor…" : "Bağlı",
                    ],
                    [
                        "İşlem geçmişi",
                        switching[1] ? "Yeniden bağlanıyor…" : "Erişilebilir",
                    ],
                    [
                        "Fiyat alan sembol",
                        markets.filter(active).length + " / " + markets.length,
                    ],
                ];
            modal("Bağlantı durumu", lines(status) + button("goOps", "Operasyonları aç", "primary wide"));
            break;
        }
        case "goOps":
            closeDialog();
            section = 0;
            navigate("ops");
            break;
        case "terminal":
        case "ops":
            navigate(a);
            break;
        case "account":
            menu([
                button("details", icon("user") + "Hesap bilgileri"),
                button("reset", icon("reset") + "Hesabı sıfırla"),
                button("blank", icon("exit") + "Boş hesap aç"),
            ]);
            break;
        case "details":
            modal("Demo hesap", lines([
                ["Başlangıç bakiyesi", "100.000,00 USD"],
                ["Margin Call", "%100"],
                ["Stop Out", "%50"],
                ["Komisyon", "Yok"],
            ]) + button("reset", "Hesabı sıfırla", "secondary wide"));
            break;
        case "blank":
        case "reset":
            modal("Hesabı sıfırla", "<p>Pozisyonlar ve işlem geçmişi silinir. Tüm ürün grupları açılır ve bakiye 100.000 USD olur." +
                (state.hybrid ? " WebSocket-LP tercihin korunur." : "") +
                "</p>" +
                button("login", "Boş hesapla başla", "primary wide") +
                button("example", "Örnek pozisyonlarla başla", "secondary wide") +
                button("cancel", "Vazgeç", "wide"));
            break;
        case "login":
        case "example":
            submit({ op: "reset", on: a === "example" });
            break;
        case "symbol":
            menu([
                button("spec", icon("info") + "Sembol özellikleri"),
                button("star", icon("star") +
                    (stars.includes(m.i) ? "Favorilerden çıkar" : "Favorilere ekle")),
                ...markets.map((x) => button("choose", label(x), m === x ? "active" : "", x.i)),
            ]);
            break;
        case "spec":
            modal(m.name + " · " + m.desc, lines([
                ["Ürün grubu", lps[m.lp]],
                ["Fiyat kaynağı", sourceName(m)],
                ["Son fiyat", m.at ? clock(m.at) + " TSİ" : "—"],
                [
                    "Kontrat büyüklüğü",
                    money(m.size, 0) +
                        (m.lp === 3
                            ? " hisse"
                            : m.lp === 4
                                ? " " + m.name.slice(0, 3)
                                : ""),
                ],
                ["Basamak", m.d],
                ["Makas", m.at ? spread(m) + " puan" : "—"],
                ["Minimum hacim", "0,01 lot"],
                ["Hacim adımı", "0,01 lot"],
                ["Maksimum hacim", m.max + " lot"],
                ["Fiyat adımı", price(m, m.tick)],
                ["Minimum stop mesafesi", m.stops + " puan"],
                ["Çalışma", synthetic(m) ? "7/24 simülasyon" : "Gösterge fiyatı"],
            ]) + button("cancel", "Kapat", "secondary wide"));
            break;
        case "star":
            stars = stars.includes(m.i)
                ? stars.filter((n) => n != m.i)
                : [...stars, m.i];
            renderWatch();
            toast(stars.includes(m.i) ? "Favorilere eklendi" : "Favorilerden çıkarıldı");
            break;
        case "choose":
            m = markets[i];
            if (Number(lot.replace(",", ".")) > m.max)
                lot = "0.01";
            chartLines = [];
            start = null;
            zoom = 1;
            cross = null;
            $("#watch").classList.remove("show");
            render();
            break;
        case "filter":
            $("#quotes").scrollTop = 0;
            filter = i;
            searching = false;
            query = "";
            renderWatch();
            break;
        case "watch":
            $("#watch").classList.toggle("show");
            break;
        case "stars":
            starMode = !starMode;
            filter = -1;
            searching = false;
            query = "";
            renderWatch();
            break;
        case "search":
            searching = !searching;
            query = "";
            filter = -1;
            starMode = false;
            renderWatch();
            $("#query")?.focus();
            break;
        case "mode":
            menu(Object.entries(modes).map(([k, v]) => button("setMode", icon(k) + v, mode === k ? "active" : "", k)));
            break;
        case "setMode":
            mode = id;
            chartTools();
            schedule();
            break;
        case "periods":
            menu(periods.map((p) => button("period", p, p == period ? "active" : "", p)));
            break;
        case "period":
            period = id;
            chartLines = [];
            start = null;
            chartTools();
            schedule();
            break;
        case "ind":
            menu([
                button("ma", icon(ma ? "ok" : "line") + "Hareketli ortalama (9)", ma ? "active" : ""),
                button("vol", icon(showVol ? "ok" : "bar") + "Tick hacmi", showVol ? "active" : ""),
            ]);
            break;
        case "ma":
            ma = !ma;
            chartTools();
            schedule();
            break;
        case "vol":
            showVol = !showVol;
            schedule();
            break;
        case "focus":
            document.body.classList.toggle("focus");
            chartTools();
            break;
        case "draw":
            start = null;
            if (id === "eye")
                showLines = !showLines;
            else if (id === "trash") {
                chartLines = [];
                draw = "cross";
            }
            else {
                draw = id;
                if (["trend", "fib", "ruler"].includes(id))
                    toast("Grafikte başlangıç ve bitiş noktalarını seç");
            }
            $("#chart").style.cursor = draw == "cursor" ? "default" : "crosshair";
            chartTools();
            schedule();
            break;
        case "zoom":
            zoom =
                i === 0 ? 1 : Math.max(0.7, Math.min(3, zoom * (i > 0 ? 1.25 : 0.8)));
            schedule();
            break;
        case "lot":
            lot = num(Math.min(m.max, Math.max(0.01, (Number(lot.replace(",", ".")) || 0) + i * 0.01)));
            $("#lot").value = lot;
            break;
        case "order":
        case "buy":
        case "sell":
            ticket(a != "sell");
            break;
        case "side":
            buySide = !!i;
            $$(".selection").forEach((b) => b.classList.toggle("active", b.dataset.id === id));
            estimate();
            break;
        case "send":
            send();
            break;
        case "cancel":
            closeDialog();
            break;
        case "tab":
            tab = i;
            $("#book").classList.remove("collapsed");
            renderBook();
            break;
        case "collapse":
            $("#book").classList.toggle("collapsed");
            renderBook();
            break;
        case "closepos":
        case "closeyes": {
            let p = positions.find((a) => a.id === i);
            if (!p)
                return;
            const sym = markets[p.i];
            if (!active(sym)) {
                closeDialog();
                toast("Güncel fiyat yok · Pozisyon açık kalacak");
                return;
            }
            if (a == "closepos")
                modal("Pozisyonu kapat", lines([
                    ["Sembol", sym.name],
                    ["Pozisyon", "#" + i],
                    ["Hacim", num(p.lot) + " lot"],
                    [
                        "Açık K/Z",
                        '<span id="closingPnl" data-id="' +
                            i +
                            '">' +
                            signed(pnl(p)) +
                            " USD</span>",
                    ],
                ]) +
                    '<div class="row">' +
                    button("cancel", "Vazgeç", "secondary") +
                    button("closeyes", "Kapat", "primary", i) +
                    "</div>");
            else
                submit({ op: "close", id: i });
            break;
        }
        case "section":
            if (!sections[i])
                break;
            expanded = false;
            section = i;
            renderOps();
            $("#operations").scrollTop = 0;
            $(".op-tabs [aria-current]").scrollIntoView({
                block: "nearest",
                inline: "nearest",
            });
            break;
        case "pickLP":
            selectedLP = i;
            renderOps();
            if (section === 1 && innerWidth <= 840)
                $(".op-inspect").scrollIntoView({ block: "nearest" });
            break;
        case "range":
            menu([1, 5, 15].map((n) => button("setRange", "Son " + n + " dakika", n === intervalMinutes ? "active" : "", n)));
            break;
        case "setRange":
            intervalMinutes = i;
            renderOps();
            break;
        case "motion":
            paused = !paused;
            try {
                localStorage.setItem("parlarfx.motion", paused ? "paused" : "playing");
            }
            catch { }
            renderOps();
            break;
        case "expandMap":
            expanded = !expanded;
            renderOps();
            $("#operations").scrollTop = 0;
            break;
        case "opTab":
            opTab = i;
            renderOps();
            break;
        case "toggleFeed":
            submit({ op: "feed", on: !state.feedOn });
            break;
        case "feedInfo":
            modal("WebSocket-LP", lines([
                [
                    "Sağlayıcı",
                    '<a href="https://biquote.io/" rel="noopener noreferrer" target="_blank">biquote</a>',
                ],
                ["Durum", webState()],
                ["Ana bağlantı", "WebSocket · SignalR"],
                ["Yedek bağlantı", "REST"],
                ["Hafta sonu", "ParlarFX motoru"],
                ["Fiyat geçerliliği", "15 sn"],
            ]) +
                dialogSymbols(lps.length) +
                "<p>Kapattığında son fiyattan simülasyon başlar. Tekrar açtığında her sembol ilk güncel fiyatını bekler. Kesinti sırasında güncel fiyat alınamazsa o sembolde emirler durur.</p><p>Vadeli kontratlar ve kapalı gruplar bu bağlantıdan etkilenmez. Hisseler seans dışındayken deneme yapmak için WebSocket-LP’yi kapatabilirsin.</p>" +
                button("cancel", "Kapat", "secondary wide"));
            break;
        case "toggleLP":
            submit({ op: "source", i, on: !lpOn[i] });
            break;
        case "lp":
            modal(lps[i] + " · Fiyat ayarları", lines([
                ["Bağlantı", lpOn[i] ? "Aktif" : "Kapalı"],
                [
                    "Tür",
                    !state.hybrid || !state.feedOn || state.weekend
                        ? "Simülasyon"
                        : i === 2
                            ? "WebSocket-LP ve simülasyon"
                            : "WebSocket-LP",
                ],
                ["Kanal", "Kotasyon"],
                ["Ürün grubu", groups[i]],
            ]) +
                dialogSymbols(i) +
                field("markup", "Ask fiyatına eklenen makas (puan)", rates[i]) +
                '<div class="row">' +
                button("cancel", "Vazgeç", "secondary") +
                button("saveLP", "Kaydet", "primary", i) +
                "</div>");
            break;
        case "saveLP": {
            let n = $("#markup").value.trim()
                ? read("#markup")
                : NaN;
            if (n < 0 || n > 500 || !Number.isInteger(n)) {
                let e = $("#markup");
                e.setCustomValidity("0 ile 500 arasında tam sayı gir");
                e.reportValidity();
                return;
            }
            submit({ op: "markup", i, value: n });
            break;
        }
        case "switch":
            fail(i);
            break;
        case "switchyes":
            submit({ op: "switch", i, on: !backup[i] });
            break;
    }
}
document.addEventListener("click", (e) => {
    if (!booted)
        return;
    const el = e.target.closest("[data-action]");
    $("#menu").hidden = true;
    if (el)
        act(el.dataset.action, el.dataset.id ?? "", el);
});
document.addEventListener("input", (e) => {
    if (!(e.target instanceof HTMLInputElement))
        return;
    e.target.setCustomValidity("");
    if (e.target.id == "query") {
        query = e.target.value;
        renderQuotes();
    }
    if (e.target.id == "lot")
        lot = e.target.value;
    if (e.target.id == "qty")
        estimate();
    if (e.target.id == "markup")
        e.target.setCustomValidity("");
});
document.addEventListener("keydown", (e) => {
    if (booted && e.key == "Escape") {
        if (dialog.open)
            return;
        if (expanded) {
            expanded = false;
            renderOps();
            return;
        }
        $("#menu").hidden = true;
        $("#watch").classList.remove("show");
        document.body.classList.remove("focus");
        draw = "cross";
        start = null;
        chartTools();
        schedule();
    }
});
function submit(command) {
    if (pending)
        return;
    if (!connected) {
        if (dialog.open)
            closeDialog();
        toast("Bağlantı bekleniyor");
        return;
    }
    pending = command;
    if (!transport.submit(command)) {
        pending = null;
        toast("Bağlantı kurulamadı");
    }
    estimate();
}
function rememberView() {
    if (!booted)
        return;
    save("view", JSON.stringify({
        i: m.i,
        period,
        page,
        tab,
        opTab,
        section,
        selectedLP,
        intervalMinutes,
        lot,
        stars,
        ma,
        showVol,
    }));
}
function restoreView() {
    try {
        const view = JSON.parse(saved("view"));
        if (Number.isInteger(view.i) && markets[view.i])
            m = markets[view.i];
        if (periods.includes(view.period))
            period = view.period;
        if (view.page === "ops")
            page = "ops";
        if ([0, 1, 2, 3].includes(view.tab))
            tab = view.tab;
        if (Number.isInteger(view.section) && sections[view.section])
            section = view.section;
        if (Number.isInteger(view.selectedLP) && lps[view.selectedLP])
            selectedLP = view.selectedLP;
        if ([1, 5, 15].includes(view.intervalMinutes))
            intervalMinutes = view.intervalMinutes;
        if ([0, 1, 2].includes(view.opTab))
            opTab = view.opTab;
        if (Array.isArray(view.stars))
            stars = view.stars;
        if (Number(String(view.lot).replace(",", ".")) > 0)
            lot = String(view.lot);
        ma = !!view.ma;
        showVol = !!view.showVol;
    }
    catch { }
}
function repaint() {
    if (!booted)
        return;
    const status = unavailable()
        ? "Bağlanıyor…"
        : !state.hybrid
            ? "Bağlı"
            : !state.feedOn || state.weekend
                ? "Fiyat motoru"
                : webState() === "REST"
                    ? "REST yedek"
                    : webState();
    $("#connection span").textContent = status;
    $("#connection").setAttribute("aria-label", status);
    $("#connection").classList.toggle("reconnecting", unavailable() ||
        (state.feedOn && !state.weekend && webState() === "Bekliyor"));
    if (page === "ops")
        renderOps();
    else {
        renderQuotes();
        refreshPrices();
        renderBook();
        schedule();
    }
    estimate();
    const detail = dialog.open && dialog.querySelector("[data-symbol-lp]");
    if (detail) {
        const lp = Number(detail.dataset.symbolLp);
        // Keep the input, focus and table scroll position while prices update.
        sync(detail, symbolTable(lpSnapshot()[lp]));
        if (lp === lps.length) {
            const status = dialog.querySelectorAll(".line b")[1];
            if (status)
                status.textContent = webState();
        }
    }
    const cp = $("#closingPnl");
    if (dialog.open && cp) {
        const p = positions.find((p) => p.id === Number(cp.dataset.id));
        if (p) {
            cp.textContent = signed(p.profit) + " USD";
            const close = $("[data-action=closeyes]");
            if (close) {
                close.disabled = !active(markets[p.i]);
                close.textContent = close.disabled ? "Fiyat bekleniyor" : "Kapat";
            }
        }
        else
            closeDialog();
    }
    if (dialog.open &&
        dialog.querySelector("[data-action=goOps]") &&
        dialog.querySelector("h2")?.textContent === "Bağlantı durumu") {
        const cells = dialog.querySelectorAll(".line b");
        if (page === "terminal") {
            cells[0].textContent = unavailable() ? "Yeniden bağlanıyor…" : "Bağlı";
            cells[1].textContent = switching[1]
                ? "Yeniden bağlanıyor…"
                : "Erişilebilir";
            cells[2].textContent =
                markets.filter(active).length + " / " + markets.length;
        }
        else
            for (let i = 0; i < 2; i++)
                cells[i].textContent = switching[i]
                    ? "Geçişte"
                    : backup[i]
                        ? "Ankara"
                        : "İstanbul";
    }
}
let lastStore = 0;
function consume(frame) {
    const initial = !booted;
    const old = state;
    received = Date.now();
    connected = true;
    state = frame.state;
    const reset = !initial && old.created !== state.created;
    if (frame.specs) {
        const selected = m?.i ?? 6;
        markets = frame.specs.map((a, i) => ({ ...a, ...state.quotes[i], i }));
        m = markets[selected];
    }
    if (initial || reset) {
        series?.stop();
        series = new Series(state.created, saved("bars"));
        if (initial)
            restoreView();
        if (reset) {
            m = markets[6];
            lot = "0.01";
            page = "terminal";
            filter = -1;
            searching = starMode = false;
            query = "";
            chartLines = [];
            start = null;
            tab = opTab = section = 0;
            selectedLP = 1;
            intervalMinutes = 15;
            metrics = new Telemetry();
            zoom = 1;
            if (dialog.open)
                closeDialog();
        }
    }
    if (!state.feedOn || state.weekend)
        series.stop();
    markets.forEach((a, i) => {
        Object.assign(a, state.quotes[i]);
        series.push(a);
    });
    if (received - lastStore > 5000 || frame.reply || reset) {
        lastStore = received;
        save("bars", series.serialize());
    }
    ({ positions, deals, rejects, balance, lpOn, backup, rates } = state);
    switching = state.until.map((t) => t !== 0);
    if (reset)
        traces.clear();
    markets.forEach(trackPrice);
    metrics.read(state, markets, active, state.now, unavailable(), true);
    if (initial || reset) {
        booted = true;
        if (initial)
            splash.finish();
        navigate(page);
        if (reset && pending?.op !== "reset")
            toast("Oturum sona erdi. Yeni demo açıldı.");
    }
    if (!initial && !reset) {
        if (old.until[0] && !switching[0])
            toast("İşlem bağlantısı yeniden kuruldu");
        if (old.until[1] && !switching[1])
            toast("İşlem geçmişi yeniden erişilebilir");
        if (!frame.reply && old.deals[0]?.id !== deals[0]?.id && deals[0])
            toast("#" + deals[0].positionId + " · " + deals[0].kind);
        for (const [i, on] of state.ready.entries())
            if (!old.ready[i] && on)
                toast(lps[i] + " · İlk fiyat alındı");
    }
    if (frame.reply) {
        const action = pending;
        pending = null;
        if (dialog.open)
            closeDialog();
        if (frame.reply.ok) {
            if (action?.op === "order") {
                lot = num(action.lot);
                tab = 0;
                opTab = 0;
                $("#book").classList.remove("collapsed");
                $("#lot") && ($("#lot").value = lot);
            }
            if (action?.op === "switch") {
                opTab = 2;
                if (page === "ops" && section === 0)
                    $("#operations").scrollTop = 0;
            }
            if (action?.op === "close")
                opTab = 0;
        }
        else if (frame.reply.code)
            opTab = 1;
        toast(frame.reply.message + (frame.reply.code ? " · " + frame.reply.code : ""));
        rememberView();
    }
    repaint();
}
const transport = new Transport(consume, () => {
    connected = false;
    if (booted)
        metrics.read(state, markets, active, now(), true, true);
    if (pending) {
        pending = null;
        toast("Bağlantı kesildi. Tekrar göndermeden önce geçmişi kontrol et.");
    }
    if (booted)
        repaint();
    else
        $("#bootText").textContent = "Sunucuya yeniden bağlanılıyor…";
});
window.addEventListener("storage-unavailable", () => toast("Sekme depolaması kapalı. Yenileme sırasında oturum kaybolabilir."));
window.addEventListener("pagehide", () => {
    traffic.stop();
    if (booted) {
        rememberView();
        save("bars", series.serialize());
    }
});
document.addEventListener("click", rememberView);
document.addEventListener("input", rememberView);
setInterval(() => {
    $("#time").textContent = clock();
    if (booted && (!connected || Date.now() - received > 3000))
        repaint();
}, 500);
$("#time").textContent = clock();
transport
    .start((phase) => splash.stage(phase))
    .catch((err) => {
    console.error(err);
    splash.fail();
});
$("#retry").onclick = () => location.reload();
document.fonts.ready.then(schedule);
