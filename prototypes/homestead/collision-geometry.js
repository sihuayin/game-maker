// Distances are measured along a polyline in the game's logical coordinates.
function pathSegmentsFor(points, start, end) {
  const out = [];
  const total = points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0);
  start = Math.max(0, Math.min(total, start));
  end = Math.max(start, Math.min(total, end));
  let offset = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const lo = Math.max(start, offset), hi = Math.min(end, offset + len);
    if (lo <= hi && hi >= offset && lo <= offset + len) {
      const point = d => ({ x: a[0] + (b[0] - a[0]) * (d - offset) / len, y: a[1] + (b[1] - a[1]) * (d - offset) / len });
      out.push({ from: point(lo), to: point(hi), start: lo, end: hi });
    }
    offset += len;
  }
  return out;
}

function segmentHitsHome(from, to, end, tileSize, radius) {
  const box = { left: end[0] - tileSize / 2 - radius, right: end[0] + tileSize / 2 + radius,
    top: end[1] - tileSize / 2 - radius, bottom: end[1] + tileSize / 2 + radius };
  let enter = 0, exit = 1;
  for (const [a, b, min, max] of [[from.x, to.x, box.left, box.right], [from.y, to.y, box.top, box.bottom]]) {
    const delta = b - a;
    if (Math.abs(delta) < 1e-9) { if (a < min || a > max) return false; continue; }
    let t1 = (min - a) / delta, t2 = (max - a) / delta;
    if (t1 > t2) [t1, t2] = [t2, t1];
    enter = Math.max(enter, t1);
    exit = Math.min(exit, t2);
    if (enter > exit) return false;
  }
  return exit >= 0 && enter <= 1;
}

function sweptCircleTime(shotStart, shotEnd, targetStart, targetEnd, radius) {
  const rx = shotStart.x - targetStart.x, ry = shotStart.y - targetStart.y;
  const vx = (shotEnd.x - shotStart.x) - (targetEnd.x - targetStart.x);
  const vy = (shotEnd.y - shotStart.y) - (targetEnd.y - targetStart.y);
  const a = vx * vx + vy * vy, b = 2 * (rx * vx + ry * vy), c = rx * rx + ry * ry - radius * radius;
  if (c <= 0) return 0;
  if (a === 0) return Infinity;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return Infinity;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : Infinity;
}
