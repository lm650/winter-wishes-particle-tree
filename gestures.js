const MEDIAPIPE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';
const SAMPLE_INTERVAL = 56;
const MIN_CONFIDENCE = 0.65;
const HAND_READY_FRAMES = 2;
const SWIPE_WINDOW = 420;
const SWIPE_GAP = 170;
const SWIPE_COOLDOWN = 540;
const SWIPE_REST = 135;
const OPENNESS_MEMORY = 210;
const OPENNESS_SMOOTHING = 85;
const FINGER_BASES = [5, 9, 13, 17];

let runtimePromise;

function loadRuntime() {
  if (!runtimePromise) {
    runtimePromise = import(`${MEDIAPIPE}/vision_bundle.mjs`)
      .then(async ({ FilesetResolver, GestureRecognizer }) => ({
        files: await FilesetResolver.forVisionTasks(`${MEDIAPIPE}/wasm`),
        GestureRecognizer,
      }))
      .catch((error) => {
        runtimePromise = undefined;
        throw error;
      });
  }
  return runtimePromise;
}

function setupError(code, message, cause) {
  return Object.assign(new Error(message, { cause }), { code });
}

function palmCenter(landmarks) {
  if (!landmarks?.[17]) return null;
  // Mirror x to match the selfie preview and the viewer's own left and right.
  const [wrist, index, middle, little] = [0, 5, 9, 17].map((index) => landmarks[index]);
  const x = 1 - (wrist.x + index.x + middle.x + little.x) / 4;
  const y = (wrist.y + index.y + middle.y + little.y) / 4;
  return { x, y };
}

function offset(a, b, heightScale) {
  return [b.x - a.x, (b.y - a.y) * heightScale, b.z - a.z];
}

const length = (v) => Math.hypot(...v);
const clamp01 = (value) => Math.max(0, Math.min(1, value));

// Measure how far each finger reaches forward along its own line from the
// wrist. Segment lengths normalize hand size, while the projection removes
// dependence on the direction the hand is pointing or facing.
export function measureHandOpenness(landmarks, heightScale = 1) {
  const wrist = landmarks?.[0];
  if (!wrist) return null;
  let sum = 0;
  let count = 0;
  for (const base of FINGER_BASES) {
    const mcp = landmarks[base], pip = landmarks[base + 1];
    const dip = landmarks[base + 2], tip = landmarks[base + 3];
    if (!mcp || !pip || !dip || !tip) continue;
    const axis = offset(wrist, mcp, heightScale);
    const reach = offset(mcp, tip, heightScale);
    const palmLength = length(axis);
    const fingerLength = length(offset(mcp, pip, heightScale)) +
      length(offset(pip, dip, heightScale)) + length(offset(dip, tip, heightScale));
    if (!(palmLength > 1e-5 && fingerLength > 1e-5)) continue;
    const forward = (reach[0] * axis[0] + reach[1] * axis[1] + reach[2] * axis[2]) /
      (palmLength * fingerLength);
    // Straight fingers naturally fan outward, so leave room to reach 100%.
    const extension = .90 * forward + .10 * length(reach) / fingerLength;
    sum += clamp01((extension - .11) / .74);
    count++;
  }
  // The thumb is deliberately excluded: it can lie across a closed fist or
  // alongside an open palm without changing the amount the fingers curl.
  return count >= 3 ? sum / count : null;
}

// Feed only frames with the two-finger pose. A short confidence drop does not
// split a swipe, but a missing hand or a tracking jump must start a new trail.
export function createSwipeDetector() {
  let trail = [];
  let last;
  let quietSince = 0;
  let cooldownUntil = -Infinity;
  let waitForRest = false;

  return function sample(now, point) {
    if (!point) {
      if (last && now - last.now > SWIPE_GAP) {
        last = undefined;
        trail = [];
        waitForRest = false;
      }
      return 0;
    }

    const next = { ...point, now };
    const gap = last ? now - last.now : Infinity;
    const dx = last ? Math.abs(point.x - last.x) : 0;
    const dy = last ? Math.abs(point.y - last.y) : 0;
    if (gap > SWIPE_GAP || dx > .32 || dy > .23) {
      trail = [];
      if (gap > SWIPE_GAP) waitForRest = false;
      quietSince = now;
    } else if (Math.max(dx, dy) > .028) {
      quietSince = now;
    }
    last = next;

    // After a hit, require the hand to settle before accepting another swipe.
    // This avoids counting the motion back to the start as a second command.
    if (now < cooldownUntil || (waitForRest && now - quietSince < SWIPE_REST)) return 0;
    waitForRest = false;
    trail.push(next);
    while (now - trail[0].now > SWIPE_WINDOW) trail.shift();

    let travelX = 0;
    let travelY = 0;
    let moves = 0;
    for (let i = trail.length - 2; i >= 0; i--) {
      const start = trail[i], end = trail[i + 1];
      const stepX = Math.abs(end.x - start.x);
      travelX += stepX;
      travelY += Math.abs(end.y - start.y);
      if (stepX >= .034) moves++;
      const distance = next.x - start.x;
      const magnitude = Math.abs(distance);
      const duration = now - start.now;
      if (moves < 2 || duration < 100 || magnitude < .18 || magnitude / duration < .00062) continue;
      if (travelX > magnitude * 1.25 || travelY > magnitude * .52) continue;
      cooldownUntil = now + SWIPE_COOLDOWN;
      quietSince = now;
      waitForRest = true;
      trail = [];
      return Math.sign(distance);
    }
    return 0;
  };
}

// Call only from an explicit user action. Frames are processed in this browser.
export async function createGestureControl({
  video,
  onOpen,
  onFist,
  onOpenness,
  onRotate,
  onStep,
  onStatus,
  signal,
}) {
  if (!video) throw new TypeError('A video element is required');
  if (!window.isSecureContext) {
    throw setupError('INSECURE_CONTEXT', 'Camera control requires HTTPS or localhost');
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    throw setupError('UNSUPPORTED', 'Camera access is unavailable in this browser');
  }

  let stream;
  let recognizer;
  let frame;
  let closed = false;
  let lastSample = -Infinity;
  let lastVideoTime = -1;
  let previousCandidate = '';
  let candidateFrames = 0;
  let stableGesture = '';
  let palmX;
  let openness;
  let lastShapeFrame = -Infinity;
  let lastVictory = -Infinity;
  const sampleSwipe = createSwipeDetector();

  const cancel = () => cleanup('stopped');
  const endCamera = () => cleanup('ended');

  function cleanup(status, error) {
    if (closed) return;
    closed = true;
    if (frame !== undefined) cancelAnimationFrame(frame);
    signal?.removeEventListener('abort', cancel);
    window.removeEventListener('pagehide', cancel);
    if (stream) {
      for (const track of stream.getTracks()) {
        track.removeEventListener('ended', endCamera);
        track.stop();
      }
      if (video.srcObject === stream) {
        video.pause();
        video.srcObject = null;
      }
    }
    recognizer?.close();
    if (status) onStatus?.(status, error);
  }

  function checkActive() {
    if (closed || signal?.aborted) {
      throw signal?.reason ?? new DOMException('Camera tracking stopped', 'AbortError');
    }
  }

  function detect(now) {
    if (closed) return;
    frame = requestAnimationFrame(detect);
    if (now - lastSample < SAMPLE_INTERVAL || video.readyState < 2 || video.currentTime === lastVideoTime) return;
    lastSample = now;
    lastVideoTime = video.currentTime;

    try {
      const result = recognizer.recognizeForVideo(video, now);
      const category = result.gestures[0]?.[0];
      const label = category?.score >= MIN_CONFIDENCE ? category.categoryName : '';
      const candidate = label === 'Open_Palm' || label === 'Closed_Fist' ? label : '';
      candidateFrames = candidate === previousCandidate ? candidateFrames + 1 : 1;
      previousCandidate = candidate;

      if (candidateFrames >= HAND_READY_FRAMES && stableGesture !== candidate) {
        stableGesture = candidate;
        palmX = undefined;
        if (candidate === 'Open_Palm') onOpen?.();
        if (candidate === 'Closed_Fist') onFist?.();
      }

      const landmarks = result.landmarks?.[0];
      const center = palmCenter(landmarks);
      if (onStep) {
        const victory = center && category?.categoryName === 'Victory' && category.score >= .56;
        if (victory) lastVictory = now;
        const step = sampleSwipe(now, victory ? center : null);
        if (step) onStep(step);
      }
      if (!center || now - lastVictory < SWIPE_GAP) {
        palmX = undefined;
        return;
      }

      let stableOpen = true;
      if (onOpenness) {
        // World positions are in one coordinate unit. For normalized image
        // landmarks, convert y from frame heights to frame widths like x and z.
        const heightScale = video.videoWidth && video.videoHeight ? video.videoHeight / video.videoWidth : 1;
        const amount = measureHandOpenness(result.worldLandmarks?.[0]) ??
          measureHandOpenness(landmarks, heightScale);
        if (amount === null) {
          palmX = undefined;
          return;
        }
        const elapsed = now - lastShapeFrame;
        openness = elapsed > OPENNESS_MEMORY ? amount :
          openness + (amount - openness) * (1 - Math.exp(-elapsed / OPENNESS_SMOOTHING));
        lastShapeFrame = now;
        if (amount === 0 && openness < .012) openness = 0;
        if (amount === 1 && openness > .988) openness = 1;
        onOpenness(openness);
        stableOpen = openness > .9 && Math.abs(openness - amount) < .065;
      }
      // Keep horizontal camera rotation for a steady raised palm; while the
      // fingers are opening/closing, the hand controls formation alone.
      if (!stableOpen || candidate !== 'Open_Palm' || stableGesture !== 'Open_Palm') {
        palmX = undefined;
        return;
      }

      const { x } = center;
      if (palmX === undefined || Math.abs(x - palmX) > 0.28) {
        palmX = x;
      } else {
        const delta = x - palmX;
        if (Math.abs(delta) > 0.009) {
          palmX += delta * 0.65;
          onRotate?.(Math.max(-22, Math.min(22, delta * 315)), 0);
        }
      }
    } catch (error) {
      cleanup('error', error);
    }
  }

  try {
    checkActive();
    signal?.addEventListener('abort', cancel, { once: true });
    window.addEventListener('pagehide', cancel, { once: true });
    onStatus?.('requesting');
    checkActive();
    const nextStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: 'user',
        width: { ideal: 480 },
        height: { ideal: 360 },
        frameRate: { ideal: 24, max: 30 },
      },
    });
    if (closed) nextStream.getTracks().forEach((track) => track.stop());
    checkActive();
    stream = nextStream;
    for (const track of stream.getVideoTracks()) {
      track.addEventListener('ended', endCamera, { once: true });
      if (track.readyState === 'ended') endCamera();
    }
    checkActive();
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play();
    checkActive();
    onStatus?.('loading');
    checkActive();
    try {
      const { files, GestureRecognizer } = await loadRuntime();
      checkActive();
      const nextRecognizer = await GestureRecognizer.createFromOptions(files, {
        baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' },
        runningMode: 'VIDEO',
        numHands: 1,
      });
      if (closed) nextRecognizer.close();
      checkActive();
      recognizer = nextRecognizer;
    } catch (error) {
      checkActive();
      throw setupError('MODEL_LOAD_FAILED', 'The gesture recognition model could not start', error);
    }
    onStatus?.('active');
    checkActive();
    frame = requestAnimationFrame(detect);
    return { stop: cancel };
  } catch (error) {
    cleanup();
    throw error;
  }
}
