(() => {
'use strict';

const { createScene } = window.ChristmasScene;
const { createCinema, createLetter, ease } = window.ChristmasCinema;

const el = (id) => document.getElementById(id);
const night = el('night');
const canvas = el('particle-canvas');
const play = el('play');
const welcome = el('welcome');
const greeting = el('greeting');
const skip = el('skip');
const cardActions = el('card-actions');
const restart = el('restart');
const particleToggle = el('particle-toggle');
const options = el('options');
const optionsPanel = el('options-panel');
const fullscreen = el('fullscreen');
const galaxy = el('galaxy');
const score = el('christmas-score');
const voice = el('voice-greeting');
const camera = el('camera');
const preview = el('camera-preview');
const status = el('interaction-status');
const hasVoice = Boolean(voice.getAttribute('src'));
const localFile = location.protocol === 'file:';
const cameraAvailable = !localFile && window.isSecureContext;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const scene = createScene(canvas, { initialScattered: true });
const cinema = createCinema(el('sky-canvas'), el('effect-canvas'));
const letter = createLetter(el('letter-canvas'), Array.from(el('message').children, (p) => p.textContent));
let scattered = true;
let voiceFinished = !hasVoice;
let mode = 'welcome';
let time = 0;
let ambient = 0;
let opened = false;
let previousFrame = 0;
let drawRequest = 0;
let shownGreeting = false;
let audioStarted = false;
let playing = false;
let playRequest = 0;
let retryVoice = false;
let mixerAttempted = false;
let mixer;
let musicGain;

camera.hidden = hasVoice || !cameraAvailable;
fullscreen.hidden = !document.fullscreenEnabled;

function setScattered(value, { immediate = false, interactive = false } = {}) {
  scattered = value;
  scene.setScattered(value, { immediate, interactive });
  canvas.setAttribute('aria-label', value ? '散开的圣诞星尘' : '可旋转、可聚散的粒子圣诞树');
  particleToggle.querySelector('b').textContent = value ? '聚拢成树' : '散开星尘';
  if (motion.matches) paint();
}

function setMode(value) {
  const wasSkipping = document.activeElement === skip;
  mode = value;
  night.dataset.mode = value;
  welcome.hidden = value !== 'welcome';
  skip.hidden = value !== 'intro';
  cardActions.hidden = value !== 'card';
  galaxy.setAttribute('aria-pressed', String(value === 'galaxy'));
  galaxy.querySelector('b').textContent = value === 'galaxy' ? '回到圣诞树' : '切换到星系';
  updateScenePause();
  if (value === 'card' && wasSkipping) restart.focus({ preventScroll: true });
}

function paint() {
  const ready = mode === 'card' || mode === 'galaxy';
  const compose = ready ? 1 : ease(15.4, 18.1, time);
  const title = ready ? 1 : ease(16.3, 18.6, time);
  scene.compose(compose);
  night.style.setProperty('--nightfall', ready ? 1 : ease(6.8, 13.9, time));
  night.style.setProperty('--tree', mode === 'galaxy' ? 0 : ready ? 1 : ease(7.25, 10.5, time));
  night.style.setProperty('--title', title);
  if ((title > 0) !== shownGreeting) {
    shownGreeting = title > 0;
    greeting.toggleAttribute('inert', !shownGreeting);
    greeting.setAttribute('aria-hidden', String(!shownGreeting));
  }
  const letters = letter.draw(mode === 'galaxy' ? 0 : ready ? 100 : time, ambient);
  cinema.draw({ time: ready ? 100 : time, ambient, lights: scene.getLights(),
    mode: mode === 'card' && motion.matches ? 'still' : mode, letters });
}

function frame(now) {
  drawRequest = 0;
  const dt = previousFrame ? Math.min((now - previousFrame) / 1000, .25) : 0;
  previousFrame = now;
  ambient += dt;
  if (mode === 'intro') {
    time += dt;
    if (!voiceFinished) time = Math.min(time, 7.55);
    if (!opened && time >= 8.3) {
      opened = true;
      setScattered(false);
    }
    if (time >= 39.7) setMode('card');
  }
  paint();
  queue();
}

function queue() {
  if (!drawRequest && !document.hidden && (mode === 'intro' || !motion.matches && mode !== 'welcome')) {
    drawRequest = requestAnimationFrame(frame);
  }
}

function showCard() {
  opened = true;
  time = 40;
  setMode('card');
  setScattered(false, { immediate: true });
  paint();
  queue();
}

function begin(withAudio, replay = false) {
  if (withAudio && hasVoice && voiceFinished) {
    voiceFinished = false;
    voice.currentTime = 0;
    camera.hidden = true;
  }
  if (withAudio && (!playing || !voiceFinished)) startAudio();
  if (motion.matches && !replay) return showCard();
  time = 0;
  opened = false;
  previousFrame = 0;
  scene.resetView();
  setScattered(true, { immediate: true });
  setMode('intro');
  paint();
  queue();
}

function setPlaybackState(value) {
  playing = value;
  play.setAttribute('aria-pressed', String(value));
  play.setAttribute('aria-label', value ? '暂停音频' : voiceFinished ? '播放圣诞音乐' : '播放圣诞祝福');
  play.querySelector('use').setAttribute('href', value ? '#icon-sound' : '#icon-muted');
}
setPlaybackState(false);

function setMusicLevel(underVoice) {
  const volume = underVoice ? .24 : .67;
  if (musicGain) musicGain.gain.setTargetAtTime(volume, mixer.currentTime, .17);
  else score.volume = volume;
}

function startMixer() {
  if (localFile) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (Audio && !mixerAttempted) {
    mixerAttempted = true;
    try {
      mixer = new Audio();
      const source = mixer.createMediaElementSource(score);
      musicGain = mixer.createGain();
      musicGain.gain.value = voiceFinished ? .67 : .24;
      source.connect(musicGain).connect(mixer.destination);
    } catch {
      musicGain = undefined;
    }
  }
  if (mixer?.state !== 'running') mixer?.resume().catch(() => {});
}

function finishVoice() {
  if (voiceFinished) return;
  voiceFinished = true;
  camera.hidden = !cameraAvailable;
  setMusicLevel(false);
  if (!playing) setPlaybackState(false);
}

function pauseAudio() {
  playRequest++;
  score.pause();
  voice.pause();
  setPlaybackState(false);
}

function voiceFailed() {
  if (voiceFinished) return;
  retryVoice = true;
  audioStarted = false;
  pauseAudio();
  play.setAttribute('aria-invalid', 'true');
  status.textContent = '语音祝福无法播放，可以再次点击声音按钮。';
}

async function startAudio() {
  const request = ++playRequest;
  if (retryVoice) {
    retryVoice = false;
    if (voice.error) voice.load();
  }
  play.removeAttribute('aria-invalid');
  audioStarted = true;
  startMixer();
  setMusicLevel(!voiceFinished);
  setPlaybackState(true);
  const music = score.play();
  const narration = voiceFinished ? Promise.resolve() : voice.play();
  const [musicResult, voiceResult] = await Promise.allSettled([music, narration]);
  if (request !== playRequest) return;
  if (voiceResult.status === 'rejected') {
    voiceFailed();
    return;
  }
  if (musicResult.status === 'rejected' && (voiceFinished || voice.paused)) {
    audioStarted = false;
    setPlaybackState(false);
    status.textContent = '音频无法播放，可以再次点击声音按钮。';
  }
}

voice.addEventListener('ended', () => {
  finishVoice();
  if (score.paused) setPlaybackState(false);
});
voice.addEventListener('error', () => {
  if (audioStarted) voiceFailed();
});
play.addEventListener('click', () => playing ? pauseAudio() : startAudio());
el('begin').addEventListener('click', () => {
  begin(true);
  play.focus({ preventScroll: true });
});
skip.addEventListener('click', showCard);
function toggleOptions(open) {
  optionsPanel.hidden = !open;
  options.setAttribute('aria-expanded', String(open));
}
options.addEventListener('click', () => toggleOptions(optionsPanel.hidden));
document.addEventListener('pointerdown', (event) => {
  if (!optionsPanel.hidden && !optionsPanel.contains(event.target) && !options.contains(event.target)) toggleOptions(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !optionsPanel.hidden) {
    toggleOptions(false);
    options.focus();
  }
});
restart.addEventListener('click', () => {
  toggleOptions(false);
  closeCamera();
  begin(hasVoice || !audioStarted, true);
  skip.focus({ preventScroll: true });
});
galaxy.addEventListener('click', () => {
  toggleOptions(false);
  if (mode === 'galaxy') showCard();
  else {
    closeCamera();
    setMode('galaxy');
    paint();
    queue();
  }
  options.focus();
});
fullscreen.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await night.requestFullscreen();
  } catch {
    status.textContent = '当前浏览器无法进入全屏。';
  }
});
document.addEventListener('fullscreenchange', () => {
  fullscreen.setAttribute('aria-pressed', String(!!document.fullscreenElement));
  fullscreen.setAttribute('aria-label', document.fullscreenElement ? '退出全屏' : '全屏');
});

function toggleParticles() {
  if (mode !== 'card') return;
  setScattered(!scattered, { interactive: true });
  status.textContent = scattered ? '星尘已散开。' : '星尘正在聚成圣诞树。';
}

particleToggle.addEventListener('click', toggleParticles);
let pointer;
let suppressClick = false;
canvas.addEventListener('pointerdown', (event) => {
  if (mode !== 'card' || !event.isPrimary || event.button !== 0) return;
  suppressClick = false;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId !== pointer?.id) return;
  const dx = event.clientX - pointer.x;
  const dy = event.clientY - pointer.y;
  if (!pointer.moved && Math.hypot(dx, dy) < 6) return;
  suppressClick = true;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: true };
  canvas.classList.add('dragging');
  scene.rotate(dx, dy);
});
function releasePointer(event) {
  if (event.pointerId !== pointer?.id) return;
  pointer = undefined;
  canvas.classList.remove('dragging');
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, releasePointer);
canvas.addEventListener('click', () => {
  if (!suppressClick) toggleParticles();
  suppressClick = false;
});
function updateScenePause() { scene.setPaused(document.hidden || mode === 'galaxy' || mode === 'welcome' || (motion.matches && mode !== 'intro')); }
document.addEventListener('visibilitychange', () => {
  updateScenePause();
  previousFrame = 0;
  if (document.hidden && drawRequest) {
    cancelAnimationFrame(drawRequest);
    drawRequest = 0;
  }
  queue();
});
motion.addEventListener('change', () => {
  updateScenePause();
  if (motion.matches && mode === 'intro') showCard();
  previousFrame = 0;
  paint();
  queue();
});
window.addEventListener('resize', () => {
  cinema.resize();
  letter.resize();
  requestAnimationFrame(paint);
});

let controller;
let gestureControl;
function closeCamera(message = '', failed = false) {
  const previous = controller;
  const control = gestureControl;
  controller = undefined;
  gestureControl = undefined;
  previous?.abort();
  control?.stop();
  preview.hidden = true;
  camera.removeAttribute('aria-busy');
  camera.setAttribute('aria-pressed', 'false');
  camera.querySelector('b').textContent = '开启手势';
  camera.setAttribute('aria-invalid', String(failed));
  status.textContent = message;
}

camera.addEventListener('click', async () => {
  if (controller) return closeCamera();
  if (!cameraAvailable || !voiceFinished) return;
  if (mode !== 'card') showCard();
  toggleOptions(false);
  const attempt = new AbortController();
  controller = attempt;
  camera.setAttribute('aria-busy', 'true');
  camera.removeAttribute('aria-invalid');
  camera.querySelector('b').textContent = '取消启动手势';
  status.textContent = '正在打开手势识别，请按浏览器提示授权摄像头。';
  try {
    const { createGestureControl } = await import('./gestures.js');
    if (controller !== attempt) return;
    const control = await createGestureControl({
      video: preview,
      signal: attempt.signal,
      onOpen: () => setScattered(true, { interactive: true }),
      onFist: () => setScattered(false, { interactive: true }),
      onRotate: (x, y) => scene.rotate(x, y),
      onStatus: (state) => {
        if (controller !== attempt) return;
        if (state === 'active') {
          preview.hidden = false;
          camera.removeAttribute('aria-busy');
          camera.setAttribute('aria-pressed', 'true');
          camera.querySelector('b').textContent = '关闭手势';
          status.textContent = '手势已开启。张开手掌散开粒子，握拳聚拢。';
        }
        if (state === 'ended' || state === 'error') closeCamera('手势识别已停止，仍可点击或拖动圣诞树。', true);
      },
    });
    if (controller === attempt) gestureControl = control;
    else control.stop();
  } catch {
    if (controller === attempt) closeCamera('无法启动手势识别，仍可点击或拖动圣诞树。', true);
  }
});
window.addEventListener('pagehide', () => {
  pauseAudio();
  closeCamera();
});
if (new URLSearchParams(location.search).get('view') === 'card') showCard();
else {
  updateScenePause();
  paint();
}
})();
