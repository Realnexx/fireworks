// The offline build replaces this lookup with embedded data URLs. A local
// file origin cannot reliably read textures, SVG masks or Web Audio sources.
export function mediaURL(path) {
  return new URL('../../' + path, import.meta.url).href;
}
