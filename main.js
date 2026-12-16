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
const chapterNav = el('chapter-nav');
const chapterPrev = el('chapter-prev');
const chapterNext = el('chapter-next');
const chapterCount = el('chapter-count');
const chapterTitle = el('chapter-title');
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
const handPanel = el('hand-panel');
const handHint = el('hand-hint');
const formationMeter = el('formation-meter');
const formationProgress = el('formation-progress');
const formationPercent = el('formation-percent');
const recordingNote = el('recording-note');
const latestRecording = el('latest-recording');
const status = el('interaction-status');
const hasVoice = Boolean(voice.getAttribute('src'));
const localFile = location.protocol === 'file:';
const cameraAvailable = !localFile && window.isSecureContext;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const scene = createScene(canvas, { initialScattered: true });
const cinema = createCinema(el('sky-canvas'), el('effect-canvas'));
const letter = createLetter(el('letter-canvas'), Array.from(el('message').children, (p) => p.textContent));
const chapters = [
  { from: 0, title: '星光' },
  { from: 4.55, title: '星尘' },
  { from: 8.3, title: '成树' },
  { from: 18.6, title: '祝福' },
  { from: 39.7, title: '贺卡' },
];
const TREE_CHAPTER = 2;
const LAST_CHAPTER = chapters.length - 1;
const SHAPING_HOLD = 14.85;
let scattered = true;
let voiceFinished = !hasVoice;
let mode = 'welcome';
let time = 0;
let ambient = 0;
let opened = false;
let shownChapter = -1;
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
let handActive = false;
let handAmount = null;
let manualHandAnchor = null;
let pageLeaving = false;

camera.hidden = hasVoice || !cameraAvailable;
fullscreen.hidden = !document.fullscreenEnabled;

function setScattered(value, { immediate = false, interactive = false } = {}) {
  scattered = value;
  scene.setScattered(value, { immediate, interactive });
  canvas.setAttribute('aria-label', value ? '散开的圣诞星尘' : '可旋转、可聚散的粒子圣诞树');
  particleToggle.querySelector('b').textContent = value ? '聚拢成树' : '散开星尘';
  if (motion.matches) paint();
}

function canShapeTree() {
  return mode === 'card' || mode === 'intro' && currentChapter() >= TREE_CHAPTER;
}

function updateFormationMeter(value = handAmount ?? scene.getLights().formed) {
  formationMeter.hidden = !handActive || !canShapeTree();
  if (formationMeter.hidden) return;
  const percentage = Math.round(value * 100);
  if (formationPercent.textContent !== `${percentage}%`) {
    formationProgress.value = percentage;
    formationPercent.textContent = `${percentage}%`;
  }
}

function shapeTree(value) {
  if (!Number.isFinite(value)) return;
  handAmount = Math.max(0, Math.min(1, value));
  if (!canShapeTree()) return;
  if (manualHandAnchor !== null && Math.abs(handAmount - manualHandAnchor) < .085) return;
  manualHandAnchor = null;
  scene.setFormation(handAmount);
  const isMostlyScattered = handAmount < .5;
  if (isMostlyScattered !== scattered) {
    scattered = isMostlyScattered;
    canvas.setAttribute('aria-label', '由手掌张开程度控制的粒子圣诞树');
    particleToggle.querySelector('b').textContent = scattered ? '聚拢成树' : '散开星尘';
  }
  updateFormationMeter();
  if (motion.matches) paint();
}

function beginFormation() {
  if (handActive) shapeTree(handAmount ?? 0);
  else setScattered(false);
}

function setMode(value) {
  const wasSkipping = document.activeElement === skip;
  mode = value;
  night.dataset.mode = value;
  welcome.hidden = value !== 'welcome';
  skip.hidden = value !== 'intro';
  chapterNav.hidden = value !== 'intro' && value !== 'card';
  cardActions.hidden = value !== 'card';
  galaxy.setAttribute('aria-pressed', String(value === 'galaxy'));
  galaxy.querySelector('b').textContent = value === 'galaxy' ? '回到圣诞树' : '切换到星系';
  updateScenePause();
  updateChapter();
  updateFormationMeter();
  if (value === 'card' && wasSkipping) restart.focus({ preventScroll: true });
}

function paint() {
  const ready = mode === 'card' || mode === 'galaxy';
  const backdropTime = motion.matches ? 0 : ambient;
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
  const letters = letter.draw(mode === 'galaxy' ? 0 : ready ? 100 : time, backdropTime);
  cinema.draw({ time: ready ? 100 : time, ambient: backdropTime, lights: scene.getLights(),
    mode: mode === 'card' && motion.matches ? 'still' : mode, letters });
}

function frame(now) {
  drawRequest = 0;
  const dt = previousFrame ? Math.min((now - previousFrame) / 1000, .25) : 0;
  previousFrame = now;
  ambient += dt;
  if (mode === 'intro') {
    const waitingForVoice = !voiceFinished && time < chapters[TREE_CHAPTER].from;
    const waitingForHand = handActive && time <= SHAPING_HOLD && (handAmount ?? 0) < .95;
    time += dt;
    if (waitingForVoice) time = Math.min(time, 7.55);
    if (waitingForHand) time = Math.min(time, SHAPING_HOLD);
    if (!opened && time >= chapters[TREE_CHAPTER].from) {
      opened = true;
      beginFormation();
    }
    if (time >= chapters[LAST_CHAPTER].from) setMode('card');
    else updateChapter();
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
  time = chapters[LAST_CHAPTER].from;
  setMode('card');
  setScattered(false, { immediate: true });
  if (handActive && handAmount !== null) shapeTree(handAmount);
  paint();
  queue();
}

function currentChapter() {
  return mode === 'card' ? LAST_CHAPTER : chapters.findLastIndex(({ from }) => time >= from);
}

function updateChapter() {
  if (chapterNav.hidden) return;
  const index = currentChapter();
  if (index === shownChapter) return;
  shownChapter = index;
  chapterCount.textContent = `${index + 1} / ${chapters.length}`;
  chapterTitle.textContent = chapters[index].title;
  chapterPrev.setAttribute('aria-disabled', String(index === 0));
  chapterNext.setAttribute('aria-disabled', String(index === LAST_CHAPTER));
  updateFormationMeter();
}

function stepChapter(direction) {
  if (mode !== 'intro' && mode !== 'card') return;
  const index = currentChapter() + direction;
  if (index < 0 || index > LAST_CHAPTER) return;
  manualHandAnchor = null;
  if (index === LAST_CHAPTER) {
    showCard();
  } else {
    time = index === 0 ? .45 : chapters[index].from;
    opened = index >= TREE_CHAPTER;
    previousFrame = 0;
    scene.resetView();
    setMode('intro');
    setScattered(index <= TREE_CHAPTER, { immediate: true });
    if (index === TREE_CHAPTER) beginFormation();
    paint();
    queue();
  }
  status.textContent = `第 ${index + 1} 幕：${chapters[index].title}`;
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
  manualHandAnchor = null;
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
chapterPrev.addEventListener('click', () => stepChapter(-1));
chapterNext.addEventListener('click', () => stepChapter(1));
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
  if (chapterNav.hidden || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      event.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    if (!event.repeat) stepChapter(event.key === 'ArrowRight' ? 1 : -1);
  }
});
restart.addEventListener('click', () => {
  toggleOptions(false);
  if (hasVoice) closeCamera();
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
  manualHandAnchor = handAmount;
  setScattered(!scattered, { interactive: true });
  updateFormationMeter(scattered ? 0 : 1);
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
let autoRecorder;
let latestURL;
let archivePromise;
let recordingRevision = 0;

function getArchive() {
  return archivePromise ??= import('./recording-store.js?v=hand-shaping')
    .then(({ createRecordingArchive }) => createRecordingArchive()).catch(() => undefined);
}

function exposeRecording(clip) {
  const previousURL = latestURL;
  latestURL = URL.createObjectURL(clip.blob);
  latestRecording.href = latestURL;
  latestRecording.download = clip.filename;
  latestRecording.textContent = clip.interrupted ? '尝试下载未完成的录像' : '下载最近录像';
  latestRecording.hidden = false;
  if (previousURL) setTimeout(() => URL.revokeObjectURL(previousURL), 30000);
}

async function restoreRecording() {
  if (localFile || controller) return;
  const revision = recordingRevision;
  const archive = await getArchive();
  const clip = await archive?.latest();
  if (clip && !controller && !pageLeaving && revision === recordingRevision) exposeRecording(clip);
}

function showRecordingStatus(message = '', active = false) {
  recordingNote.hidden = !message;
  recordingNote.textContent = message;
  recordingNote.classList.toggle('is-recording', active);
}

async function startAutoRecording(attempt, stream) {
  if (!stream) return;
  if (typeof MediaRecorder !== 'function' || typeof MediaStream !== 'function') {
    showRecordingStatus('这个浏览器不支持录像。');
    return;
  }
  const revision = ++recordingRevision;
  try {
    const [{ createCameraRecorder }, archive] = await Promise.all([
      import('./recording.js?v=hand-shaping'), getArchive(),
    ]);
    if (controller !== attempt || attempt.signal.aborted) return;
    const id = archive?.begin();
    const capture = createCameraRecorder(stream, {
      onChunk: (blob, filename, index) => archive?.append(id, blob, filename, index),
    });
    const completed = capture.start();
    autoRecorder = capture;
    showRecordingStatus('录像中 · 仅存本机', true);
    const clip = await completed;
    void archive?.finish(id, clip);
    if (autoRecorder === capture) autoRecorder = undefined;
    if (pageLeaving) return;
    if (revision === recordingRevision) {
      exposeRecording(clip);
      latestRecording.click();
    } else {
      // A new session may already have started while the previous encoder
      // was finishing. Download the older file without replacing the backup.
      const url = URL.createObjectURL(clip.blob);
      const download = document.createElement('a');
      download.href = url;
      download.download = clip.filename;
      document.body.append(download);
      download.click();
      download.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
    if (controller === attempt) showRecordingStatus('录像已结束。');
  } catch {
    if (controller === attempt) showRecordingStatus('没有录到可保存的视频。');
  }
}

function showHandHint(message, state = '') {
  handPanel.hidden = !message;
  handPanel.dataset.state = state;
  handHint.textContent = message;
}

function closeCamera(message = '', failed = false) {
  const previous = controller;
  const control = gestureControl;
  const capture = autoRecorder;
  controller = undefined;
  gestureControl = undefined;
  autoRecorder = undefined;
  handActive = false;
  handAmount = null;
  manualHandAnchor = null;
  if (capture) void capture.stop().catch(() => {});
  previous?.abort();
  control?.stop();
  if (mode === 'intro' && opened) setScattered(false);
  updateFormationMeter();
  showRecordingStatus();
  preview.hidden = true;
  camera.removeAttribute('aria-busy');
  camera.setAttribute('aria-pressed', 'false');
  camera.querySelector('b').textContent = '开启手势并录像';
  camera.setAttribute('aria-invalid', String(failed));
  showHandHint(message, failed ? 'error' : '');
  status.textContent = message;
}

camera.addEventListener('click', async () => {
  if (controller) return closeCamera();
  if (!cameraAvailable || !voiceFinished) return;
  if (mode === 'welcome') begin(false);
  else if (mode === 'galaxy') showCard();
  toggleOptions(false);
  const attempt = new AbortController();
  controller = attempt;
  camera.setAttribute('aria-busy', 'true');
  camera.removeAttribute('aria-invalid');
  camera.querySelector('b').textContent = '取消启动手势';
  showHandHint('正在开启摄像头…', 'waiting');
  status.textContent = handHint.textContent;
  try {
    const { createGestureControl } = await import('./gestures.js?v=hand-shaping');
    if (controller !== attempt) return;
    const control = await createGestureControl({
      video: preview,
      signal: attempt.signal,
      onOpenness: shapeTree,
      onRotate: (x, y) => { if (mode === 'card') scene.rotate(x, y); },
      onStep: stepChapter,
      onStatus: (state) => {
        if (controller !== attempt) return;
        if (state === 'loading') {
          preview.hidden = false;
          showHandHint('正在加载手势识别…', 'waiting');
          void startAutoRecording(attempt, preview.srcObject);
        }
        if (state === 'active') {
          handActive = true;
          preview.hidden = false;
          camera.removeAttribute('aria-busy');
          camera.setAttribute('aria-pressed', 'true');
          camera.querySelector('b').textContent = '关闭手势';
          showHandHint('慢慢张开手掌让树成形，收拢手指让它散开。比 ✌️ 左右挥可以切换章节。', 'active');
          if (mode === 'intro' && canShapeTree()) beginFormation();
          updateFormationMeter();
          status.textContent = `手势已开启。${handHint.textContent}`;
        }
        if (state === 'ended' || state === 'error') closeCamera('手势识别已停止，仍可点击箭头切换。', true);
      },
    });
    if (controller === attempt) gestureControl = control;
    else control.stop();
  } catch {
    if (controller === attempt) closeCamera('无法启用摄像头手势，仍可点击箭头切换。', true);
  }
});
window.addEventListener('pagehide', () => {
  pageLeaving = true;
  pauseAudio();
  closeCamera();
});
window.addEventListener('pageshow', (event) => {
  pageLeaving = false;
  if (event.persisted) void restoreRecording();
});
void restoreRecording();
if (new URLSearchParams(location.search).get('view') === 'card') showCard();
else {
  updateScenePause();
  paint();
}
})();
