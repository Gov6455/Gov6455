/* =====================================================================
   @ilovevisnagar — Lightweight Atmospheric Canvas Layers
   Hero: Nocturnal starfield + orbiting brushed-gold rings (Pellucid vibe)
   CTA:  Slowly rotating faceted 4-point brass star (Syntico vibe)
   Auto-pauses offscreen and honors prefers-reduced-motion.
   ===================================================================== */

(function () {
  const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const THEME_CANVAS_COLORS = {
    midnight: {
      starWarm: [255, 219, 163],
      starCool: [232, 238, 250],
      ringOuter: "rgba(207, 216, 230, 0.14)",
      ringInner: "rgba(245, 185, 66, 0.28)",
      bead: "#ffdba3",
      ctaStops: ["rgba(255, 219, 163, 0.58)", "rgba(242, 124, 36, 0.26)", "rgba(255, 255, 255, 0.08)"],
      ctaRing: "rgba(255, 219, 163, 0.16)",
      ctaStroke: "rgba(255, 232, 194, 0.35)"
    },
    ocean: {
      starWarm: [125, 211, 252],
      starCool: [219, 239, 255],
      ringOuter: "rgba(186, 230, 253, 0.15)",
      ringInner: "rgba(56, 189, 248, 0.34)",
      bead: "#7dd3fc",
      ctaStops: ["rgba(125, 211, 252, 0.58)", "rgba(14, 165, 233, 0.28)", "rgba(255, 255, 255, 0.08)"],
      ctaRing: "rgba(125, 211, 252, 0.2)",
      ctaStroke: "rgba(186, 230, 253, 0.4)"
    },
    sunset: {
      starWarm: [254, 218, 117],
      starCool: [250, 126, 30],
      ringOuter: "rgba(214, 41, 118, 0.26)",
      ringInner: "rgba(254, 218, 117, 0.36)",
      bead: "#feda75",
      ctaStops: ["rgba(254, 218, 117, 0.62)", "rgba(214, 41, 118, 0.34)", "rgba(150, 47, 191, 0.14)"],
      ctaRing: "rgba(254, 218, 117, 0.22)",
      ctaStroke: "rgba(255, 230, 168, 0.4)"
    },
    aurora: {
      starWarm: [52, 211, 153],
      starCool: [56, 189, 248],
      ringOuter: "rgba(56, 189, 248, 0.22)",
      ringInner: "rgba(52, 211, 153, 0.34)",
      bead: "#6ee7b7",
      ctaStops: ["rgba(110, 231, 183, 0.58)", "rgba(20, 184, 166, 0.34)", "rgba(56, 189, 248, 0.16)"],
      ctaRing: "rgba(56, 189, 248, 0.22)",
      ctaStroke: "rgba(167, 243, 208, 0.42)"
    },
    prism: {
      starWarm: [251, 191, 36],
      starCool: [6, 182, 212],
      ringOuter: "rgba(236, 72, 153, 0.28)",
      ringInner: "rgba(251, 191, 36, 0.34)",
      bead: "#fbbf24",
      ctaStops: ["rgba(251, 191, 36, 0.6)", "rgba(236, 72, 153, 0.34)", "rgba(6, 182, 212, 0.2)"],
      ctaRing: "rgba(6, 182, 212, 0.24)",
      ctaStroke: "rgba(253, 230, 138, 0.42)"
    },
    tropical: {
      starWarm: [251, 191, 36],
      starCool: [45, 212, 191],
      ringOuter: "rgba(255, 107, 107, 0.26)",
      ringInner: "rgba(45, 212, 191, 0.34)",
      bead: "#ff9275",
      ctaStops: ["rgba(251, 191, 36, 0.58)", "rgba(255, 107, 107, 0.36)", "rgba(45, 212, 191, 0.18)"],
      ctaRing: "rgba(45, 212, 191, 0.22)",
      ctaStroke: "rgba(255, 214, 184, 0.42)"
    }
  };

  function getPalette() {
    const t = document.documentElement.dataset.theme || "midnight";
    return THEME_CANVAS_COLORS[t] || THEME_CANVAS_COLORS.midnight;
  }

  function initHeroOrbit() {
    const canvas = document.getElementById("hero-orbit-canvas");
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext("2d");

    let w = 0;
    let h = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let visible = true;
    let pointerX = 0;
    let pointerY = 0;

    const stars = Array.from({ length: 58 }, (_, i) => ({
      x: Math.random(),
      y: Math.random() * 0.85,
      r: 0.7 + Math.random() * 1.4,
      twinkle: Math.random() * Math.PI * 2,
      speed: 0.008 + Math.random() * 0.016,
      warm: i % 5 === 0
    }));

    function resize() {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw(t) {
      const pal = getPalette();
      const isLight = false;
      ctx.clearRect(0, 0, w, h);

      // Subtle starfield / dust motes
      for (const s of stars) {
        const alpha = (isLight ? 0.16 : 0.25) + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.001 * s.speed * 100 + s.twinkle));
        const rgb = s.warm ? pal.starWarm : pal.starCool;
        ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(s.warm ? alpha : alpha * 0.75).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * w + pointerX * 10, s.y * h + pointerY * 8, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Orbiting gyroscope rings positioned behind right card
      const cx = w > 900 ? w * 0.74 + pointerX * 16 : w * 0.5;
      const cy = w > 900 ? h * 0.48 + pointerY * 12 : h * 0.62;
      const baseR = Math.min(w, h) * (w > 900 ? 0.34 : 0.42);
      const angle = t * 0.00022;

      ctx.save();
      ctx.translate(cx, cy);

      ctx.save();
      ctx.rotate(-0.38 + angle * 0.4);
      ctx.scale(1, 0.34);
      ctx.strokeStyle = pal.ringOuter;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 1.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.rotate(0.45 - angle * 0.65);
      ctx.scale(1, 0.4);
      ctx.strokeStyle = pal.ringInner;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, 0, baseR, 0, Math.PI * 2);
      ctx.stroke();

      const bx = Math.cos(angle * 3.2) * baseR;
      const by = Math.sin(angle * 3.2) * baseR;
      ctx.fillStyle = pal.bead;
      ctx.beginPath();
      ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("themechange", () => draw(performance.now()));
    window.addEventListener("pointermove", (e) => {
      pointerX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 1.2;
      pointerY = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 1.2;
    }, { passive: true });

    const observer = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    }, { threshold: 0.05 });
    observer.observe(canvas);

    draw(0);
    if (!prefersReduced) {
      let rafId = 0;
      const loop = (t) => {
        if (visible) draw(t);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      window.addEventListener("pagehide", () => cancelAnimationFrame(rafId));
    }
  }

  function initCtaStar() {
    const canvas = document.getElementById("cta-star-canvas");
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext("2d");

    let w = 0;
    let h = 0;
    let visible = false;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.58;
      const cy = h * 0.5;
      const R = Math.min(w, h) * 0.42;
      const r = R * 0.28;
      const rot = t * 0.0002;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);

      const pal = getPalette();
      const grad = ctx.createLinearGradient(-R, -R, R, R);
      grad.addColorStop(0, pal.ctaStops[0]);
      grad.addColorStop(0.5, pal.ctaStops[1]);
      grad.addColorStop(1, pal.ctaStops[2]);

      // Outer wireframe halo
      ctx.strokeStyle = pal.ctaRing;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.92, 0, Math.PI * 2);
      ctx.stroke();

      // 4-point faceted star
      ctx.fillStyle = grad;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? R : r;
        const a = (i * Math.PI) / 4;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = pal.ctaStroke;
      ctx.stroke();

      ctx.restore();
    }

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("themechange", () => draw(performance.now()));
    const observer = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? false;
    }, { threshold: 0.05 });
    observer.observe(canvas);

    draw(0);
    if (!prefersReduced) {
      let rafId = 0;
      const loop = (t) => {
        if (visible) draw(t);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
      window.addEventListener("pagehide", () => cancelAnimationFrame(rafId));
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    initHeroOrbit();
    initCtaStar();
  });
})();
