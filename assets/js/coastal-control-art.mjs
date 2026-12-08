// The Volume rail is the selected look's own music, drawn as its waveform.
// 108 equal-time RMS windows of each shipped original, normalized per track
// and encoded on a 64-level scale. Opening a preference sends no MP3 request.
const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
const waveforms = {
  realistic: "IRMJHFIMDOUYcdcdaJRVeRXKPZLXckkccUMAcXiopjdJRdglnlniTQbaglmmgGgfnsuw_hGdbigLUhhHeceWenjWIXYdggfeYNWfZYceYP60",
  cosmic: "2JPIFD60EcLJE6dRE5fH9VbKKI7rjYMH30ePAHI8FgJC530000000CkeSKB3aB6MKDF_daOC2Q96FLChdPMID1ZpYPQC9RB8440OI62JA410",
  "field-guide": "OME8PMLF85NISUeidTUgkdYZWSORUEdiOamXYQOLOIRGBQOdfnwmanfZibKRep_ngpgYgUIYgdojYYjkodEcsZbtpaUVXRJYjlakdPipebX2",
  pencil: "OSUXYiNajYXPZRfbdegGWfWcZgWlaiVdRdjXfmVbjbiUicghfjlPfvpxplTptrnoid_rtitftyvpwkhzpzr-bs-rlpgmxeshrXqruyshgM00",
  paint: "3SRUbhhcEFXedfikLBJilihjhJISfemnNNgOXmqojWRC9YjjqtysPMnkp_twR19conquygBeutpJLqnJfgnomdD2KiijhgOKADWZihecLG50",
  thermal: "GjbVOLHD5ZbOK7biZLLMOLKYhU8XxhZNUQDDgeQLPolYPNXPMGNJCNupcUOMXqdbYL9c_eOSXWNKocQCbjaRLKRNKiUHAPiaTPLKG94LGB40",
};
// Silkscreen plays Field notes' recording until it has a piece of its own (assets/js/theme.js).
waveforms.silkscreen = waveforms["field-guide"];
// The same windows as numbers from 0 to 1, merged into `count` bars (each bar the loudest window it
// covers), for the Volume meter in assets/js/site-media.mjs.
export function waveformLevels(look, count = 108) {
  const samples = waveforms[look] || waveforms.realistic;
  const levels = [];
  for (let bar = 0; bar < count; bar++) {
    const from = Math.floor((bar * samples.length) / count),
      to = Math.max(from + 1, Math.floor(((bar + 1) * samples.length) / count));
    let peak = 0;
    for (let i = from; i < to; i++) peak = Math.max(peak, alphabet.indexOf(samples[i]) / 63);
    levels.push(peak);
  }
  return levels;
}
// Drawn in the panel's ink with no plate behind it, so it sits on the glass like the labels do.
// _sass/_coastal-media.scss dims the part beyond the chosen level.
export function waveform(look) {
  const samples = waveforms[look];
  let bars = "";
  for (let i = 0; i < samples.length; i++) {
    const x = ((i + 0.5) * 612) / samples.length,
      half = 1.2 + alphabet.indexOf(samples[i]) * 0.44;
    bars += "M" + Number(x.toFixed(2)) + " " + Number((33 - half).toFixed(2)) + "v" + Number((2 * half).toFixed(2));
  }
  return '<path d="' + bars + '" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>';
}
