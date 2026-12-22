/** Shared drawing helpers for the little Meruem ants. Pure canvas, no dependencies. */

export const ANT_BODY = "#3a2a22";
export const ANT_LEG = "#5a463c";
export const CRUMB = "#f2b84b";
export const GOLD = "#e8b23a";

/** Draws one cute ant at (x, y), facing `angle`, `size` ~ body length / 2. */
export function drawAnt(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  size: number,
  phase: number,
  carrying = false,
  body = ANT_BODY,
  legs = 1,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // legs: three pairs from the thorax, wiggling in alternation
  ctx.strokeStyle = ANT_LEG;
  ctx.lineWidth = Math.max(0.8, size * 0.09);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    const w = Math.sin(phase + i * 2.1) * size * 0.22;
    for (const side of [-1, 1]) {
      const bx = i * size * 0.16;
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + (i * size * 0.32 + w * side) * legs, side * size * 0.62 * legs);
    }
  }
  // antennae
  ctx.moveTo(size * 0.55, -size * 0.08);
  ctx.quadraticCurveTo(size * 0.85, -size * 0.35, size * 1.0, -size * 0.3);
  ctx.moveTo(size * 0.55, size * 0.08);
  ctx.quadraticCurveTo(size * 0.85, size * 0.35, size * 1.0, size * 0.3);
  ctx.stroke();

  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(-size * 0.58, 0, size * 0.44, size * 0.34, 0, 0, Math.PI * 2); // abdomen
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.24, size * 0.17, 0, 0, Math.PI * 2); // thorax
  ctx.fill();
  ctx.beginPath();
  ctx.arc(size * 0.44, 0, size * 0.24, 0, Math.PI * 2); // head
  ctx.fill();

  // a soft highlight on the abdomen makes them look round and friendly
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath();
  ctx.ellipse(-size * 0.66, -size * 0.12, size * 0.16, size * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();

  if (carrying) {
    ctx.fillStyle = CRUMB;
    ctx.beginPath();
    ctx.arc(size * 0.86, 0, size * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A bigger ant with a gold crown and eyes, seen from the side-ish (always upright). */
export function drawQueen(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, t: number) {
  const bob = Math.sin(t * 2.2) * size * 0.04;
  drawAnt(ctx, x, y + bob, 0, size, t * 3, false, ANT_BODY, 0.6);
  const hx = x + size * 0.44;
  const hy = y + bob;
  // eyes
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(hx + size * 0.08, hy - size * 0.05, size * 0.075, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1a1210";
  ctx.beginPath();
  ctx.arc(hx + size * 0.1, hy - size * 0.05, size * 0.04, 0, Math.PI * 2);
  ctx.fill();
  // blush
  ctx.fillStyle = "rgba(244,140,140,0.55)";
  ctx.beginPath();
  ctx.ellipse(hx + size * 0.05, hy + size * 0.1, size * 0.07, size * 0.04, 0, 0, Math.PI * 2);
  ctx.fill();
  // crown
  const cw = size * 0.5;
  const cb = hy - size * 0.19;
  const ch = size * 0.34;
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(hx - cw / 2, cb);
  ctx.lineTo(hx - cw / 2, cb - ch * 0.75);
  ctx.lineTo(hx - cw / 4, cb - ch * 0.35);
  ctx.lineTo(hx, cb - ch);
  ctx.lineTo(hx + cw / 4, cb - ch * 0.35);
  ctx.lineTo(hx + cw / 2, cb - ch * 0.75);
  ctx.lineTo(hx + cw / 2, cb);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#d9534f";
  ctx.beginPath();
  ctx.arc(hx, cb - ch * 0.62, size * 0.035, 0, Math.PI * 2);
  ctx.fill();
}
