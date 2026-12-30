// Switches for trying things out, given at the end of the address:
//   ?fps  or  #fps          several at once:  ?fps&sharp  or  #fps-sharp
// (The #form is for places that do not pass a ?query on to the page.)
const flagText = (location.search + location.hash).toLowerCase();
/** Whether the address asks for the switch `name`. */
export const flagOn = (name) => new RegExp('[?&#-]' + name + '(?![a-z0-9])').test(flagText);
