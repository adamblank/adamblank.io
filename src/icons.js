// Icons come from Lucide (https://lucide.dev). Only the ones imported here end
// up in the build.
import { createElement, Pause, Play, Image, Sparkles, SquareTerminal } from 'lucide';

const ICONS = { pause: Pause, play: Play, still: Image, live: Sparkles, terminal: SquareTerminal };

// Put the named icon inside a button, replacing whatever icon it had.
export function setIcon(button, name) {
  const svg = createElement(ICONS[name], { width: 18, height: 18, 'stroke-width': 2, 'aria-hidden': 'true' });
  button.replaceChildren(svg);
}

// Set a button's icon, its accessible name and its hover tip together.
export function setButton(button, name, label) {
  setIcon(button, name);
  button.setAttribute('aria-label', label);
  button.dataset.tip = label;
}
