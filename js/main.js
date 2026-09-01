/* Ayaan Dewani — portfolio script. No dependencies. */
(() => {
  "use strict";

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  /* ────────────────────────────────────────────────────────
     Data. Edit here; the page renders from these arrays.
     ──────────────────────────────────────────────────────── */
  const EXPERIENCE = [
    {
      id: "cern",
      role: "GPU Systems and Performance Engineering Intern",
      org: "CERN openlab with NVIDIA",
      place: "Geneva, Switzerland",
      start: "2026-06", end: "2026-08", when: "Summer 2026",
      lane: "industry", short: "CERN openlab / NVIDIA",
      bullets: [
        "Prototyped a <em>GPUDirect Storage read path inside CMSSW</em> for the CMS High Level Trigger, replacing a three copy host staging pipeline with direct DMA into registered H100 device buffers. Raw detector ingestion went from 2.5 to 6.3 GB/s NVMe to GPU, a 2.5x speedup.",
        "Designed a <em>zero copy ingestion architecture</em> for trigger data (1.4 MB per event at 2,200 events/s) by mapping every host side touch of the DMA buffer to a device side scan kernel that emits a compact host descriptor, preserving the framework's threading and product lifetime model.",
        "Found the serialized host side bottleneck in a multithreaded pipeline processing 10,000+ events across 32 concurrent streams by instrumenting CMSSW with <em>Perfetto and CUPTI</em> GPU tracing."
      ]
    },
    {
      id: "bu-systems",
      role: "Undergraduate Research Assistant",
      org: "Systems Group, Boston University",
      place: "Boston, USA",
      start: "2025-09", end: null, when: "Sep 2025 to present",
      lane: "research", short: "BU Systems Group",
      bullets: [
        "Engineered a unified, parameterized <em>load generator for memcached</em> that adjusts workloads at runtime over IPC with under 2 ms update latency, cutting experiment iteration time by 30%."
      ]
    },
    {
      id: "dcb",
      role: "High Performance Computing Intern",
      org: "DCB Bank",
      place: "Mumbai, India",
      start: "2025-05", end: "2025-08", when: "May to Aug 2025",
      lane: "industry", short: "DCB Bank",
      bullets: [
        "Accelerated financial simulation throughput <em>3x</em>, reaching 95% of peak on an RTX A6000, by rewriting CUDA kernels around coalesced memory access and better data layout.",
        "Scaled simulations to a <em>multi node GPU cluster</em>, improving end to end throughput 45% across 4 GPUs with NCCL collectives and by overlapping inter node communication with compute.",
        "Improved GPU utilization 20%, measured with Nsight Systems, by finding and removing warp divergence."
      ]
    },
    {
      id: "h2x",
      role: "AI Research Assistant",
      org: "H2X Lab, Boston University",
      place: "Boston, USA",
      start: "2024-10", end: "2025-05", when: "Oct 2024 to May 2025",
      lane: "research", short: "H2X Lab",
      bullets: [
        "Built autonomous driving simulations in CARLA and PyTorch, and designed an <em>LLM based feedback loop</em> that improved multimodal inference performance by 55%."
      ]
    },
    {
      id: "pgl",
      role: "Research Assistant, Simulation Team Lead",
      org: "Platform Governance Lab, Boston University",
      place: "Boston, USA",
      start: "2024-10", end: "2025-05", when: "Oct 2024 to May 2025",
      lane: "research", short: "Platform Governance Lab",
      bullets: [
        "Led the simulation team building an interactive AI driven marketplace in React and Empirica, and processed large scale experiment data with Hadoop."
      ]
    }
  ];

  const TRACE_EXTRA = [
    { id: "nus", short: "NUS exchange", start: "2026-01", end: "2026-05", lane: "edu" }
  ];

  const DECODE_PHRASES = [
    "A decode step on a small GPU is bandwidth bound: every token has to stream the whole weight matrix through memory, so shrinking the weights is the same thing as going faster.",
    "The CMS Level 1 trigger hands the High Level Trigger about 100,000 events per second, and the HLT has only a few hundred milliseconds per event to decide which ones are worth keeping.",
    "Paged KV cache splits each sequence into fixed size blocks, so forty concurrent 2048 token sequences can share device memory without fragmentation.",
    "Grouped query attention with an 8 to 1 ratio shares each key and value head across eight query heads, which cuts the cache eight fold."
  ];
  const DECODE_RATES = { fp16: 42, int4: 103 };

  /* ────────────────────────────────────────────────────────
     Nav
     ──────────────────────────────────────────────────────── */
  const nav = $(".nav");
  const navLinks = $(".nav__links");
  const navToggle = $(".nav__toggle");

  const onScroll = () => nav.classList.toggle("is-stuck", window.scrollY > 24);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  navToggle.addEventListener("click", () => {
    const open = navLinks.classList.toggle("is-open");
    nav.classList.toggle("is-open", open);
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.textContent = open ? "Close" : "Menu";
  });
  $$("a", navLinks).forEach((a) => a.addEventListener("click", () => {
    navLinks.classList.remove("is-open");
    nav.classList.remove("is-open");
    navToggle.setAttribute("aria-expanded", "false");
    navToggle.textContent = "Menu";
  }));

  const sectionLinks = new Map($$("a", navLinks).map((a) => [a.getAttribute("href").slice(1), a]));
  const activeIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      sectionLinks.forEach((a) => a.classList.remove("is-active"));
      const a = sectionLinks.get(en.target.id);
      if (a) a.classList.add("is-active");
    });
  }, { rootMargin: "-40% 0px -55% 0px" });
  sectionLinks.forEach((_, id) => { const s = document.getElementById(id); if (s) activeIO.observe(s); });

  /* ────────────────────────────────────────────────────────
     Telemetry strip: events counter ticks at the real HLT
     input rate (2,200 events/s), plus a local clock.
     ──────────────────────────────────────────────────────── */
  const telemetry = (() => {
    const evEl = $("#evt-count");
    const clockEl = $("#clock");
    const sampledEl = $("#evt-sampled");
    const base = 1_204_000 + Math.floor(Math.random() * 900_000);
    const t0 = performance.now();
    let sampled = 0;
    const fmt = new Intl.NumberFormat("en-US");
    const clock = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZone: "America/New_York" });

    function tickCounter() {
      if (evEl) evEl.textContent = fmt.format(base + Math.floor((performance.now() - t0) * 2.2));
    }
    function tickClock() { if (clockEl) clockEl.textContent = clock.format(new Date()); }
    tickClock();
    if (!reduced) setInterval(tickCounter, 60); else tickCounter();
    setInterval(tickClock, 1000);

    return {
      bump() { sampled++; if (sampledEl) sampledEl.textContent = String(sampled).padStart(3, "0"); }
    };
  })();

  /* ────────────────────────────────────────────────────────
     Detector canvas. A CMS style end view: tracker layers,
     calorimeter bands, solenoid, three muon stations. Every
     couple of seconds a collision fires tracks that curve in
     the field and deposit energy where they stop.
     ──────────────────────────────────────────────────────── */
  const detector = (() => {
    const canvas = $("#detector");
    const ctx = canvas.getContext("2d");
    let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, R = 0;
    let running = false, visible = true, startAt = 0, nextEvent = 0;
    let events = [];
    let raf = 0;
    let mx = 0, my = 0, px = 0, py = 0;

    const BEAM = "28, 63, 232";
    const SIGNAL = "242, 89, 27";
    const INK = "0, 0, 0";

    const LAYERS = {
      tracker: [0.055, 0.085, 0.125, 0.175, 0.235, 0.305],
      ecal: [0.395, 0.46],
      hcal: [0.51, 0.655],
      solenoid: [0.7, 0.725],
      muon: [0.8, 0.885, 0.97]
    };

    function resize() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const wide = W > 720;
      if (wide) {
        R = Math.min(H * 0.41, W * 0.27);
        cx = W * 0.7; cy = H * 0.5;
      } else {
        // phone: detector sits in the top ~42% of the viewport, text flows below it
        const vh = window.innerHeight, navH = 64;
        R = Math.min(W * 0.42, (vh * 0.41 - navH) / 2 / 0.97);
        cx = W * 0.5; cy = navH + (vh * 0.41 - navH) / 2;
      }
      if (reduced) drawStatic();
    }

    function rand(a, b) { return a + Math.random() * (b - a); }

    function makeTrack() {
      const theta = rand(0, Math.PI * 2);
      const sign = Math.random() < 0.5 ? -1 : 1;
      const kindRoll = Math.random();
      let kind, endR, rho;
      if (kindRoll < 0.12) {          // muon: stiff, reaches the muon stations
        kind = "muon"; endR = R * rand(0.9, 0.985); rho = R * rand(4, 9);
      } else if (kindRoll < 0.28) {   // soft track: curls inside the tracker
        kind = "soft"; endR = R * rand(0.2, 0.31); rho = R * rand(0.12, 0.3);
      } else {                        // charged hadron / electron: stops in the calorimeters
        kind = "calo"; endR = R * LAYERS.ecal[0]; rho = R * rand(0.6, 5);
      }
      const dir = [Math.cos(theta), Math.sin(theta)];
      const perp = [-Math.sin(theta), Math.cos(theta)];
      const pts = [];
      const step = Math.max(2, R * 0.008);
      const sMax = kind === "soft" ? rho * Math.PI * rand(1.1, 1.7) : rho * Math.PI * 0.95;
      let s = 0, x = 0, y = 0, rr = 0;
      while (s < sMax) {
        const phi = s / rho;
        x = rho * Math.sin(phi) * dir[0] + rho * (1 - Math.cos(phi)) * sign * perp[0];
        y = rho * Math.sin(phi) * dir[1] + rho * (1 - Math.cos(phi)) * sign * perp[1];
        pts.push(x, y);
        rr = Math.hypot(x, y);
        if (rr >= endR) break;
        s += step;
      }
      const endAngle = Math.atan2(y, x);
      const reached = rr >= endR * 0.98;
      return {
        kind, pts, endAngle, reached,
        e1: rand(0.3, 1), e2: rand(0.2, 1),
        width: kind === "muon" ? 1.6 : kind === "soft" ? 0.8 : 1,
        delay: rand(0, 90)
      };
    }

    function spawn(now) {
      const n = Math.round(rand(14, 30));
      const tracks = [];
      for (let i = 0; i < n; i++) tracks.push(makeTrack());
      events.push({ t0: now, tracks });
      if (events.length > 3) events.shift();
      telemetry.bump();
    }

    function ring(r, alpha, width, prog) {
      ctx.beginPath();
      ctx.lineWidth = width;
      ctx.strokeStyle = `rgba(${INK}, ${alpha})`;
      ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
      ctx.stroke();
    }

    function segmentedRing(r, sides, gapDeg, alpha, width, prog) {
      ctx.lineWidth = width;
      ctx.strokeStyle = `rgba(${INK}, ${alpha})`;
      const total = Math.max(1, Math.round(sides * prog));
      for (let k = 0; k < total; k++) {
        const a = (k / sides) * Math.PI * 2 + Math.PI / sides - Math.PI / 2;
        const half = (Math.PI / sides) - (gapDeg * Math.PI / 180);
        const a0 = a - half, a1 = a + half;
        ctx.beginPath();
        ctx.moveTo(cx + r * Math.cos(a0), cy + r * Math.sin(a0));
        ctx.lineTo(cx + r * Math.cos(a1), cy + r * Math.sin(a1));
        ctx.stroke();
      }
    }

    function ticks(r0, r1, everyDeg, alpha, prog) {
      ctx.lineWidth = 1;
      ctx.strokeStyle = `rgba(${INK}, ${alpha})`;
      const n = Math.round(360 / everyDeg);
      const total = Math.round(n * prog);
      ctx.beginPath();
      for (let k = 0; k < total; k++) {
        const a = (k * everyDeg) * Math.PI / 180 - Math.PI / 2;
        ctx.moveTo(cx + r0 * Math.cos(a), cy + r0 * Math.sin(a));
        ctx.lineTo(cx + r1 * Math.cos(a), cy + r1 * Math.sin(a));
      }
      ctx.stroke();
    }

    function drawGeometry(prog) {
      // calorimeter bands as faint fills
      ctx.beginPath();
      ctx.arc(cx, cy, R * LAYERS.hcal[1], 0, Math.PI * 2);
      ctx.arc(cx, cy, R * LAYERS.hcal[0], 0, Math.PI * 2, true);
      ctx.fillStyle = `rgba(${INK}, ${0.028 * prog})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, R * LAYERS.ecal[1], 0, Math.PI * 2);
      ctx.arc(cx, cy, R * LAYERS.ecal[0], 0, Math.PI * 2, true);
      ctx.fillStyle = `rgba(${BEAM}, ${0.05 * prog})`;
      ctx.fill();

      LAYERS.tracker.forEach((f, i) => ring(R * f, 0.16 * prog, i < 2 ? 1 : 0.75, prog));
      ring(R * LAYERS.ecal[0], 0.14 * prog, 1, prog);
      ring(R * LAYERS.ecal[1], 0.1 * prog, 1, prog);
      ring(R * LAYERS.hcal[0], 0.12 * prog, 1, prog);
      ring(R * LAYERS.hcal[1], 0.12 * prog, 1, prog);
      ticks(R * LAYERS.hcal[0], R * LAYERS.hcal[1], 10, 0.08 * prog, prog);
      ring(R * LAYERS.solenoid[0], 0.22 * prog, 1.5, prog);
      ring(R * LAYERS.solenoid[1], 0.22 * prog, 1.5, prog);
      LAYERS.muon.forEach((f) => segmentedRing(R * f, 12, 1.6, 0.2 * prog, 1.25, prog));
      // beam spot
      ctx.beginPath();
      ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${INK}, ${0.5 * prog})`;
      ctx.fill();
    }

    function drawEvent(ev, now) {
      const age = now - ev.t0;
      const fade = age < 1500 ? 1 : clamp(1 - (age - 1500) / 1300, 0, 1);
      if (fade <= 0) return false;

      // collision flash
      if (age < 420) {
        const p = age / 420;
        const rad = 4 + 26 * easeOut(p);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        g.addColorStop(0, `rgba(${SIGNAL}, ${0.55 * (1 - p)})`);
        g.addColorStop(1, `rgba(${SIGNAL}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
      }

      for (const t of ev.tracks) {
        const tp = clamp((age - t.delay) / 560, 0, 1);
        if (tp <= 0) continue;
        const e = easeOut(tp);
        const total = t.pts.length / 2;
        const n = Math.max(2, Math.floor(total * e));
        const col = t.kind === "muon" ? SIGNAL : BEAM;
        const a = (t.kind === "soft" ? 0.45 : t.kind === "muon" ? 0.95 : 0.75) * fade;
        ctx.beginPath();
        ctx.lineWidth = t.width;
        ctx.strokeStyle = `rgba(${col}, ${a})`;
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        ctx.moveTo(cx + t.pts[0], cy + t.pts[1]);
        for (let i = 1; i < n; i++) ctx.lineTo(cx + t.pts[i * 2], cy + t.pts[i * 2 + 1]);
        ctx.stroke();

        // energy deposits once the track arrives
        if (tp >= 1 && t.reached && t.kind !== "soft") {
          const dp = clamp((age - t.delay - 560) / 300, 0, 1);
          const grow = easeOut(dp);
          const ca = Math.cos(t.endAngle), sa = Math.sin(t.endAngle);
          const deposit = (r0, h, color, alpha, w) => {
            ctx.beginPath();
            ctx.lineWidth = w;
            ctx.strokeStyle = `rgba(${color}, ${alpha * fade})`;
            ctx.lineCap = "butt";
            ctx.moveTo(cx + r0 * ca, cy + r0 * sa);
            ctx.lineTo(cx + (r0 + h * grow) * ca, cy + (r0 + h * grow) * sa);
            ctx.stroke();
          };
          if (t.kind === "calo") {
            deposit(R * LAYERS.ecal[0], R * (LAYERS.ecal[1] - LAYERS.ecal[0]) * t.e1, BEAM, 0.75, 3);
            if (t.e2 > 0.45) deposit(R * LAYERS.hcal[0], R * (LAYERS.hcal[1] - LAYERS.hcal[0]) * (t.e2 - 0.4), INK, 0.35, 3);
          } else if (t.kind === "muon") {
            // hits on the muon stations
            LAYERS.muon.forEach((f) => {
              ctx.beginPath();
              ctx.arc(cx + R * f * ca, cy + R * f * sa, 2.4, 0, Math.PI * 2);
              ctx.fillStyle = `rgba(${SIGNAL}, ${0.9 * fade * grow})`;
              ctx.fill();
            });
          }
        }
      }
      return true;
    }

    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) return;

      // gentle parallax toward the pointer
      px += (mx - px) * 0.05; py += (my - py) * 0.05;

      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.translate(px * 8, py * 8);

      const warm = clamp((now - startAt) / 950, 0, 1);
      drawGeometry(easeOut(warm));

      if (warm >= 1) {
        if (now >= nextEvent) {
          spawn(now);
          nextEvent = now + rand(1500, 2900);
        }
        events = events.filter((ev) => drawEvent(ev, now));
      }
      ctx.restore();
    }

    function drawStatic() {
      ctx.clearRect(0, 0, W, H);
      drawGeometry(1);
      if (!events.length) spawn(performance.now() - 5000);
      const ev = events[0];
      drawEvent({ t0: performance.now() - 1200, tracks: ev.tracks }, performance.now());
    }

    function start() {
      if (reduced) { drawStatic(); return; }
      if (running) return;
      running = true;
      startAt = performance.now();
      nextEvent = startAt + 1250;
      raf = requestAnimationFrame(frame);
    }

    let lastW = 0, lastH = 0;
    function maybeResize() {
      const w = window.innerWidth, h = window.innerHeight;
      // phone browsers fire resize as the URL bar collapses; only a real width
      // change or a rotation should re-layout the detector
      if (w === lastW && Math.abs(h - lastH) < 140) return;
      lastW = w; lastH = h;
      resize();
    }
    window.addEventListener("resize", maybeResize);
    window.addEventListener("orientationchange", () => { lastW = -1; maybeResize(); });
    lastW = window.innerWidth; lastH = window.innerHeight;
    resize();

    if (window.matchMedia("(hover: hover)").matches) {
      window.addEventListener("mousemove", (e) => {
        mx = (e.clientX / window.innerWidth - 0.5) * 2;
        my = (e.clientY / window.innerHeight - 0.5) * 2;
      }, { passive: true });
    }

    new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(canvas);

    return { start };
  })();

  /* ────────────────────────────────────────────────────────
     Preloader → orchestrated page load
     ──────────────────────────────────────────────────────── */
  const body = document.body;
  const loader = $("#loader");

  function ready() {
    body.classList.remove("is-loading");
    body.classList.add("is-ready");
    detector.start();
  }

  if (reduced || !loader) {
    if (loader) loader.remove();
    ready();
  } else {
    const pct = $(".loader__pct", loader);
    const bar = $(".loader__bar i", loader);
    const lines = $$(".loader__log span", loader);
    const T = 1150;
    let t0 = null;
    let done = false;

    const finish = () => {
      if (done) return;
      done = true;
      pct.textContent = "100";
      bar.style.width = "100%";
      lines.forEach((l) => l.classList.add("on"));
      loader.classList.add("is-done");
      setTimeout(ready, 120);
      setTimeout(() => loader.remove(), 900);
    };

    const tick = (now) => {
      if (t0 === null) t0 = now;
      const p = clamp((now - t0) / T, 0, 1);
      const e = easeOut(p);
      pct.textContent = String(Math.floor(e * 100));
      bar.style.width = (e * 100).toFixed(1) + "%";
      lines.forEach((l, i) => { if (e > 0.12 + i * 0.3) l.classList.add("on"); });
      if (p < 1) requestAnimationFrame(tick); else finish();
    };
    requestAnimationFrame(tick);
    loader.addEventListener("click", finish);
  }

  /* ────────────────────────────────────────────────────────
     Experience: list + a trace view laid out by date, the way
     a profiler shows spans.
     ──────────────────────────────────────────────────────── */
  (() => {
    const list = $("#xp-list");
    const grid = $("#trace-grid");
    if (!list || !grid) return;

    const ym = (s) => { const [y, m] = s.split("-").map(Number); return y + (m - 1) / 12; };
    const now = new Date();
    const nowYM = now.getFullYear() + now.getMonth() / 12;
    const T0 = ym("2024-09"), T1 = ym("2027-01");
    const pos = (t) => ((t - T0) / (T1 - T0)) * 100;

    // list
    list.innerHTML = EXPERIENCE.map((x) => `
      <article class="xp__item" id="xp-${x.id}" data-id="${x.id}">
        <div class="xp__when mono">${x.when}</div>
        <div>
          <h3 class="xp__role">${x.role}</h3>
          <p class="xp__org"><b>${x.org}</b>, ${x.place}</p>
          <ul class="xp__bullets">${x.bullets.map((b) => `<li>${b}</li>`).join("")}</ul>
        </div>
      </article>`).join("");

    // trace
    const axisTicks = [["2025-01", "Jan 2025", "2025"], ["2025-07", "Jul 2025", "", true], ["2026-01", "Jan 2026", "2026"], ["2026-07", "Jul 2026", "", true]];
    const spans = [...EXPERIENCE, ...TRACE_EXTRA];
    grid.innerHTML = `
      <div class="trace__axis mono">${axisTicks.map(([d, l, sh, minor]) => `<span class="${minor ? "minor" : ""}" style="left:${pos(ym(d)).toFixed(2)}%"><em class="l">${l}</em><em class="s">${sh}</em></span>`).join("")}</div>
      ${spans.map((x) => {
        const a = pos(ym(x.start));
        const b = pos(x.end ? ym(x.end) + 1 / 12 : nowYM + 1 / 12);
        const href = x.lane === "edu" ? "#education" : `#xp-${x.id}`;
        return `<div class="trace__row" data-id="${x.id}">
          <a href="${href}">${x.short}</a>
          <div class="trace__lane"><i class="trace__bar is-${x.lane}" style="left:${a.toFixed(2)}%;width:${(b - a).toFixed(2)}%"></i></div>
        </div>`;
      }).join("")}
      <div class="trace__now"></div>
    `;

    // the "now" line needs the lane column's coordinate space
    const nowLine = $(".trace__now", grid);
    const firstLane = $(".trace__lane", grid);
    const placeNow = () => {
      const g = grid.getBoundingClientRect(), l = firstLane.getBoundingClientRect();
      nowLine.style.left = (l.left - g.left + l.width * (pos(nowYM + 0.5 / 12) / 100)) + "px";
      nowLine.style.top = "22px";
    };
    placeNow();
    window.addEventListener("resize", placeNow);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeNow);

    // hover linking
    const hot = (id, on) => $$(`[data-id="${id}"]`).forEach((el) => el.classList.toggle("is-hot", on));
    $$("[data-id]", grid).concat($$("[data-id]", list)).forEach((el) => {
      const id = el.dataset.id;
      el.addEventListener("mouseenter", () => hot(id, true));
      el.addEventListener("mouseleave", () => hot(id, false));
    });

    const trace = grid.closest(".trace");
    new IntersectionObserver(([en]) => { if (en.isIntersecting) trace.classList.add("is-in"); }, { threshold: 0.3 }).observe(trace);
  })();

  /* ────────────────────────────────────────────────────────
     TinyInfer live decode demo. Streams text at the measured
     tok/s of each mode and shows the throughput ladder.
     ──────────────────────────────────────────────────────── */
  (() => {
    const box = $("#decode");
    if (!box) return;
    const out = $(".decode__out", box);
    const rateEl = $("#decode-rate");
    const modeBtns = $$(".decode__mode button", box);
    const meters = $$(".decode__meter .m", box);
    let mode = "int4";
    let phraseIdx = 0, tokens = [], ti = 0, timer = 0, visible = false, times = [];

    const tokenize = (s) => s.split(" ").flatMap((w, i) => {
      const parts = [];
      let rest = w;
      while (rest.length > 6) { const cut = 3 + Math.floor(Math.random() * 3); parts.push(rest.slice(0, cut)); rest = rest.slice(cut); }
      parts.push(rest);
      return parts.map((p, j) => (i > 0 && j === 0 ? " " : "") + p);
    });

    function setMode(m) {
      mode = m;
      modeBtns.forEach((b) => b.classList.toggle("on", b.dataset.mode === m));
      meters.forEach((el) => el.classList.toggle("on", el.dataset.mode === m));
    }

    function queuePhrase() {
      const next = tokenize(DECODE_PHRASES[phraseIdx % DECODE_PHRASES.length]);
      if (tokens.length) next[0] = " " + next[0];
      tokens = next; ti = 0; phraseIdx++;
    }

    function startPhrase() {
      queuePhrase();
      times = [];
      schedule();
    }

    function schedule(extra = 0) {
      clearTimeout(timer);
      if (!visible) return;
      const rate = DECODE_RATES[mode];
      const jitter = 0.85 + Math.random() * 0.3;
      timer = setTimeout(step, (1000 / rate) * jitter + extra);
    }

    function trim() {
      // keep the newest text in view: drop the oldest tokens once the box overflows
      let guard = 0;
      while (out.scrollHeight > out.clientHeight + 2 && out.children.length > 2 && guard++ < 200) out.removeChild(out.firstChild);
    }

    function step() {
      if (ti >= tokens.length) {
        // phrase done: swap precision so the speed difference is visible, then keep going
        setMode(mode === "int4" ? "fp16" : "int4");
        if (rateEl) rateEl.textContent = String(DECODE_RATES[mode]);
        queuePhrase();
        times = [];
        schedule(700);
        return;
      }
      const caret = $(".caret", out);
      const span = document.createElement("span");
      span.className = "tok new";
      span.textContent = tokens[ti++];
      out.insertBefore(span, caret);
      setTimeout(() => span.classList.remove("new"), 140);
      trim();
      const now = performance.now();
      times.push(now);
      while (times.length && now - times[0] > 1200) times.shift();
      if (rateEl && times.length > 8) rateEl.textContent = String(Math.round((times.length - 1) / ((now - times[0]) / 1000)));
      schedule();
    }

    modeBtns.forEach((b) => b.addEventListener("click", () => { setMode(b.dataset.mode); if (rateEl) rateEl.textContent = String(DECODE_RATES[mode]); }));
    setMode(mode);
    if (rateEl) rateEl.textContent = String(DECODE_RATES[mode]);

    if (reduced) {
      out.textContent = DECODE_PHRASES[0];
      return;
    }
    new IntersectionObserver(([en]) => {
      const was = visible;
      visible = en.isIntersecting;
      if (visible && !was) { if (tokens.length) schedule(); else startPhrase(); }
      if (!visible) clearTimeout(timer);
    }, { threshold: 0.25 }).observe(box);
  })();

  /* footer year */
  const y = $("#year"); if (y) y.textContent = String(new Date().getFullYear());
})();