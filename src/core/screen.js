// Screen metrics shared by everything: size, ground line, scale.

export let W = 0;
export function setW(v) {
  return (W = v);
}
export let H = 0;
export function setH(v) {
  return (H = v);
}
/** Canvas pixels per CSS pixel. The screen's own density, capped at 2, times QUALITY. */
export let DPR = 1;
export function setDPR(v) {
  return (DPR = v);
}
/** 1 normally. Lowered by app/pace.js on a device that cannot keep up, so that there are fewer pixels to draw. */
export let QUALITY = 1;
export function setQUALITY(v) {
  return (QUALITY = v);
}
export let GY = 0;
export function setGY(v) {
  return (GY = v);
}
export let SC = 1;
export function setSC(v) {
  return (SC = v);
}
export let UI_TOP = 70;
export function setUI_TOP(v) {
  return (UI_TOP = v);
}
