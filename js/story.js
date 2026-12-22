/* =====================================================================
   @ilovevisnagar — Phase 1 cinematic polish + "The Visnagar Story"
   - Lightweight preloader, scroll progress bar, desktop cursor glow
   - Scroll reveal for sections/cards (re-scans on app re-render)
   - Scroll-driven Three Darwaja gate opening
   - Sticky chapter rail, smooth chapter jumps, 2.5D parallax
   No WebGL. Honors prefers-reduced-motion. Mobile gets calm fallbacks.
   ===================================================================== */

(function () {
  "use strict";

  const doc = document.documentElement;
  const reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const finePointer = !!(window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches);
  const mobileMQ = window.matchMedia ? window.matchMedia("(max-width: 760px)") : { matches: false };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const $ = (id) => document.getElementById(id);

  /* ---------------- 1. Lightweight preloader ---------------- */
  const preloader = $("ilv-preloader");
  if (preloader) {
    if (reduced) {
      preloader.remove();
    } else {
      const started = performance.now();
      let dismissed = false;
      const dismiss = () => {
        if (dismissed) return;
        dismissed = true;
        const wait = Math.max(0, 620 - (performance.now() - started));
        setTimeout(() => {
          preloader.classList.add("is-done");
          setTimeout(() => preloader.remove(), 700);
        }, wait);
      };
      if (document.readyState === "complete") dismiss();
      else window.addEventListener("load", dismiss, { once: true });
      setTimeout(dismiss, 1400); // failsafe if a remote image hangs
    }
  }

  /* ---------------- 2. Scroll progress bar ---------------- */
  const progress = document.createElement("div");
  progress.className = "scroll-progress";
  progress.setAttribute("aria-hidden", "true");
  document.body.appendChild(progress);

  /* ---------------- 3. Desktop cursor glow ---------------- */
  if (!reduced && finePointer) {
    const glow = document.createElement("div");
    glow.className = "cursor-glow";
    glow.setAttribute("aria-hidden", "true");
    const dot = document.createElement("div");
    dot.className = "cursor-dot";
    dot.setAttribute("aria-hidden", "true");
    document.body.append(glow, dot);

    let tx = window.innerWidth / 2;
    let ty = window.innerHeight / 2;
    let gx = tx;
    let gy = ty;
    let dx = tx;
    let dy = ty;
    let raf = null;
    let active = false;

    const renderCursor = () => {
      gx += (tx - gx) * 0.12;
      gy += (ty - gy) * 0.12;
      dx += (tx - dx) * 0.34;
      dy += (ty - dy) * 0.34;
      glow.style.transform = `translate3d(${gx.toFixed(2)}px, ${gy.toFixed(2)}px, 0)`;
      dot.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
      const moving =
        Math.abs(tx - gx) > 0.25 || Math.abs(ty - gy) > 0.25 ||
        Math.abs(tx - dx) > 0.25 || Math.abs(ty - dy) > 0.25;
      raf = moving ? requestAnimationFrame(renderCursor) : null;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(renderCursor);
    };

    window.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      tx = e.clientX;
      ty = e.clientY;
      if (!active) {
        active = true;
        gx = dx = tx;
        gy = dy = ty;
        doc.classList.add("has-cursor-glow");
      }
      kick();
    }, { passive: true });

    doc.addEventListener("pointerover", (e) => {
      const hot = e.target && e.target.closest &&
        e.target.closest('a, button, .story-door, [role="button"], input, select, textarea, label');
      glow.classList.toggle("is-hover", !!hot);
      dot.classList.toggle("is-hover", !!hot);
      if (hot) kick();
    }, { passive: true });

    const hideCursor = () => {
      active = false;
      doc.classList.remove("has-cursor-glow");
    };
    doc.addEventListener("mouseleave", hideCursor);
    window.addEventListener("blur", hideCursor);
  }

  /* ---------------- 4. Gate embers ---------------- */
  const embersHost = $("gate-embers");
  if (embersHost && !reduced) {
    const count = mobileMQ.matches ? 10 : 18;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const s = document.createElement("span");
      const size = (3 + Math.random() * 3.4).toFixed(1);
      s.style.setProperty("--x", (6 + Math.random() * 88).toFixed(1) + "%");
      s.style.setProperty("--s", size + "px");
      s.style.setProperty("--dur", (6.5 + Math.random() * 6).toFixed(2) + "s");
      s.style.setProperty("--del", (-Math.random() * 12).toFixed(2) + "s");
      s.style.setProperty("--drift", (Math.random() * 90 - 45).toFixed(0) + "px");
      frag.appendChild(s);
    }
    embersHost.appendChild(frag);
  }

  /* ---------------- 5. Scroll-driven gate + chapter parallax ---------------- */
  const gate = $("story-gate");
  const chapters = Array.from(document.querySelectorAll(".story-chapter"));
  const chapterLayers = chapters.map((ch) => ({
    el: ch,
    layers: Array.from(ch.querySelectorAll("[data-parallax]"))
  }));

  function updateScrollEffects() {
    const scrollY = window.scrollY || doc.scrollTop || 0;
    const vh = window.innerHeight || doc.clientHeight || 1;
    const max = Math.max(1, doc.scrollHeight - vh);
    progress.style.setProperty("--scroll-p", clamp(scrollY / max, 0, 1).toFixed(4));

    if (gate && !gate.hidden && !gate.closest("[hidden]")) {
      const rect = gate.getBoundingClientRect();
      const total = gate.offsetHeight - vh;
      if (total > 0) {
        const p = clamp(-rect.top / total, 0, 1);
        gate.style.setProperty("--gate-p", p.toFixed(4));
      }
    }

    if (!reduced) {
      const amp = mobileMQ.matches ? 90 : 165;
      for (const item of chapterLayers) {
        const rect = item.el.getBoundingClientRect();
        if (rect.bottom < -120 || rect.top > vh + 120) continue;
        const off = ((rect.top + rect.height / 2) - vh / 2) / vh;
        for (const layer of item.layers) {
          const speed = parseFloat(layer.dataset.parallax) || 0.08;
          const y = -off * speed * amp;
          layer.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
        }
      }
    }
  }

  let scrollRaf = null;
  function onScroll() {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = null;
      updateScrollEffects();
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  document.addEventListener("ilv:rendered", onScroll);
  updateScrollEffects();

  /* ---------------- 5b. Gate "enter" button ---------------- */
  const gateEnterBtn = $("gate-enter-btn");
  if (gateEnterBtn && gate) {
    gateEnterBtn.addEventListener("click", () => {
      const entry = gate.closest("[data-section]") || gate;
      let next = entry.nextElementSibling;
      while (next && next.hidden) next = next.nextElementSibling;
      if (!next) return;
      const top = next.getBoundingClientRect().top + (window.scrollY || 0) - 14;
      window.scrollTo({ top: Math.max(0, top), behavior: reduced ? "auto" : "smooth" });
    });
  }

  /* ---------------- 6. Chapter rail + smooth chapter jumps ---------------- */
  const railBtns = Array.from(document.querySelectorAll(".story-rail-btn"));
  const setActiveChapter = (id) => {
    railBtns.forEach((btn) => btn.classList.toggle("is-active", btn.dataset.storyTarget === id));
  };

  const scrollToChapter = (target) => {
    if (!target) return;
    const top = target.getBoundingClientRect().top + (window.scrollY || 0) - 92;
    window.scrollTo({ top: Math.max(0, top), behavior: reduced ? "auto" : "smooth" });
    setActiveChapter(target.id);
  };

  railBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      scrollToChapter($(btn.dataset.storyTarget));
    });
  });

  document.querySelectorAll('.story-door[href^="#"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      const target = $(link.getAttribute("href").slice(1));
      if (!target) return;
      e.preventDefault();
      scrollToChapter(target);
      if (window.history && history.replaceState) history.replaceState(null, "", "#" + target.id);
    });
  });

  if (chapters.length && "IntersectionObserver" in window) {
    const railIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) setActiveChapter(en.target.id);
      });
    }, { rootMargin: "-42% 0px -48% 0px", threshold: 0 });
    chapters.forEach((ch) => railIO.observe(ch));
    setActiveChapter(chapters[0].id);
  }

  /* ---------------- 7. Reveal on scroll ---------------- */
  const REVEAL_SELECTORS = [
    ".story-head > *",
    ".story-door",
    ".story-chapter-visual",
    ".story-chapter-copy > *",
    ".process-card",
    ".story-cta",
    ".story-process .section-head-split > *",
    "#live-reels .section-head-split",
    "#live-reels .reel-card",
    "#statement-section .metric-cell",
    "#promotions .section-head-split",
    "#promotions .promo-card",
    "#packages .section-head-split",
    "#packages .package-card",
    "#book .book-info > *",
    "#book .booking-form"
  ].join(",");

  let revealIO = null;
  if (!reduced && "IntersectionObserver" in window) {
    doc.classList.add("ilv-anim");
    revealIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        revealIO.unobserve(el);
        el.classList.add("is-in");
        const delay = parseFloat(el.style.getPropertyValue("--rv-delay")) || 0;
        // Clean up after the transition so hover transforms work normally again
        el._rvTimer = setTimeout(() => {
          el.classList.remove("ilv-reveal", "is-in");
          el.style.removeProperty("--rv-delay");
          el.dataset.rvDone = "1";
        }, 900 + delay);
      });
    }, { rootMargin: "0px 0px -7% 0px", threshold: 0.06 });
  }

  function markReveals() {
    if (!revealIO) return;
    const nodes = document.querySelectorAll(REVEAL_SELECTORS);
    const cardCounters = {};
    nodes.forEach((el) => {
      if (el.dataset.rvDone || el.classList.contains("ilv-reveal")) return;
      if (el.closest("[hidden]")) return;
      const group = el.matches(".reel-card") ? "reel"
        : el.matches(".promo-card") ? "promo"
        : el.matches(".package-card") ? "package"
        : el.matches(".metric-cell") ? "metric"
        : el.matches(".story-door") ? "door"
        : el.matches(".process-card") ? "process"
        : el.matches(".story-chapter-visual") ? "visual"
        : "copy";
      let idx = cardCounters[group] || 0;
      cardCounters[group] = idx + 1;
      let delay = 0;
      if (group === "copy") {
        const kids = el.parentElement ? Array.from(el.parentElement.children) : [];
        delay = (kids.indexOf(el) % 4) * 65;
      } else {
        delay = (idx % (group === "process" ? 4 : 3)) * 80;
      }
      el.classList.add("ilv-reveal");
      el.style.setProperty("--rv-delay", delay + "ms");
      revealIO.observe(el);
    });
  }

  document.addEventListener("ilv:rendered", markReveals);
  markReveals();
})();
