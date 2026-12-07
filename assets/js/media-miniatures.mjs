// The Style chooser's pictures are the house itself in each look: six stills of one view at one hour,
// rendered by the scene (bin/capture_style_strip.cjs). The colour is each still's average, as that
// script reports it, and holds a picture until its still has arrived. The chooser
// (assets/js/site-media.mjs) crops each still to the house with CSS, so no extra files are made.
const stills = {
  realistic: "#b0895b",
  cosmic: "#a88e8c",
  "field-guide": "#b4ae9b",
  pencil: "#f0efed",
  paint: "#d2a178",
  thermal: "#c73942",
};

export function lookStill(look) {
  return {
    src: new URL("../img/media-controls/looks/" + look + ".webp", import.meta.url).href,
    color: stills[look] || "#b0895b",
  };
}
