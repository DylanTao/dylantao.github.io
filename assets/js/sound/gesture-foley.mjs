import { contactVoices } from "./foley.mjs?v=contact-20261228";

// The site's interface and object sounds: a style slider on a wooden rail, a soft body
// against paper or glass, and the mug on the homepage desk. Resonances are frequencies in Hz, weights
// and decay times in seconds. Render each short contact once per context; movement reuses one
// band-limited friction voice, and poured coffee one looped liquid voice.
//
// The rules (December 7, 2026, after Sirui found the mug and the vinyl click annoying). Each is
// enforced where its comment says; bin/render_site_sound.cjs --interface measures them.
//   1. The thing that starts music is silent. A control that starts, stops or changes music makes no
//      interface sound: the music is the answer to the click (site.mjs SILENT_CONTROLS and
//      data-sound="none"; site-sound.mjs for the panel's sliders while music plays).
//   2. A sound belongs to something a visitor can see happen. No sound for a hover, for an object
//      arriving by itself, or for something leaving (the callers decide when to speak).
//   3. Contact sounds are felt more than heard. They sit well under the music, are short and dark:
//      most of their energy under 1 kHz, nothing ringing between 2 and 5 kHz (the tuning below).
//   4. One gesture, one sound. No general button sound accompanies a gesture.
//   5. Nothing starts or stops abruptly. Music fades in and out over a fraction of a second
//      (site-sound.mjs attachMediaElement).
//
// The house's measured music runs near -26 dBFS RMS over its loudest ten seconds at full volume; a
// style step sits more than 20 dB under that, and a set-down mug more than 25 dB.
//
// `tone` darkens a material's grain of noise: the coefficient of a one-pole lowpass, so 0.28 leaves it
// near 2 kHz and 0.06 near 400 Hz.
const materials = {
  // The retired button sound remains playable in the listening archive.
  latch: {
    modes: [
      [560, 0.62, 0.02],
      [1170, 0.13, 0.01],
    ],
    grain: 0.1,
    tone: 0.12,
    attack: 0.003,
  },
  detent: {
    modes: [
      [430, 0.56, 0.029],
      [770, 0.1, 0.011],
      [260, 0.2, 0.033],
    ],
    grain: 0.06,
    tone: 0.08,
    attack: 0.006,
  },
  pet: {
    modes: [
      [255, 0.53, 0.057],
      [393, 0.29, 0.039],
      [626, 0.12, 0.032],
    ],
    grain: 0.09,
    attack: 0.011,
  },
  soft: {
    modes: [
      [153, 0.64, 0.048],
      [346, 0.27, 0.034],
    ],
    grain: 0.2,
    attack: 0.006,
  },
  hard: {
    modes: [
      [210, 0.48, 0.054],
      [529, 0.35, 0.036],
      [1030, 0.1, 0.019],
    ],
    grain: 0.14,
    attack: 0.004,
  },
  // A glancing contact in liquid. Two damped modes, no bright click.
  ice: {
    modes: [
      [790, 0.52, 0.015],
      [1270, 0.16, 0.009],
    ],
    grain: 0.025,
    tone: 0.08,
    attack: 0.004,
  },
  // Rule 3: a felt-footed stoneware mug set down on a wooden desk. The desk answers low (body modes at
  // 176 and 252 Hz); one ceramic partial near 1.26 kHz sits about 16 dB under the body and is gone in
  // about 35 ms; nothing above 2 kHz. The felt makes the front a soft rise of a few milliseconds, not a
  // click: the second body mode starts against the first (a fourth value, its phase), so the two
  // build together over the first 6 ms instead of meeting again at 13 ms as a late second thump.
  ceramic: {
    modes: [
      [176, 0.7, 0.027],
      [252, 0.15, 0.02, Math.PI],
      [1260, 0.11, 0.0075],
    ],
    grain: 0.05,
    tone: 0.06,
    attack: 0.003,
  },
};

// How loud each kind plays, before the master gain. `land` is base + perForce * strength; `pour`
// follows how much is falling; a drip is one drop.
const levels = {
  ice: 0.033,
  latch: 0.12,
  detent: 0.092,
  rail: 0.5,
  pet: 0.27,
  land: { base: 0.11, perForce: 0.52 },
  // Rule 3: the mug sits well under the music, about 11 dB under its first voice at every strength.
  landCeramic: { base: 0.032, perForce: 0.15 },
  // Rule 3: the pour and drip keep their bubbles and sit under the music: about 9 and 7 dB under
  // their first voices.
  pour: { base: 0.0105, perForce: 0.07 },
  drip: { base: 0.016, perForce: 0.05 },
};

export const TUNING = Object.freeze({ materials, levels });
const LAND_MATERIALS = new Set(["hard", "ceramic"]);
const unit = (n) => Math.max(0, Math.min(1, n));

export function createGestureFoley({ context, dry }, { tuning = TUNING } = {}) {
  const { materials, levels } = tuning;
  const samples = new Map(),
    contacts = contactVoices(context),
    active = contacts.playing,
    history = new Map(),
    counts = {};
  let friction = null,
    grain = null,
    stream = null,
    variation = 0;

  function makeBuffer(seconds, waveform) {
    const rate = context.sampleRate,
      buffer = context.createBuffer(1, Math.ceil(rate * seconds), rate);
    const data = buffer.getChannelData(0);
    let seed = 0x713a91,
      previous = 0;
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      previous += 0.28 * (seed / 2147483648 - 1 - previous);
      data[i] = waveform(i / rate, previous);
    }
    return buffer;
  }

  function sample(key) {
    if (samples.has(key)) return samples.get(key);
    const material = materials[key];
    let dark = 0;
    const buffer = makeBuffer(0.35, (t, noise) => {
      const onset = 1 - Math.exp(-t / material.attack);
      if (material.tone) noise = dark += material.tone * (noise - dark);
      let value = noise * material.grain * Math.exp(-t / 0.021);
      for (const [frequency, weight, decay, phase = 0] of material.modes)
        value += weight * Math.sin(2 * Math.PI * frequency * t + phase) * Math.exp(-t / decay);
      return value * onset;
    });
    samples.set(key, buffer);
    return buffer;
  }

  function voice(buffer, pan) {
    const source = context.createBufferSource(),
      gain = context.createGain();
    const place = context.createStereoPanner?.();
    source.buffer = buffer;
    if (place) {
      place.pan.value = Math.max(-0.55, Math.min(0.55, pan));
      gain.connect(place).connect(dry);
    } else gain.connect(dry);
    const nodes = [source, gain];
    if (place) nodes.push(place);
    const v = { source, gain, nodes };
    active.add(v);
    source.onended = () => {
      if (friction === v) friction = null;
      active.delete(v);
      nodes.forEach((n) => n.disconnect());
    };
    return v;
  }

  function noise() {
    return (grain ??= makeBuffer(0.53, (t, n) => n * (0.78 + 0.22 * Math.sin(2 * Math.PI * 47 * t))));
  }

  let pendingPour = null;
  // Liquid is the sound of its bubbles. Each one rings as a damped sine whose pitch rises a little as
  // it nears the surface (van den Doel, "Physically based models for liquid sounds", 2005): a bubble of
  // radius r metres sounds near 3 / r Hz and dies in a few cycles, the small ones fastest. `wrap` lets
  // late bubbles finish at the start of the buffer, so it loops without a seam.
  function bubbles(key, seconds, count, smallest, largest, wrap, seed, batch = count) {
    if (samples.has(key)) return samples.get(key);
    // Only the long, looping stream spans frames. Resume the same seeded
    // sequence, preserving every addition to the buffer in its original order.
    const pending = wrap && pendingPour;
    const rate = context.sampleRate,
      buffer = pending ? pending.buffer : context.createBuffer(1, Math.ceil(rate * seconds), rate),
      data = buffer.getChannelData(0);
    const first = pending ? pending.done : 0,
      end = Math.min(count, first + batch);
    let state = pending ? pending.state : seed;
    const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let b = first; b < end; b++) {
      const r = (smallest * (largest / smallest) ** (random() ** 1.7)) / 1000,
        pitch = 3 / r,
        damping = 0.13 / r + 0.0072 * r ** -1.5,
        rise = 0.1 * damping * (0.3 + 1.4 * random()),
        level = (r / (largest / 1000)) ** 1.15 * (0.3 + 0.7 * random()),
        start = Math.floor(random() * (wrap ? data.length : data.length * 0.3)),
        length = Math.ceil((7 / damping) * rate);
      // The pitch rises linearly. Rotate the phase and its step by fixed
      // increments, with the same decay and ten-sample attack as before.
      const step = (2 * Math.PI * pitch) / rate,
        shift = (step * rise) / rate,
        rs = Math.sin(shift),
        rc = Math.cos(shift),
        decay = Math.exp(-damping / rate);
      let at = start;
      let ds = Math.sin(step),
        dc = Math.cos(step),
        s = 0,
        c = 1,
        gain = level;
      for (let i = 0; i < length; i++) {
        if (at === data.length) {
          if (!wrap) break;
          at = 0;
        }
        const nextS = s * dc + c * ds,
          nextDs = ds * rc + dc * rs;
        c = c * dc - s * ds;
        s = nextS;
        dc = dc * rc - ds * rs;
        ds = nextDs;
        data[at++] += gain * s * Math.min(1, i / 10);
        gain *= decay;
      }
    }
    if (wrap && end < count) {
      pendingPour = { buffer, state, done: end };
      return;
    }
    if (wrap) pendingPour = null;
    let peak = 0;
    for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
    if (peak > 0) for (let i = 0; i < data.length; i++) data[i] *= 0.9 / peak;
    samples.set(key, buffer);
    return buffer;
  }

  // No voice or timer until contact. An early impact finishes any work
  // left by preparePour synchronously, including a cold start.
  const pourBuffer = (batch) => bubbles("pour", 1.37, 300, 0.42, 3.4, true, 0x51f15e, batch);
  const dripBuffer = (index) => bubbles("drip" + index, 0.16, 2 + index, 1.1, 2.9, false, 0x2f6e2b + index * 977);
  function preparePour() {
    if (context.state !== "running") return;
    if (!samples.has("pour")) pourBuffer(75);
    // The first bead often lands before the flow can make a continuous
    // sound. Prepare its samples without consuming the next variation.
    else if (!stream && !history.has("drip")) dripBuffer((variation + 1) % 3);
  }

  // Coffee landing on the desk: one looped voice whose level follows how much is falling, and which
  // ends by itself a moment after the last report.
  function pour(strength, pan) {
    const now = context.currentTime;
    if (!stream) {
      if (active.size >= 6) return;
      stream = voice(pourBuffer(), pan);
      const tone = context.createBiquadFilter();
      tone.type = "highpass";
      tone.frequency.value = 520;
      stream.source.connect(tone).connect(stream.gain);
      stream.nodes.push(tone);
      stream.source.loop = true;
      stream.gain.gain.value = 0.00001;
      stream.source.start(now, Math.random() * 1.3);
      const mine = stream;
      stream.source.addEventListener("ended", () => {
        if (stream === mine) stream = null;
      });
    }
    const { source, gain } = stream;
    // A thin stream is higher and lighter than a full one.
    source.playbackRate.setTargetAtTime(1.22 - 0.34 * strength, now, 0.06);
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(levels.pour.base + levels.pour.perForce * strength, now, 0.03);
    gain.gain.setTargetAtTime(0.00001, now + 0.11, 0.06);
    source.stop(now + 0.45);
  }

  function stopRubbing() {
    if (!friction) return;
    const { gain, source } = friction,
      now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0.00001, now, 0.012);
    source.stop(now + 0.065);
    friction = null;
  }

  function rub(kind, strength, pan) {
    const now = context.currentTime;
    if (!friction || friction.kind !== kind) {
      stopRubbing();
      if (active.size >= 6) return;
      friction = voice(noise(), pan);
      const filter = context.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = kind === "rail" ? 1.4 : 0.68;
      friction.source.connect(filter).connect(friction.gain);
      friction.nodes.push(filter);
      friction.kind = kind;
      friction.filter = filter;
      friction.source.loop = true;
      friction.gain.gain.value = 0.00001;
      friction.source.start(now);
    }
    const { source, gain, filter } = friction;
    filter.frequency.setTargetAtTime((kind === "rail" ? 730 : 400) + 950 * strength, now, 0.03);
    source.playbackRate.setTargetAtTime(0.78 + strength * 0.52, now, 0.025);
    gain.gain.cancelScheduledValues(now);
    const level = (0.018 + strength * 0.12) * (kind === "rail" ? levels.rail : 1);
    gain.gain.setTargetAtTime(level, now, 0.014);
    gain.gain.setTargetAtTime(0.00001, now + 0.043, 0.023);
    // Replacing a scheduled stop extends the same voice only while the hand moves.
    source.stop(now + 0.18);
  }

  function play(kind, strength = 0.5, position = 0, material = "soft") {
    if (kind === "rest") return stopRubbing();
    if (context.state !== "running" || !Number.isFinite(strength)) return;
    const now = context.currentTime,
      force = unit(strength);
    // One step for a run of arrow keys. Every step renews the pause, so a held
    // key cannot tick on a timer. A thumb already rubbing the rail stays quiet.
    const last = history.get(kind) ?? -Infinity;
    if (kind === "detent") {
      history.set(kind, now);
      if (now - last < 0.42 || friction?.kind === "rail") return;
    } else {
      const interval = kind === "rail" || kind === "drag" || kind === "pour" ? 0.024 : kind === "land" ? 0.11 : 0.045;
      if (now - last < interval) return;
      history.set(kind, now);
    }
    if (kind === "rail" || kind === "drag") {
      if (force > 0.012) rub(kind, force, position);
    } else if (kind === "pour") {
      if (force > 0.004) pour(force, position);
    } else if (kind === "drip") {
      // One drop: a bubble or two, never the same one twice running.
      if (active.size >= 6) return;
      variation = (variation + 1) % 3;
      const { source, gain } = voice(dripBuffer(variation), position);
      source.playbackRate.value = 0.86 + 0.34 * Math.random();
      gain.gain.value = levels.drip.base + levels.drip.perForce * force;
      source.connect(gain);
      source.start(now);
    } else if (kind === "throw") {
      stopRubbing();
      if (force < 0.14 || active.size >= 6) return;
      const { source, gain, nodes } = voice(noise(), position);
      const band = context.createBiquadFilter(),
        seconds = 0.09 + force * 0.13;
      nodes.push(band);
      band.type = "bandpass";
      band.Q.value = 0.85;
      band.frequency.setValueAtTime(520 + 730 * force, now);
      band.frequency.exponentialRampToValueAtTime(310, now + seconds);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.08 + 0.25 * force, now + 0.023);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
      source.connect(band).connect(gain);
      source.start(now);
      source.stop(now + seconds);
    } else {
      const key = kind === "land" ? (LAND_MATERIALS.has(material) ? material : "soft") : kind;
      if (!Object.hasOwn(materials, key) || active.size >= 6) return;
      const { source, gain } = voice(sample(key), position);
      variation = (variation + 1) % 3;
      source.playbackRate.value = [0.966, 1.016, 0.992][variation] * (kind === "detent" ? 1 + 0.21 * force : 1);
      const land = key === "ceramic" ? levels.landCeramic : levels.land;
      gain.gain.value = kind === "land" ? land.base + force * land.perForce : (levels[kind] ?? levels.latch);
      source.connect(gain);
      source.start(now);
    }
    counts[kind] = (counts[kind] || 0) + 1;
  }

  function quiet(options) {
    friction = null;
    stream = null;
    contacts.quiet(options);
    history.clear();
  }
  return {
    play,
    preparePour,
    quiet,
    get remainingFadeMs() {
      return contacts.remainingFadeMs;
    },
    evidence: () => ({ cues: { ...counts }, active: active.size }),
  };
}
