import { createScene } from './scene.js?v=greeting';
import { attachGreeting } from './greeting.js';

const el = (id) => document.getElementById(id);
const canvas = el('particle-canvas');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const icon = (button, name) => button.querySelector('use').setAttribute('href', `#icon-${name}`);
const label = (button, value) => {
  button.setAttribute('aria-label', value);
  button.title = value;
};
const pressed = (button, value) => button.setAttribute('aria-pressed', value);
const magic = el('magic');
const pause = el('pause');
const camera = el('camera');
const gestureNote = el('gesture-note');
const cameraCard = el('camera-card');
const cameraPreview = el('camera-preview');
const sceneLabel = el('scene-label');

const starfield = document.createDocumentFragment();
let seed = 73573;
function random() {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 4294967296;
}
for (let i = 0; i < 92; i++) {
  const star = document.createElement('i');
  const size = i % 12 === 0 ? 2 : random() * 1.05 + .55;
  star.style.cssText = `--x:${(random() * 98 + 1).toFixed(2)}%;--y:${(random() * 98 + 1).toFixed(2)}%;--dot:${size}px;--opacity:${(random() * .37 + .1).toFixed(2)}`;
  starfield.append(star);
}
el('starfield').append(starfield);

const stage = el('stage');
const scene = createScene(canvas, { reducedMotion: reducedMotion.matches, initialScattered: true });
let scattered = true;
let paused = reducedMotion.matches;
let greetingSpeaking = false;

function setScattered(next) {
  scattered = next;
  scene.setScattered(next);
  pressed(magic, next);
  magic.querySelector('span').textContent = next ? '聚拢星尘' : '散开星尘';
  if (stage.dataset.greeting === 'complete') {
    sceneLabel.textContent = next ? '漫天星尘' : '星树';
    canvas.setAttribute('aria-label', next ? '漫天星尘' : '发光的三维粒子圣诞树');
  }
}
function setPaused(next) {
  paused = next;
  scene.setPaused(next || document.hidden);
  pressed(pause, next);
  label(pause, next ? '播放动画' : '暂停动画');
  icon(pause, next ? 'play' : 'pause');
}
setPaused(paused);
const greeting = attachGreeting({
  onBegin: () => {
    closeCamera();
    setScattered(true);
    canvas.setAttribute('aria-label', '冬日星尘');
  },
  onReveal: () => {
    scene.resetView();
    setScattered(false);
  },
  onPlaybackChange: (speaking) => {
    greetingSpeaking = speaking;
    if (playing) master.gain.setTargetAtTime(speaking ? .055 : .28, audio.currentTime, .1);
  },
});
magic.addEventListener('click', () => setScattered(!scattered));
pause.addEventListener('click', () => setPaused(!paused));
el('reset').addEventListener('click', () => {
  scene.resetView();
  setScattered(false);
});
reducedMotion.addEventListener('change', (event) => setPaused(event.matches));
document.addEventListener('visibilitychange', () => scene.setPaused(document.hidden || paused));

for (const button of document.querySelectorAll('.theme')) {
  button.addEventListener('click', () => {
    const theme = button.dataset.theme;
    document.body.dataset.theme = theme;
    scene.setTheme(theme);
    for (const choice of document.querySelectorAll('.theme')) {
      pressed(choice, choice === button);
      choice.classList.toggle('active', choice === button);
    }
  });
}

let pointer;
canvas.addEventListener('pointerdown', (event) => {
  if (!greeting.isRevealed() || !event.isPrimary || event.button !== 0) return;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, moving: false };
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add('grabbing');
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId !== pointer?.id) return;
  const dx = event.clientX - pointer.x;
  const dy = event.clientY - pointer.y;
  if (!pointer.moving && Math.hypot(dx, dy) < 5) return;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, moving: true };
  scene.rotate(dx, dy);
});
function clearPointer(event) {
  if (pointer?.id !== event.pointerId) return;
  const wasMoving = pointer.moving;
  pointer = null;
  canvas.classList.remove('grabbing');
  if (greeting.isRevealed() && event.type === 'pointerup' && !wasMoving) setScattered(!scattered);
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, clearPointer);

const fs = el('fullscreen-toggle');
const page = document.documentElement;
if (!page.requestFullscreen || !document.fullscreenEnabled) fs.hidden = true;
fs.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await page.requestFullscreen();
  } catch {
    label(fs, '当前浏览器无法进入全屏');
  }
});
document.addEventListener('fullscreenchange', () => {
  const full = Boolean(document.fullscreenElement);
  label(fs, full ? '退出全屏' : '进入全屏');
  icon(fs, full ? 'minimize' : 'fullscreen');
});

const idleNote = gestureNote.innerHTML;
let controller;
let gestureControl;
function closeCamera(message) {
  const currentController = controller;
  const currentControl = gestureControl;
  controller = null;
  gestureControl = null;
  currentController?.abort();
  currentControl?.stop();
  cameraCard.hidden = true;
  pressed(camera, false);
  camera.querySelector('span').textContent = '开启手势';
  if (message) gestureNote.textContent = message;
  else gestureNote.innerHTML = idleNote;
}
const cameraErrors = {
  NotAllowedError: '未获得摄像头权限；仍可用鼠标或触屏互动。',
  NotFoundError: '没有找到摄像头；仍可点击或拖动圣诞树。',
  NotReadableError: '摄像头无法读取，可能正被其他应用使用。',
  INSECURE_CONTEXT: '手势模式需要 HTTPS 或 localhost。',
  UNSUPPORTED: '当前浏览器不支持摄像头；仍可点击互动。',
  MODEL_LOAD_FAILED: '手势模型加载失败，请检查网络后重试。',
};
camera.addEventListener('click', async () => {
  if (controller) return closeCamera();
  const currentController = new AbortController();
  controller = currentController;
  pressed(camera, true);
  camera.querySelector('span').textContent = '取消开启';
  gestureNote.textContent = '正在请求摄像头权限…';
  try {
    const { createGestureControl } = await import('./gestures.js');
    if (controller !== currentController) return;
    const currentControl = await createGestureControl({
      video: cameraPreview,
      signal: currentController.signal,
      onOpen: () => setScattered(true),
      onFist: () => setScattered(false),
      onRotate: (x, y) => scene.rotate(x, y),
      onStatus: (status) => {
        if (controller !== currentController) return;
        if (status === 'loading') gestureNote.textContent = '正在加载手势识别，首次开启可能需要几秒…';
        if (status === 'active') {
          cameraCard.hidden = false;
          camera.querySelector('span').textContent = '关闭手势';
          gestureNote.textContent = '识别已开启：张手散开 · 握拳聚拢 · 张手左右移动旋转。';
        }
        if (status === 'ended') closeCamera('摄像头已断开；你仍可以点击互动。');
        if (status === 'error') closeCamera('手势识别中断，请重试。');
      },
    });
    if (controller === currentController) gestureControl = currentControl;
    else currentControl.stop();
  } catch (error) {
    if (controller === currentController) closeCamera(cameraErrors[error.code] || cameraErrors[error.name] || '手势模式暂时无法开启，请稍后重试。');
  }
});
window.addEventListener('pagehide', () => closeCamera());

// A quiet music-box arrangement of the traditional public-domain melody.
const melody = [
  [64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],
  [65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],[62,1],[62,1],[64,1],[62,2],[67,2],
  [64,1],[64,1],[64,2],[64,1],[64,1],[64,2],[64,1],[67,1],[60,1.5],[62,.5],[64,4],
  [65,1],[65,1],[65,1.5],[65,.5],[65,1],[64,1],[64,1],[64,.5],[64,.5],[67,1],[67,1],[65,1],[62,1],[60,4],
];
const sound = el('sound');
const Audio = window.AudioContext || window.webkitAudioContext;
let audio, master, musicTimer, nextNote, melodyIndex, playing = false;
const beat = .42;
function bell(note, start, volume, decay) {
  const frequency = 440 * 2 ** ((note - 69) / 12);
  for (const [ratio, strength, length] of [[1, .8, decay], [2.01, .18, decay * .55], [3.012, .07, decay * .38]]) {
    const osc = audio.createOscillator();
    const env = audio.createGain();
    osc.frequency.value = frequency * ratio;
    env.gain.setValueAtTime(.0001, start);
    env.gain.exponentialRampToValueAtTime(volume * strength, start + .014);
    env.gain.exponentialRampToValueAtTime(.0001, start + length);
    osc.connect(env).connect(master);
    osc.start(start);
    osc.stop(start + length + .02);
  }
}
function scheduleMusic() {
  if (!playing) return;
  if (nextNote < audio.currentTime) nextNote = audio.currentTime + .04;
  while (nextNote < audio.currentTime + .2) {
    const [note, duration] = melody[melodyIndex];
    bell(note, nextNote, .22, .85);
    if (duration >= 2) bell(note === 62 || note === 67 ? 43 : 48, nextNote, .11, 1.25);
    const finalNote = melodyIndex === melody.length - 1;
    nextNote += beat * duration + (finalNote ? 1.25 : 0);
    melodyIndex = (melodyIndex + 1) % melody.length;
  }
}
function stopMusic() {
  if (!playing) return;
  playing = false;
  clearInterval(musicTimer);
  master.gain.setTargetAtTime(0, audio.currentTime, .035);
  pressed(sound, false);
  label(sound, '开启音乐');
  icon(sound, 'muted');
}
if (!Audio) sound.hidden = true;
sound.addEventListener('click', async () => {
  if (playing) return stopMusic();
  try {
    audio ??= new Audio();
    await audio.resume();
    if (playing) return;
    master = audio.createGain();
    master.gain.value = greetingSpeaking ? .055 : .28;
    master.connect(audio.destination);
    playing = true;
    melodyIndex = 0;
    nextNote = audio.currentTime + .06;
    scheduleMusic();
    musicTimer = setInterval(scheduleMusic, 65);
    pressed(sound, true);
    label(sound, '关闭音乐');
    icon(sound, 'volume');
  } catch {
    label(sound, '当前浏览器无法播放音乐');
  }
});
window.addEventListener('pagehide', stopMusic);
