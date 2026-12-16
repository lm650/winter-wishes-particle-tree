const CAPTIONS = [
  [0, '圣诞快乐。'],
  [2.03, '愿你在这个冬天，', '有灯可等，有人可念。'],
  [8.35, '愿每一个小小的心愿，', '都能在新的一年里慢慢成真。'],
];
const DURATION = 15.56;

export function attachGreeting({ onBegin, onReveal, onPlaybackChange }) {
  const el = (id) => document.getElementById(id);
  const stage = el('stage');
  const stageLabel = el('scene-label');
  const audio = el('greeting-audio');
  const button = el('greeting-play');
  const buttonText = button.querySelector('span');
  const buttonIcon = button.querySelector('use');
  const reading = stage.querySelector('.letter-reading');
  const caption = el('greeting-caption');
  const progress = el('greeting-progress');
  const status = el('greeting-status');
  const controls = ['interactive-controls', 'stage-tools', 'orbit-caption'].map(el);
  const readingStates = ['loading', 'playing', 'paused'];
  let state = 'idle';
  let source = 'audio';
  let fallbackTimer;
  let startTimer;
  let elapsed = 0;
  let request = 0;
  let currentLine = -1;

  function updateCaption(time, duration = DURATION) {
    const line = time >= CAPTIONS[2][0] ? 2 : time >= CAPTIONS[1][0] ? 1 : 0;
    if (currentLine !== line) {
      currentLine = line;
      caption.replaceChildren(...CAPTIONS[line].slice(1).map((phrase) => {
        const row = document.createElement('span');
        row.textContent = phrase;
        return row;
      }));
    }
    const fraction = Math.max(0, Math.min(1, time / duration));
    progress.style.setProperty('--progress', fraction);
    progress.setAttribute('aria-valuenow', Math.round(fraction * 100));
  }

  function show(next) {
    state = next;
    stage.dataset.greeting = next;
    reading.hidden = !readingStates.includes(next);
    controls.forEach((control) => { control.hidden = next !== 'complete'; });
    stageLabel.textContent = {
      idle: '圣诞来信', loading: '开启来信', playing: '祝福播放中', paused: '祝福已暂停', complete: '星树',
    }[next];
    buttonText.textContent = {
      idle: '播放圣诞祝福', loading: '正在开启…', playing: '暂停祝福', paused: '继续祝福', complete: '重听祝福',
    }[next];
    buttonIcon.setAttribute('href', next === 'playing' ? '#icon-pause' : next === 'complete' ? '#icon-reset' : '#icon-play');
    // Keep the button focusable during loading so keyboard users don't lose their place.
    button.setAttribute('aria-disabled', String(next === 'loading'));
    const message = next === 'loading' ? '正在加载语音…' :
      next === 'complete' ? '圣诞快乐！你的星光圣诞树点亮了。' :
      source === 'captions' && readingStates.includes(next) ? '语音暂时不可用，正在显示文字祝福。' : '';
    status.hidden = !message;
    status.textContent = message;
    onPlaybackChange?.(next === 'playing' || next === 'loading');
  }

  function reveal() {
    if (state !== 'playing') return;
    request++;
    clearInterval(fallbackTimer);
    show('complete');
    onReveal();
  }

  function playCaptions() {
    const start = performance.now() - elapsed * 1000;
    show('playing');
    const tick = () => {
      elapsed = Math.min((performance.now() - start) / 1000, DURATION);
      updateCaption(elapsed);
      if (elapsed >= DURATION) reveal();
    };
    clearInterval(fallbackTimer);
    fallbackTimer = setInterval(tick, 65);
    tick();
  }

  function useCaptions() {
    if (!readingStates.includes(state) || source === 'captions') return;
    const wasPaused = state === 'paused';
    request++;
    clearTimeout(startTimer);
    source = 'captions';
    elapsed = Math.min(audio.currentTime || 0, DURATION);
    audio.pause();
    if (wasPaused) show('paused');
    else playCaptions();
  }

  async function playAudio() {
    const attempt = ++request;
    show('loading');
    startTimer = setTimeout(() => { if (request === attempt) useCaptions(); }, 7000);
    try {
      await audio.play();
      if (request !== attempt) return;
      clearTimeout(startTimer);
      show('playing');
    } catch {
      if (request === attempt) useCaptions();
    }
  }

  button.addEventListener('click', () => {
    if (state === 'loading') return;
    if (state === 'playing') {
      audio.pause();
      clearInterval(fallbackTimer);
      show('paused');
      return;
    }
    if (state === 'paused') {
      if (source === 'captions') playCaptions();
      else playAudio();
      return;
    }
    source = 'audio';
    elapsed = 0;
    if (audio.error) audio.load();
    if (audio.currentTime) audio.currentTime = 0;
    onBegin();
    updateCaption(0);
    playAudio();
  });

  audio.addEventListener('timeupdate', () => {
    if (source === 'audio' && readingStates.includes(state)) {
      updateCaption(audio.currentTime, Number.isFinite(audio.duration) ? audio.duration : DURATION);
    }
  });
  audio.addEventListener('ended', () => { if (source === 'audio') reveal(); });
  audio.addEventListener('error', useCaptions);

  return { isRevealed: () => state === 'complete' };
}
