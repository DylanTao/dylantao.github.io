// Original house recordings. Audio stays on the site's existing dry bus.
export const COASTAL_LOOKS = Object.freeze(["realistic", "paint", "watercolour", "print", "toon"]);
const GRAPHITE = "all-the-windows-open";
const SILKSCREEN = "silkscreen";
// Three guitar attacks from the recording itself, in seconds. The whistle stays with the music.
const SILK_CUES = { select: [0.326, 0.47], arrival: [5.34, 0.8], threshold: [3.523, 0.6] };
export const isCoastalRecording = (look) => COASTAL_LOOKS.includes(look) || look === GRAPHITE || look === SILKSCREEN;
const themeFile = (look) => (look === GRAPHITE ? "../desk-records/all-the-windows-open.mp3" : `${look}.mp3`);
const MOTIFS = ["select", "arrival", "threshold"];
const DIRECTORY = new URL("../../audio/coastal-score/", import.meta.url);
const MANIFEST = "score.json";
const RESPONSES = "responses.mp3";
// Match the house pieces at the shared output while keeping each
// performance's rests and phrasing. Measurements are in docs/house/world-music.md.
export const COASTAL_THEME_LEVELS = Object.freeze({
  realistic: 0.38,
  paint: 0.41,
  watercolour: 0.46,
  print: 0.64,
  toon: 0.7,
  [GRAPHITE]: 0.38,
  [SILKSCREEN]: 0.22,
});
const MOTIF_LEVEL = 0.32;
const FILM_LEVEL = 0.62;
const FADE = 0.72;
const FADE_STEPS = 12;
const REPEAT_GAP = 95000;
const MOTIF_GAP = 850;
const MOTIF_EXPIRY = 650;

export function validateCoastalRecording(data) {
  if (data?.version !== 1) return null;
  for (const look of COASTAL_LOOKS) {
    const theme = data.themes?.[look];
    if (!theme?.title || !Number.isFinite(theme.seconds) || theme.seconds < 2 || theme.seconds > 180) return null;
    for (const motif of MOTIFS) {
      const range = data.cues?.[look]?.[motif];
      if (!Array.isArray(range) || range.length !== 2 || !range.every(Number.isFinite) || range[0] < 0 || range[1] <= 0 || range[1] > 3) return null;
    }
  }
  if (data.film) {
    if (!data.film.title || !data.film.cuts || typeof data.film.cuts !== "object") return null;
    for (const [shot, cut] of Object.entries(data.film.cuts)) {
      if (!/^[a-z][a-z0-9-]*$/.test(shot) || !Number.isFinite(cut?.seconds) || cut.seconds < 1 || cut.seconds > 80 || typeof cut.scored !== "boolean")
        return null;
    }
  }
  return data;
}

async function loadAsset(file, signal) {
  const response = await fetch(new URL(file, DIRECTORY), { signal });
  if (!response.ok) return null;
  return file === MANIFEST ? response.json() : response.arrayBuffer();
}

const isTheme = (file) => file !== MANIFEST && file !== RESPONSES;
const clamp = (n) => Math.max(0, Math.min(1, n));
// Interpolate squared weight so two established tracks keep a steady combined level.
const weight = (a, b, u) => Math.sqrt((1 - u) * a * a + u * b * b);

export function createCoastalMusic({ context, dry }, { load = loadAsset, now = () => performance.now(), repeatGap = REPEAT_GAP } = {}) {
  const cache = new Map();
  const downloads = new Map();
  const lastPlayed = new Map();
  const motifTotals = {};
  let selection = null;
  let film = null;
  let record = null;
  let cabinetBus = null;
  let playing = false;
  let current = null;
  let tail = null;
  let older = null;
  let motifVoice = null;
  let cueGeneration = 0;
  let filmGeneration = 0;
  let lastMotif = -Infinity;

  function getAsset(file) {
    if (cache.has(file)) {
      const item = cache.get(file);
      cache.delete(file);
      cache.set(file, item);
      return Promise.resolve(item);
    }
    if (downloads.has(file)) return downloads.get(file).promise;
    const aborter = new AbortController();
    const job = {
      aborter,
      promise: Promise.resolve()
        .then(() => load(file, aborter.signal))
        .then((data) => {
          if (!data || aborter.signal.aborted) return null;
          return file === MANIFEST ? validateCoastalRecording(data) : context.decodeAudioData(data);
        })
        .then((data) => {
          if (!data || aborter.signal.aborted) return null;
          cache.set(file, data);
          const fullThemes = [...cache.keys()].filter(isTheme);
          if (fullThemes.length > 2) cache.delete(fullThemes[0]);
          return data;
        })
        .catch(() => null)
        .finally(() => {
          if (downloads.get(file) === job) downloads.delete(file);
        }),
    };
    downloads.set(file, job);
    return job.promise;
  }

  function cancelDownloads(keep) {
    for (const [file, job] of downloads) {
      if (keep(file)) continue;
      downloads.delete(file);
      job.aborter.abort();
    }
  }

  function disconnect(voice) {
    voice.source.onended = null;
    voice.source.disconnect();
    voice.node.disconnect();
  }

  function kill(voice) {
    if (!voice) return;
    voice.node.gain.cancelScheduledValues(context.currentTime);
    voice.node.gain.setValueAtTime(0, context.currentTime);
    voice.source.stop();
    disconnect(voice);
  }

  function fade(voice, to, seconds) {
    const at = Math.max(context.currentTime, voice.start);
    const { from, level, start, end } = voice.envelope;
    // Web Audio joins the twelve equal-power points with straight lines. A pause
    // inside the first segment must start on that line to avoid a jump.
    const phase = end > start ? clamp((at - start) / (end - start)) * FADE_STEPS : FADE_STEPS;
    const index = Math.min(FADE_STEPS - 1, Math.floor(phase));
    const a = weight(from, level, index / FADE_STEPS);
    const prior = a + (weight(from, level, (index + 1) / FADE_STEPS) - a) * (phase - index);
    const gain = voice.node.gain;
    gain.cancelScheduledValues(at);
    gain.setValueAtTime(prior, at);
    for (let i = 1; i <= FADE_STEPS; i++) {
      const u = i / FADE_STEPS;
      gain.linearRampToValueAtTime(weight(prior, to, u), at + seconds * u);
    }
    voice.envelope = { from: prior, level: to, start: at, end: at + seconds };
  }

  function createVoice(buffer, offset, level, length = null, destination = dry, start = context.currentTime) {
    const source = context.createBufferSource();
    const node = context.createGain();
    source.buffer = buffer;
    node.gain.setValueAtTime(level, start);
    source.connect(node).connect(destination);
    if (length === null) source.start(start, offset);
    else source.start(start, offset, length);
    return { source, node, start, offset, envelope: { from: level, level, start, end: start } };
  }

  function release(previous, seconds) {
    fade(previous, 0, seconds);
    previous.source.onended = () => {
      if (tail === previous) tail = null;
      if (older === previous) older = null;
      disconnect(previous);
    };
    previous.source.stop(previous.envelope.end + 0.01);
  }

  function retire(seconds) {
    // Pause during a change of style releases both instruments from the levels
    // that are actually sounding. Never extend a release that's nearly over.
    const at = context.currentTime;
    if (tail && tail.envelope.end > at + seconds) release(tail, seconds);
    if (!current) return;
    if (current.start > at) {
      kill(current);
      current = null;
      return;
    }
    older = tail;
    tail = current;
    current = null;
    release(tail, seconds);
  }

  // A third selection needs a free slot. Give the oldest audible track up
  // to 18 ms to reach zero before the next one starts, on the same clock.
  function trackStart() {
    const at = context.currentTime;
    if (!older) return at;
    if (!older.envelope.from || older.envelope.end <= at) {
      kill(older);
      older = null;
      return at;
    }
    // An immediate film seek or style reversal can replace a silent voice.
    if (!tail?.envelope.from || tail.envelope.end <= at) {
      kill(tail);
      tail = older;
      older = null;
      return at;
    }
    if (older.envelope.end > at + 0.018) release(older, 0.018);
    return older.envelope.end;
  }

  function attempt() {
    const target = selection;
    if (
      film ||
      record ||
      !target ||
      !playing ||
      context.state !== "running" ||
      current?.session === target ||
      target.request ||
      target.ended ||
      target.failed
    )
      return;
    if (!target.explicit && !target.started && now() - (lastPlayed.get(target.look) ?? -Infinity) < repeatGap) {
      if (current) retire(FADE);
      return;
    }
    const token = {};
    target.request = token;
    getAsset(MANIFEST)
      .then((metadata) => (metadata && target.request === token && playing ? getAsset(themeFile(target.look)) : null))
      .then((buffer) => {
        if (target.request !== token || selection !== target) return;
        target.request = null;
        if (!playing || context.state !== "running") return;
        if (!buffer) {
          target.failed = true;
          if (current) retire(FADE);
          return;
        }
        if (target.offset >= buffer.duration - 0.04) {
          target.ended = true;
          return;
        }
        if (current) retire(FADE);
        const voice = createVoice(buffer, target.offset, 0, null, dry, trackStart());
        voice.session = target;
        current = voice;
        fade(voice, COASTAL_THEME_LEVELS[target.look], FADE);
        if (!target.started) lastPlayed.set(target.look, now());
        target.started = true;
        voice.source.onended = () => {
          if (current === voice) {
            target.ended = true;
            current = null;
          }
          disconnect(voice);
        };
      });
  }

  function quietReplies() {
    cueGeneration++;
    const voice = motifVoice;
    motifVoice = null;
    if (!voice) return;
    if (context.state !== "running") return kill(voice);
    // Silkscreen can be partway through an attack. Fade from the current level.
    const at = context.currentTime;
    const gain = voice.node.gain;
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(at);
    else {
      const level = gain.value;
      gain.cancelScheduledValues(at);
      gain.setValueAtTime(level, at);
    }
    gain.linearRampToValueAtTime(0, at + 0.018);
    voice.source.stop(at + 0.02);
  }

  function pause({ hard = false, keepFile = null } = {}) {
    playing = false;
    film = null;
    record = null;
    filmGeneration++;
    if (selection) selection.request = null;
    cancelDownloads((file) => !hard && (!isTheme(file) || file === keepFile));
    if (current?.session === selection) selection.offset = current.offset + Math.max(0, context.currentTime - current.start);
    if (hard || context.state !== "running") {
      kill(older);
      kill(tail);
      kill(current);
      older = tail = current = null;
      cueGeneration++;
      kill(motifVoice);
      motifVoice = null;
    } else {
      retire(0.23);
      quietReplies();
    }
  }

  // An interruption can outlast decoding. Re-enter only an unheard take when
  // the device resumes. The cached recording starts at the live clock below.
  const canResume = (take) => take.interrupted && context.state === "running";

  function playFilm(readClock, seek = false) {
    const frame = readClock();
    if (!frame?.playing || !frame.shot) return pause();
    const sameShot = film?.shot === frame.shot && !seek;
    if (sameShot && !canResume(film)) return;
    // The room theme retains its own offset. The film always takes its offset
    // from the admitted shot, including when sound was first enabled mid-cut.
    const file = "film/" + frame.shot + ".mp3";
    if (!sameShot) pause({ keepFile: file });
    const take = { shot: frame.shot };
    film = take;
    playing = true;
    getAsset(MANIFEST).then(async (index) => {
      const cut = index?.film?.cuts?.[take.shot];
      if (film !== take || !cut) return;
      const ready = cut.scored && getAsset(file);
      // One cut ahead keeps the next downbeat intact over the network. Use the
      // compiled itinerary, since the film can omit a blocked camera position.
      if (index.film.cuts[frame.nextShot]?.scored) getAsset("film/" + frame.nextShot + ".mp3");
      if (!ready) return;
      const buffer = await ready;
      if (film !== take || !buffer) return;
      if (context.state !== "running") {
        take.interrupted = true;
        return;
      }
      const live = readClock();
      if (!live?.playing || live.shot !== take.shot || !Number.isFinite(live.shotSeconds)) return;
      const start = trackStart();
      const offset = Math.max(0, live.shotSeconds) + Math.max(0, start - context.currentTime);
      const remaining = Math.min(buffer.duration, cut.seconds) - offset;
      if (remaining < 0.04) return;
      const voice = createVoice(buffer, offset, 0, remaining, dry, start);
      voice.film = take;
      current = voice;
      fade(voice, FILM_LEVEL, Math.min(0.09, remaining));
      voice.source.onended = () => {
        if (current === voice) current = null;
        disconnect(voice);
      };
    });
  }

  function placeCabinet(pose) {
    if (!cabinetBus) {
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.Q.value = 0.55;
      const pan = context.createStereoPanner?.();
      const level = context.createGain();
      if (pan) filter.connect(pan).connect(level);
      else filter.connect(level);
      level.connect(dry);
      cabinetBus = { filter, pan, level };
    }
    const at = context.currentTime;
    cabinetBus.filter.frequency.setTargetAtTime(pose.cutoff, at, 0.065);
    cabinetBus.pan?.pan.setTargetAtTime(pose.pan, at, 0.065);
    cabinetBus.level.gain.setTargetAtTime(pose.gain, at, 0.065);
  }

  function playRecord(readClock, liftNeedle) {
    const pose = readClock();
    if (!pose) return;
    placeCabinet(pose);
    if (record && !canResume(record)) return;
    const file = "watercolour.mp3";
    if (!record) pause({ keepFile: file });
    const take = {};
    record = take;
    playing = true;
    getAsset(file).then((buffer) => {
      if (record !== take || !buffer) return;
      if (context.state !== "running") {
        take.interrupted = true;
        return;
      }
      const live = readClock();
      if (!live) return;
      const start = trackStart();
      const offset = live.seconds + Math.max(0, start - context.currentTime);
      const remaining = buffer.duration - offset;
      if (remaining < 0.04) return liftNeedle();
      placeCabinet(live);
      const voice = createVoice(buffer, offset, 0, remaining, cabinetBus.filter, start);
      voice.record = true;
      current = voice;
      fade(voice, 1, 0.15);
      voice.source.onended = () => {
        if (current === voice) {
          current = null;
          liftNeedle();
        }
        disconnect(voice);
      };
    });
  }

  return {
    select(look, { explicit = false } = {}) {
      if (!isCoastalRecording(look)) return;
      if (film || record) pause();
      if (selection?.look !== look) {
        if (selection) selection.request = null;
        selection = { look, offset: 0, request: null, started: false, ended: false, failed: false };
        cancelDownloads((file) => !isTheme(file) || file === themeFile(look));
      }
      if (explicit) {
        if (selection.ended || selection.failed) Object.assign(selection, { offset: 0, ended: false, failed: false });
        selection.explicit = true;
      }
      playing = true;
      attempt();
    },
    playFilm,
    playRecord,
    pause,
    get remainingFadeMs() {
      // Read the audio clock. A busy frame can outlast a wall-clock timer.
      const end = Math.max(tail?.envelope.end ?? 0, older?.envelope.end ?? 0);
      return context.state === "running" ? Math.max(0, end - context.currentTime) * 1000 : 0;
    },
    quietReplies,
    clear(options) {
      pause(options);
      selection = null;
    },
    prepareMotifs() {
      if (selection?.look === SILKSCREEN) return Promise.resolve();
      const ticket = cueGeneration;
      return getAsset(MANIFEST).then((metadata) => (metadata && ticket === cueGeneration ? getAsset(RESPONSES) : null));
    },
    async prepareFilmOpening() {
      const ticket = filmGeneration;
      const index = await getAsset(MANIFEST);
      if (!index?.film || ticket !== filmGeneration || context.state !== "running") return;
      const [opening] = Object.keys(index.film.cuts);
      if (index.film.cuts[opening]?.scored) await getAsset("film/" + opening + ".mp3");
    },
    motif(look, action, allowed = () => true) {
      if (film || record || !playing || !isCoastalRecording(look) || !MOTIFS.includes(action) || now() - lastMotif < MOTIF_GAP) return;
      const age = now(),
        ticket = ++cueGeneration;
      // Never download a full piece for a gesture. A late reply would sound disconnected.
      const silk = look === SILKSCREEN;
      const recording = silk ? cache.get(themeFile(look)) : getAsset(RESPONSES);
      return Promise.all([getAsset(MANIFEST), recording]).then(([metadata, buffer]) => {
        if (!playing || ticket !== cueGeneration || now() - age > MOTIF_EXPIRY || context.state !== "running" || now() - lastMotif < MOTIF_GAP)
          return;
        // The listener can mute just the replies while a sample is decoding.
        if (!allowed()) return;
        const range = silk ? SILK_CUES[action] : metadata?.cues[look === GRAPHITE ? "realistic" : look][action];
        if (!range || !buffer || range[0] + range[1] > buffer.duration + 0.001) return;
        kill(motifVoice);
        const voice = createVoice(buffer, range[0], silk ? 0 : MOTIF_LEVEL, range[1]);
        if (silk) {
          // Unlike the premixed responses, these notes start and end inside a phrase.
          const gain = voice.node.gain;
          gain.linearRampToValueAtTime(0.12, voice.start + 0.014);
          gain.linearRampToValueAtTime(0.08, voice.start + range[1] * 0.45);
          gain.linearRampToValueAtTime(0, voice.start + range[1] - 0.01);
        }
        motifVoice = voice;
        lastMotif = now();
        motifTotals[action] = (motifTotals[action] || 0) + 1;
        voice.source.onended = () => {
          if (motifVoice === voice) motifVoice = null;
          disconnect(voice);
        };
      });
    },
    evidence() {
      return {
        selected: selection?.look ?? null,
        theme: current?.session?.look ?? null,
        fading: tail?.session?.look ?? null,
        filmShot: film?.shot ?? null,
        filmVoice: current?.film?.shot ?? null,
        record: current?.record ? "A Pocketful of Sky" : null,
        cues: { ...motifTotals },
        pending: [...downloads.keys()],
        cached: [...cache.keys()],
      };
    },
  };
}
