export interface LocalRecordingEntry {
  id: string
  studentId: string
  lessonId: string
  expertName: string
  createdAt: string
  durationSec: number
  sizeBytes: number
  mimeType: string
  blob: Blob
}

const DB_NAME = 'profortis-recordings'
const STORE_NAME = 'recordings'
const DB_VERSION = 1

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
        store.createIndex('studentId', 'studentId', { unique: false })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function saveLocalRecording(
  entry: LocalRecordingEntry,
): Promise<void> {
  const db = await openDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(entry)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export async function listLocalRecordings(
  studentId: string,
): Promise<LocalRecordingEntry[]> {
  const db = await openDb()
  try {
    return await new Promise<LocalRecordingEntry[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const index = tx.objectStore(STORE_NAME).index('studentId')
      const req = index.getAll(studentId)
      req.onsuccess = () => {
        const list = (req.result as LocalRecordingEntry[]) || []
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        resolve(list)
      }
      req.onerror = () => reject(req.error)
    })
  } finally {
    db.close()
  }
}

export async function deleteLocalRecording(id: string): Promise<void> {
  const db = await openDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(id)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}
