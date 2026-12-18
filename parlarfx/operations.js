import { exposure, providers } from "./telemetry.js";
const glyphs = {
    grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    pulse: "M2 12h5l3-9 4 18 3-9h5",
    net: "M9 3h6v5H9zM2 16h6v5H2zM16 16h6v5h-6zM12 8v4M5 16v-4h14v4",
    risk: "M4 3v17h17M9 15V9m5 6V5m5 10v-4",
    swap: "M3 8h17l-4-4M21 16H4l4 4",
    metal: "M2 18l5-9h8l5 9H2zm5-9 4-5h8l3 8-2 6m-5-9 4-5M8 18l4-7",
    oil: "M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13zm-3 13q0 3 3 3",
    equity: "M3 4v16h18M7 14l5-5 3 3 6-8m-6 0h6v6",
    btc: "M5 5h9a3.5 3.5 0 1 1 0 7H8h7a3.5 3.5 0 1 1 0 7H5M8 5v14m2-17v3m4-3v3m-4 14v3m4-3v3",
    wire: "M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-3 3M14 11a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l3-3",
    layers: "M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
    server: "M5 3h14q2 0 2 2v3q0 2-2 2H5q-2 0-2-2V5q0-2 2-2Zm0 11h14q2 0 2 2v3q0 2-2 2H5q-2 0-2-2v-3q0-2 2-2ZM7 6.5h.2M7 17.5h.2M11 6.5h6M11 17.5h6",
    shield: "M12 2l9 4v6c0 5-6 9-9 10-3-1-9-5-9-10V6l9-4Zm-4 10 3 3 5-6",
    screen: "M4 3h16q2 0 2 2v11H2V5q0-2 2-2ZM8 21h8m-4-5v5M6 12l4-4 3 2 5-4",
    pause: "M8 5v14M16 5v14",
    play: "M6 4l13 8-13 8z",
    expand: "M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5",
    shrink: "M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5",
    clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
    user: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2q0-5 8-5t8 5v2",
    down: "m6 9 6 6 6-6",
};
export const glyph = (k) => `<svg class="op-icon" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${glyphs[k]}"/></svg>`;
export const tile = (i) => `<span class="op-tile tile-${i}">${glyph(["swap", "metal", "oil", "equity", "btc", "wire"][i])}</span>`;
const num = (v, d = 2) => v.toLocaleString("tr-TR", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
});
const signed = (v) => (v > 0 ? "+" : "") + num(v);
const tone = (n) => (n > 0 ? "up" : n < 0 ? "dn" : "");
const ms = (n) => n == null
    ? "—"
    : n < 1000
        ? num(n, 0) + " ms"
        : n < 60000
            ? num(n / 1000, 1) + " sn"
            : n < 3600000
                ? Math.floor(n / 60000) + " dk"
                : Math.floor(n / 3600000) + " sa";
const duration = (n) => n == null
    ? "—"
    : [
        Math.floor(n / 3600000),
        Math.floor(n / 60000) % 60,
        Math.floor(n / 1000) % 60,
    ]
        .map((x) => String(x).padStart(2, "0"))
        .join(":");
const clock = (n) => n
    ? new Date(n).toLocaleTimeString("tr-TR", { timeZone: "Europe/Istanbul" })
    : "—";
const delay = (g) => (g.route === "Yerel" ? "Yerel" : ms(g.delay));
const stateClass = (g) => !g.on ? "is-off" : g.status === "Bağlı" ? "is-live" : "is-wait";
const status = (g) => `<span class="op-status ${stateClass(g)}">${g.status}</span>`;
const line = (name, value) => `<div class="op-pair"><span>${name}</span><b>${value}</b></div>`;
const link = (n, title, icon) => `<button class="op-link" data-action="section" data-id="${n}">${glyph(icon)}${title}</button>`;
export const sections = [
    "Genel Bakış",
    "LP Monitoring",
    "Network Topology",
    "Risk Dashboard",
];
export function navigation(index, active, total) {
    return `<div class="op-nav"><div class="op-tabs" role="navigation" aria-label="Operasyon ekranları">${sections.map((label, i) => `<button data-action="section" data-id="${i}" ${index === i ? 'aria-current="page"' : ""}>${glyph(["grid", "pulse", "net", "risk"][i])}${label}</button>`).join("")}</div><strong class="op-status ${active === total ? "is-live" : "is-wait"}">${active} / ${total} sembol aktif</strong></div>`;
}
function plot(history, key, period, large = false, color = "var(--up)") {
    const end = history.at(-1)?.time ?? 0;
    const data = history.filter((s) => s.time >= end - period * 60000);
    const start = data[0]?.time ?? end;
    const steps = Math.max(1, Math.ceil(data.length / (large ? 210 : 54)));
    const points = [];
    for (let i = 0; i < data.length; i += steps) {
        const bucket = data.slice(i, i + steps);
        const values = bucket
            .map((s) => s[key])
            .filter((v) => v != null);
        points.push({
            time: bucket.at(-1).time,
            value: values.length
                ? values.reduce((a, b) => a + b, 0) / values.length
                : null,
        });
    }
    const w = large ? 480 : 120, h = large ? 150 : 36;
    const ymax = Math.max(3, Math.ceil(Math.max(0, ...points.map((p) => p.value ?? 0)) / 3) * 3);
    const paths = [];
    let last = -Infinity;
    for (const p of points) {
        if (p.value == null)
            continue;
        if (p.time - last > steps * 1500)
            paths.push([]);
        paths
            .at(-1)
            .push(`${((w * (p.time - start)) / Math.max(end - start, 1000)).toFixed(1)},${(h - 2 - ((h - 5) * p.value) / ymax).toFixed(1)}`);
        last = p.time;
    }
    const svg = `<svg class="op-plot" aria-hidden="true" style="color:${color}" preserveAspectRatio="none" viewBox="0 0 ${w} ${h}">${paths.map((path) => `<polygon points="${path[0].split(",")[0]},${h} ${path.join(" ")} ${path.at(-1).split(",")[0]},${h}" fill="currentColor" opacity=".11"/><polyline points="${path.join(" ")}" stroke="currentColor" vector-effect="non-scaling-stroke" fill="none" stroke-width="1.65" stroke-linejoin="round"/>`).join("")}</svg>`;
    if (!large)
        return points.length >= 2 && paths.length ? svg : "";
    return `<div class="op-history">${[3, 2, 1, 0].map((i) => `<div><span>${(i * ymax) / 3}</span></div>`).join("")}${svg}${data.length < 2 ? "<p>İlk ölçümler alınıyor…</p>" : ""}<footer>${[...new Set([0, 1, 2, 3].map((i) => clock(start + ((end - start) * i) / 3)))].map((t) => `<span>${t}</span>`).join("")}</footer></div>`;
}
export function symbolTable(g) {
    return `<div class="symbol-scroll"><table class="symbol-flow" aria-label="${g.name} sembol akışı">
    <thead><tr><th scope="col">Sembol</th><th scope="col" title="Son bir saniyede kabul edilen fiyat güncellemeleri">Tick/sn</th><th scope="col" title="Son fiyatın üzerinden geçen süre">Fiyat yaşı</th><th scope="col">Durum</th></tr></thead>
    <tbody>${g.symbols
        .map(({ name, age, rate, status, last }) => {
        const tone = status === "Akışta"
            ? "flowing"
            : status === "Gecikti"
                ? "late"
                : status === "Bekliyor" || status === "Geçiş"
                    ? "pending"
                    : "quiet";
        const hint = status === "Güncel"
            ? "Son bir saniyede yeni fiyat yok. Son fiyat hâlâ geçerli."
            : status;
        return `<tr class="${tone}"><td>${name}</td><td>${rate}</td><td title="Son fiyat · ${clock(last)}">${ms(age)}</td><td title="${hint}"><i aria-hidden="true"></i>${status}</td></tr>`;
    })
        .join("")}</tbody>
  </table></div>`;
}
export function monitoring(c) {
    const { groups, state, period, selected } = c;
    const list = groups.slice(0, 5), total = list.reduce((v, g) => v + g.rate, 0);
    const source = groups[5], g = list[selected], local = c.markets.filter((m) => c.active(m) && ["sim", "weekend"].includes(m.route)).length;
    const details = [
        ["Fiyat gecikmesi", delay(source), plot(source.history, "delay", period)],
        [
            "Gelen fiyat",
            source.rate + " tick/sn",
            plot(source.history, "rate", period, false, "var(--blue)"),
        ],
        [
            "Son fiyat yaşı",
            source.on ? ms(source.age) : "—",
            plot(source.history, "age", period, false, "var(--gold)"),
        ],
        ["Bağlantı süresi", duration(source.duration), ""],
    ];
    return `<div class="ophead"><h1>LP Monitoring</h1><span class="spacer"></span><span class="op-sub">Zaman aralığı</span><button class="secondary" data-action="range">${glyph("clock")}Son ${period} dakika${glyph("down")}</button></div>
 ${state.hybrid ? `<section class="panel op-metrics"><div class="op-row">${tile(5)}<b>WebSocket-LP</b><span class="op-status ${stateClass(source)}">${c.web}</span><span class="spacer"></span><span>${source.live.length} dış fiyat &nbsp; / &nbsp; ${local} simülasyon</span></div><div class="op-values">${details.map(([label, v, chart], i) => `<div title="${i === 0 ? "Kaynak zaman damgasından motora ulaşana kadar geçen süre. Ağ ping süresi değildir." : i === 3 ? "Mevcut fiyat kanalında kesintisiz veri süresi" : label}"><span>${label}</span><strong>${v}</strong>${chart}</div>`).join("")}</div></section>` : ""}
 <div class="op-split"><section class="panel op-list"><div class="cardTitle"><h2>${glyph("pulse")}Ürün grupları</h2><span>${list.filter((q) => q.live.length).length} / ${list.length} akışta</span></div>
 <div class="op-grid op-labels"><span>Bağlantı</span><span>Sembol</span><span>Gecikme</span><span>Tick/sn</span><span>Fiyat yaşı</span><span>Süre</span><span>Son ${period} dk.</span></div>
 ${list.map((q) => `<button class="op-grid" aria-pressed="${q.i === selected}" data-action="pickLP" data-id="${q.i}"><span class="op-identity">${tile(q.i)}<span><b>${q.name}</b>${status(q)}</span></span><span>${q.live.length} / ${q.group.length}</span><span title="${q.route || q.status}">${delay(q)}</span><b>${q.rate}</b><span>${ms(q.age)}</span><span>${duration(q.duration)}</span><span>${plot(q.history, "rate", period, false, q.i === selected ? "var(--gold)" : "var(--up)")}</span></button>`).join("")}
 <div class="op-grid op-total"><b>Toplam akış</b><b>${total} tick/sn</b><span>${c.markets.filter(c.active).length} aktif sembol</span></div></section>
 <section class="panel op-inspect"><div class="cardTitle"><h2>${tile(selected)}${g.name}</h2>${status(g)}</div>
 <div class="op-detail">${line("Akış hızı", g.rate + " tick/sn")}${plot(g.history, "rate", period, true, "var(--gold)")}
 ${symbolTable(g)}
 <div class="flow-summary">${line("Son fiyat", clock(g.recent))}${line("Son fiyat yaşı", ms(g.age))}${line("Gecikme", delay(g))}${line("Bağlantı süresi", duration(g.duration))}</div>
 ${link(2, "Topolojide göster", "net")}</div></section></div>`;
}
function cable(id, kind, link, coords, vertical = false, lane, rate = 0) {
    const [x, y, x2, y2, mid] = coords;
    const delta = Math.sign(y2 - y), r = Math.min(11, Math.abs(y2 - y) / 2, mid - x, x2 - mid);
    const path = y === y2
        ? `M${x} ${y}H${x2}`
        : `M${x} ${y}H${mid - r}Q${mid} ${y} ${mid} ${y + r * delta}V${y2 - r * delta}Q${mid} ${y2} ${mid + r} ${y2}H${x2}`;
    const back = kind === "order", arrow = back
        ? `M${x + 16} ${y - 4}l-5 4 5 4`
        : `M${x2 - 16} ${y2 - 4}l5 4-5 4`;
    return `<g class="net-line ${kind} ${link}" data-link="${id}" ${kind === "quotes" ? `data-ticks="${link === "active" ? rate : 0}"` : ""} ${vertical ? 'transform="matrix(0 1 1 0 0 0)"' : ""}>
  <path class="net-rail" ${lane === undefined ? "" : `data-lane="${lane}"`} d="${path}"/>
  <path class="net-runner" d="${path}"/><path class="net-head" d="${path}"/>
  <path class="net-arrow" d="${arrow}"/>
  <circle cx="${x}" cy="${y}" r="3.1"/><circle cx="${x2}" cy="${y2}" r="3.1"/></g>`;
}
export const switchDuration = 5500;
export function progressBars(s, time) {
    return s.until
        .map((end, i) => {
        const confirmed = s.completed?.[i] ?? 0;
        const done = !end && confirmed > 0 && time >= confirmed && time - confirmed < 1800;
        if (!end && !done)
            return "";
        const toBackup = done ? s.backup[i] : !s.backup[i];
        const name = (i ? "History" : "Trade") + " " + (toBackup ? "Failover" : "Failback");
        const left = Math.min(switchDuration, Math.max(0, end - time));
        const percent = done
            ? 100
            : Math.max(0, Math.min(99, Math.floor(100 * (1 - left / switchDuration))));
        const target = toBackup ? "Ankara" : "İstanbul";
        return `<div class="transfer ${i ? "history" : "trade"}" role="progressbar" aria-label="${name}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}">
    <div class="transfer-label"><strong>${name} · ${target}</strong><span>${done ? "Tamamlandı" : left ? num(Math.ceil(left / 100) / 10, 1) + " sn" : "Tamamlanıyor"} · %${percent}</span></div><div class="transfer-track"><div style="width:${percent}%"></div></div></div>`;
    })
        .join("");
}
export function topology(c, compact) {
    const { groups, state, selected, offline, expanded } = c;
    const list = groups.slice(0, 5), g = list[selected];
    const total = list.reduce((n, q) => n + q.rate, 0), count = c.markets.filter(c.active).length;
    const w = compact ? 400 : 1200, h = compact ? 890 : 550;
    const place = (desktop, small) => {
        const [x, y, a, b] = compact ? small : desktop;
        return `style="left:${(x / w) * 100}%;top:${((y - b / 2) / h) * 100}%;width:${(a / w) * 100}%;height:${(b / h) * 100}%"`;
    };
    const tradeDown = offline || !!state.until[0], historyDown = c.disconnected || !!state.until[1];
    const statusFor = (j, i) => (i ? historyDown : tradeDown)
        ? "down"
        : Number(state.backup[i]) === j
            ? "active"
            : "standby";
    const cityNames = ["İstanbul", "Ankara"];
    let cards = "", wires = "";
    const priceLink = tradeDown || !count ? "down" : "active";
    list.forEach((q, i) => {
        const y = compact ? 47 + i * 63 : 100 + i * 95;
        const connected = q.on && q.live.length && !tradeDown;
        wires += cable("lp-" + i, "quotes", connected ? "active" : "down", compact
            ? [198, y, 267, 115 + 29 * i, [248, 226, 234, 226, 248][i]]
            : [204, y, 282, 218 + 36 * i, [261, 230, 243, 230, 261][i]], false, i, q.rate);
        cards += `<button class="op-node op-lp ${stateClass(q)}" ${place([15, y, 189, 74], [10, y, 188, 54])} data-action="pickLP" data-id="${i}" aria-label="${q.name} · ${q.status}" aria-pressed="${selected === i}">${tile(i)}<span class="node-info"><b>${q.name}<i></i></b><small>${q.live.length === q.group.length ? q.group.length + " sembol" : q.live.length + " / " + q.group.length} <span title="Son bir saniyede kabul edilen fiyat güncellemeleri">${q.on ? q.rate + " tick/sn" : "Kapalı"}</span></small></span></button>`;
    });
    cards += `<div class="op-node op-gw ${count ? "online" : ""}" ${place([282, 290, 138, 200], [267, 173, 122, 180])}><span class="op-tile">${glyph("layers")}</span><b>Gateway</b><small>${count} / ${c.markets.length} sembol</small><strong class="op-status ${count ? "is-live" : "is-wait"}">${total} tick/sn</strong></div>`;
    for (const [j, city] of cityNames.entries()) {
        const tr = statusFor(j, 0), hi = statusFor(j, 1);
        const cy = j ? 417 : 163, cx = j ? 299 : 101;
        const prices = tr === "active" ? priceLink : tr;
        wires += cable("gateway-trade-" + j, "quotes", prices, compact
            ? [263, 306 + j * 52, 400, cx, 347 + j * 21]
            : [420, 251 + j * 78, 501, cy, 461], compact, 5 + 2 * j, total);
        wires += cable("trade-access-" + j, "quotes", prices, compact
            ? [556, cx - 30, 647, 120 + j * 120, j ? 578 : 615]
            : [740, cy - 12, 835, 214 + j * 96, j ? 764 : 811], compact, 6 + 2 * j, total);
        wires += cable("access-trade-" + j, "order", tr, compact
            ? [556, cx, 647, 140 + j * 120, 596]
            : [740, cy + 12, 835, 242 + j * 96, 787], compact);
        wires += cable("history-access-" + j, "history", hi, compact
            ? [556, cx + 30, 647, 160 + j * 120, j ? 615 : 578]
            : [740, cy + 61, 835, 270 + j * 96, j ? 811 : 764], compact);
        const service = (name, role) => `<div class="net-service ${role}" data-service="${name}-${j}"><span>${name}<span class="full-server"> Server</span></span><strong>${role === "down" ? "Geçiş" : role === "active" ? "Aktif" : "Yedek"}</strong></div>`;
        cards += `<div class="net-site ${tr === "active" || hi === "active" ? "serving" : ""}" ${place([501, cy, 239, 188], [cx - 90, 478, 180, 156])}>
    <div class="net-dc"><span class="op-tile">${glyph("server")}</span><b>${city}</b><small>${j ? "DRC" : "Ana"}</small></div>
    ${service("Trade", tr)}${service("History", hi)}</div>`;
    }
    const client = (id, kind, link, i, lane) => cable(id, kind, link, compact
        ? [727, 152 + i * 48, 804, 152 + i * 48, 765]
        : [984, 258 + i * 32, 1061, 258 + i * 32, 1022], compact, lane, total);
    wires += client("access-terminal", "quotes", priceLink, 0, 9);
    wires += client("terminal-access", "order", tradeDown ? "down" : "active", 1);
    wires += client("access-chart", "history", historyDown ? "down" : "active", 2);
    const linkState = tradeDown ? "Geçişte" : count ? "Bağlı" : "Fiyat yok";
    const syncing = !tradeDown && !historyDown;
    cards += `<div class="net-sync ${syncing ? "on" : ""}" ${place([501, 290, 239, 66], [191, 478, 18, 116])}>${glyph("swap")}<span>${syncing ? "Replikasyon" : "Geçiş sürüyor"}</span></div>
 <div class="op-node net-access" ${place([835, 290, 149, 222], [80, 687, 240, 80])}>
 <span class="op-tile">${glyph("shield")}</span><b>Access Server</b><small>${c.disconnected ? "Bağlantı yok" : "2 erişim noktası"}</small>
 <span class="net-endpoints"><span>İstanbul</span><span>Ankara</span></span></div>
 <div class="op-node net-terminal" ${place([1061, 290, 124, 164], [95, 839, 210, 70])}><span class="op-tile">${glyph("screen")}</span><b>Terminal</b><small>Demo Hesap</small><strong class="op-status ${tradeDown || !count ? "is-wait" : "is-live"}">${linkState}</strong></div>`;
    const heading = [
        "Ürün grupları",
        "Fiyat dağıtımı",
        "MT5 Cluster",
        "Erişim",
        "İstemci",
    ]
        .map((t, i) => `<span class="op-col" style="left:${[9.12, 29.25, 51.7, 75.8, 93.6][i]}%">${t}</span>`)
        .join("");
    const info = [
        ["Durum", status(g)],
        ["Akış hızı", g.rate + " tick/sn"],
        ["Son fiyat yaşı", ms(g.age)],
        ["Bağlantı süresi", duration(g.duration)],
    ];
    const motionTitle = c.paused
        ? "Akış animasyonunu oynat"
        : "Akış animasyonunu duraklat";
    return `<div class="op-topology ${expanded ? "op-expanded" : ""} ${c.paused ? "motion-paused" : ""}">
 <div class="ophead"><h1>Ağ topolojisi</h1><span class="spacer"></span>
 <div class="net-key"><span>Fiyat ${compact ? "↓" : "→"}</span><span>Emir ${compact ? "↑" : "←"}</span><span>Geçmiş ${compact ? "↓" : "→"}</span><span>Yedek</span></div>
 <button class="secondary" data-action="motion" aria-label="${motionTitle}" title="${motionTitle}">${glyph(c.paused ? "play" : "pause")}<span>${c.paused ? "Oynat" : "Duraklat"}</span></button>
 <button class="secondary" data-action="expandMap" aria-label="${expanded ? "Küçült" : "Genişlet"}" aria-pressed="${expanded}">${glyph(expanded ? "shrink" : "expand")}</button></div>
 <section class="op-map panel ${compact ? "is-compact" : ""}" aria-label="Ağ trafiği simülasyonu">${compact ? "" : heading}
 <svg class="op-wires" aria-hidden="true" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${wires}</svg>
 <canvas class="op-traffic" width="${w * 2}" height="${h * 2}" aria-hidden="true"></canvas>${cards}</section>
 <div class="net-caption"><span>${glyph("net")}Trafik simülasyonu</span><div>Terminal <i>→</i> Access Server <i>→</i> Trade · ${tradeDown ? "Geçişte" : cityNames[Number(state.backup[0])]}</div><div>History · ${historyDown ? "Geçişte" : cityNames[Number(state.backup[1])]}</div></div>
 ${progressBars(state, c.time ?? state.now)}
 <section class="panel op-selection"><div class="op-chosen"><strong>SEÇİLİ BAĞLANTI</strong><div class="op-row">${tile(g.i)}<div><b>${g.name}</b><small>${g.group.map((m) => m.name).join(", ")}</small></div></div></div>
 ${info.map(([label, value]) => `<div><small>${label}</small><b>${value}</b></div>`).join("")}
 <div class="op-trend">${plot(g.history, "rate", c.period, false, "var(--gold)")}</div>${link(1, "LP Monitoring", "pulse")}</section></div>`;
}
export function risk(c) {
    const { state, markets, active } = c;
    const { rows, long, short, gross, net, stale } = exposure(state.positions, markets, active);
    const pnl = state.account.floating;
    const ratio = (n) => (gross ? (n / gross) * 100 : 0);
    const pct = (n) => "%" + num(ratio(n), 1);
    const first = rows[0];
    const titles = [
        "Sembol",
        "Long lot",
        "Short lot",
        "Net lot",
        "Net tutar (USD)",
        "Brüt risk payı",
        "Müşteri K/Z (USD)",
    ];
    const head = `<div class="ophead"><h1>Risk Dashboard</h1><span class="spacer"></span><span class="op-account">${glyph("user")}Demo Hesap <b>USD</b></span></div>`;
    const summary = `<div class="op-riskcards"><section class="panel"><div class="cardTitle"><h2>${glyph("risk")}Müşteri riski</h2><span>${state.positions.length} açık pozisyon</span></div>
 <div class="op-overview"><div><span>Toplam açık kâr / zarar</span><strong class="${tone(pnl)}">${signed(pnl)} <small>USD</small></strong><span>${rows.length} sembol</span></div><div>${line("Brüt risk", num(gross / 100))}${line("Net risk", `<span class="${tone(net)}">${signed(net / 100)}</span>`)}${line("En yüksek pay", first ? first.m.name + " &nbsp; " + pct(first.gross) : "—")}</div></div></section>
 <section class="panel"><div class="cardTitle"><h2>${glyph("swap")}Net pozisyon yönü</h2><span>USD</span></div><div class="op-directions"><div><b>Long</b><b>Short</b></div><div><strong class="up">${num(long / 100)}</strong><strong class="dn">${num(short / 100)}</strong></div><div class="dir-track"><i style="width:${ratio(long)}%"></i><i style="width:${ratio(short)}%"></i></div><div><span>${pct(long)}</span><span>${pct(short)}</span></div></div></section></div>`;
    const body = rows
        .map((r) => `<div class="op-riskrow"><div class="op-identity">${tile(r.m.lp)}<div><b>${r.m.name}</b><small>${providers[r.m.lp]}${r.stale ? " · Son fiyat" : ""}</small></div></div>
 <span>${num(r.buy)}</span><span>${num(r.sell)}</span><b class="${tone(r.net)}">${signed(r.net)}</b><span>${signed(r.usd / 100)}</span><span class="risk-share"><i><u style="width:${ratio(r.gross)}%"></u></i>${pct(r.gross)}</span><b class="${tone(r.pnl)}">${signed(r.pnl / 100)}</b></div>`)
        .join("");
    return (head +
        summary +
        `<section class="panel op-exposures"><div class="cardTitle"><h2>${glyph("risk")}Sembol bazında risk</h2><span>${stale ? "Bazı tutarlar son bilinen fiyatla hesaplandı" : "Açık pozisyonlar"}</span></div>${rows.length ? `<div class="op-risk-scroll"><div class="op-riskrow op-labels">${titles.map((v) => `<span>${v}</span>`).join("")}</div>${body}<div class="op-riskrow op-riskfoot"><b>Toplam</b><b class="${tone(net)}">${signed(net / 100)}</b><b>%100</b><b class="${tone(pnl)}">${signed(pnl)}</b></div></div>` : `<div class="op-empty">${glyph("risk")}<h2>Açık pozisyon yok</h2><p>Demo hesabında işlem açtığında sembol bazında risk burada görünecek.</p><button class="secondary" data-action="terminal">Terminali aç</button></div>`}</section>`);
}
// Public journal labels also cover older sessions that stored internal routing names.
export function journalSource(source, ops) {
    switch (source) {
        case "Trade":
            return ops ? source : "İşlem bağlantısı";
        case "History":
            return ops ? source : "İşlem geçmişi";
        case "Hesap":
        case "Gateway":
        case "Risk":
        case "WebSocket-LP":
            return source;
        default:
            return "İşlem";
    }
}
