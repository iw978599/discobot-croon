// The inside of a singing head, seen from the side. The gap between tongue and palate is as wide, all the way along, as the
// tube it is drawn from, so this is what is making the sound and not a cartoon of it.
export interface Pose { wide: ArrayLike<number>; from: number; tubes: number; nose: number; loud: number }
const SKIN = '#ff9f7c', INSIDE = '#5a0f2b', TONGUE = '#ff6b5e', TEETH = '#fffdf4', LINE = '#5a0f2b';
// The far wall of the way: up the throat, round, and forward along the palate to the lips. In centimetres; the first is the voice box.
const UP = 7.6, ROUND = 3.1, ALONG = 6.4, BEND = ROUND * Math.PI / 2, WHOLE = UP + BEND + ALONG;
function wallAt(part: number): [x: number, y: number, nx: number, ny: number] {
  const s = part * WHOLE; if (s < UP) return [0, -s, 1, 0];
  if (s < UP + BEND) { const turn = (s - UP) / ROUND; return [ROUND - ROUND * Math.cos(turn), -UP - ROUND * Math.sin(turn), Math.cos(turn), Math.sin(turn)]; }
  const along = s - UP - BEND, sag = 0.5 * Math.max(0, (along - ALONG * 0.55) / (ALONG * 0.45)) ** 2; return [ROUND + along, -UP - ROUND + sag, -0.1 * sag, 1];
}
export function drawFace(canvas: HTMLCanvasElement, pose: Pose): void {
  const by = Math.min(2, devicePixelRatio || 1), { clientWidth: width, clientHeight: height } = canvas; if (!width) return;
  if (canvas.width !== Math.round(width * by) || canvas.height !== Math.round(height * by)) { canvas.width = Math.round(width * by); canvas.height = Math.round(height * by); }
  const pen = canvas.getContext('2d')!, unit = Math.min(width / 17.6, height / 23); pen.setTransform(by, 0, 0, by, 0, 0); pen.clearRect(0, 0, width, height); pen.translate(width / 2 - 5.2 * unit, height - 1.2 * unit); pen.scale(unit, unit); pen.lineJoin = pen.lineCap = 'round';
  const last = pose.tubes - 1, wide = (n: number) => pose.wide[pose.from + n], lips = Math.min(2.4, wide(last)), jaw = Math.min(2.6, (wide(last) + wide(Math.round(last * 0.85))) / 2);
  const [, lipY] = wallAt(1), lower = lipY + lips;
  // Head, neck and face.
  pen.beginPath(); pen.moveTo(-2.6, 1.6); pen.bezierCurveTo(-2.4, -5, -4.8, -8, -4.2, -12.4); pen.bezierCurveTo(-3.9, -19, 0.2, -21.7, 3.9, -21.5); pen.bezierCurveTo(7.4, -21.3, 9, -18.8, 8.8, -16.2); pen.bezierCurveTo(8.7, -15.3, 8.9, -14.6, 9.5, -13.9); pen.bezierCurveTo(10.4, -12.7, 11.4, -12.1, 11.2, -11.5); pen.bezierCurveTo(11, -11, 10.1, -11.2, 9.9, -10.9);
  pen.bezierCurveTo(10.1, -10.5, 10.6, lipY - 0.5, 10.1, lipY); pen.lineTo(9.5, lipY); pen.lineTo(9.5, lower); pen.lineTo(10, lower + 0.05); pen.bezierCurveTo(10.5, lower + 0.7, 9.7, lower + 0.9, 9.8, lower + 1.4); pen.bezierCurveTo(10.4, lower + 3, 8.4, lower + 3.6, 6.6, lower + 3.3 - jaw * 0.2); pen.bezierCurveTo(4.6, lower + 3.2, 4, -2.4, 4.4, 1.6); pen.closePath(); pen.fillStyle = SKIN; pen.fill();
  // The way through the nose, and the flap that shuts it off.
  pen.strokeStyle = INSIDE; pen.lineWidth = 0.75; pen.globalAlpha = 0.25 + 0.75 * Math.min(1, pose.nose * 1.5); pen.beginPath(); pen.moveTo(0.9, -9.7); pen.bezierCurveTo(2.2, -13.2, 7, -13, 10.1, -11.7); pen.stroke(); pen.globalAlpha = 1;
  // The way itself.
  const far: Array<[number, number]> = [], near: Array<[number, number]> = [];
  for (let n = 0; n <= last; n++) { const [x, y, nx, ny] = wallAt(n / last), gap = Math.max(0.03, Math.min(3, wide(n))); far.push([x, y]); near.push([x + nx * gap, y + ny * gap]); }
  pen.beginPath(); far.forEach(([x, y], n) => (n ? pen.lineTo(x, y) : pen.moveTo(x, y))); for (let n = last; n >= 0; n--) pen.lineTo(near[n][0], near[n][1]); pen.closePath(); pen.fillStyle = INSIDE; pen.fill(); pen.strokeStyle = LINE; pen.lineWidth = 0.14; pen.stroke();
  // The tongue: its top is the near wall, from its root to its tip.
  const root = Math.round(last * 0.2), tip = Math.round(last * 0.9); pen.beginPath(); pen.moveTo(near[root][0], near[root][1]); for (let n = root; n < tip; n++) { const [x, y] = near[n], [x2, y2] = near[n + 1]; pen.quadraticCurveTo(x, y, (x + x2) / 2, (y + y2) / 2); }
  const [tx, ty] = near[tip]; pen.quadraticCurveTo(tx + 0.5, ty + 0.1, tx + 0.1, ty + 0.7); pen.quadraticCurveTo(5.4, Math.max(ty + 1.1, -6.6), 3.6, -4.4); pen.quadraticCurveTo(2.9, -3, near[root][0], near[root][1]); pen.fillStyle = TONGUE; pen.fill(); pen.strokeStyle = '#d9443f'; pen.lineWidth = 0.1; pen.stroke();
  pen.fillStyle = TEETH; const tooth = (x: number, y: number, tall: number) => { pen.beginPath(); pen.roundRect(x, y, 0.42, tall, 0.12); pen.fill(); }; tooth(8.75, lipY - 0.35, 0.95 * Math.min(1, 0.45 + lips)); if (lips > 0.35) tooth(8.6, lower - 0.45, 0.85);
  // The voice box, which shivers while there is voice.
  const shiver = pose.loud > 0.05 ? Math.sin(performance.now() / 14) * 0.13 * pose.loud : 0; pen.strokeStyle = TEETH; pen.lineWidth = 0.34; for (const side of [0, 1]) { const w = Math.max(0.5, wide(0)); pen.beginPath(); pen.moveTo(side ? w + 0.25 : -0.25, 0.5); pen.lineTo(w / 2 + (side ? 0.12 + shiver : -0.12 - shiver) + (pose.loud > 0.05 ? 0 : side ? 0.2 : -0.2), 0.1); pen.stroke(); }
  // An eye, shut when it gives its all.
  pen.strokeStyle = LINE; pen.lineWidth = 0.28; pen.beginPath(); if (pose.loud > 0.55) pen.arc(7.2, -14.5, 0.75, 0.15 * Math.PI, 0.85 * Math.PI); else { pen.arc(7.4, -14.3, 0.32, 0, 2 * Math.PI); pen.fillStyle = LINE; pen.fill(); } pen.stroke(); pen.beginPath(); pen.moveTo(6.2, -15.9 - pose.loud * 0.5); pen.quadraticCurveTo(7.3, -16.5 - pose.loud * 0.6, 8.2, -15.9 - pose.loud * 0.3); pen.stroke();
}
