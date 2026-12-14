// Positions shared between components. Interior units are roughly metres;
// x runs left to right along the window wall, y is up, z points into the room.

// The window opening in the back wall. It runs off the right of the frame and
// above the top, so the sky fills the upper part of the view.
export const WIN = { x0: -2.4, x1: 30, y0: 0.32, y1: 13, z: -1, mullionX: 1.6 };

// The desk top's height.
export const DESK_Y = 0;
export const FLOOR_Y = DESK_Y - 3.05;

// The outside landscape is modelled at full scale (tens of units deep) in its
// own group, then shrunk and placed behind the window. See camera.js for how
// the URL can override these while tuning.
export const OUTSIDE = { scale: 0.09, depth: 0.4, x: 2.5, y: 1.2, z: -0.75 };
