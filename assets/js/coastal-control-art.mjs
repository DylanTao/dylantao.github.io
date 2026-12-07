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
