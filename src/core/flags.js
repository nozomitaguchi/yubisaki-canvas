// Switches for trying things out, given at the end of the address:
//   ?fps  or  #fps          several at once:  ?fps&sharp  or  #fps-sharp
// The #form is for places that do not pass a ?query on to the page. It can also be typed into the address while the
// page is open, which does not load the page again: a switch that should follow that asks with whenFlagsChange.
/** Whether the address asks for the switch `name`. */
export const flagOn = (name) => new RegExp('[?&#-]' + name + '(?![a-z0-9])').test((location.search + location.hash).toLowerCase());
/** Calls `fn` whenever the #part of the address changes. */
export const whenFlagsChange = (fn) => addEventListener('hashchange', fn);
