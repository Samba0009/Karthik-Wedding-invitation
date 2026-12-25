(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const YOUTUBE_VIDEO_ID = "osMXReitz0I";
  const WEDDING_TARGET_MS = new Date("2027-02-12T11:03:00+05:30").getTime();
  const STORAGE_COUNT_KEY = "kt_blessing_count";

  const state = {
    lang: "en",
    guestName: "",
    petalsEnabled: true,
    petalBurstQueue: 0,
    akshataluBurstQueue: 0,
    audioPlaying: false,
    audioCtx: null,
    audioTimer: null,
    lyricTimer: null,
    ytPlayer: null,
    ytReady: false,
    ytFailed: false,
    ytPendingPlay: false,
    ytFallbackTimer: null,
    synthActive: false,
    blessingCount: 108,
    lampLit: false,
    currentChapter: 0,
    autoScrollActive: false,
    autoScrollRaf: null,
    snapEnabled: false,
    visitedChapters: new Set([0]),
  };

  /* ---------------------------------------------------------
     1. MANGO LEAF TORANAM SVG GENERATOR
     --------------------------------------------------------- */
  function populateToranam(groupId, width, count, leafScale) {
    const group = document.getElementById(groupId);
    if (!group) return;

    const spacing = width / count;
    for (let i = 0; i < count; i++) {
      const x = spacing * (i + 0.5);
      const yBase = 10 + Math.sin((i / count) * Math.PI * 2) * 4;

      const leaf = document.createElementNS(SVG_NS, "path");
      const h = 30 * leafScale;
      const w = 9 * leafScale;
      leaf.setAttribute(
        "d",
        `M ${x} ${yBase} C ${x - w} ${yBase + h * 0.4}, ${x - w * 0.6} ${yBase + h * 0.85}, ${x} ${yBase + h} C ${x + w * 0.6} ${yBase + h * 0.85}, ${x + w} ${yBase + h * 0.4}, ${x} ${yBase} Z`
      );
      leaf.setAttribute("fill", i % 2 === 0 ? "#245c35" : "#1b4928");
      leaf.setAttribute("stroke", "#e5c158");
      leaf.setAttribute("stroke-width", "0.75");
      group.appendChild(leaf);

      if (i % 3 === 1) {
        const flower = document.createElementNS(SVG_NS, "circle");
        flower.setAttribute("cx", x);
        flower.setAttribute("cy", yBase + 4);
        flower.setAttribute("r", String(6 * leafScale));
        flower.setAttribute("fill", i % 2 === 0 ? "#f59e0b" : "#d97706");
        flower.setAttribute("stroke", "#fef3c7");
        flower.setAttribute("stroke-width", "0.8");
        group.appendChild(flower);
      }
    }
  }

  /* ---------------------------------------------------------
     2. BILINGUAL SWITCHER & PERSONALIZED GUEST
     --------------------------------------------------------- */
  function applyLanguage(lang) {
    state.lang = lang === "te" ? "te" : "en";
    document.body.classList.toggle("lang-te", state.lang === "te");
    document.body.classList.toggle("lang-en", state.lang === "en");
    document.documentElement.lang = state.lang;

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      const active = btn.dataset.lang === state.lang;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    document.querySelectorAll("[data-en][data-te]").forEach((el) => {
      if (el.id === "guestDisplayName" && state.guestName) return;
      if (el.id === "deepamStatusText" && state.lampLit) return;
      el.textContent = el.dataset[state.lang];
    });

    updateDeepamLabel();
    updateDockLabels();
    updateGuestDisplay(state.guestName);
    updateShareLinks();
  }

  function updateDockLabels() {
    const sections = document.querySelectorAll(".scroll-section");
    const activeSec = sections[state.currentChapter];
    const nameEl = document.getElementById("dockChapterName");
    const counterEl = document.getElementById("dockChapterCounter");
    const prevBtn = document.getElementById("prevSectionBtn");
    const nextBtn = document.getElementById("nextSectionBtn");
    const autoLabel = document.getElementById("autoScrollLabel");
    const snapLabel = document.getElementById("snapLabel");

    if (counterEl && sections.length) {
      counterEl.textContent = `${state.currentChapter + 1} / ${sections.length}`;
    }
    if (nameEl && activeSec) {
      nameEl.textContent = state.lang === "te" ? activeSec.dataset.titleTe : activeSec.dataset.titleEn;
    }
    if (prevBtn) prevBtn.disabled = state.currentChapter <= 0;
    if (nextBtn) nextBtn.disabled = state.currentChapter >= sections.length - 1;

    if (autoLabel) {
      autoLabel.textContent = state.autoScrollActive
        ? state.lang === "te" ? "ఆపు" : "Pause"
        : state.lang === "te" ? "ఆటో స్క్రోల్" : "Auto Scroll";
    }
    if (snapLabel) {
      snapLabel.textContent = state.snapEnabled
        ? state.lang === "te" ? "స్నాప్: ఆన్" : "Snap: On"
        : state.lang === "te" ? "స్నాప్: ఆఫ్" : "Snap: Off";
    }
  }

  function updateDeepamLabel() {
    const statusEl = document.getElementById("deepamStatusText");
    if (!statusEl) return;
    if (state.lampLit) {
      statusEl.textContent =
        state.lang === "te"
          ? "మంగళ దీపం వెలిగించబడింది ✦ శుభమస్తు"
          : "Sacred Lamp Lit ✦ Blessings Sent!";
    } else {
      statusEl.textContent = statusEl.dataset[state.lang];
    }
  }

  function updateGuestDisplay(name) {
    const clean = (name || "").trim();
    state.guestName = clean;

    const curtainBadge = document.getElementById("curtainGuestBadge");
    const curtainDisplay = curtainBadge?.querySelector(".guest-name-display");
    const cardDisplay = document.getElementById("guestDisplayName");

    if (clean) {
      if (curtainBadge && curtainDisplay) {
        curtainDisplay.textContent = clean;
        curtainBadge.classList.remove("hidden");
      }
      if (cardDisplay) cardDisplay.textContent = clean;
    } else {
      curtainBadge?.classList.add("hidden");
      if (cardDisplay) cardDisplay.textContent = cardDisplay.dataset[state.lang];
    }
  }

  function buildPersonalizedUrl(name) {
    const url = new URL(window.location.href);
    const trimmed = (name || "").trim();
    if (trimmed) url.searchParams.set("to", trimmed);
    else url.searchParams.delete("to");
    return url.toString();
  }

  function updateShareLinks() {
    const input = document.getElementById("guestInput");
    const waBtn = document.getElementById("whatsappShareBtn");
    if (!waBtn) return;

    const name = input ? input.value.trim() : state.guestName;
    const shareUrl = buildPersonalizedUrl(name);
    const greeting = name ? `Namaste ${name}! ` : "Namaste! ";
    const message =
      `${greeting}We cordially invite you and your family to the wedding of Karthik & Tanuja on Friday, 12th Feb 2027 at 11:03 AM in Hyderabad.\n\nView our digital invitation:\n${shareUrl}`;

    waBtn.href = `https://wa.me/?text=${encodeURIComponent(message)}`;
  }

  /* ---------------------------------------------------------
     3. COUNTDOWN TIMER
     --------------------------------------------------------- */
  function updateCountdown() {
    const now = Date.now();
    const diff = Math.max(0, WEDDING_TARGET_MS - now);

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    const secs = Math.floor((diff / 1000) % 60);

    const pad = (n) => String(n).padStart(2, "0");

    const dEl = document.getElementById("cdDays");
    const hEl = document.getElementById("cdHours");
    const mEl = document.getElementById("cdMins");
    const sEl = document.getElementById("cdSecs");

    if (dEl) dEl.textContent = String(days);
    if (hEl) hEl.textContent = pad(hours);
    if (mEl) mEl.textContent = pad(mins);
    if (sEl) sEl.textContent = pad(secs);
  }

  /* ---------------------------------------------------------
     4. AMBIENT GOLDEN DIYA EMBERS (VELVET BACKDROP)
     --------------------------------------------------------- */
  function initEmbers() {
    const canvas = document.getElementById("emberCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    window.addEventListener("resize", () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });

    const embers = Array.from({ length: 34 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.2 + Math.random() * 2.4,
      vy: 0.25 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.25 + Math.random() * 0.55,
    }));

    function draw() {
      ctx.clearRect(0, 0, width, height);
      for (const e of embers) {
        e.y -= e.vy;
        e.phase += 0.018;
        e.x += Math.sin(e.phase) * 0.28;

        if (e.y < -12) {
          e.y = height + 12;
          e.x = Math.random() * width;
        }

        const glow = e.alpha * (0.65 + 0.35 * Math.sin(e.phase * 1.4));
        const grad = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r * 3.5);
        grad.addColorStop(0, `rgba(255, 232, 160, ${glow})`);
        grad.addColorStop(1, "rgba(255, 232, 160, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(draw);
    }

    requestAnimationFrame(draw);
  }

  /* ---------------------------------------------------------
     5. FALLING PETALS & AKSHATALU CANVAS
     --------------------------------------------------------- */
  function initPetals() {
    const canvas = document.getElementById("petalCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    window.addEventListener("resize", () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });

    const petalPalette = [
      { color: "rgba(255, 250, 240, 0.92)", stroke: "rgba(235, 222, 195, 0.8)" },
      { color: "rgba(245, 158, 11, 0.84)", stroke: "rgba(217, 119, 6, 0.6)" },
      { color: "rgba(190, 38, 51, 0.8)", stroke: "rgba(139, 30, 36, 0.55)" },
      { color: "rgba(253, 224, 71, 0.8)", stroke: "rgba(234, 179, 8, 0.5)" },
    ];

    const akshataluPalette = [
      { color: "rgba(250, 204, 21, 0.95)", stroke: "rgba(202, 138, 4, 0.85)" },
      { color: "rgba(245, 158, 11, 0.95)", stroke: "rgba(180, 83, 9, 0.85)" },
      { color: "rgba(220, 38, 38, 0.85)", stroke: "rgba(153, 27, 27, 0.75)" },
    ];

    const particles = [];
    const maxAmbient = 26;

    function createParticle(fromTop = true, isRice = false) {
      const style = isRice
        ? akshataluPalette[Math.floor(Math.random() * akshataluPalette.length)]
        : petalPalette[Math.floor(Math.random() * petalPalette.length)];
      return {
        isRice,
        x: Math.random() * width,
        y: fromTop ? -20 - Math.random() * 120 : Math.random() * height,
        size: isRice ? 3 + Math.random() * 2.5 : 5 + Math.random() * 6,
        vy: isRice ? 2.2 + Math.random() * 2.4 : 0.75 + Math.random() * 1.25,
        vx: (Math.random() - 0.5) * (isRice ? 2.2 : 0.8),
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * (isRice ? 0.14 : 0.04),
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.015 + Math.random() * 0.02,
        style,
      };
    }

    function spawnBurst(count, isRice = false) {
      for (let i = 0; i < count; i++) {
        const p = createParticle(true, isRice);
        p.y = -10 - Math.random() * 160;
        if (!isRice) p.vy = 1.4 + Math.random() * 1.8;
        particles.push(p);
      }
    }

    function animate() {
      ctx.clearRect(0, 0, width, height);

      if (state.petalBurstQueue > 0) {
        spawnBurst(state.petalBurstQueue, false);
        state.petalBurstQueue = 0;
      }

      if (state.akshataluBurstQueue > 0) {
        spawnBurst(state.akshataluBurstQueue, true);
        state.akshataluBurstQueue = 0;
      }

      if (state.petalsEnabled && particles.length < maxAmbient && Math.random() < 0.14) {
        particles.push(createParticle(true, false));
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.swayPhase += p.swaySpeed;
        p.x += p.vx + Math.sin(p.swayPhase) * 0.65;
        p.y += p.vy;
        p.angle += p.spin;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.style.color;
        ctx.strokeStyle = p.style.stroke;
        ctx.lineWidth = 0.7;

        ctx.beginPath();
        if (p.isRice) {
          ctx.ellipse(0, 0, p.size * 0.45, p.size * 1.45, 0, 0, Math.PI * 2);
        } else {
          ctx.moveTo(0, -p.size);
          ctx.bezierCurveTo(p.size * 0.85, -p.size * 0.4, p.size * 0.85, p.size * 0.6, 0, p.size);
          ctx.bezierCurveTo(-p.size * 0.85, p.size * 0.6, -p.size * 0.85, -p.size * 0.4, 0, -p.size);
        }
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        if (p.y > height + 30) {
          particles.splice(i, 1);
        }
      }

      requestAnimationFrame(animate);
    }

    requestAnimationFrame(animate);
  }

  /* ---------------------------------------------------------
     6. "SRIRASTHU SUBHAMASTHU" TRADITIONAL TELUGU MELODY SYNTH
     --------------------------------------------------------- */
  const LYRIC_PHRASES = [
    "శ్రీరస్తు • శుభమస్తు • శ్రీకరం శుభకరం",
    "కళ్యాణ వైభోగం • కార్తీక్ ♥ తనూజ",
    "సప్తపది నడకలతో • నూరేళ్ళ ఆనందం",
    "శ్రీరస్తు • శుభమస్తు • అవిఘ్నమస్తు",
  ];
  let lyricIndex = 0;

  function playBellNote(ctx, freq, when, duration, volume = 0.05) {
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, when);

    harmonic.type = "triangle";
    harmonic.frequency.setValueAtTime(freq * 2, when);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(volume, when + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    osc.connect(gain);
    harmonic.connect(gain);
    gain.connect(ctx.destination);

    osc.start(when);
    harmonic.start(when);
    osc.stop(when + duration);
    harmonic.stop(when + duration);
  }

  function playFluteNote(ctx, dest, freq, when, duration, volume = 0.06) {
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, when);

    overtone.type = "triangle";
    overtone.frequency.setValueAtTime(freq * 2, when);

    vib.type = "sine";
    vib.frequency.setValueAtTime(5.2, when);
    vibGain.gain.setValueAtTime(freq * 0.009, when);
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.18, when);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.08);
    gain.gain.setValueAtTime(volume * 0.88, when + duration * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(dest);

    osc.start(when);
    overtone.start(when);
    vib.start(when);
    osc.stop(when + duration + 0.05);
    overtone.stop(when + duration + 0.05);
    vib.stop(when + duration + 0.05);
  }

  function startTanpuraDrone(ctx, dest) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(420, ctx.currentTime);
    filter.connect(dest);

    const droneFreqs = [
      { f: 130.81, v: 0.032 }, // Low Sa
      { f: 196.0, v: 0.02 },   // Low Pa
      { f: 261.63, v: 0.018 }, // Mid Sa
    ];

    state.droneNodes = droneFreqs.map(({ f, v }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f, ctx.currentTime);
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(v, ctx.currentTime + 0.6);
      osc.connect(g);
      g.connect(filter);
      osc.start();
      return osc;
    });
  }

  function stopTanpuraDrone() {
    if (Array.isArray(state.droneNodes)) {
      state.droneNodes.forEach((osc) => {
        try { osc.stop(); } catch { /* ignore */ }
      });
      state.droneNodes = [];
    }
  }

  function cycleLyricsRibbon() {
    const ribbonEl = document.getElementById("songRibbonText");
    if (!ribbonEl) return;
    lyricIndex = (lyricIndex + 1) % LYRIC_PHRASES.length;
    ribbonEl.textContent = LYRIC_PHRASES[lyricIndex];
  }

  function playSrirasthuRefrain() {
    if (!state.audioCtx || !state.synthActive || !state.musicGain) return;

    // Mohanam / Kalyani inspired auspicious Telugu wedding melody (C4=Sa, D4=Re, E4=Ga, G4=Pa, A4=Dha, C5=Sa')
    const melody = [
      { f: 329.63, t: 0.0, d: 0.48 },
      { f: 392.0, t: 0.48, d: 0.45 },
      { f: 440.0, t: 0.94, d: 0.68 },
      { f: 392.0, t: 1.66, d: 0.44 },
      { f: 329.63, t: 2.12, d: 0.44 },
      { f: 293.66, t: 2.58, d: 0.46 },
      { f: 261.63, t: 3.06, d: 0.88 },
      { f: 329.63, t: 4.1, d: 0.44 },
      { f: 392.0, t: 4.56, d: 0.44 },
      { f: 523.25, t: 5.02, d: 0.78 },
      { f: 440.0, t: 5.84, d: 0.46 },
      { f: 392.0, t: 6.32, d: 0.52 },
      { f: 329.63, t: 6.86, d: 0.48 },
      { f: 293.66, t: 7.36, d: 0.48 },
      { f: 261.63, t: 7.86, d: 0.95 },
    ];

    const now = state.audioCtx.currentTime;
    playBellNote(state.audioCtx, 1046.5, now, 1.3, 0.018);
    playBellNote(state.audioCtx, 1046.5, now + 4.1, 1.3, 0.016);

    melody.forEach((n) => {
      playFluteNote(state.audioCtx, state.musicGain, n.f, now + n.t, n.d, 0.055);
    });
  }

  function startSynthFallback() {
    if (state.synthActive || !state.audioPlaying) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!state.audioCtx) state.audioCtx = new AudioCtx();
    if (state.audioCtx.state === "suspended") state.audioCtx.resume();

    state.musicGain = state.audioCtx.createGain();
    state.musicGain.gain.setValueAtTime(0.001, state.audioCtx.currentTime);
    state.musicGain.gain.exponentialRampToValueAtTime(0.95, state.audioCtx.currentTime + 0.45);
    state.musicGain.connect(state.audioCtx.destination);

    state.synthActive = true;
    startTanpuraDrone(state.audioCtx, state.musicGain);
    playSrirasthuRefrain();
    state.audioTimer = window.setInterval(playSrirasthuRefrain, 9200);
  }

  function stopSynthFallback() {
    state.synthActive = false;
    if (state.audioTimer) {
      clearInterval(state.audioTimer);
      state.audioTimer = null;
    }
    stopTanpuraDrone();
    if (state.musicGain && state.audioCtx) {
      try {
        state.musicGain.gain.exponentialRampToValueAtTime(0.0001, state.audioCtx.currentTime + 0.2);
      } catch { /* ignore */ }
    }
  }

  function initYouTubePlayer() {
    if (!window.location.protocol.startsWith("http")) {
      state.ytFailed = true;
      return;
    }

    const createPlayer = () => {
      if (!window.YT || !window.YT.Player || state.ytPlayer) return;
      state.ytPlayer = new window.YT.Player("ytPlayerHost", {
        width: "200",
        height: "113",
        videoId: YOUTUBE_VIDEO_ID,
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          loop: 1,
          playlist: YOUTUBE_VIDEO_ID,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: (e) => {
            state.ytReady = true;
            if (state.ytFallbackTimer) {
              clearTimeout(state.ytFallbackTimer);
              state.ytFallbackTimer = null;
            }
            if (state.ytPendingPlay && state.audioPlaying) {
              state.ytPendingPlay = false;
              stopSynthFallback();
              try {
                e.target.unMute();
                e.target.setVolume(70);
                e.target.playVideo();
              } catch {
                startSynthFallback();
              }
            }
          },
          onStateChange: (e) => {
            if (window.YT && e.data === window.YT.PlayerState.ENDED && state.audioPlaying) {
              e.target.playVideo();
            }
          },
          onError: () => {
            state.ytFailed = true;
            if (state.audioPlaying && !state.synthActive) {
              startSynthFallback();
            }
          },
        },
      });
    };

    if (window.YT && window.YT.Player) {
      createPlayer();
      return;
    }

    window.onYouTubeIframeAPIReady = createPlayer;
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true;
    tag.onerror = () => {
      state.ytFailed = true;
      if (state.audioPlaying && !state.synthActive) {
        startSynthFallback();
      }
    };
    document.head.appendChild(tag);
  }

  function startWeddingMusic() {
    if (state.audioPlaying) return;
    const btn = document.getElementById("audioToggleBtn");
    state.audioPlaying = true;
    btn?.classList.add("is-active");
    btn?.setAttribute("aria-pressed", "true");

    if (!state.lyricTimer) {
      state.lyricTimer = window.setInterval(cycleLyricsRibbon, 6500);
    }

    if (state.ytReady && state.ytPlayer && !state.ytFailed) {
      try {
        state.ytPlayer.unMute();
        state.ytPlayer.setVolume(70);
        state.ytPlayer.playVideo();
        return;
      } catch {
        // Fall through to fallback
      }
    }

    if (!state.ytFailed && window.location.protocol.startsWith("http")) {
      state.ytPendingPlay = true;
      if (state.ytFallbackTimer) clearTimeout(state.ytFallbackTimer);
      state.ytFallbackTimer = window.setTimeout(() => {
        if (state.audioPlaying && !state.ytReady && !state.synthActive) {
          startSynthFallback();
        }
      }, 3200);
      return;
    }

    startSynthFallback();
  }

  function stopWeddingMusic() {
    const btn = document.getElementById("audioToggleBtn");
    state.audioPlaying = false;
    state.ytPendingPlay = false;
    btn?.classList.remove("is-active");
    btn?.setAttribute("aria-pressed", "false");

    if (state.ytFallbackTimer) {
      clearTimeout(state.ytFallbackTimer);
      state.ytFallbackTimer = null;
    }
    if (state.lyricTimer) {
      clearInterval(state.lyricTimer);
      state.lyricTimer = null;
    }

    if (state.ytReady && state.ytPlayer) {
      try {
        state.ytPlayer.pauseVideo();
      } catch { /* ignore */ }
    }
    stopSynthFallback();
  }

  function toggleAudio() {
    if (!state.audioPlaying) startWeddingMusic();
    else stopWeddingMusic();
  }

  /* ---------------------------------------------------------
     7. SCROLL CHOREOGRAPHY: PROGRESS, PARALLAX, TIMELINE & STEPPER
     --------------------------------------------------------- */
  function initScrollChoreography() {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const progressBar = document.getElementById("scrollProgressBar");
    const timelineWrapper = document.querySelector(".timeline-wrapper");
    const timelineFill = document.getElementById("timelineFill");
    const parallaxItems = document.querySelectorAll(".parallax-item");
    const zoomArtwork = document.querySelector(".parallax-zoom");
    const sections = Array.from(document.querySelectorAll(".scroll-section"));
    const railDots = document.querySelectorAll(".rail-dot");
    const saptapadiSection = document.getElementById("sec-saptapadi");
    const stepItems = Array.from(document.querySelectorAll("#saptapadiStepper .step-item"));
    const meaningBox = document.getElementById("saptapadiFocusMeaning");
    const prevBtn = document.getElementById("prevSectionBtn");
    const nextBtn = document.getElementById("nextSectionBtn");
    const autoScrollBtn = document.getElementById("autoScrollBtn");
    const snapToggleBtn = document.getElementById("snapToggleBtn");

    function setCurrentChapter(idx) {
      if (idx < 0 || idx >= sections.length) return;
      const changed = state.currentChapter !== idx;
      state.currentChapter = idx;
      const activeId = sections[idx].id;
      railDots.forEach((dot) => {
        dot.classList.toggle("active", dot.dataset.section === activeId);
      });
      if (changed && !state.visitedChapters.has(idx)) {
        state.visitedChapters.add(idx);
        if (state.petalsEnabled) state.petalBurstQueue += 8;
      }
      updateDockLabels();
    }

    function scrollToChapter(idx) {
      if (idx < 0 || idx >= sections.length) return;
      stopAutoScroll();
      sections[idx].scrollIntoView({ behavior: "smooth", block: "start" });
      setCurrentChapter(idx);
    }

    prevBtn?.addEventListener("click", () => scrollToChapter(state.currentChapter - 1));
    nextBtn?.addEventListener("click", () => scrollToChapter(state.currentChapter + 1));

    function stopAutoScroll() {
      if (!state.autoScrollActive) return;
      state.autoScrollActive = false;
      if (state.autoScrollRaf) {
        cancelAnimationFrame(state.autoScrollRaf);
        state.autoScrollRaf = null;
      }
      document.documentElement.style.scrollBehavior = "";
      autoScrollBtn?.classList.remove("is-active");
      autoScrollBtn?.setAttribute("aria-pressed", "false");
      if (state.snapEnabled) {
        document.documentElement.classList.add("snap-enabled");
      }
      updateDockLabels();
    }

    function startAutoScroll() {
      if (state.autoScrollActive || prefersReducedMotion) return;
      state.autoScrollActive = true;
      document.documentElement.classList.remove("snap-enabled");
      document.documentElement.style.scrollBehavior = "auto";
      autoScrollBtn?.classList.add("is-active");
      autoScrollBtn?.setAttribute("aria-pressed", "true");
      updateDockLabels();

      let lastTs = performance.now();
      let carry = 0;
      const step = (ts) => {
        if (!state.autoScrollActive) return;
        const dt = Math.min(0.05, (ts - lastTs) / 1000);
        lastTs = ts;
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        if (window.scrollY >= maxScroll - 2) {
          stopAutoScroll();
          return;
        }
        carry += 72 * dt;
        const px = Math.floor(carry);
        if (px >= 1) {
          carry -= px;
          window.scrollBy(0, px);
        }
        state.autoScrollRaf = requestAnimationFrame(step);
      };
      state.autoScrollRaf = requestAnimationFrame(step);
    }

    state.startAutoScroll = startAutoScroll;
    state.stopAutoScroll = stopAutoScroll;

    autoScrollBtn?.addEventListener("click", () => {
      if (state.autoScrollActive) stopAutoScroll();
      else startAutoScroll();
    });

    snapToggleBtn?.addEventListener("click", () => {
      state.snapEnabled = !state.snapEnabled;
      document.documentElement.classList.toggle("snap-enabled", state.snapEnabled && !state.autoScrollActive);
      snapToggleBtn.classList.toggle("is-active", state.snapEnabled);
      snapToggleBtn.setAttribute("aria-pressed", String(state.snapEnabled));
      updateDockLabels();
    });

    // Pause auto-scroll gracefully if the guest interacts manually
    ["wheel", "touchstart", "keydown"].forEach((evt) => {
      window.addEventListener(evt, () => {
        if (state.autoScrollActive) stopAutoScroll();
      }, { passive: true });
    });

    const animatedEls = document.querySelectorAll(".anim-rise, .anim-left, .anim-right, .anim-bloom");
    if ("IntersectionObserver" in window && !prefersReducedMotion) {
      const revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12 }
      );
      animatedEls.forEach((el) => revealObserver.observe(el));
    } else {
      animatedEls.forEach((el) => el.classList.add("is-visible"));
    }

    if ("IntersectionObserver" in window) {
      const navObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const idx = sections.indexOf(entry.target);
              if (idx !== -1) setCurrentChapter(idx);
            }
          });
        },
        { rootMargin: "-32% 0px -48% 0px" }
      );
      sections.forEach((s) => navObserver.observe(s));
    }

    updateDockLabels();

    function setActiveStep(stepIndex) {
      stepItems.forEach((item, idx) => {
        item.classList.toggle("is-lit", idx <= stepIndex);
        item.classList.toggle("is-active-step", idx === stepIndex);
      });
      const activeItem = stepItems[stepIndex];
      if (meaningBox && activeItem?.dataset.meaning) {
        meaningBox.textContent = activeItem.dataset.meaning;
      }
    }

    stepItems.forEach((item, idx) => {
      item.addEventListener("click", () => setActiveStep(idx));
    });

    let ticking = false;
    function onScrollFrame() {
      ticking = false;
      const scrollY = window.scrollY || window.pageYOffset;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const scrollRatio = Math.min(1, Math.max(0, scrollY / maxScroll));

      if (progressBar) {
        progressBar.style.width = `${(scrollRatio * 100).toFixed(2)}%`;
      }

      if (prefersReducedMotion) return;

      const vh = window.innerHeight;
      parallaxItems.forEach((el) => {
        const speed = parseFloat(el.dataset.speed || "0.08");
        const rect = el.getBoundingClientRect();
        const offsetFromCenter = rect.top + rect.height / 2 - vh / 2;
        const shift = Math.max(-24, Math.min(24, offsetFromCenter * -speed));
        el.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
      });

      if (zoomArtwork) {
        const rect = zoomArtwork.getBoundingClientRect();
        const progress = Math.min(1, Math.max(0, (vh - rect.top) / (vh + rect.height)));
        const scale = 1 + Math.sin(progress * Math.PI) * 0.045;
        zoomArtwork.style.transform = `scale(${scale.toFixed(3)})`;
      }

      if (timelineWrapper && timelineFill) {
        const rect = timelineWrapper.getBoundingClientRect();
        const triggerStart = vh * 0.72;
        const drawn = Math.min(1, Math.max(0, (triggerStart - rect.top) / Math.max(1, rect.height * 0.85)));
        timelineFill.style.height = `${(drawn * 100).toFixed(1)}%`;
      }

      if (saptapadiSection && stepItems.length) {
        const rect = saptapadiSection.getBoundingClientRect();
        if (rect.top < vh * 0.85 && rect.bottom > 0) {
          const progress = Math.min(1, Math.max(0, (vh * 0.78 - rect.top) / Math.max(1, rect.height * 0.75)));
          const activeIdx = Math.min(stepItems.length - 1, Math.floor(progress * stepItems.length));
          setActiveStep(Math.max(1, activeIdx));
        }
      }
    }

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(onScrollFrame);
        }
      },
      { passive: true }
    );

    onScrollFrame();
  }

  /* ---------------------------------------------------------
     8. 3D FOIL TILT ON DESKTOP CARDS
     --------------------------------------------------------- */
  function initTiltCards() {
    if (window.matchMedia("(pointer: coarse)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    document.querySelectorAll(".tilt-card").forEach((card) => {
      card.addEventListener("mousemove", (e) => {
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width;
        const y = (e.clientY - rect.top) / rect.height;
        const rx = (0.5 - y) * 5;
        const ry = (x - 0.5) * 6;
        card.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
        card.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
        card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`;
      });

      card.addEventListener("mouseleave", () => {
        card.style.transform = "";
      });
    });
  }

  /* ---------------------------------------------------------
     9. INTERACTIVE DEEPAM & AKSHATALU BLESSINGS
     --------------------------------------------------------- */
  function initBlessings() {
    const countEl = document.getElementById("blessingCount");
    const akshataluBtn = document.getElementById("akshataluBtn");
    const deepamBtn = document.getElementById("interactiveDeepam");

    try {
      const savedCount = parseInt(localStorage.getItem(STORAGE_COUNT_KEY) || "108", 10);
      if (!Number.isNaN(savedCount) && savedCount >= 108) {
        state.blessingCount = savedCount;
      }
    } catch {
      // Ignore storage errors
    }

    if (countEl) countEl.textContent = String(state.blessingCount);

    function triggerAkshataluCelebration() {
      state.lampLit = true;
      deepamBtn?.classList.add("is-lit-lamp");
      updateDeepamLabel();

      state.akshataluBurstQueue += 42;
      state.petalBurstQueue += 24;
      state.blessingCount += 1;
      if (countEl) countEl.textContent = String(state.blessingCount);
      try {
        localStorage.setItem(STORAGE_COUNT_KEY, String(state.blessingCount));
      } catch {
        // Ignore
      }

      if (state.audioCtx) {
        try {
          if (state.audioCtx.state === "suspended") state.audioCtx.resume();
          playBellNote(state.audioCtx, 523.25, state.audioCtx.currentTime, 1.2, 0.04);
          playBellNote(state.audioCtx, 659.25, state.audioCtx.currentTime + 0.12, 1.2, 0.035);
          playBellNote(state.audioCtx, 783.99, state.audioCtx.currentTime + 0.24, 1.4, 0.035);
        } catch {
          // Ignore
        }
      }
    }

    deepamBtn?.addEventListener("click", triggerAkshataluCelebration);
    akshataluBtn?.addEventListener("click", triggerAkshataluCelebration);

    const cuteStage = document.getElementById("cuteCoupleStage");
    if (cuteStage) {
      const celebrateCouple = () => {
        cuteStage.classList.add("is-celebrating");
        triggerAkshataluCelebration();
        setTimeout(() => cuteStage.classList.remove("is-celebrating"), 2200);
      };
      cuteStage.addEventListener("click", celebrateCouple);
      cuteStage.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          celebrateCouple();
        }
      });
    }
  }

  /* ---------------------------------------------------------
     10. CALENDAR (.ICS) DOWNLOAD
     --------------------------------------------------------- */
  const CALENDAR_EVENTS = {
    marriage: {
      filename: "Karthik-Tanuja-Wedding-12Feb2027.ics",
      uid: "karthik-tanuja-wedding-20270212@modukuru",
      dtStart: "20270212T053300Z",
      dtEnd: "20270212T083000Z",
      summary: "Karthik & Tanuja Wedding (Sumuhurtham)",
      location: "Sri Srinivasa Function Hall, New Nagole Main Road, Kothapet, Hyderabad",
      description:
        "Modukuru family cordially invites you to the Sumuhurtham of Chi. Sai Venkata Rahul Karthik & Chi.La.Sow. Durga Lakshmi Tanuja at 11:03 AM.",
    },
    reception: {
      filename: "Karthik-Tanuja-Vratham-Reception-13Feb2027.ics",
      uid: "karthik-tanuja-reception-20270213@modukuru",
      dtStart: "20270213T033000Z",
      dtEnd: "20270213T093000Z",
      summary: "Karthik & Tanuja — Sri Satyanarayana Swamy Vari Vratham & Reception",
      location: "Minerva Grand, Kompally, Hyderabad",
      description:
        "Sri Satyanarayana Swamy Vari Vratham at 09:00 AM followed by Reception & Lunch at 12:00 PM.",
    },
  };

  function downloadIcs(key) {
    const ev = CALENDAR_EVENTS[key];
    if (!ev) return;

    const stamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Modukuru Family//Wedding Invitation//EN",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:${ev.uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${ev.dtStart}`,
      `DTEND:${ev.dtEnd}`,
      `SUMMARY:${ev.summary}`,
      `LOCATION:${ev.location}`,
      `DESCRIPTION:${ev.description}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = ev.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ---------------------------------------------------------
     11. CURTAIN REVEAL
     --------------------------------------------------------- */
  function revealInvitation() {
    const curtain = document.getElementById("entranceCurtain");
    if (!curtain || curtain.classList.contains("opening")) return;

    curtain.classList.add("opening");
    document.body.classList.remove("locked");
    state.petalBurstQueue = 42;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      try {
        startWeddingMusic();
      } catch {
        // Ignore audio restrictions silently
      }
    }

    setTimeout(() => {
      curtain.classList.add("opened");
    }, 1250);

    setTimeout(() => {
      if (window.scrollY < 10 && !state.autoScrollActive) {
        state.startAutoScroll?.();
      }
    }, 1750);
  }

  /* ---------------------------------------------------------
     12. BOOTSTRAP
     --------------------------------------------------------- */
  document.addEventListener("DOMContentLoaded", () => {
    populateToranam("toranamPattern", 1200, 34, 1);
    populateToranam("mainToranamPattern", 1000, 32, 0.88);

    const params = new URLSearchParams(window.location.search);
    const toParam = params.get("to");
    const langParam = params.get("lang");

    if (toParam) {
      updateGuestDisplay(toParam);
      const guestInput = document.getElementById("guestInput");
      if (guestInput) guestInput.value = toParam;
    }

    applyLanguage(langParam === "te" ? "te" : "en");
    updateCountdown();
    setInterval(updateCountdown, 1000);
    initEmbers();
    initPetals();
    initYouTubePlayer();
    initScrollChoreography();
    initTiltCards();
    initBlessings();

    document.getElementById("openInvitationBtn")?.addEventListener("click", revealInvitation);

    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => applyLanguage(btn.dataset.lang));
    });

    const petalBtn = document.getElementById("petalToggleBtn");
    petalBtn?.classList.add("is-active");
    petalBtn?.addEventListener("click", (e) => {
      state.petalsEnabled = !state.petalsEnabled;
      if (state.petalsEnabled) state.petalBurstQueue = 28;
      e.currentTarget.classList.toggle("is-active", state.petalsEnabled);
    });

    document.getElementById("audioToggleBtn")?.addEventListener("click", toggleAudio);

    document.querySelectorAll("[data-calendar]").forEach((btn) => {
      btn.addEventListener("click", () => downloadIcs(btn.dataset.calendar));
    });

    const guestInput = document.getElementById("guestInput");
    const shareFeedback = document.getElementById("shareFeedback");

    guestInput?.addEventListener("input", updateShareLinks);

    document.getElementById("applyGuestBtn")?.addEventListener("click", () => {
      const val = guestInput?.value.trim() || "";
      updateGuestDisplay(val);
      updateShareLinks();
      if (shareFeedback) {
        shareFeedback.textContent = val
          ? `Previewing invitation for "${val}"`
          : "Reset to general family greeting.";
      }
    });

    document.getElementById("copyLinkBtn")?.addEventListener("click", async () => {
      const val = guestInput?.value.trim() || "";
      const url = buildPersonalizedUrl(val);
      try {
        await navigator.clipboard.writeText(url);
        if (shareFeedback) shareFeedback.textContent = "Personalized invitation link copied!";
      } catch {
        if (shareFeedback) shareFeedback.textContent = `Copy this link: ${url}`;
      }
    });
  });
})();
