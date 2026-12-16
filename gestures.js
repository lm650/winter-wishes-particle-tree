const MEDIAPIPE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';
const SAMPLE_INTERVAL = 56;
const MIN_CONFIDENCE = 0.65;
const HAND_READY_FRAMES = 2;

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

// Call only from an explicit user action. Frames are processed in this browser.
export async function createGestureControl({
  video,
  onOpen,
  onFist,
  onRotate,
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

      const landmarks = result.landmarks[0];
      if (candidate !== 'Open_Palm' || stableGesture !== 'Open_Palm' || !landmarks?.[17]) {
        palmX = undefined;
        return;
      }

      // Follow the palm's center, mirrored to match a selfie preview.
      const x = 1 - (landmarks[0].x + landmarks[5].x + landmarks[9].x + landmarks[17].x) / 4;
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
