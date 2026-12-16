const DB_NAME = 'starlit-christmas-camera';
const STORE = 'latest';
const HEADER = 0;

function openArchive() {
  return new Promise((resolve) => {
    try {
      const request = globalThis.indexedDB?.open(DB_NAME, 1);
      if (!request) return resolve(undefined);
      let blocked = false;
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => {
        const db = request.result;
        if (blocked) return db.close();
        db.onversionchange = () => db.close();
        resolve(db);
      };
      request.onblocked = () => { blocked = true; resolve(undefined); };
      request.onerror = () => resolve(undefined);
    } catch { resolve(undefined); }
  });
}

/** Store only the latest camera clip on this browser and origin. */
export function createRecordingArchive() {
  let connection;
  let lastIdTime = 0;

  async function useStore(mode, fallback, operation) {
    const db = await (connection ??= openArchive());
    if (!db) return fallback;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, mode);
        const store = tx.objectStore(STORE);
        let result = fallback;
        tx.oncomplete = () => resolve(result);
        tx.onabort = () => resolve(fallback);

        operation(store, (request, handler) => {
          request.onsuccess = () => {
            try { result = handler(request.result); }
            catch { tx.abort(); }
          };
        });
      } catch { resolve(fallback); }
    });
  }

  return {
    begin() {
      // Ordered IDs prevent a clip still finishing in an older tab from
      // overwriting a recording started later in a newer tab.
      lastIdTime = Math.max(Date.now(), lastIdTime + 1);
      return `${String(lastIdTime).padStart(16, '0')}-${Math.random().toString(36).slice(2)}`;
    },

    append(id, blob, filename, index) {
      if (!id || !blob?.size || !Number.isInteger(index) || index < 0) return Promise.resolve(false);
      return useStore('readwrite', false, (store, read) => {
        read(store.get(HEADER), (previous) => {
          if (previous?.id > id) return false;
          let head = previous;
          if (head?.id !== id) {
            // Chunk zero is required; a later fragment may not have a video header.
            if (index !== 0) return false;
            store.clear();
            head = { id, filename, type: blob.type, count: 0, bytes: 0, complete: false };
          }
          if (head.complete || head.count !== index) return false;
          store.put(blob, index + 1);
          store.put({ ...head, count: index + 1, bytes: head.bytes + blob.size }, HEADER);
          return true;
        });
      });
    },

    finish(id, { blob, filename }) {
      if (!id || !blob?.size) return Promise.resolve(false);
      return useStore('readwrite', false, (store, read) => {
        read(store.get(HEADER), (head) => {
          if (head?.id > id) return false;
          const alreadyStored = head?.id === id && head.bytes === blob.size;
          if (!alreadyStored) {
            // Some checkpoints may have failed (for example on hitting quota).
            // Replace the partial clip atomically where there is enough space.
            store.clear();
            store.put(blob, 1);
          }
          store.put({
            id, filename, type: blob.type, bytes: blob.size,
            count: alreadyStored ? head.count : 1, complete: true,
          }, HEADER);
          return true;
        });
      });
    },

    latest() {
      return useStore('readonly', undefined, (store, read) => {
        read(store.getAll(), ([head, ...parts]) => {
          if (!head?.count || parts.length !== head.count) return;
          // Timeslice fragments may lack the final encoder data after an abrupt
          // close. Keep the bytes available and report that it was interrupted.
          const blob = new Blob(parts, { type: head.type });
          if (blob.size !== head.bytes) return;
          return { blob, filename: head.filename, interrupted: !head.complete };
        });
      });
    },
  };
}
