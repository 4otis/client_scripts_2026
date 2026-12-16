let connection;

function openDrafts() {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open('darkroom', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('drafts');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Хранилище занято'));
    }).catch(error => {
      connection = undefined;
      throw error;
    });
  }
  return connection;
}

async function transaction(mode, action) {
  const db = await openDrafts();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('drafts', mode);
    const request = action(tx.objectStore('drafts'));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}

export function readDraft() {
  return transaction('readonly', store => store.get('current'));
}

export function writeDraft(draft) {
  return transaction('readwrite', store => store.put(draft, 'current'));
}
