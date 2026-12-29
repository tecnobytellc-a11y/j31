const VALID_CODE = 'JMV-A09-J31';
const LOADING_DURATION_MS = 6000;
const REDIRECT_SECONDS = 75;
const RICK_ROLL_URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

const views = {
  gate: document.getElementById('view-gate'),
  loading: document.getElementById('view-loading'),
  main: document.getElementById('view-main')
};

const els = {
  form: document.getElementById('code-form'),
  input: document.getElementById('code-input'),
  submitBtn: document.getElementById('submit-btn'),
  error: document.getElementById('error-msg'),
  gateCard: document.querySelector('.gate-card'),
  jumpingText: document.getElementById('jumping-text'),
  loadingPercent: document.getElementById('loading-percent'),
  loadingStatus: document.getElementById('loading-status'),
  loadingStep: document.getElementById('loading-step'),
  progressFill: document.getElementById('progress-fill'),
  video: document.getElementById('main-video'),
  unmuteBtn: document.getElementById('unmute-btn'),
  videoFallback: document.getElementById('video-fallback'),
  countdownValue: document.getElementById('countdown-value'),
  countdownFill: document.getElementById('countdown-fill'),
  btnGoNow: document.getElementById('btn-go-now'),
  btnToggleTimer: document.getElementById('btn-toggle-timer'),
  canvas: document.getElementById('particles-canvas')
};

let redirectRemaining = REDIRECT_SECONDS;
let redirectInterval = null;
let timerPaused = false;
let particlesRafId = null;
let particlesPaused = false;

/* ==================== PARTÍCULAS LIGERAS (SIN LAG EN MÓVIL) ==================== */
function initParticles() {
  const canvas = els.canvas;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let particles = [];

  const colors = ['#00f59b', '#10b981', '#06b6d4', '#009dff', '#38bdf8'];

  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  }

  function createParticles() {
    const isMobile = width < 768;
    const count = isMobile ? 16 : 36;
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 2 + 1,
      vx: (Math.random() - 0.5) * 0.55,
      vy: (Math.random() - 0.5) * 0.55,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: Math.random() * 0.55 + 0.25
    }));
  }

  function draw() {
    if (particlesPaused) {
      particlesRafId = null;
      return;
    }

    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;

      if (p.x < -10) p.x = width + 10;
      if (p.x > width + 10) p.x = -10;
      if (p.y < -10) p.y = height + 10;
      if (p.y > height + 10) p.y = -10;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    particlesRafId = requestAnimationFrame(draw);
  }

  resize();
  createParticles();
  draw();

  window.addEventListener('resize', () => {
    resize();
    createParticles();
  });
}

function pauseParticlesForVideo() {
  particlesPaused = true;
  if (particlesRafId) {
    cancelAnimationFrame(particlesRafId);
    particlesRafId = null;
  }
}

/* ==================== TRANSICIÓN ENTRE VISTAS ==================== */
function showView(targetName) {
  Object.entries(views).forEach(([name, el]) => {
    if (!el) return;
    if (name === targetName) {
      el.hidden = false;
      requestAnimationFrame(() => {
        el.classList.add('active');
      });
    } else {
      el.classList.remove('active');
      el.hidden = true;
    }
  });
}

/* ==================== PREPARAR LETRAS QUE SALTAN ==================== */
function buildJumpingText(text) {
  if (!els.jumpingText) return;
  els.jumpingText.innerHTML = '';
  Array.from(text).forEach((char, index) => {
    const span = document.createElement('span');
    if (char === ' ') {
      span.className = 'jump-space';
      span.innerHTML = '&nbsp;';
    } else {
      span.className = 'jump-char';
      span.textContent = char;
      span.style.setProperty('--i', index);
    }
    els.jumpingText.appendChild(span);
  });
}

/* ==================== DESBLOQUEO DE AUDIO EN MÓVILES ==================== */
function unlockVideoAudio() {
  if (!els.video) return;
  try {
    // Al pulsar "Entrar" se intenta preparar el elemento de video con permiso de usuario
    els.video.load();
  } catch (err) {
    console.warn('No se pudo precargar video:', err);
  }
}

/* ==================== VALIDACIÓN DE CÓDIGO ==================== */
function validateCode() {
  const entered = (els.input?.value || '').trim().toUpperCase();

  if (entered !== VALID_CODE) {
    els.error.textContent = 'Código incorrecto. Intenta de nuevo.';
    els.gateCard?.classList.remove('shake');
    if (els.gateCard) void els.gateCard.offsetWidth;
    els.gateCard?.classList.add('shake');
    els.input?.focus();
    els.input?.select();
    return;
  }

  els.error.textContent = '';
  unlockVideoAudio();
  startLoadingSequence();
}

function handleCodeSubmit(event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  validateCode();
  return false;
}

/* ==================== PANTALLA DE CARGA (~6 SEGUNDOS) ==================== */
function startLoadingSequence() {
  showView('loading');
  buildJumpingText('Validando Identidad...');

  const messages = [
    { at: 0, text: 'Iniciando verificación segura…', step: 'Paso 1 / 4' },
    { at: 28, text: 'Comprobando permisos y firma del remitente…', step: 'Paso 2 / 4' },
    { at: 62, text: 'Sincronizando sorpresa y ambiente visual…', step: 'Paso 3 / 4' },
    { at: 88, text: '¡Identidad confirmada! Abriendo…', step: 'Paso 4 / 4' }
  ];

  const startTime = performance.now();

  function tick(now) {
    const elapsed = now - startTime;
    const ratio = Math.min(1, elapsed / LOADING_DURATION_MS);
    const pct = Math.round(ratio * 100);

    els.loadingPercent.textContent = `${pct}%`;
    els.progressFill.style.width = `${pct}%`;

    let activeMsg = messages[0];
    for (const m of messages) {
      if (pct >= m.at) activeMsg = m;
    }
    els.loadingStatus.textContent = activeMsg.text;
    els.loadingStep.textContent = activeMsg.step;

    if (ratio < 1) {
      requestAnimationFrame(tick);
    } else {
      setTimeout(() => {
        showMainScreen();
      }, 260);
    }
  }

  requestAnimationFrame(tick);
}

/* ==================== PANTALLA PRINCIPAL Y CUENTA REGRESIVA ==================== */
function showMainScreen() {
  showView('main');
  // Pausa las partículas de canvas en móviles para que el video corra fluido
  if (window.innerWidth < 768) {
    pauseParticlesForVideo();
  }
  setupEmbeddedVideo();
  startRedirectCountdown();
}

function setupEmbeddedVideo() {
  if (!els.video) return;
  const source = els.video.querySelector('source');
  const markMissing = () => {
    if (els.videoFallback) els.videoFallback.hidden = false;
  };
  els.video.addEventListener('error', markMissing);
  if (source) {
    source.addEventListener('error', markMissing);
  }
  els.video.addEventListener('contextmenu', (e) => e.preventDefault());

  els.video.loop = true;
  els.video.muted = false;
  els.video.volume = 1;

  const playPromise = els.video.play();
  if (playPromise !== undefined) {
    playPromise
      .then(() => {
        if (els.unmuteBtn) els.unmuteBtn.hidden = true;
      })
      .catch(() => {
        // Si el navegador móvil bloqueó autoplay con audio, inicia en silencio
        // y muestra el botón discreto para activar el audio con un toque
        els.video.muted = true;
        els.video.play().catch(() => {});
        if (els.unmuteBtn) els.unmuteBtn.hidden = false;
      });
  }
}

function updateCountdownUI() {
  els.countdownValue.textContent = `${redirectRemaining}s`;
  const pct = (redirectRemaining / REDIRECT_SECONDS) * 100;
  els.countdownFill.style.width = `${pct}%`;
}

function startRedirectCountdown() {
  if (redirectInterval) clearInterval(redirectInterval);
  redirectRemaining = REDIRECT_SECONDS;
  timerPaused = false;
  els.btnToggleTimer.textContent = 'Pausar';
  updateCountdownUI();

  redirectInterval = setInterval(() => {
    if (timerPaused) return;
    redirectRemaining -= 1;
    updateCountdownUI();

    if (redirectRemaining <= 0) {
      clearInterval(redirectInterval);
      window.location.href = RICK_ROLL_URL;
    }
  }, 1000);
}

/* ==================== EVENTOS ==================== */
function bindEvents() {
  els.form?.addEventListener('submit', handleCodeSubmit);
  els.submitBtn?.addEventListener('click', handleCodeSubmit);
  els.input?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      validateCode();
    }
  });

  els.unmuteBtn?.addEventListener('click', () => {
    if (!els.video) return;
    els.video.muted = false;
    els.video.volume = 1;
    els.video.currentTime = 0;
    els.video.play().catch(() => {});
    els.unmuteBtn.hidden = true;
  });

  els.btnGoNow?.addEventListener('click', () => {
    window.location.href = RICK_ROLL_URL;
  });

  els.btnToggleTimer?.addEventListener('click', () => {
    timerPaused = !timerPaused;
    els.btnToggleTimer.textContent = timerPaused ? 'Reanudar' : 'Pausar';
  });
}

function init() {
  bindEvents();
  try {
    initParticles();
  } catch (err) {
    console.error('Error iniciando partículas:', err);
  }
  els.input?.focus();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
