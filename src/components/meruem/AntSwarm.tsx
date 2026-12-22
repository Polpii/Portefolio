"use client";

import { useEffect, useRef, useState } from "react";

import { drawAnt, drawQueen, CRUMB } from "./antDraw";

/**
 * Hero of the Meruem page: the "double bridge" experiment. Ants go around a leaf by a short way and a long way; each
 * trip leaves scent in inverse proportion to its length, ants prefer stronger scent, and the colony settles on the
 * short way. Visitors can drop crumbs. Purely illustrative: no model runs here.
 */

const W = 1600;
const H = 900;
const NEST = { x: 215, y: 390 };
const FOOD = { x: 1390, y: 390 };
const LEAF = { x: 800, y: 515, rx: 125, ry: 205, rot: -0.1 };
const LEAF_TOP = { x: 800, y: 310 };
const SPEED = 3.0;
const EVAPORATE = 0.9985;

type Pt = { x: number; y: number };
type Route = { pts: Pt[]; cum: number[]; len: number };

function makeRoute(ctrl: Pt[], n = 240): Route {
  // cubic (4 points) or quadratic (3 points) Bezier, sampled by arc length
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    if (ctrl.length === 3) {
      pts.push({
        x: u * u * ctrl[0].x + 2 * u * t * ctrl[1].x + t * t * ctrl[2].x,
        y: u * u * ctrl[0].y + 2 * u * t * ctrl[1].y + t * t * ctrl[2].y,
      });
    } else {
      pts.push({
        x: u * u * u * ctrl[0].x + 3 * u * u * t * ctrl[1].x + 3 * u * t * t * ctrl[2].x + t * t * t * ctrl[3].x,
        y: u * u * u * ctrl[0].y + 3 * u * u * t * ctrl[1].y + 3 * u * t * t * ctrl[2].y + t * t * t * ctrl[3].y,
      });
    }
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  return { pts, cum, len: cum[cum.length - 1] };
}

function straight(a: Pt, b: Pt): Route {
  return makeRoute([a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, b], 40);
}

/** Position and heading at arc length s, shifted sideways by `off`. */
function at(route: Route, s: number, off: number) {
  const { pts, cum } = route;
  s = Math.max(0, Math.min(route.len, s));
  let lo = 0;
  let hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] < s) lo = mid;
    else hi = mid;
  }
  const seg = cum[hi] - cum[lo] || 1;
  const f = (s - cum[lo]) / seg;
  const x = pts[lo].x + (pts[hi].x - pts[lo].x) * f;
  const y = pts[lo].y + (pts[hi].y - pts[lo].y) * f;
  const a = Math.atan2(pts[hi].y - pts[lo].y, pts[hi].x - pts[lo].x);
  return { x: x - Math.sin(a) * off, y: y + Math.cos(a) * off, a };
}

const ROUTES = [
  makeRoute([NEST, { x: 800, y: 95 }, FOOD]), // short way, over the leaf
  makeRoute([NEST, { x: 470, y: 925 }, { x: 1130, y: 925 }, FOOD]), // long way, under the leaf
];

type Ant = {
  route: Route;
  r: number; // index in ROUTES, or -1 when heading to / from a crumb
  s: number;
  dir: 1 | -1;
  carry: boolean;
  wait: number;
  off: number;
  phase: number;
  speed: number;
};
type Crumb = { x: number; y: number; left: number };

function chooseRoute(tau: number[]) {
  const w = tau.map((t) => (t + 0.2) ** 2.5);
  const x = Math.random() * (w[0] + w[1]);
  return x < w[0] ? 0 : 1;
}

function viaLeafTop(a: Pt, b: Pt): Route {
  // straight line unless it would cross the leaf; then go over its tip
  const crosses = Math.min(a.x, b.x) < LEAF.x + LEAF.rx && Math.max(a.x, b.x) > LEAF.x - LEAF.rx && Math.max(a.y, b.y) > LEAF_TOP.y;
  if (!crosses) return straight(a, b);
  return makeRoute([a, { x: LEAF.x, y: Math.min(a.y, b.y, LEAF_TOP.y) - 160 }, b]);
}

function makeWorld(count: number) {
  const ants: Ant[] = [];
  for (let i = 0; i < count; i++) {
    const r = i % 2;
    ants.push({
      route: ROUTES[r],
      r,
      s: 0,
      dir: 1,
      carry: false,
      wait: i * 9,
      off: (Math.random() - 0.5) * 26,
      phase: Math.random() * 6,
      speed: SPEED * (0.85 + Math.random() * 0.3),
    });
  }
  return { ants, tau: [1, 1], crumbs: [] as Crumb[], delivered: 0 };
}

type World = ReturnType<typeof makeWorld>;

function step(w: World) {
  w.tau[0] *= EVAPORATE;
  w.tau[1] *= EVAPORATE;
  for (const ant of w.ants) {
    if (ant.wait > 0) {
      ant.wait -= 1;
      continue;
    }
    ant.phase += 0.5;
    ant.s += ant.dir * ant.speed;

    if (ant.dir === 1 && ant.s >= ant.route.len) {
      // reached food (sugar or a crumb)
      ant.carry = true;
      ant.dir = -1;
      ant.s = ant.route.len;
      if (ant.r >= 0) w.tau[ant.r] += 160 / ant.route.len;
      else {
        const end = ant.route.pts[ant.route.pts.length - 1];
        const c = w.crumbs.find((c) => Math.hypot(c.x - end.x, c.y - end.y) < 1);
        if (c) c.left -= 1;
        else ant.carry = false; // crumb already gone
      }
    } else if (ant.dir === -1 && ant.s <= 0) {
      // back at the nest
      if (ant.carry) w.delivered += 1;
      if (ant.r >= 0 && ant.carry) w.tau[ant.r] += 160 / ant.route.len;
      ant.carry = false;
      ant.dir = 1;
      ant.s = 0;
      ant.wait = 10 + Math.floor(Math.random() * 30);
      const crumb = w.crumbs.find((c) => c.left > 0 && Math.random() < 0.35);
      if (crumb) {
        ant.r = -1;
        ant.route = viaLeafTop(NEST, crumb);
      } else {
        ant.r = chooseRoute(w.tau);
        ant.route = ROUTES[ant.r];
      }
    }
  }
  w.crumbs = w.crumbs.filter((c) => c.left > 0);
}

function leafPath(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(0, -LEAF.ry);
  ctx.bezierCurveTo(LEAF.rx * 1.35, -LEAF.ry * 0.5, LEAF.rx * 1.35, LEAF.ry * 0.5, 0, LEAF.ry);
  ctx.bezierCurveTo(-LEAF.rx * 1.35, LEAF.ry * 0.5, -LEAF.rx * 1.35, -LEAF.ry * 0.5, 0, -LEAF.ry);
}

function drawLeaf(ctx: CanvasRenderingContext2D, t: number) {
  ctx.save();
  ctx.translate(LEAF.x, LEAF.y);
  ctx.rotate(LEAF.rot + Math.sin(t * 0.8) * 0.012);
  ctx.fillStyle = "rgba(60,80,40,0.08)";
  ctx.save();
  ctx.translate(10, 14);
  leafPath(ctx);
  ctx.fill();
  ctx.restore();
  const g = ctx.createLinearGradient(-LEAF.rx, 0, LEAF.rx, 0);
  g.addColorStop(0, "#a8d692");
  g.addColorStop(1, "#7fbd6d");
  ctx.fillStyle = g;
  leafPath(ctx);
  ctx.fill();
  ctx.save();
  leafPath(ctx);
  ctx.clip();
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -LEAF.ry);
  ctx.lineTo(0, LEAF.ry);
  for (let i = -3; i <= 3; i++) {
    const y = i * LEAF.ry * 0.24 + 20;
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(LEAF.rx * 0.4, y - 25, LEAF.rx * 0.9, y - 70);
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(-LEAF.rx * 0.4, y - 25, -LEAF.rx * 0.9, y - 70);
  }
  ctx.stroke();
  ctx.restore();
  // stem
  ctx.strokeStyle = "#7aa862";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, LEAF.ry - 4);
  ctx.quadraticCurveTo(6, LEAF.ry + 24, -4, LEAF.ry + 40);
  ctx.stroke();
  ctx.restore();
}

function drawNest(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#ead9bb";
  ctx.beginPath();
  ctx.ellipse(NEST.x, NEST.y + 14, 110, 50, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d8c09a";
  ctx.beginPath();
  ctx.ellipse(NEST.x, NEST.y + 8, 40, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#4a3528";
  ctx.beginPath();
  ctx.ellipse(NEST.x, NEST.y + 9, 26, 11, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSugar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.fillStyle = "rgba(90,60,30,0.08)";
  ctx.beginPath();
  ctx.ellipse(x + 6, y + r * 0.95, r * 1.25, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [dx, dy, s] of [
    [-0.55, 0.2, 0.66],
    [0.55, 0.25, 0.62],
    [0, -0.4, 0.72],
  ]) {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#e9dcc6";
    ctx.lineWidth = 4;
    const side = r * s;
    ctx.beginPath();
    ctx.roundRect(x + dx * r - side / 2, y + dy * r - side / 2, side, side, side * 0.2);
    ctx.fill();
    ctx.stroke();
  }
}

function strokeRoute(ctx: CanvasRenderingContext2D, route: Route, width: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  route.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
}

export default function AntSwarm() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<World | null>(null);
  const resetRef = useRef<() => void>(() => {});
  const [stats, setStats] = useState({ delivered: 0, short: 50 });
  const [hint, setHint] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const small = window.matchMedia("(max-width: 640px)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const count = small ? 60 : 90;
    let world = makeWorld(count);
    worldRef.current = world;
    resetRef.current = () => {
      world = makeWorld(count);
      worldRef.current = world;
      for (let i = 0; i < 260; i++) step(world);
    };
    resetRef.current();
    if (reduce) for (let i = 0; i < 6000; i++) step(world); // a still picture of the settled colony

    let raf = 0;
    let visible = true;
    let t = 0;
    let frame = 0;
    let cssW = 0;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      cssW = r.width;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      if (reduce) render();
    };

    const render = () => {
      const k = canvas.width / W;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#fdf9f1");
      bg.addColorStop(1, "#f5ecdb");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // scent trails: brighter where more scent was laid
      const total = world.tau[0] + world.tau[1];
      ROUTES.forEach((route, i) => {
        const share = world.tau[i] / total;
        strokeRoute(ctx, route, 44, `rgba(242,184,75,${0.05 + share * 0.22})`);
        strokeRoute(ctx, route, 14, `rgba(236,160,60,${0.04 + share * 0.4})`);
      });

      drawNest(ctx);
      drawLeaf(ctx, t);
      drawSugar(ctx, FOOD.x, FOOD.y, 72);
      for (const c of world.crumbs) {
        ctx.fillStyle = CRUMB;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 7 + c.left * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      // ants look bigger on small screens so they stay readable
      const size = 12 * Math.max(1, 820 / Math.max(cssW, 1));
      for (const ant of world.ants) {
        if (ant.wait > 0 && ant.s === 0) continue; // inside the nest
        const wob = Math.sin(ant.phase * 0.12) * 3;
        const p = at(ant.route, ant.s, ant.off + wob);
        drawAnt(ctx, p.x, p.y, ant.dir === 1 ? p.a : p.a + Math.PI, size, ant.phase, ant.carry);
      }
      drawQueen(ctx, NEST.x - 40, NEST.y - 92, size * 5.2, t);
    };

    const loop = () => {
      t += 1 / 60;
      frame += 1;
      step(world);
      step(world);
      render();
      if (frame % 20 === 0) {
        const total = world.tau[0] + world.tau[1];
        setStats({ delivered: world.delivered, short: Math.round((world.tau[0] / total) * 100) });
      }
      raf = visible ? requestAnimationFrame(loop) : 0;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    if (reduce) {
      render();
      const total = world.tau[0] + world.tau[1];
      setStats({ delivered: world.delivered, short: Math.round((world.tau[0] / total) * 100) });
      return () => ro.disconnect();
    }

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting && !document.hidden;
      if (visible && !raf) raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);
    const onVis = () => {
      visible = !document.hidden;
      if (visible && !raf) raf = requestAnimationFrame(loop);
    };
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const dropCrumb = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const world = worldRef.current;
    if (!world) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    const dx = (x - LEAF.x) / (LEAF.rx * 1.1);
    const dy = (y - LEAF.y) / (LEAF.ry * 1.05);
    if (dx * dx + dy * dy < 1 || Math.hypot(x - NEST.x, y - NEST.y) < 120 || world.crumbs.length >= 8) return;
    world.crumbs.push({ x, y, left: 14 });
    setHint(false);
  };

  return (
    <figure className="overflow-hidden rounded-xl border border-[#eadfca] bg-[#fdf9f1]">
      <canvas
        ref={canvasRef}
        onPointerDown={dropCrumb}
        className="block aspect-video w-full cursor-pointer touch-manipulation"
        role="img"
        aria-label="An animated ant colony. Ants go from their nest to a sugar cube, around a leaf, by a short way and a long way. Their scent builds up faster on the short way, and the colony ends up using it."
      />
      <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#eadfca] px-4 py-3 text-sm text-[#6b5649]">
        <span className={`transition-opacity duration-700 ${hint ? "opacity-100" : "opacity-60"}`}>
          Two ways around the leaf. Tap to drop a crumb.
        </span>
        <span className="flex items-center gap-2 tabular-nums">
          <span className="inline-block h-2 w-16 overflow-hidden rounded-full bg-[#efe3cc]" aria-hidden="true">
            <span
              className="block h-full rounded-full bg-[#eca03c] transition-[width] duration-500"
              style={{ width: `${stats.short}%` }}
            />
          </span>
          {stats.short}% of the scent on the short way
        </span>
        <span className="tabular-nums">{stats.delivered} grains home</span>
        <button
          type="button"
          onClick={() => {
            resetRef.current();
            setStats({ delivered: 0, short: 50 });
          }}
          className="ml-auto rounded-full border border-[#e2d3b8] bg-white px-3 py-1 text-xs font-medium text-[#5a463c] transition hover:border-[#5a463c]"
        >
          ↺ Start again
        </button>
      </figcaption>
    </figure>
  );
}
