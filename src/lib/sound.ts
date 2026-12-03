/** Tiny WebAudio blips. Safe to call anywhere: it does nothing without AudioContext. */
interface Blip {
  freq: number
  duration: number
  type: OscillatorType
  slideTo?: number
}

export const SOUNDS: Record<string, Blip> = {
  click: { freq: 660, duration: 0.05, type: 'square' },
  creak: { freq: 110, duration: 0.4, type: 'sawtooth', slideTo: 70 },
  chime: { freq: 880, duration: 0.5, type: 'sine', slideTo: 660 },
  thud: { freq: 90, duration: 0.2, type: 'triangle', slideTo: 40 },
  whisper: { freq: 300, duration: 0.6, type: 'sawtooth', slideTo: 200 },
  scream: { freq: 1200, duration: 0.5, type: 'square', slideTo: 400 },
}

export const SOUND_NAMES = Object.keys(SOUNDS)

let ctx: AudioContext | null = null
let muted = false

export function setMuted(value: boolean): void {
  muted = value
}

export function isMuted(): boolean {
  return muted
}

/** Play a named blip. Returns true if a sound was started. */
export function playSound(name: string): boolean {
  const blip = SOUNDS[name]
  if (!blip || muted) return false
  const Ctor: typeof AudioContext | undefined =
    typeof window !== 'undefined' ? window.AudioContext : undefined
  if (!Ctor) return false
  try {
    ctx ??= new Ctor()
    if (ctx.state === 'suspended') void ctx.resume()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const t = ctx.currentTime
    osc.type = blip.type
    osc.frequency.setValueAtTime(blip.freq, t)
    if (blip.slideTo) osc.frequency.exponentialRampToValueAtTime(blip.slideTo, t + blip.duration)
    gain.gain.setValueAtTime(0.08, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + blip.duration)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + blip.duration)
    return true
  } catch {
    return false
  }
}