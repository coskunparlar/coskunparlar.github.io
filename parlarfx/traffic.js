const travel = [870, 710, 625, 710, 870, 670, 565, 670, 565, 480];
const handoff = 90;
// Use a bounded, monotonic scale. The base speed corresponds to 10 accepted ticks/s.
// A 4x ceiling keeps bursts legible without treating a round trip as measured latency.
export function quotePace(rate) {
    if (!Number.isFinite(rate) || rate <= 0)
        return 0;
    const magnitude = Math.sqrt(rate / 10);
    return (4 * magnitude) / (3 + magnitude);
}
function duration(lane, rate) {
    // Latch speed at each hop so packets never jump backwards when the rate drops.
    return travel[lane] / (0.4 + 0.6 * quotePace(rate));
}
export function paceRails(container) {
    for (const rail of container.querySelectorAll(".net-line.quotes.active[data-ticks]")) {
        const pace = quotePace(Number(rail.dataset.ticks));
        const paths = rail.querySelectorAll(".net-runner,.net-head");
        for (const path of paths) {
            if (typeof path.getAnimations !== "function") {
                path.style.animationDuration = pace > 0 ? `${0.62 / pace}s` : "";
                continue;
            }
            for (const animation of path.getAnimations()) {
                // Avoid restarting the stroke sequence when the rolling counter changes.
                if (animation.playbackRate !== pace) {
                    if (typeof animation.updatePlaybackRate === "function")
                        animation.updatePlaybackRate(pace);
                    else
                        animation.playbackRate = pace;
                }
            }
        }
    }
}
export class PacketStream {
    previous = [];
    sent = [];
    lastRelay = -Infinity;
    city = -1;
    total = 0;
    packets = [];
    clear() {
        this.previous = [];
        this.sent = [];
        this.lastRelay = -Infinity;
        this.packets = [];
        this.city = -1;
        this.total = 0;
    }
    update(sources, city, now, selected) {
        if (this.city !== city) {
            this.clear();
            this.city = city;
        }
        this.total = sources.reduce((sum, s) => sum + (s.on ? s.rate : 0), 0);
        this.packets = this.packets.filter((p) => sources[p.from]?.on);
        sources.forEach((s, i) => {
            const before = this.previous[i];
            this.previous[i] = s.count;
            if (!s.on) {
                this.sent[i] = -Infinity;
                return;
            }
            // Higher throughput adds density, with a cap so each packet remains legible.
            const cooldown = Math.max(240, 840 / (1 + Math.sqrt(s.rate) * 0.42));
            if (s.rate > 0 &&
                (before === undefined || s.count > before) &&
                now - (this.sent[i] ?? -Infinity) >= cooldown) {
                this.sent[i] = now;
                this.packets.push({
                    lane: i,
                    from: i,
                    at: now,
                    city,
                    leg: 0,
                    duration: duration(i, s.rate),
                });
            }
        });
        this.advance(now, selected);
    }
    advance(now, selected) {
        const next = [];
        const incoming = [];
        for (const packet of this.packets) {
            const end = packet.at + packet.duration;
            if (now < end) {
                next.push(packet);
                continue;
            }
            if (now - end > 250)
                continue;
            if (packet.leg === 0)
                incoming.push(packet);
            if (packet.leg === 2)
                next.push({
                    ...packet,
                    leg: 3,
                    lane: 9,
                    at: end + handoff,
                    duration: duration(9, this.total),
                });
            if (packet.leg === 1)
                next.push({
                    ...packet,
                    leg: 2,
                    lane: packet.lane + 1,
                    duration: duration(packet.lane + 1, this.total),
                    at: end + handoff,
                });
        }
        // Bursts arriving together share one downstream pulse. Prefer the highlighted source.
        const first = incoming.find((p) => p.from === selected) ?? incoming[0];
        if (first &&
            now - this.lastRelay >= (first.from === selected ? 135 : 230)) {
            this.lastRelay = now;
            next.push({
                ...first,
                lane: 5 + first.city * 2,
                duration: duration(5 + first.city * 2, this.total),
                at: now + handoff,
                leg: 1,
            });
        }
        this.packets = next;
    }
}
function samples(wire) {
    const len = wire.getTotalLength(), swap = wire.parentElement?.hasAttribute("transform");
    const points = [];
    const n = Math.max(1, Math.ceil(len * 1.5));
    for (let i = 0; i <= n; i++) {
        const p = wire.getPointAtLength((i * len) / n);
        points.push(swap ? { x: p.y, y: p.x } : { x: p.x, y: p.y });
    }
    return points;
}
export class Traffic {
    stream = new PacketStream();
    panel;
    brush;
    paths = [];
    frame = 0;
    selected = -1;
    lastDraw = -Infinity;
    compact = false;
    stop() {
        if (this.frame)
            cancelAnimationFrame(this.frame);
        this.frame = 0;
        this.stream.clear();
        this.wipe();
        this.panel = undefined;
        this.brush = undefined;
        this.paths = [];
    }
    wipe() {
        if (this.panel && this.brush)
            this.brush.clearRect(0, 0, this.panel.width, this.panel.height);
    }
    refresh(container, c, compact) {
        if (c.offline || c.paused || document.hidden) {
            this.stop();
            return;
        }
        paceRails(container);
        const panel = container.querySelector(".op-traffic");
        if (!panel)
            return;
        if (panel !== this.panel || this.compact !== compact) {
            this.stop();
            const wires = [
                ...container.querySelectorAll("path[data-lane]"),
            ].sort((a, b) => Number(a.dataset.lane) - Number(b.dataset.lane));
            const brush = panel.getContext("2d");
            if (wires.length !== travel.length || !brush)
                return;
            this.compact = compact;
            this.paths = Array.from(wires, samples);
            this.panel = panel;
            this.brush = brush;
        }
        this.selected = c.selected;
        const sources = c.groups.slice(0, 5).map((g) => ({
            on: g.on && g.live.length > 0,
            count: g.group.reduce((n, m) => n + m.tickCount, 0),
            rate: g.rate,
        }));
        this.stream.update(sources, Number(c.state.backup[0]), performance.now(), c.selected);
        if (!this.frame && this.stream.packets.length)
            this.frame = requestAnimationFrame(this.paint);
        if (!this.stream.packets.length)
            this.wipe();
    }
    paint = (now) => {
        this.frame = 0;
        const ctx = this.brush, panel = this.panel;
        if (!ctx || !panel || !panel.isConnected || document.hidden) {
            this.stop();
            return;
        }
        if (now - this.lastDraw >= 1000 / 50) {
            this.lastDraw = now;
            this.stream.advance(now, this.selected);
            this.wipe();
            const scaleX = 2, scaleY = 2;
            const unit = Math.min(scaleX, scaleY);
            for (const p of this.stream.packets) {
                const phase = (now - p.at) / p.duration;
                if (phase < 0)
                    continue;
                const path = this.paths[p.lane];
                const at = (t) => path[Math.round(Math.min(1, Math.max(0, t)) * (path.length - 1))];
                const head = at(phase), selected = p.from === this.selected;
                const rgb = document.documentElement.dataset.theme === "light"
                    ? selected
                        ? "0,95,78"
                        : "0,143,115"
                    : selected
                        ? "99,255,220"
                        : "22,238,207";
                const rgba = (a) => `rgba(${rgb},${a})`;
                const x = head.x * scaleX, y = head.y * scaleY;
                const radius = (selected ? 4 : 3.25) * unit;
                // Trace the tail along the actual rounded cable, including narrow screen turns.
                ctx.lineCap = "round";
                for (let j = 12; j > 0; j--) {
                    const b = at(phase - (j - 1) * 0.018), a = at(phase - j * 0.018);
                    ctx.beginPath();
                    ctx.moveTo(a.x * scaleX, a.y * scaleY);
                    ctx.lineTo(b.x * scaleX, b.y * scaleY);
                    ctx.strokeStyle = rgba((13 - j) / 14);
                    ctx.lineWidth = radius * (1.46 - j * 0.095);
                    ctx.stroke();
                }
                const halo = ctx.createRadialGradient(x, y, 0, x, y, radius * 3.5);
                halo.addColorStop(0, rgba(0.96));
                halo.addColorStop(0.34, rgba(0.54));
                halo.addColorStop(1, rgba(0));
                ctx.fillStyle = halo;
                ctx.fillRect(x - 4 * radius, y - 4 * radius, 8 * radius, 8 * radius);
                ctx.beginPath();
                ctx.arc(x, y, radius, 0, 2 * Math.PI);
                ctx.fillStyle = rgba(1);
                ctx.fill();
                ctx.beginPath();
                ctx.arc(x, y, radius * 0.61, 0, 2 * Math.PI);
                ctx.fillStyle = "#ffffff";
                ctx.fill();
                if (phase > 0.74) {
                    const dest = at(1), t = (phase - 0.74) / 0.26;
                    ctx.beginPath();
                    ctx.arc(dest.x * scaleX, dest.y * scaleY, unit * (3 + 8 * t), 0, 2 * Math.PI);
                    ctx.strokeStyle = rgba(0.74 * (1 - t));
                    ctx.lineWidth = unit * 1.5;
                    ctx.stroke();
                }
            }
        }
        if (this.stream.packets.length)
            this.frame = requestAnimationFrame(this.paint);
    };
}
