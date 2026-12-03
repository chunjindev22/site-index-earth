// Pure static Vibi Cosmic Homepage — Three.js 3D Earth + 9 Orbiting AI Planets + UI Interactions
const home = document.getElementById('vibiHome');
const universe = document.getElementById('universe');
const solarSystem = document.getElementById('solarSystem');
const earthHost = document.getElementById('earth');
const globeCanvas = document.getElementById('globe');
const models = [...document.querySelectorAll('.model')];

const introScreen = document.getElementById('introScreen');
const introPct = document.getElementById('introPct');
const introFill = document.getElementById('introFill');
const introBar = document.getElementById('introBar');
const skipIntroBtn = document.getElementById('skipIntroBtn');
const pauseBtn = document.getElementById('pause');
const pauseGlyph = document.getElementById('pauseGlyph');
const toastEl = document.getElementById('toast');

let toastTimer;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

// ==================== INTRO PROGRESS ====================
let introDone = false;
function setProgress(pct) {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  introPct.textContent = clamped;
  introFill.style.width = `${clamped}%`;
  introBar.setAttribute('aria-valuenow', String(clamped));
}

function finishIntro() {
  if (introDone) return;
  introDone = true;
  setProgress(100);
  setTimeout(() => {
    introScreen.classList.add('is-hidden');
    home.classList.remove('is-intro');
    home.classList.add('is-entered');
    document.body.classList.remove('is-intro-active');
  }, 180);
}

skipIntroBtn.addEventListener('click', finishIntro);

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  finishIntro();
} else {
  let fakePct = 15;
  setProgress(fakePct);
  const ramp = setInterval(() => {
    if (introDone) return clearInterval(ramp);
    fakePct = Math.min(92, fakePct + 12);
    setProgress(fakePct);
  }, 140);
  setTimeout(() => {
    clearInterval(ramp);
    finishIntro();
  }, 1350);
}

// ==================== 9-PLANET 3D ORBIT MATH ====================
let phase = 0;
function paintModels() {
  if (!models.length || !solarSystem) return;
  const compact = home.clientWidth <= 600;
  const radius = compact ? 220 : Math.min(470, solarSystem.clientWidth * 0.40);
  models.forEach((model, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / models.length + phase;
    const depth = Math.sin(angle);
    const x = Math.cos(angle) * radius;
    const y = depth * (compact ? 135 : 155) + x * 0.07;
    const scale = 0.76 + (depth + 1) * 0.10;
    model.style.setProperty('--planet-x', `${x.toFixed(2)}px`);
    model.style.setProperty('--planet-y', `${y.toFixed(2)}px`);
    model.style.setProperty('--planet-scale', scale.toFixed(3));
    model.style.zIndex = depth > 0.25 ? '6' : '3';
  });
}

paintModels();

// ==================== POINTER PARALLAX ====================
universe.addEventListener(
  'pointermove',
  (e) => {
    if (home.dataset.paused === 'true') return;
    const box = universe.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width - 0.5) * 10;
    const py = ((e.clientY - box.top) / box.height - 0.5) * 7;
    home.style.setProperty('--parallax-x', `${px.toFixed(2)}px`);
    home.style.setProperty('--parallax-y', `${py.toFixed(2)}px`);
  },
  { passive: true }
);

// ==================== SCROLL REVEAL ====================
const revealNodes = [...document.querySelectorAll('.content > *, .feature, .steps li')];
if ('IntersectionObserver' in window) {
  revealNodes.forEach((n) => n.classList.add('reveal-on-scroll'));
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  revealNodes.forEach((n) => io.observe(n));
}

// ==================== PAUSE / RESUME MOTION ====================
pauseBtn.addEventListener('click', () => {
  const paused = home.dataset.paused === 'true';
  home.dataset.paused = paused ? 'false' : 'true';
  pauseBtn.setAttribute('aria-pressed', String(!paused));
  pauseGlyph.textContent = paused ? 'Ⅱ' : '▷';
});

// ==================== THREE.JS 3D EARTH ====================
let renderer, scene, camera, earth, clouds;

function createProceduralEarthTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#2994d1');
  grad.addColorStop(0.5, '#1e78b4');
  grad.addColorStop(1, '#2487c7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Stylized continents fallback for file:// protocol
  ctx.fillStyle = '#5fa85c';
  const blobs = [
    [220, 170, 95, 65], [300, 310, 58, 90], [530, 165, 85, 55],
    [560, 290, 75, 85], [730, 185, 130, 75], [820, 355, 65, 45],
  ];
  blobs.forEach(([x, y, rx, ry]) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0.25, 0, Math.PI * 2);
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

async function initEarth() {
  try {
    const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.176.0/build/three.module.js');
    renderer = new THREE.WebGLRenderer({
      canvas: globeCanvas,
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.z = 3.6;

    const loader = new THREE.TextureLoader();
    let dayTex, nightTex, cloudsTex;
    try {
      [dayTex, nightTex, cloudsTex] = await Promise.all([
        loader.loadAsync('assets/earth-day.jpg'),
        loader.loadAsync('assets/earth-night.png'),
        loader.loadAsync('assets/earth-clouds.png'),
      ]);
      const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
      [dayTex, nightTex, cloudsTex].forEach((t) => { t.anisotropy = maxAniso; });
      dayTex.colorSpace = THREE.SRGBColorSpace;
      nightTex.colorSpace = THREE.SRGBColorSpace;
    } catch {
      dayTex = createProceduralEarthTexture(THREE);
    }

    const earthMat = new THREE.MeshStandardMaterial({
      map: dayTex,
      color: 0xe6f8ff,
      roughness: 0.68,
      metalness: 0.08,
      ...(nightTex
        ? { emissiveMap: nightTex, emissive: 0xffd98e, emissiveIntensity: 1.85 }
        : { emissive: 0x08202e, emissiveIntensity: 0.2 }),
    });

    earth = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), earthMat);
    earth.rotation.set(0.06, 2.5, -0.17);
    scene.add(earth);

    // Clear bright blue atmosphere rim
    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.038, 48, 32),
      new THREE.MeshBasicMaterial({
        color: 0x5cd6ff,
        transparent: true,
        opacity: 0.16,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(atmosphere);

    if (cloudsTex) {
      clouds = new THREE.Mesh(
        new THREE.SphereGeometry(1.013, 48, 32),
        new THREE.MeshStandardMaterial({
          map: cloudsTex,
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      clouds.rotation.copy(earth.rotation);
      scene.add(clouds);
    }

    scene.add(new THREE.AmbientLight(0x3a6a8f, 0.05));
    const sun = new THREE.DirectionalLight(0xfffaf0, 4.2);
    scene.add(sun);

    const updateSunByTime = () => {
      const now = new Date();
      const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
      // Keep sun predominantly lateral so one side is clearly day and the other side is night
      const tilt = Math.sin(((utcHours - 12) / 24) * Math.PI * 2) * 1.4;
      sun.position.set(-5.5, 1.5, 1.8 + tilt);
    };
    updateSunByTime();
    setInterval(updateSunByTime, 10000);

    renderer.setSize(earthHost.clientWidth, earthHost.clientHeight, false);
    renderer.render(scene, camera);
    earthHost.classList.add('ready');
    finishIntro();
  } catch (err) {
    console.warn('Three.js init fallback:', err);
    finishIntro();
  }
}

initEarth();

// Animation loop
const frameInterval = window.matchMedia('(max-width: 600px)').matches ? 33 : 16;
let previous = performance.now();
let lastPaint = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const delta = Math.min((now - previous) / 1000, 0.05);
  previous = now;
  if (home.dataset.paused !== 'true' && !document.hidden) {
    phase += delta * 0.065;
    if (earth) earth.rotation.y += delta * 0.07;
    if (clouds) clouds.rotation.y += delta * 0.08;
    if (now - lastPaint >= frameInterval) {
      paintModels();
      if (renderer && scene && camera) renderer.render(scene, camera);
      lastPaint = now;
    }
  }
}
requestAnimationFrame(animate);

new ResizeObserver(() => {
  paintModels();
  if (renderer && earthHost) {
    renderer.setSize(earthHost.clientWidth, earthHost.clientHeight, false);
  }
}).observe(solarSystem);

// ==================== THEME & LANGUAGE DROPDOWNS ====================
const langBtn = document.getElementById('langBtn');
const langMenu = document.getElementById('langMenu');
const themeBtn = document.getElementById('themeBtn');
const themeMenu = document.getElementById('themeMenu');

function closeMenus() {
  langMenu.classList.remove('open');
  themeMenu.classList.remove('open');
}

langBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  themeMenu.classList.remove('open');
  langMenu.classList.toggle('open');
});

themeBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  langMenu.classList.remove('open');
  themeMenu.classList.toggle('open');
});

document.addEventListener('click', closeMenus);

function applyTheme(mode) {
  const isDark =
    mode === 'dark' ||
    (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', isDark);
  document.querySelectorAll('[data-theme-check]').forEach((el) => {
    el.textContent = el.dataset.themeCheck === mode ? '✓' : '';
  });
  localStorage.setItem('vibi-theme', mode);
}

document.querySelectorAll('[data-theme]').forEach((btn) => {
  btn.addEventListener('click', () => {
    applyTheme(btn.dataset.theme);
    closeMenus();
  });
});

applyTheme(localStorage.getItem('vibi-theme') || 'dark');

// i18n dictionary (VI & EN)
const dict = {
  vi: {
    nav_home: 'Trang chủ', nav_dashboard: 'Bảng điều khiển', nav_models: 'Quảng trường mô hình',
    nav_rankings: 'Bảng xếp hạng', nav_status: 'Trạng thái kênh', nav_iq: 'Giám sát IQ',
    nav_canvas: 'Canvas vô hạn', nav_docs: 'Tài liệu', nav_login: 'Đăng nhập',
    theme_light: 'Ánh sáng', theme_dark: 'Tối', theme_system: 'Hệ thống',
    intro_preparing: 'Đang chuẩn bị vũ trụ AI cho bạn', intro_skip: 'Bỏ qua giới thiệu',
    note_left_top: 'NHIỀU MÔ HÌNH. MỘT KẾT NỐI.', note_left_sub: 'Sẵn sàng cho ý tưởng tiếp theo.',
    note_right_top: 'VĂN BẢN · HÌNH ẢNH · VIDEO', note_right_sub: 'Hành trình mới bắt đầu tại đây.',
    hero_eyebrow: 'VIBI · Cổng AI', hero_title: 'Một khóa. Cả vũ trụ AI.',
    hero_tagline: 'Từ một dòng mã đến vô vàn sáng tạo.', gpt_series: 'Dòng GPT',
    mod_lang: 'Mô hình ngôn ngữ', mod_img: 'Tạo ảnh', mod_vid: 'Tạo video',
    cta_dashboard: 'Mở bảng điều khiển', cta_models: 'Khám phá mô hình',
    scroll_cue: 'CUỘN XUỐNG ĐỂ KHÁM PHÁ',
    s1_eyebrow: '01 / TỪ MÃ NGUỒN ĐẾN SÁNG TẠO', s1_title: 'Mọi sáng tạo,<br />một điểm kết nối.',
    s1_intro: 'Một không gian để quản lý API, khám phá mô hình và theo dõi cách bạn sử dụng AI.',
    c1_label: 'Văn bản', c1_title: 'Từ ý tưởng đến câu trả lời.',
    c1_desc: 'Khám phá các mô hình đang được mở trên Vibi, xem thông tin và mức giá trước khi sử dụng.',
    c2_label: 'Hình ảnh', c2_title: 'Tạo hình ảnh',
    c2_desc: 'Khám phá các mô hình tạo ảnh và tính năng chỉnh sửa được hỗ trợ trong danh mục.',
    c3_label: 'Video', c3_title: 'Tạo video',
    c3_desc: 'Khám phá các mô hình video, định dạng hỗ trợ và tùy chọn tạo nội dung trong danh mục.',
    catalogue_note: 'Hãy xem danh mục mô hình và quyền của tài khoản. Biểu tượng trên trang chủ thể hiện các hệ mô hình; khả năng truy cập phụ thuộc kênh đã tích hợp và nhóm của bạn.',
    s2_eyebrow: '02 / KẾT NỐI', s2_title: 'Một khóa, nhiều khả năng.',
    s2_intro: 'Quản lý khóa API và quyền truy cập các mô hình được cấp cho tài khoản của bạn.',
    s2_key_eyebrow: 'Khóa API', s2_key_title: 'một điểm kết nối.',
    s2_key_desc: 'Dùng địa chỉ API, khóa cá nhân và đúng tên mô hình trong danh mục.',
    s2_key_link: 'Quản lý khóa API', u1_title: 'Danh mục mô hình',
    u2_title: 'Nhật ký sử dụng', u2_desc: 'Theo dõi lịch sử gọi API, lượng sử dụng và chi phí tại cùng một nơi.',
    u2_link: 'Xem lịch sử sử dụng', s3_eyebrow: '02 / BẮT ĐẦU CÙNG VIBI',
    s3_title: 'Từ một dòng mã,<br />mở ra điều tiếp theo.', s3_endpoint_label: 'Địa chỉ API của bạn',
    copy: 'Sao chép', step1_title: 'Mở bảng điều khiển', step1_desc: 'Đăng nhập vào tài khoản Vibi được cấp cho bạn.',
    step2_title: 'Tạo khóa API của bạn', step2_desc: 'Chọn hạn mức và các quyền phù hợp với ứng dụng.',
    step3_title: 'Kết nối và bắt đầu', s4_eyebrow: '03 / MỘT VÀI ĐIỀU BẠN CÓ THỂ MUỐN BIẾT',
    s4_title: 'Trước khi bắt đầu.', faq1_q: 'Một khóa API có dùng được nhiều mô hình không?',
    faq1_a: 'Có. Một khóa có thể gọi các mô hình được mở cho nhóm tài khoản và được cho phép trong cài đặt của khóa đó.',
    faq2_q: 'Làm sao biết mô hình nào đang sử dụng được?', faq3_q: 'Tôi xem chi phí và lịch sử ở đâu?',
    faq3_a: 'Bạn có thể xem trong bảng điều khiển và trang lịch sử sử dụng sau khi đăng nhập.',
    licenses: 'Giấy phép', pet_bubble: 'Cần hỗ trợ? Hỏi Vibi nhé •', pet_badge: 'Hỗ trợ AI',
    amb_title: 'Một chút bình yên', amb_desc: 'Bật âm thanh nền nhẹ nhàng bằng Web Audio API để thư giãn trong lúc khám phá vũ trụ AI.',
    amb_play: '▶ Phát nhạc nền dịu nhẹ',
  },
  en: {
    nav_home: 'Home', nav_dashboard: 'Dashboard', nav_models: 'Models',
    nav_rankings: 'Rankings', nav_status: 'Status', nav_iq: 'IQ Monitor',
    nav_canvas: 'Infinite Canvas', nav_docs: 'Docs', nav_login: 'Sign in',
    theme_light: 'Light', theme_dark: 'Dark', theme_system: 'System',
    intro_preparing: 'Preparing your AI universe', intro_skip: 'Skip introduction',
    note_left_top: 'MANY MODELS. ONE CONNECTION.', note_left_sub: 'Built for what comes next.',
    note_right_top: 'TEXT · IMAGE · VIDEO', note_right_sub: 'Your next chapter starts here.',
    hero_eyebrow: 'VIBI · AI gateway', hero_title: 'One Key. A Universe of AI.',
    hero_tagline: 'From a line of code to limitless possibilities.', gpt_series: 'GPT series',
    mod_lang: 'Language models', mod_img: 'Image creation', mod_vid: 'Video generation',
    cta_dashboard: 'Open dashboard', cta_models: 'Explore models',
    scroll_cue: 'SCROLL TO EXPLORE',
    s1_eyebrow: '01 / FROM CODE TO CREATION', s1_title: 'Every creation.<br />One connection.',
    s1_intro: 'A space to manage APIs, explore models and follow your AI usage.',
    c1_label: 'Text', c1_title: 'From ideas to answers.',
    c1_desc: 'Explore available models, their details and pricing before use.',
    c2_label: 'Image', c2_title: 'Image Generation',
    c2_desc: 'Explore image models and supported editing features in the catalogue.',
    c3_label: 'Video', c3_title: 'Video generation',
    c3_desc: 'Explore video models, supported formats and generation options in the catalogue.',
    catalogue_note: 'Check the model catalogue and your account permissions. Homepage logos represent model families; access depends on configured channels and your group.',
    s2_eyebrow: '02 / CONNECTION', s2_title: 'One key, more possibilities.',
    s2_intro: 'Manage API keys and access to the models enabled for your account.',
    s2_key_eyebrow: 'API Keys', s2_key_title: 'One connection.',
    s2_key_desc: 'Use your API endpoint, personal key and an available model ID.',
    s2_key_link: 'Manage API keys', u1_title: 'Model catalogue',
    u2_title: 'Usage Logs', u2_desc: 'Track API requests, usage and costs in one place.',
    u2_link: 'View usage history', s3_eyebrow: '02 / GET STARTED WITH VIBI',
    s3_title: 'From a line of code,<br />to your next idea.', s3_endpoint_label: 'Your API endpoint',
    copy: 'Copy', step1_title: 'Open dashboard', step1_desc: 'Sign in to your Vibi account.',
    step2_title: 'Create your API key', step2_desc: 'Choose limits and permissions for your application.',
    step3_title: 'Connect and begin', s4_eyebrow: '03 / A FEW THINGS TO KNOW',
    s4_title: 'Before you begin.', faq1_q: 'Can one API key access multiple models?',
    faq1_a: 'Yes. Your key can access models enabled for your account group and allowed by its key settings.',
    faq2_q: 'How do I know which models are available?', faq3_q: 'Where can I see costs and usage history?',
    faq3_a: 'After signing in, open the dashboard or usage history page.',
    licenses: 'Licenses', pet_bubble: 'Need help? Ask Vibi •', pet_badge: 'AI Help',
    amb_title: 'A moment of calm', amb_desc: 'Play a gentle ambient synth pad via Web Audio API while exploring the AI universe.',
    amb_play: '▶ Play gentle ambience',
  },
};

function applyLang(lang) {
  const t = dict[lang] || dict.vi;
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (t[key]) el.innerHTML = t[key];
  });
  document.querySelectorAll('[data-lang-check]').forEach((el) => {
    el.textContent = el.dataset.langCheck === lang ? '✓' : '';
  });
}

document.querySelectorAll('[data-lang]').forEach((btn) => {
  btn.addEventListener('click', () => {
    applyLang(btn.dataset.lang);
    closeMenus();
  });
});

// ==================== COPY BUTTONS ====================
document.querySelectorAll('[data-copy]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      showToast('Đã sao chép địa chỉ API!');
    } catch {
      showToast('Không thể sao chép tự động.');
    }
  });
});

document.getElementById('copyCurlBtn').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(document.getElementById('curlSnippet').textContent);
    showToast('Đã sao chép lệnh cURL!');
  } catch {
    showToast('Không thể sao chép tự động.');
  }
});

// ==================== AMBIENCE MODAL & WEB AUDIO ====================
const ambienceBtn = document.getElementById('ambienceBtn');
const ambienceModal = document.getElementById('ambienceModal');
const closeAmbienceBtn = document.getElementById('closeAmbienceBtn');
const toggleAudioBtn = document.getElementById('toggleAudioBtn');

let audioCtx, audioGain, audioPlaying = false;

ambienceBtn.addEventListener('click', () => ambienceModal.classList.add('open'));
closeAmbienceBtn.addEventListener('click', () => ambienceModal.classList.remove('open'));
ambienceModal.addEventListener('click', (e) => {
  if (e.target === ambienceModal) ambienceModal.classList.remove('open');
});

toggleAudioBtn.addEventListener('click', () => {
  if (!audioPlaying) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    audioGain = audioCtx.createGain();
    audioGain.gain.value = 0.04;
    audioGain.connect(audioCtx.destination);
    [220, 277.18, 329.63, 440].forEach((freq) => {
      const osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(audioGain);
      osc.start();
    });
    audioPlaying = true;
    toggleAudioBtn.textContent = '⏸ Tắt nhạc nền';
  } else {
    audioCtx?.close();
    audioPlaying = false;
    toggleAudioBtn.textContent = '▶ Phát nhạc nền dịu nhẹ';
  }
});

document.getElementById('bellBtn').addEventListener('click', () => {
  showToast('Vibi API Gateway đang hoạt động ổn định 100%.');
});

document.getElementById('petBtn').addEventListener('click', () => {
  showToast('Xin chào! Mình là Vibi AI — bạn có thể sao chép cURL bên dưới để thử ngay.');
});
