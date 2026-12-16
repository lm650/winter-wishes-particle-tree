import { createScene } from './scene.js?v=slow-gather';
import { createSky } from './sky.js';

const el = (id) => document.getElementById(id);
const night = el('night');
const canvas = el('particle-canvas');
const play = el('play');
const replay = el('replay');
const score = el('christmas-score');
const voice = el('voice-greeting');
const camera = el('camera');
const preview = el('camera-preview');
const status = el('interaction-status');
const hasVoice = Boolean(voice.getAttribute('src'));
const motion = matchMedia('(prefers-reduced-motion: reduce)');
createSky(el('sky-canvas'));
const scene = createScene(canvas, { initialScattered: hasVoice || !motion.matches });
let scattered = hasVoice || !motion.matches;
let voiceFinished = !hasVoice;
let introTimer;
let audioStarted = false;
let playing = false;
let playRequest = 0;
let retryVoice = false;
let mixerAttempted = false;
let mixer;
let musicGain;

night.dataset.reveal = hasVoice ? 'waiting' : 'ready';
camera.hidden = hasVoice;

const snow = document.createDocumentFragment();
for (let index = 0; index < 23; index++) {
  const flake = document.createElement('i');
  flake.style.setProperty('--x', `${(index * 41.71 + 8) % 103}%`);
  flake.style.setProperty('--size', `${2 + (index * 5.3) % 5}px`);
  flake.style.setProperty('--pace', `${12 + (index * 6.13) % 14}s`);
  flake.style.setProperty('--delay', `${-((index * 8.51 + 3) % 25)}s`);
  flake.style.setProperty('--drift', `${((index * 21.7) % 101) - 50}px`);
  flake.style.setProperty('--alpha', `.0${2 + index % 4}`);
  snow.append(flake);
}
el('near-snow').append(snow);

function setScattered(value) {
  clearTimeout(introTimer);
  scattered = value;
  scene.setScattered(value);
  canvas.setAttribute('aria-label', value ? 'Scattered Christmas starlight' : 'Interactive Christmas tree');
}

if (!hasVoice && scattered) {
  canvas.setAttribute('aria-label', 'Scattered Christmas starlight');
  const startIntro = () => {
    if (document.hidden) return;
    document.removeEventListener('visibilitychange', startIntro);
    introTimer = setTimeout(() => setScattered(false), 750);
  };
  if (document.hidden) document.addEventListener('visibilitychange', startIntro);
  else startIntro();
}

function setPlaybackState(value) {
  playing = value;
  play.setAttribute('aria-pressed', String(value));
  play.setAttribute('aria-label', value ? 'Pause audio' : voiceFinished ? 'Play Christmas music' : 'Play Christmas greeting');
  play.querySelector('use').setAttribute('href', value ? '#icon-pause' : '#icon-play');
}
setPlaybackState(false);

function setMusicLevel(underVoice) {
  const volume = underVoice ? .24 : .67;
  if (musicGain) musicGain.gain.setTargetAtTime(volume, mixer.currentTime, .17);
  else score.volume = volume;
}

function startMixer() {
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
  night.dataset.reveal = 'ready';
  camera.hidden = false;
  replay.hidden = false;
  scene.resetView();
  setScattered(false);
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
  status.textContent = 'The voice greeting could not play. Try pressing play again.';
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
    status.textContent = 'Audio could not play. Try pressing play again.';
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
replay.addEventListener('click', () => {
  if (!hasVoice) return;
  voiceFinished = false;
  if (voice.currentTime) voice.currentTime = 0;
  night.dataset.reveal = 'waiting';
  replay.hidden = true;
  camera.hidden = true;
  closeCamera();
  setScattered(true);
  play.focus({ preventScroll: true });
  startAudio();
});

let pointer;
canvas.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (!voiceFinished || event.pointerId !== pointer?.id) return;
  const dx = event.clientX - pointer.x;
  const dy = event.clientY - pointer.y;
  if (!pointer.moved && Math.hypot(dx, dy) < 6) return;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: true };
  canvas.classList.add('dragging');
  scene.rotate(dx, dy);
});
function releasePointer(event) {
  if (event.pointerId !== pointer?.id) return;
  const tap = event.type === 'pointerup' && !pointer.moved;
  pointer = undefined;
  canvas.classList.remove('dragging');
  if (!tap) return;
  if (!audioStarted || (!voiceFinished && !playing)) {
    startAudio();
    return;
  }
  if (voiceFinished) setScattered(!scattered);
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, releasePointer);
function updateScenePause() { scene.setPaused(document.hidden || motion.matches); }
document.addEventListener('visibilitychange', updateScenePause);
motion.addEventListener('change', updateScenePause);
updateScenePause();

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
  camera.setAttribute('aria-label', 'Enable hand gestures');
  camera.setAttribute('aria-invalid', String(failed));
  status.textContent = message;
}

camera.addEventListener('click', async () => {
  if (controller) return closeCamera();
  if (!voiceFinished) return;
  const attempt = new AbortController();
  controller = attempt;
  camera.setAttribute('aria-busy', 'true');
  camera.removeAttribute('aria-invalid');
  camera.setAttribute('aria-label', 'Cancel camera startup');
  status.textContent = 'Starting hand gestures. Allow camera access if asked.';
  try {
    const { createGestureControl } = await import('./gestures.js');
    if (controller !== attempt) return;
    const control = await createGestureControl({
      video: preview,
      signal: attempt.signal,
      onOpen: () => setScattered(true),
      onFist: () => setScattered(false),
      onRotate: (x, y) => scene.rotate(x, y),
      onStatus: (state) => {
        if (controller !== attempt) return;
        if (state === 'active') {
          preview.hidden = false;
          camera.removeAttribute('aria-busy');
          camera.setAttribute('aria-pressed', 'true');
          camera.setAttribute('aria-label', 'Disable hand gestures');
          status.textContent = 'Hand gestures on. Open your palm to scatter, make a fist to gather.';
        }
        if (state === 'ended' || state === 'error') closeCamera('Hand gestures stopped. You can still tap or drag the tree.', true);
      },
    });
    if (controller === attempt) gestureControl = control;
    else control.stop();
  } catch {
    if (controller === attempt) closeCamera('Camera permission or gesture tracking is unavailable. You can still tap or drag the tree.', true);
  }
});
window.addEventListener('pagehide', () => {
  pauseAudio();
  closeCamera();
});
