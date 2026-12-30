// What the player has selected right now: world, tool, colour.
import { pick } from './util.js';
import { PALETTE, WHITE } from './palette.js';

export let color = WHITE;
export function setColor(v) {
  return (color = v);
}
export let worldId = 'zoo';
export function setWorldId(v) {
  return (worldId = v);
}
export let world = null;
export function setWorld(v) {
  return (world = v);
}
export let tool = 'pen';
export function assignTool(v) {
  return (tool = v);
}
export const paintCol = () => (color === WHITE ? pick(PALETTE) : color);
export let seeding = false;
export function setSeeding(v) {
  return (seeding = v);
}
