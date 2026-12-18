// Phase milestones report work completed, not downloaded bytes.
// While work is pending the fill approaches the next milestone without crossing it.
const phases = {
    prepare: [0.03, 0.18, "İşlem motoru yükleniyor…"],
    runtime: [0.18, 0.64, "İşlem motoru başlatılıyor…"],
    quotes: [0.64, 0.86, "Fiyatlar hazırlanıyor…"],
    session: [0.86, 0.96, "Demo hesabı açılıyor…"],
    server: [0.18, 0.96, "Sunucuya bağlanılıyor…"],
    ready: [1, 1, "Terminal hazır"],
};
export function bootFill(phase, elapsed) {
    const [start, limit] = phases[phase];
    const t = Math.max(0, elapsed);
    return start + (limit - start) * (t / (t + 850));
}
class Splash {
    root = document.getElementById("boot");
    fill = document.getElementById("bootFill");
    text = document.getElementById("bootText");
    clock = document.getElementById("bootTime");
    phase = "prepare";
    entered = 0;
    ticker = 0;
    settled = false;
    constructor() {
        this.draw();
        this.ticker = window.setInterval(() => this.draw(), 90);
    }
    draw() {
        const now = performance.now();
        this.fill.style.transform = `scaleX(${bootFill(this.phase, now - this.entered)})`;
        this.clock.textContent =
            (Math.floor(now / 100) / 10).toFixed(1).replace(".", ",") + " sn";
    }
    stage(phase) {
        if (this.settled)
            return;
        this.phase = phase;
        this.entered = performance.now();
        this.text.textContent = phases[phase][2];
        this.draw();
    }
    finish() {
        if (this.settled)
            return;
        clearInterval(this.ticker);
        const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
        // Keep the prior minimum splash duration on fast boots, and show the last
        // fill only after the engine has sent a usable frame.
        const wait = reduced ? 0 : Math.max(240, 1200 - performance.now());
        this.fill.style.transitionDuration = reduced
            ? "0ms"
            : Math.max(160, wait - 90) + "ms";
        this.stage("ready");
        this.settled = true;
        const reveal = () => {
            this.root.hidden = true;
            this.root.onclick = null;
            for (const el of document.querySelectorAll("header, main"))
                el.inert = false;
        };
        if (!wait)
            return reveal();
        const timer = window.setTimeout(reveal, wait);
        this.root.onclick = () => {
            clearTimeout(timer);
            reveal();
        };
    }
    fail() {
        if (this.settled)
            return;
        this.settled = true;
        clearInterval(this.ticker);
        this.root.classList.add("failed");
        this.text.textContent =
            "Motor yüklenemedi. Sayfayı yenileyerek tekrar dene.";
        this.clock.hidden = true;
        document.getElementById("retry").hidden = false;
    }
}
export const splash = typeof document === "undefined" ? undefined : new Splash();
