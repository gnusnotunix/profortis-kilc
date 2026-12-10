import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useCallback, useEffect, useRef } from 'react'

gsap.registerPlugin(useGSAP)

export type CharacterState =
  | 'tracking'
  | 'typingEmail'
  | 'typingPassword'
  | 'passwordVisible'
  | 'error'
  | 'success'

export interface AnimatedCharactersProps {
  state: CharacterState
  keystrokeTick: number
}

type CharId = 'purple' | 'pink' | 'orange' | 'yellow'

interface QuickToSet {
  skewX: gsap.QuickToFunc
  rotation: gsap.QuickToFunc
  faceX: gsap.QuickToFunc
  faceY: gsap.QuickToFunc
  pupilX: gsap.QuickToFunc
  pupilY: gsap.QuickToFunc
}

const CHAR_CONFIG: { id: CharId; duration: number; idleDelay: number }[] = [
  { id: 'purple', duration: 0.55, idleDelay: 0 },
  { id: 'pink', duration: 0.45, idleDelay: 0.4 },
  { id: 'orange', duration: 0.35, idleDelay: 0.8 },
  { id: 'yellow', duration: 0.65, idleDelay: 1.2 },
]

// Морфинг ртов: одинаковое количество команд (M x1 y1 Q cx cy x2 y2)
const MOUTH_PATHS = {
  purple: {
    normal: 'M 232 162 Q 254 176 276 162',
    happy: 'M 228 158 Q 254 186 280 158',
    sad: 'M 232 172 Q 254 156 276 172',
    surprised: 'M 244 166 Q 254 176 264 166',
  },
  orange: {
    normal: 'M 156 382 Q 174 394 192 382',
    happy: 'M 152 378 Q 174 400 196 378',
    sad: 'M 156 392 Q 174 378 192 392',
    surprised: 'M 166 385 Q 174 394 182 385',
  },
  yellow: {
    normal: 'M 432 342 Q 455 344 478 342',
    left: 'M 412 342 Q 435 344 458 342',
    right: 'M 442 342 Q 465 344 488 342',
    happy: 'M 432 338 Q 455 356 478 338',
    sad: 'M 432 348 Q 455 336 478 348',
  },
}

export function AnimatedCharacters({
  state,
  keystrokeTick,
}: AnimatedCharactersProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const stateRef = useRef<CharacterState>(state)
  const controllersRef = useRef<Record<CharId, QuickToSet> | null>(null)
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null)
  const gazeUnlockedByPointerRef = useRef(false)
  const hasInitializedStateRef = useRef(false)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  // Единый контроллер взгляда и наклона через quickTo (никакие таймлайны не перебивают его)
  const applyGazeTarget = useCallback(
    (mode: CharacterState, pointer: { x: number; y: number } | null) => {
      const controllers = controllersRef.current
      if (!controllers) return

      if (mode === 'passwordVisible') {
        CHAR_CONFIG.forEach(({ id }) => {
          const c = controllers[id]
          c.skewX(-11)
          c.rotation(-4.5)
          c.faceX(-22)
          c.faceY(2)
          c.pupilX(-11)
          c.pupilY(1)
        })
        return
      }

      if (mode === 'error' || mode === 'success') {
        CHAR_CONFIG.forEach(({ id }) => {
          const c = controllers[id]
          c.skewX(0)
          c.rotation(0)
          c.faceX(0)
          c.faceY(0)
          c.pupilX(0)
          c.pupilY(0)
        })
        return
      }

      if (mode === 'typingEmail' || mode === 'typingPassword') {
        const activeRect = document.activeElement?.getBoundingClientRect()
        const el = containerRef.current
        let inputNy = 0
        if (activeRect && el) {
          const stageRect = el.getBoundingClientRect()
          const stageCy = stageRect.top + stageRect.height / 2
          const inputCy = activeRect.top + activeRect.height / 2
          inputNy = gsap.utils.clamp(
            -1,
            1,
            (inputCy - stageCy) / Math.max(window.innerHeight * 0.45, 220),
          )
        }
        const isPwd = mode === 'typingPassword'
        CHAR_CONFIG.forEach(({ id }) => {
          const c = controllers[id]
          c.skewX(isPwd ? 9 : 7)
          c.rotation(isPwd ? 3.5 : 2.5)
          c.faceX(isPwd ? 14 : 12)
          c.faceY(inputNy * 5)
          c.pupilX(isPwd ? 8 : 7)
          c.pupilY(inputNy * 3.5)
        })
        return
      }

      // mode === 'tracking'
      const el = containerRef.current
      if (!pointer || !el) {
        CHAR_CONFIG.forEach(({ id }) => {
          const c = controllers[id]
          c.skewX(0)
          c.rotation(0)
          c.faceX(0)
          c.faceY(0)
          c.pupilX(0)
          c.pupilY(0)
        })
        return
      }

      const rect = el.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const nx = gsap.utils.clamp(
        -1,
        1,
        (pointer.x - cx) / Math.max(window.innerWidth * 0.45, 240),
      )
      const ny = gsap.utils.clamp(
        -1,
        1,
        (pointer.y - cy) / Math.max(window.innerHeight * 0.45, 220),
      )

      CHAR_CONFIG.forEach(({ id }) => {
        const c = controllers[id]
        c.skewX(nx * 5.5)
        c.rotation(nx * 2.5)
        c.faceX(nx * 10)
        c.faceY(ny * 7)
        c.pupilX(nx * 6)
        c.pupilY(ny * 4.5)
      })
    },
    [],
  )

  // 1. Стартовый entrance, постоянное дыхание, рандомное моргание и quickTo-трекинг
  useGSAP(
    () => {
      gsap.set('.char-eyelid', { scaleY: 0, transformOrigin: 'center top' })

      const entranceTl = gsap.timeline({ defaults: { overwrite: 'auto' } })
      entranceTl
        .fromTo(
          '.char-state-purple',
          {
            x: 0,
            y: 160,
            scaleX: 1,
            scaleY: 0.4,
            skewX: 0,
            rotation: 0,
            opacity: 0,
            transformOrigin: 'bottom center',
          },
          {
            x: 0,
            y: 0,
            scaleX: 1,
            scaleY: 1,
            skewX: 0,
            rotation: 0,
            opacity: 1,
            duration: 0.75,
            ease: 'back.out(1.7)',
            transformOrigin: 'bottom center',
          },
          0,
        )
        .fromTo(
          '.char-state-yellow',
          {
            x: 0,
            y: 160,
            scaleX: 1,
            scaleY: 0.4,
            skewX: 0,
            rotation: 0,
            opacity: 0,
            transformOrigin: 'bottom center',
          },
          {
            x: 0,
            y: 0,
            scaleX: 1,
            scaleY: 1,
            skewX: 0,
            rotation: 0,
            opacity: 1,
            duration: 0.75,
            ease: 'back.out(1.7)',
            transformOrigin: 'bottom center',
          },
          0.08,
        )
        .fromTo(
          '.char-state-orange',
          {
            x: 0,
            y: 120,
            scaleY: 0.2,
            scaleX: 1.3,
            skewX: 0,
            rotation: 0,
            opacity: 0,
            transformOrigin: 'bottom center',
          },
          {
            x: 0,
            y: 0,
            scaleY: 1,
            scaleX: 1,
            skewX: 0,
            rotation: 0,
            opacity: 1,
            duration: 0.7,
            ease: 'back.out(1.8)',
            transformOrigin: 'bottom center',
          },
          0.14,
        )
        .fromTo(
          '.char-state-pink',
          {
            x: 0,
            y: -260,
            scaleX: 1,
            scaleY: 1,
            skewX: 0,
            rotation: 0,
            opacity: 0,
            transformOrigin: 'bottom center',
          },
          {
            x: 0,
            y: 0,
            scaleX: 1,
            scaleY: 1,
            skewX: 0,
            rotation: 0,
            opacity: 1,
            duration: 0.85,
            ease: 'bounce.out',
            transformOrigin: 'bottom center',
          },
          0.22,
        )

      CHAR_CONFIG.forEach(({ id, idleDelay }) => {
        gsap.to(`.char-idle-${id}`, {
          scaleY: 1.02,
          repeat: -1,
          yoyo: true,
          duration: 2.2 + idleDelay * 0.4,
          delay: idleDelay,
          ease: 'sine.inOut',
          transformOrigin: 'bottom center',
        })
      })

      const blinkCalls = new Set<gsap.core.Tween>()
      let isDisposed = false
      CHAR_CONFIG.forEach(({ id }) => {
        const scheduleBlink = () => {
          if (isDisposed) return
          const call = gsap.delayedCall(gsap.utils.random(2.5, 5.5), () => {
            blinkCalls.delete(call)
            if (isDisposed) return
            gsap.to(`.char-blink-${id}`, {
              scaleY: 0.08,
              duration: 0.08,
              yoyo: true,
              repeat: 1,
              transformOrigin: 'center center',
              onComplete: scheduleBlink,
            })
          })
          blinkCalls.add(call)
        }
        scheduleBlink()
      })

      const controllers = {} as Record<CharId, QuickToSet>
      CHAR_CONFIG.forEach(({ id, duration }) => {
        gsap.set(`.char-cursor-${id}`, { transformOrigin: 'bottom center' })
        controllers[id] = {
          skewX: gsap.quickTo(`.char-cursor-${id}`, 'skewX', {
            duration,
            ease: 'power3.out',
          }),
          rotation: gsap.quickTo(`.char-cursor-${id}`, 'rotation', {
            duration,
            ease: 'power3.out',
          }),
          faceX: gsap.quickTo(`.char-face-${id}`, 'x', {
            duration: duration * 0.85,
            ease: 'power3.out',
          }),
          faceY: gsap.quickTo(`.char-face-${id}`, 'y', {
            duration: duration * 0.85,
            ease: 'power3.out',
          }),
          pupilX: gsap.quickTo(`.char-pupils-${id}`, 'x', {
            duration: duration * 0.65,
            ease: 'power3.out',
          }),
          pupilY: gsap.quickTo(`.char-pupils-${id}`, 'y', {
            duration: duration * 0.65,
            ease: 'power3.out',
          }),
        }
      })
      controllersRef.current = controllers

      const handleMouseMove = (e: MouseEvent) => {
        const ptr = { x: e.clientX, y: e.clientY }
        lastPointerRef.current = ptr
        const current = stateRef.current

        if (
          current === 'passwordVisible' ||
          current === 'error' ||
          current === 'success'
        ) {
          return
        }

        if (current === 'typingEmail' || current === 'typingPassword') {
          const activeRect = document.activeElement?.getBoundingClientRect()
          const margin = 16
          const isInsideInput =
            activeRect &&
            ptr.x >= activeRect.left - margin &&
            ptr.x <= activeRect.right + margin &&
            ptr.y >= activeRect.top - margin &&
            ptr.y <= activeRect.bottom + margin

          if (isInsideInput && !gazeUnlockedByPointerRef.current) {
            // Курсор внутри активного поля: глаза на тексте, тела слегка следят
            const el = containerRef.current
            if (!el) return
            const rect = el.getBoundingClientRect()
            const cx = rect.left + rect.width / 2
            const nx = gsap.utils.clamp(
              -1,
              1,
              (ptr.x - cx) / Math.max(window.innerWidth * 0.45, 240),
            )
            CHAR_CONFIG.forEach(({ id }) => {
              controllers[id].skewX(nx * 2.5)
              controllers[id].rotation(nx * 1.2)
            })
            return
          }

          // Курсор вышел за границу поля ввода -> глаза и тела следят за курсором
          gazeUnlockedByPointerRef.current = true
          applyGazeTarget('tracking', ptr)
          return
        }

        applyGazeTarget('tracking', ptr)
      }

      window.addEventListener('mousemove', handleMouseMove, { passive: true })
      return () => {
        isDisposed = true
        window.removeEventListener('mousemove', handleMouseMove)
        blinkCalls.forEach((c) => c.kill())
        controllersRef.current = null
      }
    },
    { scope: containerRef },
  )

  // 2. Стейт-машина реакций (только character-state, веки и рты — без .char-face/.char-pupils!)
  useGSAP(
    () => {
      if (!hasInitializedStateRef.current) {
        hasInitializedStateRef.current = true
        if (state === 'tracking') return
      }

      const tl = gsap.timeline({ defaults: { overwrite: 'auto' } })

      if (state === 'tracking') {
        tl.to('.character-state', {
          x: 0,
          y: 0,
          skewX: 0,
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          duration: 0.45,
          ease: 'power3.out',
          transformOrigin: 'bottom center',
        })
          .to(
            '.char-eyelid',
            { scaleY: 0, duration: 0.25, transformOrigin: 'center top' },
            0,
          )
          .to(
            '.char-mouth-purple',
            { attr: { d: MOUTH_PATHS.purple.normal }, duration: 0.3 },
            0,
          )
          .to(
            '.char-mouth-orange',
            { attr: { d: MOUTH_PATHS.orange.normal }, duration: 0.3 },
            0,
          )
          .to(
            '.char-mouth-yellow',
            { attr: { d: MOUTH_PATHS.yellow.normal }, duration: 0.3 },
            0,
          )

        applyGazeTarget('tracking', lastPointerRef.current)
        return
      }

      if (state === 'typingEmail') {
        gazeUnlockedByPointerRef.current = false
        tl.to('.character-state', {
          x: 0,
          y: 0,
          skewX: 0,
          rotation: 0,
          scaleY: 1.03,
          scaleX: 0.98,
          duration: 0.38,
          ease: 'power3.out',
          transformOrigin: 'bottom center',
        })
          .to(
            '.char-eyelid',
            { scaleY: 0, duration: 0.2, transformOrigin: 'center top' },
            0,
          )
          .to(
            '.char-mouth-purple',
            { attr: { d: MOUTH_PATHS.purple.normal }, duration: 0.25 },
            0,
          )
          .to(
            '.char-mouth-orange',
            { attr: { d: MOUTH_PATHS.orange.normal }, duration: 0.25 },
            0,
          )
          .to(
            '.char-mouth-yellow',
            { attr: { d: MOUTH_PATHS.yellow.right }, duration: 0.28 },
            0,
          )

        applyGazeTarget('typingEmail', lastPointerRef.current)
        return
      }

      if (state === 'typingPassword') {
        gazeUnlockedByPointerRef.current = false
        tl.to('.character-state', {
          x: 0,
          y: 0,
          skewX: 0,
          rotation: 0,
          scaleY: 1.04,
          scaleX: 0.97,
          duration: 0.38,
          ease: 'power3.out',
          transformOrigin: 'bottom center',
        })
          .to(
            '.char-eyelid',
            { scaleY: 0.35, duration: 0.25, transformOrigin: 'center top' },
            0,
          )
          .to(
            '.char-mouth-purple',
            { attr: { d: MOUTH_PATHS.purple.normal }, duration: 0.25 },
            0,
          )
          .to(
            '.char-mouth-orange',
            { attr: { d: MOUTH_PATHS.orange.normal }, duration: 0.25 },
            0,
          )
          .to(
            '.char-mouth-yellow',
            { attr: { d: MOUTH_PATHS.yellow.right }, duration: 0.25 },
            0,
          )

        applyGazeTarget('typingPassword', lastPointerRef.current)
        return
      }

      if (state === 'passwordVisible') {
        tl.to('.character-state', {
          x: -10,
          y: 0,
          skewX: 0,
          rotation: 0,
          scaleY: 0.98,
          scaleX: 1,
          duration: 0.42,
          ease: 'back.out(1.4)',
          transformOrigin: 'bottom center',
        })
          .to(
            '.char-eyelid',
            { scaleY: 0.25, duration: 0.2, transformOrigin: 'center top' },
            0,
          )
          .to(
            '.char-mouth-purple',
            { attr: { d: MOUTH_PATHS.purple.surprised }, duration: 0.25 },
            0,
          )
          .to(
            '.char-mouth-orange',
            { attr: { d: MOUTH_PATHS.orange.surprised }, duration: 0.25 },
            0,
          )
          .to(
            '.char-mouth-yellow',
            { attr: { d: MOUTH_PATHS.yellow.left }, duration: 0.25 },
            0,
          )

        applyGazeTarget('passwordVisible', null)
        return
      }

      if (state === 'error') {
        tl.to('.auth-characters-svg', {
          keyframes: [
            { x: -12, duration: 0.06 },
            { x: 11, duration: 0.06 },
            { x: -8, duration: 0.06 },
            { x: 5, duration: 0.06 },
            { x: 0, duration: 0.08 },
          ],
        })
          .to(
            '.char-state-purple',
            {
              skewX: -14,
              scaleY: 0.9,
              duration: 0.3,
              ease: 'back.out(1.6)',
              transformOrigin: 'bottom center',
            },
            0,
          )
          .to(
            '.char-state-pink',
            {
              scaleY: 0.82,
              scaleX: 1.1,
              duration: 0.28,
              ease: 'back.out(1.6)',
              transformOrigin: 'bottom center',
            },
            0,
          )
          .to(
            '.char-eyelid',
            { scaleY: 0.42, duration: 0.2, transformOrigin: 'center top' },
            0,
          )
          .to(
            '.char-mouth-purple',
            { attr: { d: MOUTH_PATHS.purple.sad }, duration: 0.25 },
            0,
          )
          .to(
            '.char-mouth-orange',
            { attr: { d: MOUTH_PATHS.orange.sad }, duration: 0.25 },
            0,
          )
          .to(
            '.char-mouth-yellow',
            { attr: { d: MOUTH_PATHS.yellow.sad }, duration: 0.25 },
            0,
          )

        applyGazeTarget('error', null)
        return
      }

      if (state === 'success') {
        tl.to('.character-state', {
          y: -34,
          scaleY: 1.15,
          scaleX: 0.9,
          stagger: 0.06,
          duration: 0.24,
          ease: 'power2.out',
          transformOrigin: 'bottom center',
        })
          .to('.character-state', {
            y: 0,
            scaleY: 1,
            scaleX: 1,
            stagger: 0.06,
            duration: 0.55,
            ease: 'elastic.out(1, 0.4)',
          })
          .to(
            '.char-eyelid',
            { scaleY: 0, duration: 0.2, transformOrigin: 'center top' },
            0,
          )
          .to(
            '.char-mouth-purple',
            { attr: { d: MOUTH_PATHS.purple.happy }, duration: 0.25 },
            0,
          )
          .to(
            '.char-mouth-orange',
            { attr: { d: MOUTH_PATHS.orange.happy }, duration: 0.25 },
            0,
          )
          .to(
            '.char-mouth-yellow',
            { attr: { d: MOUTH_PATHS.yellow.happy }, duration: 0.25 },
            0,
          )

        applyGazeTarget('success', null)
      }
    },
    { scope: containerRef, dependencies: [state] },
  )

  // 3. Микро-импульс при вводе символов (возвращает взгляд на текст, если он был уведён)
  useGSAP(
    () => {
      if (
        keystrokeTick > 0 &&
        (state === 'typingEmail' || state === 'typingPassword')
      ) {
        gazeUnlockedByPointerRef.current = false
        applyGazeTarget(state, lastPointerRef.current)
        gsap.to('.character-state', {
          y: -4,
          duration: 0.08,
          yoyo: true,
          repeat: 1,
          stagger: 0.02,
          ease: 'power1.out',
        })
      }
    },
    { scope: containerRef, dependencies: [keystrokeTick] },
  )

  return (
    <div ref={containerRef} className="auth-characters-wrap" aria-hidden="true">
      <svg
        className="auth-characters-svg"
        viewBox="0 0 600 480"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="grad-purple" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7C5CFF" />
            <stop offset="100%" stopColor="#633CFF" />
          </linearGradient>
          <linearGradient id="grad-pink" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF4D8D" />
            <stop offset="100%" stopColor="#E62E6B" />
          </linearGradient>
          <linearGradient id="grad-orange" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF7A2F" />
            <stop offset="100%" stopColor="#FF5500" />
          </linearGradient>
          <linearGradient id="grad-yellow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFD84D" />
            <stop offset="100%" stopColor="#FFC21A" />
          </linearGradient>
          <clipPath id="clip-purple-eye-l">
            <circle cx="228" cy="128" r="17" />
          </clipPath>
          <clipPath id="clip-purple-eye-r">
            <circle cx="280" cy="128" r="17" />
          </clipPath>
          <clipPath id="clip-pink-eye-l">
            <circle cx="338" cy="228" r="19" />
          </clipPath>
          <clipPath id="clip-pink-eye-r">
            <circle cx="386" cy="228" r="19" />
          </clipPath>
          <filter
            id="char-shadow"
            x="-15%"
            y="-10%"
            width="130%"
            height="130%"
          >
            <feDropShadow
              dx="0"
              dy="10"
              stdDeviation="10"
              floodColor="#000000"
              floodOpacity="0.14"
            />
          </filter>
        </defs>

        {/* Мягкая тень на невидимой земле */}
        <ellipse
          cx="295"
          cy="444"
          rx="235"
          ry="12"
          fill="#000000"
          fillOpacity="0.1"
        />

        {/* 1. ФИОЛЕТОВЫЙ ВЫСОКИЙ ПРЯМОУГОЛЬНИК (задний план по центру) */}
        <g className="character-state char-state-purple">
          <g className="character-idle char-idle-purple">
            <g className="character-cursor char-cursor-purple">
              <rect
                x="172"
                y="68"
                width="164"
                height="372"
                rx="22"
                fill="url(#grad-purple)"
                filter="url(#char-shadow)"
              />
              <g className="char-face char-face-purple">
                <g className="char-eyes-blink char-blink-purple">
                  <circle cx="228" cy="128" r="17" fill="#FFFFFF" />
                  <circle cx="280" cy="128" r="17" fill="#FFFFFF" />
                  <g className="char-pupils char-pupils-purple">
                    <circle cx="228" cy="128" r="7.5" fill="#18181B" />
                    <circle cx="280" cy="128" r="7.5" fill="#18181B" />
                  </g>
                  <rect
                    className="char-eyelid"
                    x="210"
                    y="110"
                    width="36"
                    height="36"
                    fill="#6F4BFF"
                    clipPath="url(#clip-purple-eye-l)"
                  />
                  <rect
                    className="char-eyelid"
                    x="262"
                    y="110"
                    width="36"
                    height="36"
                    fill="#6F4BFF"
                    clipPath="url(#clip-purple-eye-r)"
                  />
                </g>
                <path
                  className="char-mouth-purple"
                  d={MOUTH_PATHS.purple.normal}
                  stroke="#18181B"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            </g>
          </g>
        </g>

        {/* 2. РОЗОВЫЙ СРЕДНИЙ ПРЯМОУГОЛЬНИК (по центру справа, перед фиолетовым) */}
        <g className="character-state char-state-pink">
          <g className="character-idle char-idle-pink">
            <g className="character-cursor char-cursor-pink">
              <rect
                x="298"
                y="172"
                width="124"
                height="268"
                rx="20"
                fill="url(#grad-pink)"
                filter="url(#char-shadow)"
              />
              <g className="char-face char-face-pink">
                <g className="char-eyes-blink char-blink-pink">
                  <circle cx="338" cy="228" r="19" fill="#FFFFFF" />
                  <circle cx="386" cy="228" r="19" fill="#FFFFFF" />
                  <g className="char-pupils char-pupils-pink">
                    <circle cx="338" cy="228" r="8" fill="#18181B" />
                    <circle cx="386" cy="228" r="8" fill="#18181B" />
                  </g>
                  <rect
                    className="char-eyelid"
                    x="318"
                    y="208"
                    width="40"
                    height="40"
                    fill="#F23B7B"
                    clipPath="url(#clip-pink-eye-l)"
                  />
                  <rect
                    className="char-eyelid"
                    x="366"
                    y="208"
                    width="40"
                    height="40"
                    fill="#F23B7B"
                    clipPath="url(#clip-pink-eye-r)"
                  />
                </g>
              </g>
            </g>
          </g>
        </g>

        {/* 3. ОРАНЖЕВЫЙ ПОЛУКРУГ (передний план слева) */}
        <g className="character-state char-state-orange">
          <g className="character-idle char-idle-orange">
            <g className="character-cursor char-cursor-orange">
              <path
                d="M 64 426 A 110 110 0 0 1 284 426 L 284 432 Q 284 440 274 440 L 74 440 Q 64 440 64 432 Z"
                fill="url(#grad-orange)"
                filter="url(#char-shadow)"
              />
              <g className="char-face char-face-orange">
                <g className="char-eyes-blink char-blink-orange">
                  <g className="char-pupils char-pupils-orange">
                    <circle cx="148" cy="360" r="6.5" fill="#18181B" />
                    <circle cx="200" cy="360" r="6.5" fill="#18181B" />
                  </g>
                </g>
                <path
                  className="char-mouth-orange"
                  d={MOUTH_PATHS.orange.normal}
                  stroke="#18181B"
                  strokeWidth="4"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            </g>
          </g>
        </g>

        {/* 4. ЖЕЛТАЯ КАПСУЛА/АРКА (передний план справа) */}
        <g className="character-state char-state-yellow">
          <g className="character-idle char-idle-yellow">
            <g className="character-cursor char-cursor-yellow">
              <path
                d="M 384 319 A 71 71 0 0 1 526 319 L 526 440 L 384 440 Z"
                fill="url(#grad-yellow)"
                filter="url(#char-shadow)"
              />
              <g className="char-face char-face-yellow">
                <g className="char-eyes-blink char-blink-yellow">
                  <g className="char-pupils char-pupils-yellow">
                    <circle cx="430" cy="314" r="6.5" fill="#18181B" />
                    <circle cx="480" cy="314" r="6.5" fill="#18181B" />
                  </g>
                </g>
                <path
                  className="char-mouth-yellow"
                  d={MOUTH_PATHS.yellow.normal}
                  stroke="#18181B"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            </g>
          </g>
        </g>
      </svg>
    </div>
  )
}
