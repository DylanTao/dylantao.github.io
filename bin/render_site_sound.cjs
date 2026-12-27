#!/usr/bin/env node
// Renders the site's sound without a speaker: each interface event in each hour's key, and a stretch
// of each hour's bed, to a WAV file, a spectrogram and a row of measurements.
//
//   node bin/render_site_sound.cjs [outDir] [--bed=90] [--only=open,switch-on] [--modes=noon,evening,day]
//   node bin/render_site_sound.cjs [outDir] --interface [--tuning=before] [--only=latch]   (see "--interface" below)
//   node bin/render_site_sound.cjs [outDir] --sheets=<beforeDir>,<afterDir>
//
// Besides each sound it writes "day": the four hours in turn, about 22 seconds each, each hour's bed with
// a visitor's gestures over it (the key announced, a row of links pointed at, a card opened, a switch,
// two sections arriving, the card closed, a thrown row landing).
//
// The engine (assets/js/sound/engine.mjs) runs in a headless browser's OfflineAudioContext, served
// from the working tree, so no preview is needed. Whoever cannot listen can still look: a spectrogram
// shows pitch, overtones, attack, tail and the room; report.json gives the peak and RMS level, the
// strongest pitch against the note the score asked for, and how long the sound takes to die away.
// The WAV files are for ears.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { PNG } = require("pngjs");

const root = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const outDir = path.resolve(args.find((a) => !a.startsWith("--")) || path.join(root, ".jekyll-cache/sound"));
const option = Object.fromEntries(
  args
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const [key, value = "1"] = a.slice(2).split("=");
      return [key, value];
    })
);
const bedSeconds = Number(option.bed ?? 90);
const types = {
  ".mp3": "audio/mpeg",
  ".mjs": "text/javascript; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".html": "text/html; charset=utf-8",
};

function wav(channels, sampleRate) {
  const frames = channels[0].length,
    data = Buffer.alloc(44 + frames * channels.length * 2);
  data.write("RIFF", 0);
  data.writeUInt32LE(36 + frames * channels.length * 2, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(channels.length, 22);
  data.writeUInt32LE(sampleRate, 24);
  data.writeUInt32LE(sampleRate * channels.length * 2, 28);
  data.writeUInt16LE(channels.length * 2, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(frames * channels.length * 2, 40);
  for (let i = 0; i < frames; i++)
    for (let c = 0; c < channels.length; c++)
      data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, channels[c][i])) * 32767), 44 + (i * channels.length + c) * 2);
  return data;
}

// In-place radix-2 FFT of a real frame; returns magnitudes of the lower half.
function magnitudes(frame) {
  const n = frame.length,
    re = Float64Array.from(frame),
    im = new Float64Array(n);
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j]] = [re[j], re[i]];
  }
  for (let size = 2; size <= n; size <<= 1) {
    const angle = (-2 * Math.PI) / size;
    for (let start = 0; start < n; start += size)
      for (let k = 0; k < size / 2; k++) {
        const c = Math.cos(angle * k),
          s = Math.sin(angle * k),
          a = start + k,
          b = a + size / 2,
          tr = re[b] * c - im[b] * s,
          ti = re[b] * s + im[b] * c;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
  }
  const out = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) out[i] = Math.hypot(re[i], im[i]) / (n / 4);
  return out;
}

// A spectrogram on a logarithmic pitch axis from 55 Hz to 7 kHz: one octave is the same height
// everywhere, so a note and its overtones read as they would on a stave. Brightness is level over
// 72 dB; faint grid lines mark the octaves of A.
function spectrogram(samples, sampleRate, { width = 900, height = 360, size = 4096, minHop = 64 } = {}) {
  const hop = Math.max(minHop, Math.floor((samples.length - size) / width)),
    window = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1))),
    low = 55,
    high = 7040,
    png = new PNG({ width, height });
  const frame = new Float64Array(size);
  for (let x = 0; x < width; x++) {
    const start = x * hop;
    for (let i = 0; i < size; i++) frame[i] = (samples[start + i] || 0) * window[i];
    const bins = magnitudes(frame);
    for (let y = 0; y < height; y++) {
      const hz = low * (high / low) ** (1 - y / (height - 1)),
        bin = (hz * size) / sampleRate,
        i = Math.min(bins.length - 2, Math.floor(bin)),
        value = bins[i] + (bins[i + 1] - bins[i]) * (bin - i),
        level = Math.max(0, Math.min(1, (20 * Math.log10(value + 1e-9) + 78) / 72)),
        o = (y * width + x) * 4;
      // Black through deep blue and orange to pale yellow.
      png.data[o] = Math.round(255 * Math.min(1, level * 1.6));
      png.data[o + 1] = Math.round(255 * Math.max(0, level * 1.5 - 0.45));
      png.data[o + 2] = Math.round(255 * (level < 0.4 ? level * 1.4 : Math.max(0, 0.56 - (level - 0.4)) + Math.max(0, level - 0.8) * 3));
      png.data[o + 3] = 255;
    }
  }
  for (let hz = 110; hz < high; hz *= 2) {
    const y = Math.round((1 - Math.log(hz / low) / Math.log(high / low)) * (height - 1));
    for (let x = 0; x < width; x += 3) {
      const o = (y * width + x) * 4;
      png.data[o] = png.data[o + 1] = png.data[o + 2] = Math.max(png.data[o], 70);
    }
  }
  return PNG.sync.write(png);
}

function measure(channels, sampleRate, expectedHz) {
  const mono = Float32Array.from(channels[0], (v, i) => (v + channels[1][i]) / 2);
  let peak = 0,
    square = 0,
    sum = 0;
  for (const channel of channels)
    for (const v of channel) {
      peak = Math.max(peak, Math.abs(v));
      square += v * v;
      sum += v;
    }
  const count = channels.length * mono.length,
    db = (value) => +(20 * Math.log10(Math.max(value, 1e-9))).toFixed(1);
  // The loudest tenth of a second, and when the sound last exceeds a thousandth of its peak.
  const block = Math.floor(sampleRate / 10);
  let loudest = 0,
    lastAudible = 0;
  for (let start = 0; start + block <= mono.length; start += block) {
    let s = 0;
    for (let i = start; i < start + block; i++) s += mono[i] * mono[i];
    loudest = Math.max(loudest, Math.sqrt(s / block));
  }
  for (let i = mono.length - 1; i >= 0; i--)
    if (Math.abs(mono[i]) > peak * 0.001) {
      lastAudible = i / sampleRate;
      break;
    }
  // The strongest pitch in the first 0.4 s after the loudest block, from a long transform.
  const size = 16384,
    frame = new Float64Array(size);
  for (let i = 0; i < size; i++) frame[i] = (mono[i] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1)));
  const bins = magnitudes(frame);
  let best = 1;
  for (let i = Math.ceil((60 * size) / sampleRate); i < bins.length; i++) if (bins[i] > bins[best]) best = i;
  // Parabolic refinement of the peak bin.
  const [a, b, c] = [bins[best - 1] || 0, bins[best], bins[best + 1] || 0],
    shift = a - 2 * b + c ? (0.5 * (a - c)) / (a - 2 * b + c) : 0,
    strongestHz = ((best + shift) * sampleRate) / size;
  return {
    peakDb: db(peak),
    rmsDb: db(Math.sqrt(square / count)),
    loudestTenthDb: db(loudest),
    dc: +(sum / count).toFixed(6),
    seconds: +(mono.length / sampleRate).toFixed(2),
    audibleFor: +lastAudible.toFixed(2),
    strongestHz: +strongestHz.toFixed(1),
    expectedHz: expectedHz ? +expectedHz.toFixed(1) : null,
    cents: expectedHz ? Math.round(1200 * Math.log2(strongestHz / expectedHz)) : null,
  };
}

// ---------------------------------------------------------------------------------------------------
// --interface: the listening archive (the retired press and current object foley in
// gesture-foley.mjs), the instrument lab's interface events, and a homepage recording for reference.
//
//   node bin/render_site_sound.cjs <outDir> --interface [--tuning=before] [--only=latch,land-ceramic]
//
// Every sound goes through the same graph (engine.mjs buildGraph: dry -> limiter -> master) at the
// default volume (1, so the master gain is MASTER.gain), and is measured at its output. Six numbers:
//   peak     dBFS, the largest sample of either channel;
//   rms      dBFS, over the sound's active span (from when its 5 ms envelope first comes within 40 dB of
//            its loudest to when it last does), so a short knock and a long pour compare fairly;
//   centroid Hz, the power-weighted mean frequency over the active span (Welch, 2048-point frames);
//   above2k  percent of the span's power above 2 kHz (and under1k, percent below 1 kHz);
//   fall40   ms from the loudest 5 ms to when that envelope falls 40 dB below it for good;
//   attack   ms for the analytic (Hilbert) envelope to rise from 10 percent of its loudest to 90 percent
//            of the first onset's crest (the highest point within 60 ms), so a figure reports its first note.
// --tuning=before renders the same calls with the parameters kept in assets/js/sound/sound-lab.mjs, so the
// pass can be compared with what shipped before it.

// The visitor's calls, as gesture-foley play() arguments at times in seconds.
function interfacePlan() {
  const once = (args) => [{ at: 0.02, args }];
  const held = (strength, seconds, kind = "pour") => {
    const calls = [];
    for (let t = 0.02; t < 0.02 + seconds; t += 1 / 60) calls.push({ at: +t.toFixed(4), args: [kind, strength, 0] });
    return calls;
  };
  const items = [
    { name: "latch", note: "retired button press (sound lab only)", calls: once(["latch"]), seconds: 0.6 },
    { name: "detent", note: "art-style slider step (strength 0.5)", calls: once(["detent", 0.5]), seconds: 0.6 },
    { name: "pet", note: "touching the companion", calls: once(["pet", 0.5]), seconds: 0.6 },
  ];
  for (const material of ["soft", "hard", "ceramic"])
    for (const strength of [0.08, 0.3, 0.6])
      items.push({
        name: `land-${material}-${strength}`,
        note: `land on ${material} at ${strength}`,
        calls: once(["land", strength, 0, material]),
        seconds: 0.6,
      });
  items.push({ name: "pour-0.2", note: "a thin pour held 2 s (fall: after the last call)", calls: held(0.2, 2), seconds: 2.6, releaseFrom: 2.02 });
  items.push({ name: "pour-0.8", note: "a full pour held 2 s (fall: after the last call)", calls: held(0.8, 2), seconds: 2.6, releaseFrom: 2.02 });
  items.push({
    name: "rail",
    note: "dragging a panel slider for 0.6 s (fall: after the last call)",
    calls: held(0.5, 0.6, "rail"),
    seconds: 1,
    releaseFrom: 0.62,
  });
  items.push({
    name: "drag",
    note: "dragging the companion for 0.6 s (fall: after the last call)",
    calls: held(0.5, 0.6, "drag"),
    seconds: 1,
    releaseFrom: 0.62,
  });
  items.push({ name: "throw", note: "throwing the companion (strength 0.6)", calls: once(["throw", 0.6, 0]), seconds: 0.6 });
  items.push({ name: "ice", note: "Duh nudging one wet cube", calls: once(["ice", 0.2, 0.4]), seconds: 0.6 });
  items.push({ name: "drip", note: "one drip (strength 0.6)", calls: once(["drip", 0.6, 0]), seconds: 0.6 });
  for (const [event, detail, name] of [
    ["tap", {}, "tap"],
    ["open", {}, "open"],
    ["close", {}, "close"],
    ["switch", { on: true }, "switch-on"],
    ["point", { index: 2 }, "point-2"],
  ])
    items.push({ name: `engine-${name}`, note: `instrument lab ${event} (noon)`, event, detail, seconds: 3 });
  return items;
}

// In-place complex radix-2 FFT (inverse when `inverse`), for the analytic envelope below.
function fftInPlace(re, im, inverse = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const angle = ((inverse ? 2 : -2) * Math.PI) / size;
    for (let start = 0; start < n; start += size)
      for (let k = 0; k < size / 2; k++) {
        const c = Math.cos(angle * k),
          s = Math.sin(angle * k),
          a = start + k,
          b = a + size / 2,
          tr = re[b] * c - im[b] * s,
          ti = re[b] * s + im[b] * c;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
  }
  if (inverse) for (let i = 0; i < n; i++) ((re[i] /= n), (im[i] /= n));
}

// The magnitude of the analytic signal (Hilbert transform): a true amplitude envelope, even for a
// 170 Hz body whose short-window RMS would ripple with each cycle.
function analyticEnvelope(mono) {
  let n = 1;
  while (n < mono.length) n <<= 1;
  const re = new Float64Array(n),
    im = new Float64Array(n);
  re.set(mono);
  fftInPlace(re, im);
  for (let k = 1; k < n / 2; k++) ((re[k] *= 2), (im[k] *= 2));
  for (let k = n / 2 + 1; k < n; k++) re[k] = im[k] = 0;
  fftInPlace(re, im, true);
  return Float64Array.from({ length: mono.length }, (_, i) => Math.hypot(re[i], im[i]));
}

function measureEffect(channels, sampleRate, releaseFrom = 0) {
  const n = channels[0].length,
    mono = Float32Array.from(channels[0], (v, i) => (v + channels[1][i]) / 2),
    db = (value) => +(20 * Math.log10(Math.max(value, 1e-9))).toFixed(1);
  let peak = 0;
  for (const channel of channels) for (const v of channel) peak = Math.max(peak, Math.abs(v));
  const squares = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) squares[i + 1] = squares[i] + mono[i] * mono[i];
  const hop = Math.round(sampleRate * 0.0005);
  const envelope = (seconds) => {
    const width = Math.round(sampleRate * seconds),
      values = [];
    for (let start = 0; start + width <= n; start += hop) values.push(Math.sqrt((squares[start + width] - squares[start]) / width));
    let top = 0;
    for (let i = 1; i < values.length; i++) if (values[i] > values[top]) top = i;
    return { width, values, top, max: values[top] || 0 };
  };
  // The first onset's own rise on the analytic envelope (1 ms smoothing): from 10 percent of the
  // loudest to 90 percent of the highest point in the next 60 ms, so a three-note figure reports its
  // first note and not its last.
  const analytic = analyticEnvelope(mono),
    smooth = Math.round(sampleRate * 0.001),
    quick = [];
  let running = 0;
  for (let i = 0; i < n; i++) {
    running += analytic[i] - (i >= smooth ? analytic[i - smooth] : 0);
    quick.push(running / smooth);
  }
  const loudest = quick.reduce((a, b) => Math.max(a, b), 0),
    rise = quick.findIndex((v) => v >= loudest * 0.1),
    reach = Math.min(n, rise + Math.round(0.06 * sampleRate));
  let crest = rise;
  for (let i = rise; i < reach; i++) if (quick[i] > quick[crest]) crest = i;
  let ninety = rise;
  while (ninety < crest && quick[ninety] < quick[crest] * 0.9) ninety++;
  const attack = (ninety - rise) / sampleRate;
  const slow = envelope(0.005);
  // A held sound (the pour) falls from when the hand stops, not from its loudest moment.
  if (releaseFrom) {
    const from = Math.floor((releaseFrom * sampleRate) / hop);
    slow.top = Math.max(slow.top, Math.min(slow.values.length - 1, from));
  }
  let last = slow.top;
  for (let i = slow.values.length - 1; i >= slow.top; i--)
    if (slow.values[i] >= slow.max * 0.01) {
      last = i;
      break;
    }
  const onset = slow.values.findIndex((v) => v >= slow.max * 0.01),
    start = onset * hop,
    end = Math.min(n, last * hop + slow.width);
  let square = 0;
  for (const channel of channels) for (let i = start; i < end; i++) square += channel[i] * channel[i];
  const size = 2048,
    window = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1))),
    power = new Float64Array(size / 2),
    frame = new Float64Array(size);
  for (let from = start - size / 2; from < end; from += size / 4) {
    for (let i = 0; i < size; i++) {
      const at = from + i;
      frame[i] = at >= start && at < end ? mono[at] * window[i] : 0;
    }
    const bins = magnitudes(frame);
    for (let k = 0; k < bins.length; k++) power[k] += bins[k] * bins[k];
  }
  let total = 0,
    weighted = 0,
    high = 0,
    low = 0;
  for (let k = 1; k < power.length; k++) {
    const hz = (k * sampleRate) / size;
    if (hz < 20) continue;
    total += power[k];
    weighted += hz * power[k];
    if (hz > 2000) high += power[k];
    if (hz < 1000) low += power[k];
  }
  return {
    peakDb: db(peak),
    rmsDb: db(Math.sqrt(square / Math.max(1, channels.length * (end - start)))),
    centroidHz: Math.round(weighted / Math.max(total, 1e-30)),
    above2kPct: +((100 * high) / Math.max(total, 1e-30)).toFixed(1),
    under1kPct: +((100 * low) / Math.max(total, 1e-30)).toFixed(1),
    fall40Ms: Math.round(((last - slow.top) * hop * 1000) / sampleRate),
    attackMs: +(attack * 1000).toFixed(1),
  };
}

// A dB envelope strip (0 to -60 dB, lines at -20 and -40) on the spectrogram's time axis.
function envelopeStrip(samples, sampleRate, { width, height = 110, size }) {
  const hop = Math.max(8, Math.floor((samples.length - size) / width)),
    png = new PNG({ width, height }),
    half = Math.round(sampleRate * 0.0025);
  let peak = 1e-9;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  png.data.fill(18);
  for (let i = 3; i < png.data.length; i += 4) png.data[i] = 255;
  const paint = (x, y, [r, g, b]) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const o = (y * width + x) * 4;
    png.data[o] = r;
    png.data[o + 1] = g;
    png.data[o + 2] = b;
  };
  for (const level of [-20, -40]) for (let x = 0; x < width; x += 3) paint(x, Math.round((-level / 60) * (height - 1)), [80, 80, 80]);
  // A tick every 50 ms.
  for (let ms = 0; ; ms += 50) {
    const x = Math.round(((ms / 1000) * sampleRate - size / 2) / hop);
    if (x >= width) break;
    for (let y = 0; y < (ms % 250 ? 6 : 14); y++) paint(x, height - 1 - y, [120, 120, 120]);
  }
  for (let x = 0; x < width; x++) {
    const centre = x * hop + size / 2;
    let square = 0,
      count = 0;
    for (let i = Math.max(0, centre - half); i < Math.min(samples.length, centre + half); i++, count++) square += samples[i] * samples[i];
    const level = 20 * Math.log10(Math.sqrt(square / Math.max(1, count)) / peak + 1e-9),
      y = Math.round((Math.min(60, -level) / 60) * (height - 1));
    for (let yy = y; yy < height; yy++) paint(x, yy, yy === y ? [255, 214, 120] : [70, 52, 30]);
  }
  return png;
}

// One sound's picture: spectrogram (55 Hz to 7 kHz, log; dotted lines at 1 and 2 kHz) over its envelope.
function soundPanel(samples, sampleRate, { width = 640, size = 1024 } = {}) {
  const spectrum = PNG.sync.read(spectrogram(samples, sampleRate, { width, height: 300, size, minHop: 8 })),
    strip = envelopeStrip(samples, sampleRate, { width, size }),
    png = new PNG({ width, height: spectrum.height + strip.height + 4 });
  png.data.fill(0);
  PNG.bitblt(spectrum, png, 0, 0, width, spectrum.height, 0, 0);
  PNG.bitblt(strip, png, 0, 0, width, strip.height, 0, spectrum.height + 4);
  for (const hz of [1000, 2000]) {
    const y = Math.round((1 - Math.log(hz / 55) / Math.log(7040 / 55)) * (spectrum.height - 1));
    for (let x = 0; x < width; x += 6) {
      const o = (y * width + x) * 4;
      png.data[o] = 90;
      png.data[o + 1] = 200;
      png.data[o + 2] = 255;
    }
  }
  return png;
}

// Before on the left (grey bar), after on the right (orange bar), on the same time and pitch axes.
function beforeAfterSheet(before, after, sampleRate, options) {
  const left = soundPanel(before, sampleRate, options),
    right = soundPanel(after, sampleRate, options),
    gap = 20,
    bar = 8,
    png = new PNG({ width: left.width * 2 + gap, height: left.height + bar + 4 });
  png.data.fill(255);
  for (let x = 0; x < png.width; x++)
    for (let y = 0; y < bar; y++) {
      const o = (y * png.width + x) * 4,
        colour = x < left.width ? [150, 150, 150] : x >= left.width + gap ? [235, 120, 40] : [255, 255, 255];
      [png.data[o], png.data[o + 1], png.data[o + 2]] = colour;
    }
  PNG.bitblt(left, png, 0, 0, left.width, left.height, 0, bar + 4);
  PNG.bitblt(right, png, 0, 0, right.width, right.height, left.width + gap, bar + 4);
  return PNG.sync.write(png);
}

const unpack = (rendered) =>
  rendered.channels.map((text) => {
    const bytes = Buffer.from(text, "base64");
    return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
  });

async function renderInterfaceItem(page, item, tuning) {
  return unpack(
    await page.evaluate(
      async ({ item, tuning }) => {
        const pack = (data) => {
          const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
          let text = "";
          for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
          return btoa(text);
        };
        // The same pseudo-random drip pitches and pour offsets on every render.
        let seed = 0x2468ace;
        Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
        const lab = tuning ? await import("/assets/js/sound/sound-lab.mjs") : null;
        if (item.event) {
          const [{ render }, score] = await Promise.all([import("/assets/js/sound/engine.mjs"), import("/assets/js/sound/score.mjs")]);
          let notes = score.play(item.event, "noon", item.detail);
          if (lab?.engineNotes) notes = lab.engineNotes(item.event, notes, tuning);
          const { sampleRate, channels } = await render(notes, { seconds: item.seconds });
          return { sampleRate, channels: channels.map(pack) };
        }
        const [{ buildGraph }, { createGestureFoley }] = await Promise.all([
          import("/assets/js/sound/engine.mjs"),
          import("/assets/js/sound/gesture-foley.mjs"),
        ]);
        const sampleRate = 44100,
          context = new OfflineAudioContext(2, Math.ceil(item.seconds * sampleRate), sampleRate),
          graph = buildGraph(context);
        // gesture-foley only speaks on a running context; between suspensions an offline one says
        // "suspended", so it is shown a view that says "running".
        const running = new Proxy(context, {
          get(target, key) {
            if (key === "state") return "running";
            const value = target[key];
            return typeof value === "function" ? value.bind(target) : value;
          },
        });
        const foley = createGestureFoley({ context: running, dry: graph.dry }, lab ? { tuning: lab.TUNINGS[tuning] } : {});
        for (const { at, args } of item.calls)
          context.suspend(at).then(() => {
            try {
              foley.play(...args);
            } catch (error) {
              console.error(`${item.name}: ${error.message}`);
            } finally {
              context.resume();
            }
          });
        const buffer = await context.startRendering();
        return { sampleRate, channels: [buffer.getChannelData(0), buffer.getChannelData(1)].map(pack) };
      },
      { item, tuning }
    )
  );
}

// A homepage recording's loudest ten seconds through the same dry bus at the default volume.
async function renderMusicReference(page, file) {
  const result = await page.evaluate(async (file) => {
    const { buildGraph } = await import("/assets/js/sound/engine.mjs");
    const bytes = await (await fetch(file)).arrayBuffer();
    const decoded = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(bytes);
    const rate = decoded.sampleRate,
      data = [...Array(decoded.numberOfChannels).keys()].map((c) => decoded.getChannelData(c));
    const perSecond = [];
    for (let s = 0; (s + 1) * rate <= decoded.length; s++) {
      let square = 0;
      for (const channel of data) for (let i = s * rate; i < (s + 1) * rate; i++) square += channel[i] * channel[i];
      perSecond.push(square);
    }
    let best = 0,
      bestSum = -1;
    for (let s = 0; s + 10 <= perSecond.length; s++) {
      const sum = perSecond.slice(s, s + 10).reduce((a, b) => a + b, 0);
      if (sum > bestSum) [best, bestSum] = [s, sum];
    }
    const context = new OfflineAudioContext(2, 10 * 44100, 44100),
      graph = buildGraph(context),
      source = context.createBufferSource();
    source.buffer = decoded;
    source.connect(graph.dry);
    source.start(0, best, 10);
    const buffer = await context.startRendering();
    const pack = (d) => {
      const b = new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
      let text = "";
      for (let i = 0; i < b.length; i += 0x8000) text += String.fromCharCode(...b.subarray(i, i + 0x8000));
      return btoa(text);
    };
    return {
      from: best,
      seconds: +(decoded.length / rate).toFixed(1),
      sampleRate: 44100,
      channels: [buffer.getChannelData(0), buffer.getChannelData(1)].map(pack),
    };
  }, file);
  const channels = unpack(result);
  let peak = 0,
    square = 0;
  for (const channel of channels)
    for (const v of channel) {
      peak = Math.max(peak, Math.abs(v));
      square += v * v;
    }
  const spectrum = measureEffect(channels, result.sampleRate);
  return {
    file,
    from: result.from,
    length: result.seconds,
    peakDb: +(20 * Math.log10(peak)).toFixed(1),
    rmsDb: +(10 * Math.log10(square / (channels.length * channels[0].length))).toFixed(1),
    centroidHz: spectrum.centroidHz,
    above2kPct: spectrum.above2kPct,
    under1kPct: spectrum.under1kPct,
  };
}

const MUSIC_FILES = [
  "/assets/audio/desk-records/a-tugboat-for-two.mp3",
  "/assets/audio/desk-records/all-the-windows-open.mp3",
  "/assets/audio/coastal-score/watercolour.mp3",
  "/assets/audio/coastal-score/print.mp3",
];

async function renderInterface(page, errors) {
  const tuning = option.tuning || null,
    only = option.only ? String(option.only).split(",") : null,
    rows = [];
  for (const item of interfacePlan()) {
    if (only && !only.some((name) => item.name.includes(name))) continue;
    const channels = await renderInterfaceItem(page, item, tuning);
    fs.writeFileSync(path.join(outDir, `${item.name}.wav`), wav(channels, 44100));
    const mono = Float32Array.from(channels[0], (v, i) => (v + channels[1][i]) / 2);
    fs.writeFileSync(path.join(outDir, `${item.name}.png`), PNG.sync.write(soundPanel(mono, 44100, { size: item.seconds > 1 ? 2048 : 1024 })));
    fs.writeFileSync(path.join(outDir, `${item.name}.f32`), Buffer.from(mono.buffer, mono.byteOffset, mono.byteLength));
    rows.push({ name: item.name, note: item.note, ...measureEffect(channels, 44100, item.releaseFrom) });
  }
  const music = [];
  if (option.music !== "0") for (const file of MUSIC_FILES) music.push(await renderMusicReference(page, file));
  fs.writeFileSync(
    path.join(outDir, "report.json"),
    `${JSON.stringify({ rendered: new Date().toISOString(), tuning: tuning || "shipped", errors, sounds: rows, music }, null, 2)}\n`
  );
  const lines = [
    `# Interface and object sounds (${tuning ? `tuning "${tuning}" from sound-lab.mjs` : "the shipped working tree"})`,
    "",
    `Rendered ${new Date().toISOString()} by \`node bin/render_site_sound.cjs <dir> --interface${tuning ? ` --tuning=${tuning}` : ""}\`.`,
    "All through engine.mjs buildGraph (dry, limiter, master) at the default volume; measured at the output.",
    "RMS is over the active span (within 40 dB of the loudest 5 ms); fall is from the loudest 5 ms to 40 dB below it; attack is 10 to 90 percent of the analytic envelope's first crest.",
    "",
    "| sound | when | peak dBFS | RMS dBFS | centroid Hz | > 2 kHz % | < 1 kHz % | fall 40 dB ms | attack ms |",
    "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ...rows.map(
      (r) =>
        `| ${r.name} | ${r.note} | ${r.peakDb} | ${r.rmsDb} | ${r.centroidHz} | ${r.above2kPct} | ${r.under1kPct} | ${r.fall40Ms} | ${r.attackMs} |`
    ),
    "",
    "## Music reference: the loudest ten seconds of each homepage record, same bus, same volume",
    "",
    "| recording | from s | peak dBFS | RMS dBFS | centroid Hz | > 2 kHz % |",
    "| --- | ---: | ---: | ---: | ---: | ---: |",
    ...music.map((m) => `| ${m.file.split("/").pop()} | ${m.from} | ${m.peakDb} | ${m.rmsDb} | ${m.centroidHz} | ${m.above2kPct} |`),
    "",
  ];
  fs.writeFileSync(path.join(outDir, "report.md"), lines.join("\n"));
  for (const r of rows)
    console.log(
      `${r.name.padEnd(20)} peak ${String(r.peakDb).padStart(6)}  rms ${String(r.rmsDb).padStart(6)}  centroid ${String(r.centroidHz).padStart(5)}  >2k ${String(r.above2kPct).padStart(5)}%  fall ${String(r.fall40Ms).padStart(4)} ms  attack ${r.attackMs} ms`
    );
  for (const m of music) console.log(`${m.file.split("/").pop().padEnd(28)} peak ${m.peakDb}  rms ${m.rmsDb} (loudest 10 s from ${m.from} s)`);
}

// --sheets=<beforeDir>,<afterDir>: before beside after for the sounds this pass changed.
function writeSheets(beforeDir, afterDir) {
  for (const [name, file, seconds] of [
    ["latch", "latch", 0.6],
    ["land_ceramic_0.3", "land-ceramic-0.3", 0.6],
    ["pour", "pour-0.8", 2.6],
    ["drip", "drip", 0.6],
  ]) {
    const read = (dir) => {
      const bytes = fs.readFileSync(path.join(dir, `${file}.f32`));
      return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
    };
    fs.writeFileSync(
      path.join(outDir, `sheet_${name}.png`),
      beforeAfterSheet(read(beforeDir), read(afterDir), 44100, { size: seconds > 1 ? 2048 : 1024 })
    );
    console.log(`sheet_${name}.png`);
  }
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  if (option.sheets)
    return writeSheets(
      ...String(option.sheets)
        .split(",")
        .map((dir) => path.resolve(dir))
    );
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()) && console.error(message.text()));
    await page.route("http://sound.test/**", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/") return route.fulfill({ status: 200, contentType: types[".html"], body: "<!doctype html><title>sound</title>" });
      const file = path.join(root, decodeURIComponent(url.pathname));
      if (!file.startsWith(root) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ status: 200, contentType: types[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
    });
    await page.goto("http://sound.test/");
    if (option.interface) return await renderInterface(page, errors);
    const plan = await page.evaluate(async (bedSeconds) => {
      const score = await import("/assets/js/sound/score.mjs");
      const items = [];
      const variants = {
        tap: [{}],
        point: [{ index: 0 }, { index: 4 }],
        switch: [{ on: true }, { on: false }],
        open: [{}],
        close: [{}],
        arrive: [{ index: 0 }, { index: 3 }],
        hour: [{}],
        land: [{ force: 0.2 }, { force: 1 }],
      };
      for (const mode of score.MODES) {
        for (const [event, details] of Object.entries(variants))
          for (const detail of details) {
            const suffix = Object.entries(detail)
              .map(([key, value]) => `${key}${value === true ? "-on" : value === false ? "-off" : `-${value}`}`)
              .join("");
            const notes = score.play(event, mode, detail);
            items.push({ name: `${mode}-${event}${suffix ? `-${suffix}` : ""}`, mode, event, notes, expectedHz: score.midiToHz(notes[0].midi) });
          }
        items.push({ name: `${mode}-bed`, mode, event: "bed", notes: score.bedNotes(mode, 0, bedSeconds), seconds: bedSeconds, expectedHz: null });
      }
      // A day on the site in a minute and a half: each hour's bed with a visitor's gestures over it, so
      // one file says how the hours differ and how the interface sits in each key.
      const span = 22,
        day = [];
      score.MODES.forEach((mode, hour) => {
        const add = (at, notes) => {
          for (const note of notes) day.push({ ...note, at: note.at + hour * span + at });
        };
        add(0, score.bedNotes(mode, 0, span - 5));
        add(1.5, score.play("hour", mode));
        for (let index = 0; index < 5; index++) add(6 + index * 0.2, score.play("point", mode, { index }));
        add(9, score.play("tap", mode));
        add(9.15, score.play("open", mode));
        add(12.5, score.play("switch", mode, { on: true }));
        add(15, score.play("arrive", mode, { index: 1 }));
        add(16.4, score.play("arrive", mode, { index: 2 }));
        add(18.5, score.play("close", mode));
        add(20, score.play("land", mode, { force: 0.6 }));
      });
      items.push({ name: "day", mode: "day", event: "day", notes: day, seconds: score.MODES.length * span + 6, expectedHz: null });
      return items;
    }, bedSeconds);
    const only = option.only ? String(option.only).split(",") : null,
      modes = option.modes ? String(option.modes).split(",") : null;
    const report = [];
    for (const item of plan) {
      if (modes && !modes.includes(item.mode)) continue;
      if (only && !only.some((name) => item.name.includes(name))) continue;
      const rendered = await page.evaluate(async ({ notes, seconds }) => {
        const { render } = await import("/assets/js/sound/engine.mjs");
        const { sampleRate, channels } = await render(notes, { seconds });
        const pack = (data) => {
          const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
          let text = "";
          for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
          return btoa(text);
        };
        return { sampleRate, channels: channels.map(pack) };
      }, item);
      const channels = rendered.channels.map((text) => {
        const bytes = Buffer.from(text, "base64");
        return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
      });
      fs.writeFileSync(path.join(outDir, `${item.name}.wav`), wav(channels, rendered.sampleRate));
      const mono = Float32Array.from(channels[0], (v, i) => (v + channels[1][i]) / 2);
      fs.writeFileSync(path.join(outDir, `${item.name}.png`), spectrogram(mono, rendered.sampleRate));
      report.push({ name: item.name, notes: item.notes.length, ...measure(channels, rendered.sampleRate, item.expectedHz) });
    }
    fs.writeFileSync(
      path.join(outDir, "report.json"),
      `${JSON.stringify({ rendered: new Date().toISOString(), errors, sounds: report }, null, 2)}\n`
    );
    for (const row of report)
      console.log(
        `${row.name.padEnd(28)} peak ${String(row.peakDb).padStart(6)} dB  rms ${String(row.rmsDb).padStart(6)} dB  ${String(row.audibleFor).padStart(5)} s  ${
          row.expectedHz ? `${row.strongestHz} Hz (${row.cents >= 0 ? "+" : ""}${row.cents} cents)` : `${row.strongestHz} Hz`
        }`
      );
    if (errors.length) {
      console.error(errors.join("\n"));
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
