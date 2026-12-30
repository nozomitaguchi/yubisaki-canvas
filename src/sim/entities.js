// The list of everything alive in the world.

export let E = [];
export function setE(v) {
  return (E = v);
}
export const alive = (cls) => E.filter((e) => e instanceof cls && !e.dead);
export function capOldest(cls, max, filter) {
  const list = E.filter((e) => e instanceof cls && !e.dead && (!filter || filter(e)));
  for (let i = 0; i < list.length - max; i++) list[i].leave ? list[i].leave() : (list[i].dead = true);
}
