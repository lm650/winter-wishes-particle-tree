const FORMATS = [
  'video/mp4',
  'video/webm;codecs=vp8',
  'video/webm',
];

function startVideoRecorder(stream) {
  const Recorder = globalThis.MediaRecorder;
  const supported = typeof Recorder.isTypeSupported === 'function'
    ? FORMATS.filter((mimeType) => Recorder.isTypeSupported(mimeType))
    : [];

  let error;
  // A browser can report support but lack the encoder at runtime. Give its
  // default recorder a chance even if all preferred formats fail to start.
  for (const mimeType of [...supported, undefined]) {
    try {
      const recorder = mimeType ? new Recorder(stream, { mimeType }) : new Recorder(stream);
      recorder.start(1000);
      return { recorder, mimeType };
    } catch (cause) {
      error = cause;
    }
  }
  throw new Error('Could not start video recording.', { cause: error });
}

function recordingFilename(type, time) {
  const ext = type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogv' : 'webm';
  return `christmas-camera-${time}.${ext}`;
}

/**
 * Records only the camera feed. The preview still owns its tracks.
 * start() and stop() return the same completion promise for each recording.
 */
export function createCameraRecorder(stream, { onChunk } = {}) {
  if (typeof globalThis.MediaRecorder !== 'function' || typeof globalThis.MediaStream !== 'function') {
    throw new Error('Camera recording is not supported in this browser.');
  }
  let current;

  function start() {
    if (current && !current.finished) return current.completion;
    const track = stream?.getVideoTracks().find((item) => item.readyState === 'live');
    if (!track) throw new Error('No active camera video track.');

    // A new stream containing the existing video track excludes even an audio
    // track added to the preview later. It does not clone or stop that track.
    const input = new MediaStream([track]);
    const { recorder, mimeType } = startVideoRecorder(input);
    const chunks = [];
    const time = new Date().toISOString().replaceAll(':', '-');
    const session = { recorder, finished: false };
    current = session;

    session.completion = new Promise((resolve, reject) => {
      const onData = ({ data }) => {
        if (!data?.size) return;
        const index = chunks.push(data) - 1;
        const type = data.type || recorder.mimeType || mimeType || 'video/webm';
        try {
          // Archiving is supplementary; a storage failure must not interfere
          // with delivering the final recording.
          Promise.resolve(onChunk?.(data, recordingFilename(type, time), index)).catch(() => {});
        } catch { /* The final recording is still available. */ }
      };
      const onError = (event) => finish(event.error || new Error('Camera recording failed.'));
      const onStop = () => finish();

      function cleanup() {
        recorder.removeEventListener('dataavailable', onData);
        recorder.removeEventListener('error', onError);
        recorder.removeEventListener('stop', onStop);
        track.removeEventListener('ended', requestStop);
      }

      function finish(error) {
        if (session.finished) return;
        session.finished = true;
        cleanup();
        if (error || !chunks.length) {
          chunks.length = 0;
          reject(error || new Error('The camera did not produce any video.'));
          return;
        }
        const type = chunks.find((chunk) => chunk.type)?.type || recorder.mimeType || mimeType || 'video/webm';
        const blob = new Blob(chunks, { type });
        chunks.length = 0;
        resolve({ blob, filename: recordingFilename(blob.type, time) });
      }

      function requestStop() {
        // The recorder may already be inactive while its final data and stop
        // events are queued. Always wait for those events, not just state.
        if (session.finished || recorder.state === 'inactive') return;
        try { recorder.stop(); }
        catch (error) { finish(error); }
      }

      session.requestStop = requestStop;
      recorder.addEventListener('dataavailable', onData);
      recorder.addEventListener('error', onError);
      recorder.addEventListener('stop', onStop);
      track.addEventListener('ended', requestStop, { once: true });
      if (track.readyState !== 'live') requestStop();
    });
    return session.completion;
  }

  return {
    start,
    stop() {
      if (!current) return Promise.reject(new Error('No camera recording to stop.'));
      current.requestStop();
      return current.completion;
    },
    get recording() {
      return Boolean(current && !current.finished && current.recorder.state === 'recording');
    },
  };
}
