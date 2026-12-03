// =========================================================
//  COSMO ARGENTO: stelle con parallasse + scia di metallo liquido
//  e apparizione delle sezioni durante lo scroll.
// =========================================================
(function () {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---------- APPARIZIONE ALLO SCROLL ----------
    const revealTargets = document.querySelectorAll(
        '.title, .subtitle, .timeline-h-item, .skill-group, .lang-card, .card, .contact-section h2, .contact-section p, .contact-buttons'
    );

    if (!reduceMotion && 'IntersectionObserver' in window) {
        document.body.classList.add('js-reveal');
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12 });

        revealTargets.forEach((el, i) => {
            el.classList.add('reveal');
            // Piccolo ritardo a cascata tra elementi vicini
            el.style.transitionDelay = (i % 3) * 0.12 + 's';
            observer.observe(el);
        });
    }

    // ---------- CIELO STELLATO ----------
    const canvas = document.getElementById('cosmos');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let width, height, dpr, stars = [];
    const LAYERS = [
        { count: 0.00012, size: 0.6, speed: 0.04, parallax: 0.05 }, // lontane
        { count: 0.00006, size: 1.0, speed: 0.08, parallax: 0.12 }, // medie
        { count: 0.00002, size: 1.5, speed: 0.14, parallax: 0.22 }  // vicine
    ];

    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        stars = [];
        LAYERS.forEach((layer, l) => {
            const n = Math.round(width * height * layer.count);
            for (let i = 0; i < n; i++) {
                stars.push({
                    x: Math.random() * width,
                    y: Math.random() * height,
                    r: layer.size * (0.6 + Math.random() * 0.6),
                    layer: l,
                    phase: Math.random() * Math.PI * 2,
                    twinkle: 0.5 + Math.random() * 1.5,
                    blue: Math.random() < 0.15
                });
            }
        });
    }

    // ---------- SCIA D'ARGENTO ----------
    let comet = null;
    let nextComet = performance.now() + 2500;

    function spawnComet() {
        const fromLeft = Math.random() < 0.5;
        const startY = height * (0.08 + Math.random() * 0.35);
        const endY = startY + height * (0.15 + Math.random() * 0.25);
        comet = {
            x0: fromLeft ? -120 : width + 120,
            y0: startY,
            x1: fromLeft ? width + 120 : -120,
            y1: endY,
            t: 0,
            duration: 2600 + Math.random() * 1400, // ms per attraversare lo schermo
            size: 2.2 + Math.random() * 1.2,       // piccola = in lontananza
            trail: []
        };
    }

    function drawComet(dt) {
        comet.t += dt / comet.duration;
        const e = comet.t;
        const x = comet.x0 + (comet.x1 - comet.x0) * e;
        const y = comet.y0 + (comet.y1 - comet.y0) * e;
        comet.trail.unshift({ x, y });
        if (comet.trail.length > 70) comet.trail.pop();

        // Scia: argento vicino alla testa, azzurro che svanisce in coda
        for (let i = 1; i < comet.trail.length; i++) {
            const p0 = comet.trail[i - 1];
            const p1 = comet.trail[i];
            const k = 1 - i / comet.trail.length;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.lineWidth = comet.size * k * 1.4;
            ctx.lineCap = 'round';
            ctx.strokeStyle = i < 12
                ? `rgba(235, 242, 250, ${0.9 * k})`
                : `rgba(0, 210, 255, ${0.55 * k * k})`;
            ctx.stroke();
        }

        // Testa: un fuso cromato orientato nella direzione del moto
        const angle = Math.atan2(comet.y1 - comet.y0, comet.x1 - comet.x0);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        const len = comet.size * 7;
        const grad = ctx.createLinearGradient(0, -comet.size, 0, comet.size);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.45, '#9fb0c3');
        grad.addColorStop(0.55, '#5d6d80');
        grad.addColorStop(1, '#e8eff8');
        ctx.beginPath();
        ctx.ellipse(0, 0, len, comet.size, 0, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.shadowColor = 'rgba(200, 230, 255, 0.9)';
        ctx.shadowBlur = 14;
        ctx.fill();
        ctx.restore();

        if (comet.t >= 1.15) {
            comet = null;
            nextComet = performance.now() + 7000 + Math.random() * 7000;
        }
    }

    // ---------- WARP (salto nell'iperspazio tra le pagine) ----------
    // warp: 0 = cielo normale, 1 = massima velocità
    let warp = 0, warpTarget = 0, warpRate = 0;

    function setWarp(target, seconds) {
        warpTarget = target;
        warpRate = Math.abs(target - warp) / (seconds * 1000);
    }

    // Uscita (pagina iniziale): accelera
    window.cosmosWarpOut = function (seconds) { setWarp(1, seconds); };

    // Arrivo (main): parte a tutta velocità e rallenta
    const arriving = sessionStorage.getItem('warpArrival') === '1';
    sessionStorage.removeItem('warpArrival');
    if (arriving && !reduceMotion) {
        warp = 1;
        setWarp(0, 1.6);
        document.body.classList.add('warp-arrival');
        setTimeout(() => document.body.classList.remove('warp-arrival'), 1900);
    }

    // ---------- LOOP ----------
    let last = performance.now();

    function frame(now) {
        const dt = Math.min(now - last, 50);
        last = now;
        const scroll = window.scrollY;
        ctx.clearRect(0, 0, width, height);

        if (warp !== warpTarget) {
            const step = warpRate * dt;
            warp = warp < warpTarget ? Math.min(warp + step, warpTarget) : Math.max(warp - step, warpTarget);
        }
        const cx = width / 2, cy = height / 2;
        const ease = warp * warp; // accelera in modo progressivo

        for (const s of stars) {
            const layer = LAYERS[s.layer];
            if (!reduceMotion) s.x -= layer.speed * dt * 0.06;
            if (s.x < -2) s.x = width + 2;

            // Parallasse: le stelle vicine si spostano di più quando scorri
            let y = (s.y - scroll * layer.parallax) % height;
            if (y < 0) y += height;

            const alpha = reduceMotion ? 0.7 : 0.45 + 0.55 * Math.abs(Math.sin(now * 0.001 * s.twinkle + s.phase));
            const color = s.blue ? `rgba(0, 210, 255, ${alpha})` : `rgba(255, 255, 255, ${alpha})`;

            if (ease > 0.002) {
                // Le stelle fuggono dal centro e si allungano in scie
                const dx = s.x - cx, dy = y - cy;
                const dist = Math.hypot(dx, dy) || 1;
                const push = ease * dt * (0.4 + dist / 300) * (1 + s.layer);
                s.x += (dx / dist) * push;
                s.y += (dy / dist) * push;
                const len = ease * (20 + dist * 0.25) * (1 + s.layer * 0.5);
                ctx.beginPath();
                ctx.moveTo(s.x, y);
                ctx.lineTo(s.x - (dx / dist) * len, y - (dy / dist) * len);
                ctx.lineWidth = s.r * (1 + ease);
                ctx.strokeStyle = color;
                ctx.lineCap = 'round';
                ctx.stroke();

                // Uscita dallo schermo: rinasce vicino al centro
                if (s.x < -50 || s.x > width + 50 || y < -50 || y > height + 50) {
                    const a = Math.random() * Math.PI * 2, r = Math.random() * 120;
                    s.x = cx + Math.cos(a) * r;
                    s.y = cy + Math.sin(a) * r + scroll * layer.parallax;
                }
            } else {
                ctx.beginPath();
                ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
                ctx.fillStyle = color;
                ctx.fill();
            }
        }

        if (!reduceMotion && ease < 0.05) {
            if (!comet && now > nextComet) spawnComet();
            if (comet) drawComet(dt);
        }

        requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener('resize', resize);
    requestAnimationFrame(frame);
})();
