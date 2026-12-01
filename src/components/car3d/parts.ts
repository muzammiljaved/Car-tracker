/**
 * The "parts contract" shared by every 3D car (built-in shape or .glb).
 * The viewer only talks in these names, so a detailed model can replace the
 * simple one without changing the page. See docs/ROADMAP.md, step 10.
 */
export const OPENABLE_PARTS = [
  'hood',
  'trunk',
  'door-fl',
  'door-fr',
  'door-rl',
  'door-rr',
] as const;
export type OpenablePartId = (typeof OPENABLE_PARTS)[number];

/** Which parts are open. Missing = closed. */
export type OpenState = Partial<Record<OpenablePartId, boolean>>;

/** Real-world size the viewer normalises every model to, in metres (about a compact sedan). */
export const CAR_LENGTH_M = 4.7;
