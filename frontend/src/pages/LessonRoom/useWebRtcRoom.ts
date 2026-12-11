import { useCallback, useEffect, useRef, useState } from 'react'
import { joinLesson } from '../../api/lessons'
import type { PlatformJoinResponse } from '../../api/types'

export type RoomPhase = 'precheck' | 'in_call' | 'zoom' | 'ended'

interface DeviceOption {
  deviceId: string
  label: string
}

function mapMediaError(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError') {
      return 'Доступ к камере или микрофону запрещён. Разрешите доступ в настройках браузера.'
    }
    if (err.name === 'NotFoundError') {
      return 'Камера или микрофон не найдены. Подключите устройство и обновите страницу.'
    }
    if (err.name === 'NotReadableError') {
      return 'Камера или микрофон заняты другой программой. Закройте её и попробуйте снова.'
    }
    if (err.name === 'OverconstrainedError') {
      return 'Выбранное устройство не поддерживает нужные параметры видео.'
    }
  }
  return 'Не удалось получить доступ к камере и микрофону.'
}

function buildWsUrl(signalingUrl: string, ticket: string): string {
  const encoded = encodeURIComponent(ticket)
  try {
    const parsed = new URL(signalingUrl)
    if (
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1'
    ) {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      return `${proto}//${window.location.host}/ws/signaling?ticket=${encoded}`
    }
    parsed.searchParams.set('ticket', ticket)
    return parsed.toString()
  } catch {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${proto}//${window.location.host}/ws/signaling?ticket=${encoded}`
  }
}

export function useWebRtcRoom(lessonId: string) {
  const [phase, setPhase] = useState<RoomPhase>('precheck')
  const [cameras, setCameras] = useState<DeviceOption[]>([])
  const [mics, setMics] = useState<DeviceOption[]>([])
  const [selectedCameraId, setSelectedCameraId] = useState('')
  const [selectedMicId, setSelectedMicId] = useState('')

  const [localStream, setLocalStream] = useState<MediaStream | null>(null)
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null)
  const [micLevel, setMicLevel] = useState(0)
  const [mediaError, setMediaError] = useState<string | null>(null)

  const [micEnabled, setMicEnabled] = useState(true)
  const [camEnabled, setCamEnabled] = useState(true)
  const [audioOnly, setAudioOnly] = useState(false)
  const [isScreenSharing, setIsScreenSharing] = useState(false)

  const [connectionState, setConnectionState] =
    useState<RTCPeerConnectionState>('new')
  const [peerPresent, setPeerPresent] = useState(false)
  const [peerMedia, setPeerMedia] = useState({ audio: true, video: true })
  const [peerRecording, setPeerRecording] = useState(false)
  const [weakConnection, setWeakConnection] = useState(false)
  const [endingSecondsLeft, setEndingSecondsLeft] = useState<number | null>(
    null,
  )
  const [roomError, setRoomError] = useState<string | null>(null)
  const [zoomUrl, setZoomUrl] = useState<string | null>(null)
  const [isJoining, setIsJoining] = useState(false)

  const localStreamRef = useRef<MediaStream | null>(null)
  const screenStreamRef = useRef<MediaStream | null>(null)
  const pcRef = useRef<RTCPeerConnection | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const joinConfigRef = useRef<PlatformJoinResponse | null>(null)
  const politeRef = useRef(true)
  const makingOfferRef = useRef(false)
  const ignoreOfferRef = useRef(false)
  const reconnectAttemptRef = useRef(0)
  const reconnectTimerRef = useRef<number | null>(null)
  const intentionalCloseRef = useRef(false)

  const micEnabledRef = useRef(micEnabled)
  const camEnabledRef = useRef(camEnabled)
  const connectRef = useRef<(existingJoin?: PlatformJoinResponse) => Promise<void>>(
    async () => {},
  )

  const stopAllStreams = useCallback(() => {
    localStreamRef.current?.getTracks().forEach((t) => t.stop())
    localStreamRef.current = null
    screenStreamRef.current?.getTracks().forEach((t) => t.stop())
    screenStreamRef.current = null
    setLocalStream(null)
    setRemoteStream(null)
  }, [])

  const startLocalPreview = useCallback(
    async (camId?: string, micId?: string) => {
      localStreamRef.current?.getTracks().forEach((t) => t.stop())
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            deviceId: camId ? { exact: camId } : undefined,
            width: { ideal: 640 },
            height: { ideal: 360 },
            frameRate: { ideal: 24, max: 24 },
          },
          audio: {
            deviceId: micId ? { exact: micId } : undefined,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        })
        localStreamRef.current = stream
        setLocalStream(stream)
        setMediaError(null)

        const devices = await navigator.mediaDevices.enumerateDevices()
        setCameras(
          devices
            .filter((d) => d.kind === 'videoinput')
            .map((d, idx) => ({
              deviceId: d.deviceId,
              label: d.label || `Камера ${idx + 1}`,
            })),
        )
        setMics(
          devices
            .filter((d) => d.kind === 'audioinput')
            .map((d, idx) => ({
              deviceId: d.deviceId,
              label: d.label || `Микрофон ${idx + 1}`,
            })),
        )
      } catch (err) {
        setMediaError(mapMediaError(err))
      }
    },
    [],
  )

  useEffect(() => {
    void startLocalPreview()
    return () => {
      intentionalCloseRef.current = true
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current)
      }
      wsRef.current?.close(1000)
      pcRef.current?.close()
      stopAllStreams()
    }
  }, [startLocalPreview, stopAllStreams])

  // Индикатор уровня микрофона на экране проверки
  useEffect(() => {
    if (phase !== 'precheck' || !localStream) return
    const audioTrack = localStream.getAudioTracks()[0]
    if (!audioTrack) return

    const ctx = new AudioContext()
    const source = ctx.createMediaStreamSource(new MediaStream([audioTrack]))
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    source.connect(analyser)
    const data = new Uint8Array(analyser.frequencyBinCount)

    let rafId = 0
    const tick = () => {
      analyser.getByteFrequencyData(data)
      const avg = data.reduce((sum, v) => sum + v, 0) / data.length
      setMicLevel(Math.min(100, Math.round((avg / 128) * 100)))
      rafId = window.requestAnimationFrame(tick)
    }
    rafId = window.requestAnimationFrame(tick)

    return () => {
      window.cancelAnimationFrame(rafId)
      void ctx.close().catch(() => {})
    }
  }, [phase, localStream])

  const sendSignal = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload))
    }
  }, [])

  const createPeerConnection = useCallback(
    (config: PlatformJoinResponse) => {
      pcRef.current?.close()
      const pc = new RTCPeerConnection({
        iceServers: config.ice_servers,
        iceTransportPolicy: config.ice_transport_policy,
      })

      const inbound = new MediaStream()
      setRemoteStream(inbound)

      pc.ontrack = (ev) => {
        if (ev.streams[0]) {
          setRemoteStream(ev.streams[0])
        } else {
          inbound.addTrack(ev.track)
          setRemoteStream(new MediaStream(inbound.getTracks()))
        }
      }

      pc.onicecandidate = (ev) => {
        sendSignal({ type: 'ice', candidate: ev.candidate })
      }

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState
        setConnectionState(state)
        sendSignal({ type: 'pc-state', state })
        if (state === 'failed') {
          pc.restartIce()
        }
      }

      pc.onnegotiationneeded = async () => {
        try {
          makingOfferRef.current = true
          await pc.setLocalDescription()
          sendSignal({ type: 'offer', sdp: pc.localDescription })
        } catch {
          // Игнорируем гонки при пересоздании PC
        } finally {
          makingOfferRef.current = false
        }
      }

      pcRef.current = pc
      return pc
    },
    [sendSignal],
  )

  const attachTracksAndLimitBitrate = useCallback(
    async (pc: RTCPeerConnection) => {
      const stream = localStreamRef.current
      if (!stream) return
      for (const track of stream.getTracks()) {
        const sender = pc.addTrack(track, stream)
        if (track.kind === 'video') {
          try {
            const params = sender.getParameters()
            if (!params.encodings || params.encodings.length === 0) {
              params.encodings = [{}]
            }
            params.encodings[0].maxBitrate = 800_000
            await sender.setParameters(params)
          } catch {
            // Некоторые браузеры не поддерживают setParameters до offer
          }
        }
      }
    },
    [],
  )

  const connectSignaling = useCallback(
    async (existingJoin?: PlatformJoinResponse) => {
      let config = existingJoin
      if (!config) {
        const fresh = await joinLesson(lessonId)
        if (fresh.mode === 'zoom') {
          setZoomUrl(fresh.join_url)
          setPhase('zoom')
          return
        }
        config = fresh
      }
      joinConfigRef.current = config

      const ws = new WebSocket(buildWsUrl(config.signaling_url, config.ticket))
      wsRef.current = ws

      ws.onmessage = async (ev) => {
        let msg: Record<string, unknown>
        try {
          msg = JSON.parse(String(ev.data)) as Record<string, unknown>
        } catch {
          return
        }

        const type = msg.type
        if (type === 'welcome') {
          reconnectAttemptRef.current = 0
          politeRef.current = Boolean(msg.polite)
          setPeerPresent(Boolean(msg.peer_present))
          createPeerConnection(config)
          sendSignal({ type: 'ready' })
          sendSignal({
            type: 'media-state',
            audio: micEnabledRef.current,
            video: camEnabledRef.current,
          })
          return
        }

        if (type === 'peer-joined') {
          setPeerPresent(true)
          createPeerConnection(config)
          sendSignal({ type: 'ready' })
          return
        }

        if (type === 'peer-left') {
          setPeerPresent(false)
          setRemoteStream(null)
          return
        }

        if (type === 'start') {
          const pc = pcRef.current
          if (pc) {
            await attachTracksAndLimitBitrate(pc)
          }
          return
        }

        if (type === 'offer') {
          const pc = pcRef.current
          if (!pc || !msg.sdp) return
          const offerCollision =
            makingOfferRef.current || pc.signalingState !== 'stable'
          ignoreOfferRef.current = !politeRef.current && offerCollision
          if (ignoreOfferRef.current) return

          await pc.setRemoteDescription(
            msg.sdp as RTCSessionDescriptionInit,
          )
          await pc.setLocalDescription()
          sendSignal({ type: 'answer', sdp: pc.localDescription })
          return
        }

        if (type === 'answer') {
          const pc = pcRef.current
          if (!pc || !msg.sdp) return
          await pc.setRemoteDescription(
            msg.sdp as RTCSessionDescriptionInit,
          )
          return
        }

        if (type === 'ice') {
          const pc = pcRef.current
          if (!pc) return
          try {
            await pc.addIceCandidate(
              (msg.candidate as RTCIceCandidateInit | null) ?? null,
            )
          } catch {
            if (!ignoreOfferRef.current) {
              // Игнорируем некритичные ошибки кандидатов
            }
          }
          return
        }

        if (type === 'media-state') {
          setPeerMedia({
            audio: Boolean(msg.audio),
            video: Boolean(msg.video),
          })
          return
        }

        if (type === 'recording-state') {
          setPeerRecording(Boolean(msg.on))
          return
        }

        if (type === 'lesson-ending') {
          setEndingSecondsLeft(Number(msg.seconds_left) || null)
          return
        }

        if (type === 'error' && typeof msg.message === 'string') {
          setRoomError(msg.message)
        }
      }

      ws.onclose = (ev) => {
        if (intentionalCloseRef.current) return
        if (
          ev.code === 1000 ||
          ev.code === 4409 ||
          ev.code === 4410 ||
          ev.code === 4403
        ) {
          if (ev.code === 4410) {
            setRoomError('Время урока завершилось.')
            setPhase('ended')
          } else if (ev.code === 4409) {
            setRoomError('Соединение перенесено в другую вкладку.')
          }
          return
        }

        const attempt = reconnectAttemptRef.current
        reconnectAttemptRef.current = attempt + 1
        const delayMs = Math.min(30_000, 1000 * 2 ** attempt)
        reconnectTimerRef.current = window.setTimeout(() => {
          void connectRef.current()
        }, delayMs)
      }
    },
    [
      attachTracksAndLimitBitrate,
      createPeerConnection,
      lessonId,
      sendSignal,
    ],
  )

  useEffect(() => {
    connectRef.current = connectSignaling
  }, [connectSignaling])

  const joinRoom = useCallback(async () => {
    setRoomError(null)
    setIsJoining(true)
    intentionalCloseRef.current = false
    try {
      const res = await joinLesson(lessonId)
      if (res.mode === 'zoom') {
        setZoomUrl(res.join_url)
        setPhase('zoom')
        return
      }
      setPhase('in_call')
      await connectSignaling(res)
    } catch {
      setRoomError(
        'Не удалось подключиться к уроку. Проверьте, что окно входа уже открыто.',
      )
    } finally {
      setIsJoining(false)
    }
  }, [connectSignaling, lessonId])

  // Ping каждые 20с и диагностика качества каждые 2с / stats каждые 15с
  useEffect(() => {
    if (phase !== 'in_call') return
    let badCount = 0
    let lastRtt = 0
    let lastLoss = 0

    const pingId = window.setInterval(() => {
      sendSignal({ type: 'ping' })
    }, 20_000)

    const qualityId = window.setInterval(() => {
      const pc = pcRef.current
      if (!pc || pc.connectionState !== 'connected') return
      void pc.getStats().then((report) => {
        report.forEach((stat) => {
          if (
            stat.type === 'candidate-pair' &&
            'nominated' in stat &&
            stat.nominated &&
            'currentRoundTripTime' in stat
          ) {
            lastRtt = Math.round(Number(stat.currentRoundTripTime || 0) * 1000)
          }
          if (stat.type === 'inbound-rtp' && 'packetsLost' in stat) {
            const lost = Number(stat.packetsLost || 0)
            const recv = Number(
              (stat as { packetsReceived?: number }).packetsReceived || 0,
            )
            const total = lost + recv
            lastLoss = total > 0 ? Math.round((lost / total) * 100) : 0
          }
        })

        if (lastRtt > 300 || lastLoss > 5) {
          badCount += 1
          if (badCount >= 3) setWeakConnection(true)
        } else {
          badCount = 0
          setWeakConnection(false)
        }
      })
    }, 2000)

    const statsId = window.setInterval(() => {
      if (pcRef.current?.connectionState !== 'connected') return
      sendSignal({
        type: 'stats',
        rtt_ms: lastRtt,
        loss_pct: lastLoss,
        candidate_type: 'relay',
        audio_only: audioOnly,
      })
    }, 15_000)

    return () => {
      window.clearInterval(pingId)
      window.clearInterval(qualityId)
      window.clearInterval(statsId)
    }
  }, [audioOnly, phase, sendSignal])

  const toggleMic = useCallback(() => {
    const next = !micEnabledRef.current
    micEnabledRef.current = next
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next
    })
    setMicEnabled(next)
    sendSignal({ type: 'media-state', audio: next, video: camEnabledRef.current })
  }, [sendSignal])

  const toggleCam = useCallback(() => {
    const next = !camEnabledRef.current
    camEnabledRef.current = next
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next
    })
    setCamEnabled(next)
    if (next) setAudioOnly(false)
    sendSignal({ type: 'media-state', audio: micEnabledRef.current, video: next })
  }, [sendSignal])

  const switchToAudioOnly = useCallback(() => {
    camEnabledRef.current = false
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = false
    })
    setCamEnabled(false)
    setAudioOnly(true)
    setWeakConnection(false)
    sendSignal({
      type: 'media-state',
      audio: micEnabledRef.current,
      video: false,
    })
  }, [sendSignal])

  const toggleScreenShare = useCallback(async () => {
    const pc = pcRef.current
    if (!pc) return
    const sender = pc.getSenders().find((s) => s.track?.kind === 'video')
    if (!sender) return

    if (isScreenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop())
      screenStreamRef.current = null
      const camTrack = localStreamRef.current?.getVideoTracks()[0] || null
      await sender.replaceTrack(camTrack)
      setIsScreenSharing(false)
      return
    }

    try {
      const display = await navigator.mediaDevices.getDisplayMedia({
        video: true,
      })
      const screenTrack = display.getVideoTracks()[0]
      if (!screenTrack) return
      screenStreamRef.current = display
      await sender.replaceTrack(screenTrack)
      setIsScreenSharing(true)
      screenTrack.onended = () => {
        const camTrack = localStreamRef.current?.getVideoTracks()[0] || null
        void sender.replaceTrack(camTrack)
        setIsScreenSharing(false)
      }
    } catch {
      // Пользователь отменил выбор экрана
    }
  }, [isScreenSharing])

  const leaveRoom = useCallback(() => {
    intentionalCloseRef.current = true
    sendSignal({ type: 'bye' })
    wsRef.current?.close(1000)
    pcRef.current?.close()
    stopAllStreams()
    setPhase('ended')
  }, [sendSignal, stopAllStreams])

  return {
    phase,
    cameras,
    mics,
    selectedCameraId,
    selectedMicId,
    setSelectedCameraId,
    setSelectedMicId,
    startLocalPreview,
    localStream,
    remoteStream,
    micLevel,
    mediaError,
    micEnabled,
    camEnabled,
    audioOnly,
    isScreenSharing,
    connectionState,
    peerPresent,
    peerMedia,
    peerRecording,
    weakConnection,
    endingSecondsLeft,
    roomError,
    zoomUrl,
    isJoining,
    joinRoom,
    toggleMic,
    toggleCam,
    switchToAudioOnly,
    toggleScreenShare,
    sendSignal,
    leaveRoom,
  }
}
