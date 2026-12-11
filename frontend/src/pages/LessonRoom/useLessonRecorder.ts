import { useCallback, useRef, useState } from 'react'
import {
  allowLessonRecording,
  getRecordingSliceUrl,
  stopServerRecording,
} from '../../api/lessons'
import { saveLocalRecording } from '../../utils/localRecordings'

function pickRecorderMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ]
  for (const mime of candidates) {
    if (
      typeof MediaRecorder !== 'undefined' &&
      MediaRecorder.isTypeSupported(mime)
    ) {
      return mime
    }
  }
  return ''
}

interface StartRecordingArgs {
  lessonId: string
  studentId: string
  isMinor: boolean
  expertName: string
  localStream: MediaStream | null
  remoteStream: MediaStream | null
  onNotifyState: (on: boolean) => void
}

export function useLessonRecorder() {
  const [isRecording, setIsRecording] = useState(false)
  const [recordingError, setRecordingError] = useState<string | null>(null)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const recordingIdRef = useRef<string | null>(null)
  const uploadQueueRef = useRef<Promise<void>>(Promise.resolve())
  const metaRef = useRef<{
    lessonId: string
    studentId: string
    expertName: string
    startedAt: number
    mimeType: string
    onNotifyState: (on: boolean) => void
  } | null>(null)

  const uploadSlice = useCallback(
    async (recordingId: string, part: number, index: number, blob: Blob) => {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const { url, content_type } = await getRecordingSliceUrl(
            recordingId,
            part,
            index,
          )
          const res = await fetch(url, {
            method: 'PUT',
            headers: { 'Content-Type': content_type },
            body: blob,
          })
          if (res.ok) return
        } catch {
          // Повтор или фолбэк на локальное сохранение
        }
      }
    },
    [],
  )

  const startRecording = useCallback(
    async ({
      lessonId,
      studentId,
      isMinor,
      expertName,
      localStream,
      remoteStream,
      onNotifyState,
    }: StartRecordingArgs) => {
      if (recorderRef.current) return
      setRecordingError(null)

      let serverRecId: string | null = null
      try {
        const res = await allowLessonRecording(
          lessonId,
          isMinor ? 'guardian' : 'self',
        )
        serverRecId = res.recording_id
      } catch {
        // Если сервер/бакет недоступен, сохраним запись локально в IndexedDB
      }
      recordingIdRef.current = serverRecId

      const videoTrack =
        remoteStream?.getVideoTracks()[0] || localStream?.getVideoTracks()[0]
      if (!videoTrack) {
        setRecordingError('Нет активного видеопотока для записи.')
        return
      }

      const audioCtx = new AudioContext()
      audioCtxRef.current = audioCtx
      const destination = audioCtx.createMediaStreamDestination()

      if (localStream && localStream.getAudioTracks().length > 0) {
        const localSource = audioCtx.createMediaStreamSource(
          new MediaStream([localStream.getAudioTracks()[0]]),
        )
        localSource.connect(destination)
      }
      if (remoteStream && remoteStream.getAudioTracks().length > 0) {
        const remoteSource = audioCtx.createMediaStreamSource(
          new MediaStream([remoteStream.getAudioTracks()[0]]),
        )
        remoteSource.connect(destination)
      }

      const mixedStream = new MediaStream([
        videoTrack,
        ...destination.stream.getAudioTracks(),
      ])

      const mimeType = pickRecorderMimeType()
      const recorder = mimeType
        ? new MediaRecorder(mixedStream, { mimeType })
        : new MediaRecorder(mixedStream)

      const part = Date.now()
      let sliceIndex = 0
      chunksRef.current = []
      uploadQueueRef.current = Promise.resolve()

      metaRef.current = {
        lessonId,
        studentId,
        expertName,
        startedAt: Date.now(),
        mimeType: mimeType || 'video/webm',
        onNotifyState,
      }

      recorder.ondataavailable = (ev) => {
        if (!ev.data || ev.data.size === 0) return
        chunksRef.current.push(ev.data)
        const idx = sliceIndex
        sliceIndex += 1
        if (serverRecId) {
          const recId = serverRecId
          uploadQueueRef.current = uploadQueueRef.current.then(() =>
            uploadSlice(recId, part, idx, ev.data),
          )
        }
      }

      recorder.onstop = () => {
        const meta = metaRef.current
        const recId = recordingIdRef.current
        const blob = new Blob(chunksRef.current, {
          type: meta?.mimeType || 'video/webm',
        })
        chunksRef.current = []
        recorderRef.current = null
        recordingIdRef.current = null
        setIsRecording(false)
        meta?.onNotifyState(false)

        if (audioCtxRef.current) {
          void audioCtxRef.current.close().catch(() => {})
          audioCtxRef.current = null
        }

        if (meta && blob.size > 0) {
          const durationSec = Math.max(
            1,
            Math.round((Date.now() - meta.startedAt) / 1000),
          )
          void saveLocalRecording({
            id: `${meta.lessonId}-${Date.now()}`,
            studentId: meta.studentId,
            lessonId: meta.lessonId,
            expertName: meta.expertName,
            createdAt: new Date().toISOString(),
            durationSec,
            sizeBytes: blob.size,
            mimeType: meta.mimeType,
            blob,
          }).catch(() => {})
        }

        if (recId) {
          void uploadQueueRef.current
            .then(() => stopServerRecording(recId))
            .catch(() => {})
        }
      }

      recorderRef.current = recorder
      recorder.start(10_000)
      setIsRecording(true)
      onNotifyState(true)
    },
    [uploadSlice],
  )

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop()
    }
  }, [])

  return {
    isRecording,
    recordingError,
    startRecording,
    stopRecording,
  }
}
