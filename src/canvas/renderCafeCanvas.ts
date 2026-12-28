import { GameState, Seat } from '../types/simulation';
import { getTimePeriod, partyLabel } from '../engine/simulationEngine';

export const FLOOR_LOGICAL_WIDTH = 760;
export const FLOOR_LOGICAL_HEIGHT = 430;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const SEAT_RECTS: Record<string, Rect> = {
  // 6 Solo seats in a clean 3x2 grid (top-left)
  S1: { x: 24, y: 58, w: 134, h: 74 },
  S2: { x: 174, y: 58, w: 134, h: 74 },
  S3: { x: 324, y: 58, w: 134, h: 74 },
  S4: { x: 24, y: 148, w: 134, h: 74 },
  S5: { x: 174, y: 148, w: 134, h: 74 },
  S6: { x: 324, y: 148, w: 134, h: 74 },

  // 3 Four-seat tables in a spacious bottom row
  T4_A: { x: 24, y: 274, w: 222, h: 126 },
  T4_B: { x: 269, y: 274, w: 222, h: 126 },
  T4_C: { x: 514, y: 274, w: 222, h: 126 },
};

const TAKEOUT_RECT: Rect = { x: 492, y: 134, w: 244, h: 88 };

const CUSTOMER_PALETTES = [
  { hair: '#3B2314', shirt: '#3F7D58', skin: '#F6D5B0' },
  { hair: '#6B3E26', shirt: '#C95A3A', skin: '#F5CEA8' },
  { hair: '#2D2926', shirt: '#3F6A8A', skin: '#F7D8B6' },
  { hair: '#7D4F2D', shirt: '#B5832E', skin: '#F4CCB0' },
  { hair: '#4A2C2A', shirt: '#7A4E70', skin: '#F8DCC0' },
];

// Cached static wood floor & café room backdrop (built once for ultra-fast drawing)
let staticBgCanvas: HTMLCanvasElement | null = null;

export type FloorHitTarget =
  | { type: 'seat'; seatId: string }
  | { type: 'takeout' }
  | null;

export function hitTestFloorCanvas(x: number, y: number): FloorHitTarget {
  if (
    x >= TAKEOUT_RECT.x &&
    x <= TAKEOUT_RECT.x + TAKEOUT_RECT.w &&
    y >= TAKEOUT_RECT.y &&
    y <= TAKEOUT_RECT.y + TAKEOUT_RECT.h
  ) {
    return { type: 'takeout' };
  }

  for (const [seatId, r] of Object.entries(SEAT_RECTS)) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      return { type: 'seat', seatId };
    }
  }

  return null;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawPixelRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawPixelPlant(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  // Terracotta pot shadow
  drawPixelRect(ctx, x - 2, y + 18, 22, 6, 'rgba(43, 27, 18, 0.25)');
  // Leaves (layered pixel clusters)
  drawPixelRect(ctx, x + 2, y - 4, 14, 14, '#2E5A35');
  drawPixelRect(ctx, x - 2, y + 0, 22, 10, '#3D7344');
  drawPixelRect(ctx, x + 0, y - 8, 12, 8, '#4F8C56');
  drawPixelRect(ctx, x + 8, y - 6, 10, 8, '#3D7344');
  drawPixelRect(ctx, x + 4, y - 4, 6, 4, '#6CAE6E');
  drawPixelRect(ctx, x + 12, y + 2, 4, 4, '#5B9B60');
  // Pot rim & body
  drawPixelRect(ctx, x + 1, y + 10, 16, 4, '#B55B3A');
  drawPixelRect(ctx, x + 2, y + 14, 14, 8, '#9A472B');
  drawPixelRect(ctx, x + 3, y + 14, 4, 7, '#C46C49');
  drawPixelRect(ctx, x + 1, y + 10, 16, 1, '#D17E5C');
}

function drawPixelCupOnTable(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  withPlate = false,
  steamPhase = 0,
): void {
  // Saucer
  drawPixelRect(ctx, x - 1, y + 6, 12, 4, '#3B2416');
  drawPixelRect(ctx, x, y + 6, 10, 3, '#EEDEC0');
  // Cup body
  drawPixelRect(ctx, x + 1, y + 1, 8, 6, '#3B2416');
  drawPixelRect(ctx, x + 2, y + 2, 6, 4, '#FAF3E3');
  drawPixelRect(ctx, x + 2, y + 2, 6, 2, '#5C3218');
  // Handle
  drawPixelRect(ctx, x + 9, y + 3, 2, 2, '#3B2416');
  // Tiny cake plate for 4-seat tables
  if (withPlate) {
    drawPixelRect(ctx, x + 14, y + 5, 11, 5, '#3B2416');
    drawPixelRect(ctx, x + 15, y + 6, 9, 3, '#F6EBDA');
    drawPixelRect(ctx, x + 16, y + 3, 7, 4, '#F6DF90');
    drawPixelRect(ctx, x + 16, y + 2, 7, 2, '#C87828');
  }
  // Animated pixel steam
  const sy = Math.floor(steamPhase) % 3;
  ctx.fillStyle = 'rgba(255, 248, 230, 0.75)';
  drawPixelRect(ctx, x + 3, y - 3 - sy, 2, 2, 'rgba(255, 248, 230, 0.72)');
  drawPixelRect(ctx, x + 6, y - 5 + (sy === 2 ? 1 : 0), 2, 2, 'rgba(255, 248, 230, 0.52)');
}

function drawPixelMenuStand(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  drawPixelRect(ctx, x, y + 1, 10, 11, 'rgba(43, 27, 18, 0.2)');
  drawPixelRect(ctx, x, y, 9, 10, '#3B2416');
  drawPixelRect(ctx, x + 1, y + 1, 7, 8, '#FAF3E3');
  drawPixelRect(ctx, x + 2, y + 2, 5, 2, '#A8422E');
  drawPixelRect(ctx, x + 2, y + 5, 5, 1, '#8A6548');
  drawPixelRect(ctx, x + 2, y + 7, 4, 1, '#8A6548');
}

function drawPixelCustomerSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  seed: number,
  facing: 'up' | 'down',
): void {
  const pal = CUSTOMER_PALETTES[Math.abs(seed) % CUSTOMER_PALETTES.length];
  const x = Math.round(cx - 8);
  const y = Math.round(cy - 8);

  // Soft shadow
  drawPixelRect(ctx, x + 1, y + 14, 14, 3, 'rgba(43, 27, 18, 0.25)');
  // Shoulders / shirt
  drawPixelRect(ctx, x + 1, y + 10, 14, 6, '#2B1B12');
  drawPixelRect(ctx, x + 2, y + 11, 12, 4, pal.shirt);
  // Head outline
  drawPixelRect(ctx, x + 2, y + 1, 12, 10, '#2B1B12');
  // Hair
  drawPixelRect(ctx, x + 3, y + 2, 10, facing === 'down' ? 4 : 8, pal.hair);
  if (facing === 'down') {
    // Face
    drawPixelRect(ctx, x + 3, y + 5, 10, 5, pal.skin);
    // Eyes
    drawPixelRect(ctx, x + 5, y + 7, 2, 2, '#2B1B12');
    drawPixelRect(ctx, x + 9, y + 7, 2, 2, '#2B1B12');
    // Rosy cheeks
    drawPixelRect(ctx, x + 3, y + 8, 2, 1, '#E89D8B');
    drawPixelRect(ctx, x + 11, y + 8, 2, 1, '#E89D8B');
  } else {
    // Hair highlight from back
    drawPixelRect(ctx, x + 5, y + 3, 5, 2, 'rgba(255, 232, 200, 0.2)');
    // Small collar
    drawPixelRect(ctx, x + 6, y + 11, 4, 1, '#FAF3E3');
  }
}

function drawStaticBackground(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = FLOOR_LOGICAL_WIDTH;
  c.height = FLOOR_LOGICAL_HEIGHT;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  // Base warm oak wood planks
  const plankH = 26;
  const plankW = 92;
  const woodColors = ['#C89F72', '#C19668', '#CEA579', '#BC9062', '#C69B6E'];
  for (let row = 0; row * plankH < FLOOR_LOGICAL_HEIGHT; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 46;
    for (let col = -1; col * plankW + offset < FLOOR_LOGICAL_WIDTH; col++) {
      const x = col * plankW + offset;
      const tone = woodColors[(row * 7 + col * 3 + 100) % woodColors.length];
      ctx.fillStyle = tone;
      ctx.fillRect(x, y, plankW, plankH);

      // Subtle horizontal wood grain streaks
      ctx.fillStyle = 'rgba(92, 54, 24, 0.08)';
      ctx.fillRect(x + 8, y + 6, plankW - 22, 1);
      ctx.fillRect(x + 18, y + 14, plankW - 30, 1);
      ctx.fillStyle = 'rgba(255, 240, 210, 0.14)';
      ctx.fillRect(x + 4, y + 2, plankW - 14, 1);

      // Plank seams
      ctx.strokeStyle = 'rgba(74, 42, 20, 0.24)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, plankW, plankH);
    }
  }

  // Soft woven rug under the 4-seat table row
  roundRectPath(ctx, 14, 260, 732, 152, 12);
  ctx.fillStyle = '#9D4634';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#6B2A1E';
  ctx.stroke();

  roundRectPath(ctx, 21, 267, 718, 138, 8);
  ctx.strokeStyle = 'rgba(246, 224, 178, 0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Checkered retro entrance mat at top-right corner below takeout
  const matX = 486;
  const matY = 230;
  ctx.fillStyle = '#3B2416';
  ctx.fillRect(matX, matY, 64, 18);
  ctx.fillStyle = '#D9B98A';
  ctx.fillRect(matX + 2, matY + 2, 60, 14);
  ctx.fillStyle = '#5A3822';
  ctx.font = '700 8px "DotGothic16", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('WELCOME', matX + 32, matY + 12);

  // Subtle decorative plants near corners & divider
  drawPixelPlant(ctx, 464, 62);
  drawPixelPlant(ctx, 731, 214);
  drawPixelPlant(ctx, 6, 392);

  // Top dark walnut header molding bar (frames legend area)
  ctx.fillStyle = '#3B2416';
  ctx.fillRect(0, 0, FLOOR_LOGICAL_WIDTH, 42);
  ctx.fillStyle = '#593620';
  ctx.fillRect(0, 36, FLOOR_LOGICAL_WIDTH, 3);
  ctx.fillStyle = '#D4A34C';
  ctx.fillRect(0, 39, FLOOR_LOGICAL_WIDTH, 2);
  ctx.fillStyle = '#24150C';
  ctx.fillRect(0, 41, FLOOR_LOGICAL_WIDTH, 2);

  // Bottom/side subtle walnut room border
  ctx.strokeStyle = '#3B2416';
  ctx.lineWidth = 6;
  ctx.strokeRect(0, 0, FLOOR_LOGICAL_WIDTH, FLOOR_LOGICAL_HEIGHT);

  // Inner divider trim for 4-seat section
  ctx.fillStyle = 'rgba(59, 36, 22, 0.72)';
  roundRectPath(ctx, 22, 234, 186, 20, 6);
  ctx.fill();
  ctx.strokeStyle = '#D4A34C';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FAF3E3';
  ctx.font = '700 11px "DotGothic16", "Zen Maru Gothic", monospace';
  ctx.fillText('▼ テーブル席（4人掛け × 3卓）', 30, 248);

  // Small section badge for solo zone right on top header? Keep clear space for solo seats.
  return c;
}

function drawProgressBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ratio: number,
  trackColor: string,
  fillColor: string,
): void {
  const clamped = Math.max(0, Math.min(1, ratio));
  roundRectPath(ctx, x, y, w, h, 3);
  ctx.fillStyle = trackColor;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#3B2416';
  ctx.stroke();

  if (clamped > 0.01) {
    const fillW = Math.max(4, (w - 2) * clamped);
    roundRectPath(ctx, x + 1, y + 1, fillW, h - 2, 2);
    ctx.fillStyle = fillColor;
    ctx.fill();
  }
}

function drawWoodTabletop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  fillTop: string,
  fillEdge: string,
  strokeColor: string,
  lineWidth: number,
  showWoodGrain: boolean,
): void {
  // Ground shadow
  roundRectPath(ctx, x + 2, y + 5, w, h, radius);
  ctx.fillStyle = 'rgba(36, 21, 12, 0.3)';
  ctx.fill();

  // Thickness edge (3D chunky tabletop feel)
  roundRectPath(ctx, x, y + 3, w, h - 1, radius);
  ctx.fillStyle = fillEdge;
  ctx.fill();

  // Main surface
  roundRectPath(ctx, x, y, w, h - 2, radius);
  ctx.fillStyle = fillTop;
  ctx.fill();

  if (showWoodGrain) {
    ctx.save();
    roundRectPath(ctx, x + 3, y + 3, w - 6, h - 8, Math.max(2, radius - 2));
    ctx.clip();
    ctx.fillStyle = 'rgba(92, 54, 24, 0.1)';
    ctx.fillRect(x + 8, y + 14, w - 26, 2);
    ctx.fillRect(x + 18, y + h * 0.55, w - 34, 1.5);
    ctx.fillRect(x + 12, y + h - 20, w - 30, 1.5);
    ctx.restore();
  }

  // Border
  roundRectPath(ctx, x, y, w, h - 2, radius);
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = strokeColor;
  ctx.stroke();

  // Highlight rim
  ctx.strokeStyle = 'rgba(255, 248, 228, 0.35)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, x + 2, y + 2, w - 4, h - 6, Math.max(2, radius - 2));
  ctx.stroke();
}

function drawChair(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cushionColor: string,
  strokeColor: string,
): void {
  roundRectPath(ctx, x, y + 2, w, h, 4);
  ctx.fillStyle = 'rgba(36, 21, 12, 0.25)';
  ctx.fill();

  roundRectPath(ctx, x, y, w, h, 4);
  ctx.fillStyle = cushionColor;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = strokeColor;
  ctx.stroke();
}

function drawSoloSeat(
  ctx: CanvasRenderingContext2D,
  seat: Seat,
  isSeatSelectMode: boolean,
  pulse: number,
  timeSec: number,
): void {
  const r = SEAT_RECTS[seat.id];
  if (!r) return;
  const isOcc = seat.status === 'OCCUPIED' && seat.occupiedBy !== null;

  let fillTop = '#F2E4C8';
  let fillEdge = '#9B7148';
  let stroke = '#4A2E1B';
  let lineWidth = 2;
  let stoolColor = '#8C4332';

  if (isOcc) {
    fillTop = '#DFCBA8';
    fillEdge = '#8F6A46';
    stroke = '#4A2E1B';
    stoolColor = '#5E3828';
  } else if (isSeatSelectMode) {
    fillTop = pulse > 0.5 ? '#D4F0F3' : '#BCE6EB';
    fillEdge = '#1A6675';
    stroke = '#125461';
    lineWidth = 2.6;
    stoolColor = '#2A899C';
  }

  // Soft glow halo when selectable
  if (isSeatSelectMode && !isOcc) {
    roundRectPath(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 12);
    ctx.fillStyle = `rgba(38, 160, 181, ${(0.22 + pulse * 0.2).toFixed(2)})`;
    ctx.fill();
  }

  // Stool at bottom center
  drawChair(ctx, r.x + r.w / 2 - 15, r.y + r.h - 4, 30, 11, stoolColor, '#3B2416');

  // Table surface
  drawWoodTabletop(ctx, r.x, r.y, r.w, r.h, 10, fillTop, fillEdge, stroke, lineWidth, !isSeatSelectMode || isOcc);

  // Label badge (top-left of table)
  ctx.fillStyle = isSeatSelectMode && !isOcc ? '#145866' : '#4A2E1B';
  roundRectPath(ctx, r.x + 8, r.y + 7, 50, 16, 4);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FAF3E3';
  ctx.font = '700 10px "DotGothic16", monospace';
  ctx.fillText(seat.label, r.x + 33, r.y + 18.5);

  if (!isOcc) {
    // Little menu stand on empty solo seat
    if (!isSeatSelectMode) {
      drawPixelMenuStand(ctx, r.x + r.w - 22, r.y + 10);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = isSeatSelectMode ? '#0F4C5C' : '#3E6B47';
    ctx.font = '700 15px "DotGothic16", "Zen Maru Gothic", monospace';
    ctx.fillText(
      isSeatSelectMode ? '▶ タップで案内' : '空席（1名）',
      r.x + r.w / 2,
      r.y + 44,
    );

    if (isSeatSelectMode) {
      // Corner pixel sparkle
      const sp = pulse > 0.5 ? '#FFFFFF' : '#E0F7FA';
      drawPixelRect(ctx, r.x + r.w - 16, r.y + 8, 4, 4, sp);
      drawPixelRect(ctx, r.x + r.w - 18, r.y + 10, 8, 1, sp);
    }
  } else if (seat.occupiedBy) {
    const mins = Math.max(1, Math.ceil(seat.occupiedBy.remainingStayMinutes));
    const ratio = seat.occupiedBy.remainingStayMinutes / seat.occupiedBy.totalStayMinutes;

    // Coffee cup with gentle steam
    drawPixelCupOnTable(ctx, r.x + 84, r.y + 24, false, timeSec * 1.4 + seat.occupiedBy.customerId);
    // Seated customer sprite (looking up at the table)
    drawPixelCustomerSprite(ctx, r.x + r.w / 2, r.y + r.h - 2, seat.occupiedBy.customerId, 'up');

    ctx.textAlign = 'left';
    ctx.fillStyle = '#3B2416';
    ctx.font = '700 13px "DotGothic16", monospace';
    ctx.fillText(`残${mins}分`, r.x + 12, r.y + 41);

    drawProgressBar(ctx, r.x + 12, r.y + r.h - 22, r.w - 24, 9, ratio, '#EADCC2', '#C98A32');
  }
}

function drawFourSeatTable(
  ctx: CanvasRenderingContext2D,
  seat: Seat,
  isSeatSelectMode: boolean,
  pulse: number,
  timeSec: number,
): void {
  const r = SEAT_RECTS[seat.id];
  if (!r) return;
  const isOcc = seat.status === 'OCCUPIED' && seat.occupiedBy !== null;
  const partySize = seat.occupiedBy?.partySize ?? 0;

  let fillTop = '#D7B082';
  let fillEdge = '#7E522E';
  let stroke = '#3B2416';
  let lineWidth = 2.2;
  let chairFill = '#4B7452';

  if (isOcc) {
    fillTop = '#C59A6C';
    fillEdge = '#6E4627';
    stroke = '#3B2416';
    chairFill = '#3D5C43';
  } else if (isSeatSelectMode) {
    fillTop = pulse > 0.5 ? '#D4F0F3' : '#BCE6EB';
    fillEdge = '#1A6675';
    stroke = '#125461';
    lineWidth = 2.8;
    chairFill = '#2A899C';
  }

  // Glow halo when selectable
  if (isSeatSelectMode && !isOcc) {
    roundRectPath(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 15);
    ctx.fillStyle = `rgba(38, 160, 181, ${(0.22 + pulse * 0.22).toFixed(2)})`;
    ctx.fill();
  }

  // 4 chairs (2 top, 2 bottom)
  const chairs: Array<{ cx: number; cy: number; facing: 'down' | 'up' }> = [
    { cx: r.x + 42, cy: r.y - 10, facing: 'down' },
    { cx: r.x + r.w - 78, cy: r.y - 10, facing: 'down' },
    { cx: r.x + 42, cy: r.y + r.h - 2, facing: 'up' },
    { cx: r.x + r.w - 78, cy: r.y + r.h - 2, facing: 'up' },
  ];

  // Draw top chairs + top customers behind table
  chairs.slice(0, 2).forEach((c, idx) => {
    drawChair(ctx, c.cx, c.cy, 36, 12, chairFill, '#2B1B12');
    if (isOcc && seat.occupiedBy && idx < partySize) {
      drawPixelCustomerSprite(
        ctx,
        c.cx + 18,
        c.cy + 2,
        seat.occupiedBy.customerId + idx * 3,
        'down',
      );
    }
  });

  // Tabletop surface
  drawWoodTabletop(
    ctx,
    r.x,
    r.y,
    r.w,
    r.h,
    12,
    fillTop,
    fillEdge,
    stroke,
    lineWidth,
    !isSeatSelectMode || isOcc,
  );

  // Checkered table runner in center when idle/occupied
  if (!(isSeatSelectMode && !isOcc)) {
    const runX = r.x + 16;
    const runY = r.y + 38;
    const runW = r.w - 32;
    ctx.fillStyle = 'rgba(250, 243, 227, 0.42)';
    ctx.fillRect(runX, runY, runW, 44);
    ctx.fillStyle = 'rgba(142, 50, 38, 0.25)';
    ctx.fillRect(runX, runY, runW, 2);
    ctx.fillRect(runX, runY + 42, runW, 2);
  }

  // Table name badge
  ctx.fillStyle = isSeatSelectMode && !isOcc ? '#145866' : '#3B2416';
  roundRectPath(ctx, r.x + 12, r.y + 10, 82, 20, 5);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FAF3E3';
  ctx.font = '700 12px "DotGothic16", "Zen Maru Gothic", monospace';
  ctx.fillText(seat.label, r.x + 53, r.y + 24);

  if (!isOcc) {
    if (!isSeatSelectMode) {
      drawPixelMenuStand(ctx, r.x + r.w - 28, r.y + 12);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = isSeatSelectMode ? '#0F4C5C' : '#2B1B12';
    ctx.font = '700 20px "DotGothic16", "Zen Maru Gothic", monospace';
    ctx.fillText(isSeatSelectMode ? '▶ タップで確定' : '空席（4名）', r.x + r.w / 2, r.y + 66);

    ctx.fillStyle = isSeatSelectMode ? '#146273' : '#5C3D28';
    ctx.font = '700 11px "Zen Maru Gothic", sans-serif';
    ctx.fillText(
      isSeatSelectMode ? 'このテーブルに案内する' : '1〜4人組を案内できます',
      r.x + r.w / 2,
      r.y + 90,
    );

    if (isSeatSelectMode) {
      const sp = pulse > 0.5 ? '#FFFFFF' : '#E0F7FA';
      drawPixelRect(ctx, r.x + r.w - 20, r.y + 12, 5, 5, sp);
      drawPixelRect(ctx, r.x + r.w - 23, r.y + 14, 11, 1, sp);
    }
  } else if (seat.occupiedBy) {
    const mins = Math.max(1, Math.ceil(seat.occupiedBy.remainingStayMinutes));
    const ratio = seat.occupiedBy.remainingStayMinutes / seat.occupiedBy.totalStayMinutes;

    drawPixelCupOnTable(
      ctx,
      r.x + r.w - 48,
      r.y + 49,
      true,
      timeSec * 1.4 + seat.occupiedBy.customerId,
    );

    ctx.textAlign = 'left';
    ctx.fillStyle = '#2B1B12';
    ctx.font = '700 17px "DotGothic16", monospace';
    ctx.fillText(
      `${partyLabel(seat.occupiedBy.partySize)} · 残${mins}分`,
      r.x + 20,
      r.y + 66,
    );

    drawProgressBar(ctx, r.x + 20, r.y + r.h - 28, r.w - 40, 10, ratio, '#EADCC2', '#C98A32');
  }

  // Draw bottom chairs + bottom customers in front of table edge
  chairs.slice(2, 4).forEach((c, idx) => {
    const memberIdx = idx + 2;
    drawChair(ctx, c.cx, c.cy, 36, 12, chairFill, '#2B1B12');
    if (isOcc && seat.occupiedBy && memberIdx < partySize) {
      drawPixelCustomerSprite(
        ctx,
        c.cx + 18,
        c.cy - 2,
        seat.occupiedBy.customerId + memberIdx * 3,
        'up',
      );
    }
  });
}

function drawKitchenCounter(ctx: CanvasRenderingContext2D, timeSec: number): void {
  const x = 492;
  const y = 58;
  const w = 244;
  const h = 62;

  // Drop shadow
  roundRectPath(ctx, x + 2, y + 5, w, h, 10);
  ctx.fillStyle = 'rgba(36, 21, 12, 0.35)';
  ctx.fill();

  // Dark walnut counter block
  roundRectPath(ctx, x, y, w, h, 10);
  ctx.fillStyle = '#4A2B18';
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#24150C';
  ctx.stroke();

  // Brass counter trim
  ctx.fillStyle = '#D4A34C';
  ctx.fillRect(x + 8, y + h - 8, w - 16, 2);

  // Espresso / Siphon machine (left)
  drawPixelRect(ctx, x + 16, y + 12, 28, 34, '#24150C');
  drawPixelRect(ctx, x + 18, y + 14, 24, 30, '#8A4B35');
  drawPixelRect(ctx, x + 20, y + 16, 20, 12, '#D8B584');
  drawPixelRect(ctx, x + 22, y + 32, 16, 10, '#3B2416');
  // Gauge dot
  drawPixelRect(ctx, x + 28, y + 20, 4, 4, '#FAF3E3');
  // Rising espresso steam
  const sy = Math.floor(timeSec * 2) % 4;
  drawPixelRect(ctx, x + 27, y + 4 - sy, 2, 2, 'rgba(255, 245, 224, 0.72)');
  drawPixelRect(ctx, x + 33, y + 7 - sy, 2, 2, 'rgba(255, 245, 224, 0.5)');

  // Retro register (right)
  drawPixelRect(ctx, x + w - 46, y + 18, 30, 28, '#24150C');
  drawPixelRect(ctx, x + w - 44, y + 24, 26, 20, '#B5894B');
  drawPixelRect(ctx, x + w - 42, y + 14, 16, 10, '#3B2416');
  drawPixelRect(ctx, x + w - 40, y + 16, 12, 6, '#B8DCBE');
  drawPixelRect(ctx, x + w - 40, y + 29, 18, 4, '#F6E8CC');
  drawPixelRect(ctx, x + w - 40, y + 36, 18, 4, '#6E3F22');

  // Sign text
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FAF3E3';
  ctx.font = '700 13px "DotGothic16", "Zen Maru Gothic", monospace';
  ctx.fillText('厨房・お会計レジ', x + w / 2, y + 31);
  ctx.fillStyle = '#E5C68A';
  ctx.font = '700 9px "DotGothic16", monospace';
  ctx.fillText('☕ ESPRESSO & REGISTER', x + w / 2, y + 46);
}

function drawTakeoutArea(
  ctx: CanvasRenderingContext2D,
  isSeatSelectMode: boolean,
  pulse: number,
): void {
  const tr = TAKEOUT_RECT;

  if (isSeatSelectMode) {
    roundRectPath(ctx, tr.x - 4, tr.y - 4, tr.w + 8, tr.h + 8, 15);
    ctx.fillStyle = `rgba(38, 160, 181, ${(0.22 + pulse * 0.22).toFixed(2)})`;
    ctx.fill();
  }

  const fillTop = isSeatSelectMode
    ? pulse > 0.5
      ? '#D4F0F3'
      : '#BCE6EB'
    : '#FAF0DC';
  const fillEdge = isSeatSelectMode ? '#1A6675' : '#A67A4B';
  const stroke = isSeatSelectMode ? '#125461' : '#4A2E1B';

  drawWoodTabletop(ctx, tr.x, tr.y, tr.w, tr.h, 12, fillTop, fillEdge, stroke, isSeatSelectMode ? 2.8 : 2.2, false);

  // Cute pixel takeout paper bag icon
  const bx = tr.x + 18;
  const by = tr.y + 24;
  drawPixelRect(ctx, bx + 5, by - 4, 12, 5, '#6E3F22');
  drawPixelRect(ctx, bx + 7, by - 2, 8, 3, fillTop);
  drawPixelRect(ctx, bx, by + 1, 22, 26, '#3B2416');
  drawPixelRect(ctx, bx + 2, by + 3, 18, 22, '#D59A5B');
  drawPixelRect(ctx, bx + 2, by + 3, 18, 4, '#E8B87E');
  drawPixelRect(ctx, bx + 8, by + 11, 6, 6, '#6E3F22');

  // Takeout coffee cup next to bag
  drawPixelRect(ctx, bx + 26, by + 8, 12, 18, '#3B2416');
  drawPixelRect(ctx, bx + 28, by + 10, 8, 14, '#FAF3E3');
  drawPixelRect(ctx, bx + 28, by + 14, 8, 5, '#8C5332');
  drawPixelRect(ctx, bx + 25, by + 6, 14, 4, '#593620');

  ctx.textAlign = 'left';
  ctx.fillStyle = isSeatSelectMode ? '#0F4C5C' : '#3B2416';
  ctx.font = '700 17px "DotGothic16", "Zen Maru Gothic", monospace';
  ctx.fillText('持ち帰り（レジ横）', tr.x + 68, tr.y + 40);

  ctx.fillStyle = isSeatSelectMode ? '#146273' : '#7D4D28';
  ctx.font = '700 11px "Zen Maru Gothic", sans-serif';
  ctx.fillText(
    isSeatSelectMode ? '▶ タップして持ち帰りで確定' : 'テイクアウト受付トレイ',
    tr.x + 68,
    tr.y + 62,
  );
}

export function renderCafeCanvas(
  ctx: CanvasRenderingContext2D,
  state: GameState,
): void {
  if (!staticBgCanvas) {
    staticBgCanvas = drawStaticBackground();
  }

  const isSeatSelectMode = state.selectedQueueCustomerId !== null;
  const timeSec = performance.now() / 1000;
  const pulse = (Math.sin(timeSec * 5.2) + 1) / 2;

  ctx.clearRect(0, 0, FLOOR_LOGICAL_WIDTH, FLOOR_LOGICAL_HEIGHT);

  // Draw cached warm wood floor & café room
  ctx.drawImage(staticBgCanvas, 0, 0);

  // Header sign text
  ctx.textAlign = 'left';
  ctx.fillStyle = isSeatSelectMode ? '#7DE3F0' : '#FAF3E3';
  ctx.font = '700 13px "DotGothic16", "Zen Maru Gothic", monospace';
  ctx.fillText(
    isSeatSelectMode
      ? '▶ 座席選択モード：青く光る空席か持ち帰りをタップ！'
      : '☕ 店内フロア（全18席 · 左の客を選ぶと空席が光ります）',
    18,
    24,
  );

  // Kitchen & Register
  drawKitchenCounter(ctx, timeSec);

  // Takeout counter
  drawTakeoutArea(ctx, isSeatSelectMode, pulse);

  // Seats
  for (const seat of state.seats) {
    if (seat.kind === 'solo') drawSoloSeat(ctx, seat, isSeatSelectMode, pulse, timeSec);
    else drawFourSeatTable(ctx, seat, isSeatSelectMode, pulse, timeSec);
  }

  // Lightweight time-of-day café lighting tint (single flat overlay)
  const period = getTimePeriod(state.currentMinute);
  if (period.id === 'morning') {
    ctx.fillStyle = 'rgba(255, 250, 224, 0.06)';
    ctx.fillRect(0, 42, FLOOR_LOGICAL_WIDTH, FLOOR_LOGICAL_HEIGHT - 42);
  } else if (period.id === 'cafe') {
    ctx.fillStyle = 'rgba(245, 178, 86, 0.07)';
    ctx.fillRect(0, 42, FLOOR_LOGICAL_WIDTH, FLOOR_LOGICAL_HEIGHT - 42);
  } else if (period.id === 'evening' || period.id === 'closed') {
    ctx.fillStyle = 'rgba(92, 42, 18, 0.14)';
    ctx.fillRect(0, 42, FLOOR_LOGICAL_WIDTH, FLOOR_LOGICAL_HEIGHT - 42);
  }
}
