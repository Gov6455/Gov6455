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
    ivory: {
      starWarm: [185, 90, 30],
      starCool: [90, 74, 58],
      ringOuter: "rgba(56, 42, 30, 0.16)",
      ringInner: "rgba(185, 90, 30, 0.3)",
      bead: "#b95a1e",
      ctaStops: ["rgba(255, 224, 178, 0.62)", "rgba(210, 108, 42, 0.28)", "rgba(255, 255, 255, 0.08)"],
      ctaRing: "rgba(255, 224, 178, 0.2)",
      ctaStroke: "rgba(255, 236, 204, 0.42)"
    },
    crimson: {
      starWarm: [255, 193, 59],
      starCool: [255, 150, 130],
      ringOuter: "rgba(255, 193, 59, 0.16)",
      ringInner: "rgba(226, 77, 38, 0.36)",
      bead: "#ffc13b",
      ctaStops: ["rgba(255, 208, 92, 0.6)", "rgba(226, 77, 38, 0.3)", "rgba(255, 255, 255, 0.08)"],
      ctaRing: "rgba(255, 208, 92, 0.18)",
      ctaStroke: "rgba(255, 225, 155, 0.38)"
    },
    emerald: {
      starWarm: [232, 198, 124],
      starCool: [176, 232, 212],
      ringOuter: "rgba(176, 232, 212, 0.16)",
      ringInner: "rgba(232, 198, 124, 0.32)",
      bead: "#e8c67c",
      ctaStops: ["rgba(232, 198, 124, 0.56)", "rgba(43, 182, 134, 0.26)", "rgba(255, 255, 255, 0.08)"],
      ctaRing: "rgba(232, 198, 124, 0.18)",
      ctaStroke: "rgba(232, 198, 124, 0.36)"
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
    mono: {
      starWarm: [244, 244, 246],
      starCool: [161, 161, 170],
      ringOuter: "rgba(244, 244, 246, 0.12)",
      ringInner: "rgba(212, 212, 216, 0.28)",
      bead: "#f4f4f6",
      ctaStops: ["rgba(244, 244, 246, 0.52)", "rgba(161, 161, 170, 0.24)", "rgba(255, 255, 255, 0.06)"],
      ctaRing: "rgba(244, 244, 246, 0.16)",
      ctaStroke: "rgba(244, 244, 246, 0.32)"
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
    champagne: {
      starWarm: [245, 213, 198],
      starCool: [230, 179, 163],
      ringOuter: "rgba(245, 213, 198, 0.16)",
      ringInner: "rgba(230, 179, 163, 0.34)",
      bead: "#f5d5c6",
      ctaStops: ["rgba(245, 213, 198, 0.56)", "rgba(214, 146, 128, 0.28)", "rgba(255, 255, 255, 0.08)"],
      ctaRing: "rgba(245, 213, 198, 0.18)",
      ctaStroke: "rgba(245, 213, 198, 0.36)"
    },
    bronze: {
      starWarm: [236, 208, 165],
      starCool: [212, 154, 88],
      ringOuter: "rgba(236, 208, 165, 0.14)",
      ringInner: "rgba(212, 154, 88, 0.32)",
      bead: "#ecd0a5",
      ctaStops: ["rgba(236, 208, 165, 0.56)", "rgba(182, 120, 58, 0.28)", "rgba(255, 255, 255, 0.08)"],
      ctaRing: "rgba(236, 208, 165, 0.18)",
      ctaStroke: "rgba(236, 208, 165, 0.36)"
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
      const isLight = (document.documentElement.dataset.theme || "midnight") === "ivory";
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
