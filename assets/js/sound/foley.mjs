import { CONTACT_CLIPS } from "./foley-clips.mjs";

const SAMPLE = new URL("../../audio/coastal-foley/contacts.wav", import.meta.url);
const MIX = {
  stone: [0.18, 0.18],
  oak: [0.19, 0.18],
  sand: [0.2, 0.18],
  grass: [0.17, 0.18],
  foliage: [0.135, 0.44],
  wade: [0.18, 0.3],
  swim: [0.16, 0.32],
  splash: [0.23, 0.26],
  rower: [0.14, 0.4],
  bike: [0.12, 0.2],
  bagwork: [0.2, 0.25],
  "double-end": [0.18, 0.24],
  "speed-bag": [0.16, 0.23],
};

const MAX_VOICES = 4;

// A footstep and a pour share the same release as a musical reply. Keep
// fading sources in the voice limit until they end. A hidden tab interrupts
// even an in-flight fade so it cannot resume after the visitor comes back.
export function contactVoices(context) {
  const playing = new Set();
  let end = 0;
  return {
    playing,
    quiet({ hard = false } = {}) {
      const now = context.currentTime;
      for (const voice of playing) {
        const param = voice.gain.gain;
        if (hard || context.state !== "running" || !param.linearRampToValueAtTime) {
          param.cancelScheduledValues?.(now);
          param.value = 0;
          voice.source.stop();
          playing.delete(voice);
          end = 0;
          continue;
        }
        if (voice.releasing) continue;
        voice.releasing = true;
        // Rub and pour have moving gain targets. A repeated refresh must
        // neither bring the voice back nor push the deadline out.
        // Pin a ramp start explicitly, even when a sample began at a
        // constant .value and has no scheduled event to hold.
        const level = param.value;
        param.cancelScheduledValues(now);
        param.setValueAtTime(level, now);
        param.linearRampToValueAtTime(0, now + 0.018);
        end = now + 0.02;
        // Rescheduling stop must never extend a sprite into the next take.
        if (voice.until == null || end < voice.until) voice.source.stop(end);
      }
    },
    get remainingFadeMs() {
      return playing.size && context.state === "running" ? 1000 * Math.max(0, end - context.currentTime) : 0;
    },
  };
}

export function createFoley(graph, load = () => fetch(SAMPLE).then((response) => (response.ok ? response.arrayBuffer() : null))) {
  const { context, dry } = graph;
  const contacts = contactVoices(context);
  const voices = contacts.playing;
  const last = new Map();
  const played = Object.create(null);
  let loading = null,
    retryAt = 0,
    backoff = 2,
    buffer = null,
    total = 0,
    globalTime = -Infinity;

  function prepare() {
    // A failed sprite would leave every surface silent. Only a later
    // contact can retry. No timer or queued footsteps survive a failure.
    if (context.currentTime < retryAt) return Promise.resolve(null);
    return (loading ||= Promise.resolve()
      .then(load)
      .then((data) => (data ? context.decodeAudioData(data) : null))
      .catch(() => null)
      .then((audio) => {
        if (audio) return (buffer = audio);
        loading = null;
        retryAt = context.currentTime + backoff;
        backoff = Math.min(30, backoff * 2);
        return null;
      }));
  }

  function play(name, strength) {
    if (!Object.hasOwn(MIX, name) || !Number.isFinite(strength) || strength <= 0) return 0;
    if (context.state !== "running") return 0;
    if (!buffer) {
      prepare();
      return 0;
    }
    if (voices.size >= MAX_VOICES) return 0;
    const now = context.currentTime;
    const [level, interval] = MIX[name];
    if (now - globalTime < 0.068 || now - (last.get(name) ?? -Infinity) < interval) return 0;
    const variants = CONTACT_CLIPS[name];
    const [offset, duration] = variants[(played[name] || 0) % variants.length];
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    gain.gain.value = level * (0.32 + 0.68 * Math.min(1, strength));
    source.connect(gain).connect(dry);
    const voice = { source, gain, until: now + duration };
    source.onended = () => {
      voices.delete(voice);
      source.disconnect();
      gain.disconnect();
    };
    voices.add(voice);
    source.start(now, offset, duration);
    globalTime = now;
    last.set(name, now);
    played[name] = (played[name] || 0) + 1;
    total++;
    return 1;
  }

  function quiet(options) {
    contacts.quiet(options);
    last.clear();
    globalTime = -Infinity;
  }

  return {
    prepare,
    play,
    quiet,
    get remainingFadeMs() {
      return contacts.remainingFadeMs;
    },
    evidence: () => ({ loaded: Boolean(buffer), played: total, active: voices.size, cues: { ...played } }),
  };
}
