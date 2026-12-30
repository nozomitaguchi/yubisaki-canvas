// Switches for trying things out, given at the end of the address:
//   ?fps  or  #fps          several at once:  ?fps&sharp  or  #fps-sharp
// The #form is for places that do not pass a ?query on to the page. It can also be typed into the address while the
// page is open, which does not load the page again: a switch that should follow that asks with whenFlagsChange.
/** Whether the address asks for the switch `name`. */
export const flagOn = (name) => new RegExp('[?&#-]' + name + '(?![a-z0-9])').test((location.search + location.hash).toLowerCase());
/** Calls `fn` whenever the #part of the address changes. */
export const whenFlagsChange = (fn) => addEventListener('hashchange', fn);

// The address can also name the world to open:  #sea   with switches:  #sea-fps  or  ?sea&fps
// The world on show is kept in the #part (app/switch-world.js), so that is looked at first.
/** The first of `names` that stands in the address as a word of its own, or null. */
export const namedInAddress = (names) => {
  const words = [...location.hash.slice(1).split(/[-&]/), ...location.search.slice(1).split('&')];
  return words.map((word) => word.toLowerCase()).find((word) => names.includes(word)) || null;
};
