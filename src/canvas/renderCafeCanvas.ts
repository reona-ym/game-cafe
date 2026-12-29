import { GameState, Seat } from '../types/simulation';
import { getTimePeriod, partyLabel } from '../engine/simulationEngine';

export const FLOOR_LOGICAL_WIDTH = 420;
export const FLOOR_LOGICAL_HEIGHT = 460;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const KITCHEN_RECT: Rect = { x: 14, y: 44, w: 186, h: 68 };
const TAKEOUT_RECT: Rect = { x: 214, y: 44, w: 192, h: 68 };

const SEAT_RECTS: Record<string, Rect> = {
  // 6 Solo seats in a clean 3x2 grid (122w x 68h each, 13px gaps)
  S1: { x: 14, y: 142, w: 122, h: 68 },
  S2: { x: 149, y: 142, w: 122, h: 68 },
  S3: { x: 284, y: 142, w: 122, h: 68 },
  S4: { x: 14, y: 224, w: 122, h: 68 },
  S5: { x: 149, y: 224, w: 122, h: 68 },
  S6: { x: 284, y: 224, w: 122, h: 68 },

  // 3 Four-seat tables in a spacious bottom row (122w x 92h each)
  T4_A: { x: 14, y: 342, w: 122, h: 92 },
  T4_B: { x: 149, y: 342, w: 122, h: 92 },
  T4_C: { x: 284, y: 342, w: 122, h: 92 },
};

const CUSTOMER_PALETTES = [
  { hair: '#3B2314', shirt: '#3F7D58', skin: '#F6D5B0' },
  { hair: '#6B3E26', shirt: '#C95A3A', skin: '#F5CEA8' },
  { hair: '#2D2926', shirt: '#3F6A8A', skin: '#F7D8B6' },
  { hair: '#7D4F2D', shirt: '#B5832E', skin: '#F4CCB0' },
  { hair: '#4A2C2A', shirt: '#7A4E70', skin: '#F8DCC0' },
];

// Cached static wood floor & café room backdrop (rebuilt if logical size changes)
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
  drawPixelRect(ctx, x - 2, y + 16, 18, 5, 'rgba(43, 27, 18, 0.25)');
  drawPixelRect(ctx, x + 1, y - 3, 12, 11, '#2E5A35');
  drawPixelRect(ctx, x - 2, y + 0, 18, 8, '#3D7344');
  drawPixelRect(ctx, x + 0, y - 6, 10, 6, '#4F8C56');
  drawPixelRect(ctx, x + 6, y - 5, 8, 6, '#3D7344');
  drawPixelRect(ctx, x + 3, y - 3, 5, 3, '#6CAE6E');
  drawPixelRect(ctx, x + 1, y + 8, 12, 4, '#B55B3A');
  drawPixelRect(ctx, x + 2, y + 12, 10, 6, '#9A472B');
  drawPixelRect(ctx, x + 3, y + 12, 3, 5, '#C46C49');
  drawPixelRect(ctx, x + 1, y + 8, 12, 1, '#D17E5C');
}

function drawPixelCupOnTable(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  withPlate = false,
  steamPhase = 0,
): void {
  drawPixelRect(ctx, x - 1, y + 6, 12, 4, '#3B2416');
  drawPixelRect(ctx, x, y + 6, 10, 3, '#EEDEC0');
  drawPixelRect(ctx, x + 1, y + 1, 8, 6, '#3B2416');
  drawPixelRect(ctx, x + 2, y + 2, 6, 4, '#FAF3E3');
  drawPixelRect(ctx, x + 2, y + 2, 6, 2, '#5C3218');
  drawPixelRect(ctx, x + 9, y + 3, 2, 2, '#3B2416');
  if (withPlate) {
    drawPixelRect(ctx, x + 13, y + 5, 10, 5, '#3B2416');
    drawPixelRect(ctx, x + 14, y + 6, 8, 3, '#F6EBDA');
    drawPixelRect(ctx, x + 15, y + 3, 6, 4, '#F6DF90');
    drawPixelRect(ctx, x + 15, y + 2, 6, 2, '#C87828');
  }
  const sy = Math.floor(steamPhase) % 3;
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
  const x = Math.round(cx - 7);
  const y = Math.round(cy - 7);

  drawPixelRect(ctx, x + 1, y + 12, 12, 3, 'rgba(43, 27, 18, 0.25)');
  drawPixelRect(ctx, x + 1, y + 9, 12, 5, '#2B1B12');
  drawPixelRect(ctx, x + 2, y + 10, 10, 3, pal.shirt);
  drawPixelRect(ctx, x + 2, y + 1, 10, 9, '#2B1B12');
  drawPixelRect(ctx, x + 3, y + 2, 8, facing === 'down' ? 3 : 7, pal.hair);
  if (facing === 'down') {
    drawPixelRect(ctx, x + 3, y + 5, 8, 4, pal.skin);
    drawPixelRect(ctx, x + 4, y + 6, 2, 2, '#2B1B12');
    drawPixelRect(ctx, x + 8, y + 6, 2, 2, '#2B1B12');
  } else {
    drawPixelRect(ctx, x + 4, y + 3, 4, 2, 'rgba(255, 232, 200, 0.2)');
    drawPixelRect(ctx, x + 5, y + 10, 4, 1, '#FAF3E3');
  }
}

function drawStaticBackground(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = FLOOR_LOGICAL_WIDTH;
  c.height = FLOOR_LOGICAL_HEIGHT;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  // Base warm oak wood planks
  const plankH = 24;
  const plankW = 84;
  const woodColors = ['#C89F72', '#C19668', '#CEA579', '#BC9062', '#C69B6E'];
  for (let row = 0; row * plankH < FLOOR_LOGICAL_HEIGHT; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 42;
    for (let col = -1; col * plankW + offset < FLOOR_LOGICAL_WIDTH; col++) {
      const x = col * plankW + offset;
      const tone = woodColors[(row * 7 + col * 3 + 100) % woodColors.length];
      ctx.fillStyle = tone;
      ctx.fillRect(x, y, plankW, plankH);

      ctx.fillStyle = 'rgba(92, 54, 24, 0.08)';
      ctx.fillRect(x + 8, y + 6, plankW - 22, 1);
      ctx.fillRect(x + 18, y + 14, plankW - 30, 1);
      ctx.fillStyle = 'rgba(255, 240, 210, 0.14)';
      ctx.fillRect(x + 4, y + 2, plankW - 14, 1);

      ctx.strokeStyle = 'rgba(74, 42, 20, 0.24)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, plankW, plankH);
    }
  }

  // Woven retro rug under the 4-seat table row
  roundRectPath(ctx, 8, 325, 404, 125, 12);
  ctx.fillStyle = '#9D4634';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#6B2A1E';
  ctx.stroke();

  roundRectPath(ctx, 14, 331, 392, 113, 8);
  ctx.strokeStyle = 'rgba(246, 224, 178, 0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Small decorative plants near corners
  drawPixelPlant(ctx, 394, 118);
  drawPixelPlant(ctx, 8, 118);

  // Top dark walnut header molding bar
  ctx.fillStyle = '#3B2416';
  ctx.fillRect(0, 0, FLOOR_LOGICAL_WIDTH, 34);
  ctx.fillStyle = '#593620';
  ctx.fillRect(0, 29, FLOOR_LOGICAL_WIDTH, 2);
  ctx.fillStyle = '#D4A34C';
  ctx.fillRect(0, 31, FLOOR_LOGICAL_WIDTH, 2);
  ctx.fillStyle = '#24150C';
  ctx.fillRect(0, 33, FLOOR_LOGICAL_WIDTH, 2);

  // Outer room walnut border
  ctx.strokeStyle = '#3B2416';
  ctx.lineWidth = 6;
  ctx.strokeRect(0, 0, FLOOR_LOGICAL_WIDTH, FLOOR_LOGICAL_HEIGHT);

  // Section badge: Solo seats
  ctx.fillStyle = 'rgba(59, 36, 22, 0.78)';
  roundRectPath(ctx, 152, 119, 116, 17, 5);
  ctx.fill();
  ctx.strokeStyle = '#D4A34C';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FAF3E3';
  ctx.font = '700 10px "DotGothic16", "Zen Maru Gothic", monospace';
  ctx.fillText('▼ 1人席（6席）', 210, 131);

  // Section badge: 4-seat tables
  ctx.fillStyle = 'rgba(59, 36, 22, 0.78)';
  roundRectPath(ctx, 124, 305, 172, 17, 5);
  ctx.fill();
  ctx.strokeStyle = '#D4A34C';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#FAF3E3';
  ctx.font = '700 10px "DotGothic16", "Zen Maru Gothic", monospace';
  ctx.fillText('▼ テーブル席（4人掛け×3）', 210, 317);

  // Subtle WELCOME mat at center bottom above rug edge? Better right between kitchen & takeout? No, tiny & crisp inside top-right corner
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
  roundRectPath(ctx, x + 2, y + 4, w, h, radius);
  ctx.fillStyle = 'rgba(36, 21, 12, 0.3)';
  ctx.fill();

  roundRectPath(ctx, x, y + 3, w, h - 1, radius);
  ctx.fillStyle = fillEdge;
  ctx.fill();

  roundRectPath(ctx, x, y, w, h - 2, radius);
  ctx.fillStyle = fillTop;
  ctx.fill();

  if (showWoodGrain) {
    ctx.save();
    roundRectPath(ctx, x + 3, y + 3, w - 6, h - 8, Math.max(2, radius - 2));
    ctx.clip();
    ctx.fillStyle = 'rgba(92, 54, 24, 0.1)';
    ctx.fillRect(x + 8, y + 14, w - 22, 2);
    ctx.fillRect(x + 14, y + h * 0.56, w - 28, 1.5);
    ctx.fillRect(x + 10, y + h - 18, w - 22, 1.5);
    ctx.restore();
  }

  roundRectPath(ctx, x, y, w, h - 2, radius);
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = strokeColor;
  ctx.stroke();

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
  ctx.lineWidth = 1.5;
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

  if (isSeatSelectMode && !isOcc) {
    roundRectPath(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 12);
    ctx.fillStyle = `rgba(38, 160, 181, ${(0.24 + pulse * 0.2).toFixed(2)})`;
    ctx.fill();
  }

  // Stool at bottom center
  drawChair(ctx, r.x + r.w / 2 - 14, r.y + r.h - 4, 28, 10, stoolColor, '#3B2416');

  // Table surface
  drawWoodTabletop(
    ctx,
    r.x,
    r.y,
    r.w,
    r.h,
    10,
    fillTop,
    fillEdge,
    stroke,
    lineWidth,
    !isSeatSelectMode || isOcc,
  );

  // Label badge (top-left)
  ctx.fillStyle = isSeatSelectMode && !isOcc ? '#145866' : '#4A2E1B';
  roundRectPath(ctx, r.x + 7, r.y + 6, 48, 15, 4);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FAF3E3';
  ctx.font = '700 10px "DotGothic16", monospace';
  ctx.fillText(seat.label, r.x + 31, r.y + 17);

  if (!isOcc) {
    if (!isSeatSelectMode) {
      drawPixelMenuStand(ctx, r.x + r.w - 19, r.y + 8);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = isSeatSelectMode ? '#0F4C5C' : '#3E6B47';
    ctx.font = '700 16px "DotGothic16", "Zen Maru Gothic", monospace';
    ctx.fillText(isSeatSelectMode ? '▶ タップ' : '空席', r.x + r.w / 2, r.y + 44);

    if (isSeatSelectMode) {
      const sp = pulse > 0.5 ? '#FFFFFF' : '#E0F7FA';
      drawPixelRect(ctx, r.x + r.w - 14, r.y + 7, 4, 4, sp);
      drawPixelRect(ctx, r.x + r.w - 16, r.y + 9, 8, 1, sp);
    }
  } else if (seat.occupiedBy) {
    const mins = Math.max(1, Math.ceil(seat.occupiedBy.remainingStayMinutes));
    const ratio = seat.occupiedBy.remainingStayMinutes / seat.occupiedBy.totalStayMinutes;
    const pCount = seat.occupiedBy.partySize;

    drawPixelCupOnTable(
      ctx,
      r.x + r.w - 28,
      r.y + 18,
      false,
      timeSec * 1.4 + seat.occupiedBy.customerId,
    );
    drawPixelCustomerSprite(ctx, r.x + r.w / 2, r.y + r.h - 2, seat.occupiedBy.customerId, 'up');

    ctx.textAlign = 'left';
    ctx.fillStyle = '#3B2416';
    ctx.font = '700 13px "DotGothic16", monospace';
    ctx.fillText(pCount > 1 ? `${pCount}人 残${mins}分` : `残${mins}分`, r.x + 10, r.y + 39);

    drawProgressBar(ctx, r.x + 10, r.y + r.h - 20, r.w - 20, 8, ratio, '#EADCC2', '#C98A32');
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

  if (isSeatSelectMode && !isOcc) {
    roundRectPath(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 14);
    ctx.fillStyle = `rgba(38, 160, 181, ${(0.24 + pulse * 0.2).toFixed(2)})`;
    ctx.fill();
  }

  // 4 chairs (2 top, 2 bottom)
  const chairs: Array<{ cx: number; cy: number }> = [
    { cx: r.x + 16, cy: r.y - 9 },
    { cx: r.x + r.w - 46, cy: r.y - 9 },
    { cx: r.x + 16, cy: r.y + r.h - 2 },
    { cx: r.x + r.w - 46, cy: r.y + r.h - 2 },
  ];

  // Top chairs + seated customers behind table
  chairs.slice(0, 2).forEach((c, idx) => {
    drawChair(ctx, c.cx, c.cy, 30, 11, chairFill, '#2B1B12');
    if (isOcc && seat.occupiedBy && idx < partySize) {
      drawPixelCustomerSprite(
        ctx,
        c.cx + 15,
        c.cy + 1,
        seat.occupiedBy.customerId + idx * 3,
        'down',
      );
    }
  });

  // Tabletop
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

  // Subtle table runner
  if (!(isSeatSelectMode && !isOcc)) {
    const runX = r.x + 10;
    const runY = r.y + 30;
    const runW = r.w - 20;
    ctx.fillStyle = 'rgba(250, 243, 227, 0.42)';
    ctx.fillRect(runX, runY, runW, 34);
    ctx.fillStyle = 'rgba(142, 50, 38, 0.25)';
    ctx.fillRect(runX, runY, runW, 2);
    ctx.fillRect(runX, runY + 32, runW, 2);
  }

  // Table name badge
  ctx.fillStyle = isSeatSelectMode && !isOcc ? '#145866' : '#3B2416';
  roundRectPath(ctx, r.x + 8, r.y + 8, 56, 17, 4);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FAF3E3';
  ctx.font = '700 10px "DotGothic16", "Zen Maru Gothic", monospace';
  ctx.fillText(seat.label, r.x + 36, r.y + 20);

  if (!isOcc) {
    if (!isSeatSelectMode) {
      drawPixelMenuStand(ctx, r.x + r.w - 20, r.y + 9);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = isSeatSelectMode ? '#0F4C5C' : '#2B1B12';
    ctx.font = '700 17px "DotGothic16", "Zen Maru Gothic", monospace';
    ctx.fillText(isSeatSelectMode ? '▶ タップ' : '空席', r.x + r.w / 2, r.y + 52);

    ctx.fillStyle = isSeatSelectMode ? '#146273' : '#5C3D28';
    ctx.font = '700 10px "Zen Maru Gothic", sans-serif';
    ctx.fillText(isSeatSelectMode ? 'この席へ案内' : '1〜4人組', r.x + r.w / 2, r.y + 72);

    if (isSeatSelectMode) {
      const sp = pulse > 0.5 ? '#FFFFFF' : '#E0F7FA';
      drawPixelRect(ctx, r.x + r.w - 15, r.y + 9, 4, 4, sp);
      drawPixelRect(ctx, r.x + r.w - 17, r.y + 11, 8, 1, sp);
    }
  } else if (seat.occupiedBy) {
    const mins = Math.max(1, Math.ceil(seat.occupiedBy.remainingStayMinutes));
    const ratio = seat.occupiedBy.remainingStayMinutes / seat.occupiedBy.totalStayMinutes;

    drawPixelCupOnTable(
      ctx,
      r.x + r.w - 32,
      r.y + 10,
      false,
      timeSec * 1.4 + seat.occupiedBy.customerId,
    );

    ctx.textAlign = 'center';
    ctx.fillStyle = '#2B1B12';
    ctx.font = '700 14px "DotGothic16", monospace';
    ctx.fillText(partyLabel(seat.occupiedBy.partySize), r.x + r.w / 2, r.y + 44);
    ctx.font = '700 13px "DotGothic16", monospace';
    ctx.fillStyle = '#4A2E1B';
    ctx.fillText(`残${mins}分`, r.x + r.w / 2, r.y + 61);

    drawProgressBar(ctx, r.x + 12, r.y + r.h - 20, r.w - 24, 9, ratio, '#EADCC2', '#C98A32');
  }

  // Bottom chairs + seated customers in front of table edge
  chairs.slice(2, 4).forEach((c, idx) => {
    const memberIdx = idx + 2;
    drawChair(ctx, c.cx, c.cy, 30, 11, chairFill, '#2B1B12');
    if (isOcc && seat.occupiedBy && memberIdx < partySize) {
      drawPixelCustomerSprite(
        ctx,
        c.cx + 15,
        c.cy - 1,
        seat.occupiedBy.customerId + memberIdx * 3,
        'up',
      );
    }
  });
}

function drawKitchenCounter(ctx: CanvasRenderingContext2D, timeSec: number): void {
  const { x, y, w, h } = KITCHEN_RECT;

  roundRectPath(ctx, x + 2, y + 4, w, h, 10);
  ctx.fillStyle = 'rgba(36, 21, 12, 0.35)';
  ctx.fill();

  roundRectPath(ctx, x, y, w, h, 10);
  ctx.fillStyle = '#4A2B18';
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#24150C';
  ctx.stroke();

  ctx.fillStyle = '#D4A34C';
  ctx.fillRect(x + 8, y + h - 8, w - 16, 2);

  // Espresso machine (left)
  drawPixelRect(ctx, x + 10, y + 14, 24, 30, '#24150C');
  drawPixelRect(ctx, x + 12, y + 16, 20, 26, '#8A4B35');
  drawPixelRect(ctx, x + 14, y + 18, 16, 10, '#D8B584');
  drawPixelRect(ctx, x + 16, y + 31, 12, 8, '#3B2416');
  drawPixelRect(ctx, x + 20, y + 21, 4, 3, '#FAF3E3');
  const sy = Math.floor(timeSec * 2) % 4;
  drawPixelRect(ctx, x + 19, y + 7 - sy, 2, 2, 'rgba(255, 245, 224, 0.72)');
  drawPixelRect(ctx, x + 24, y + 9 - sy, 2, 2, 'rgba(255, 245, 224, 0.5)');

  // Retro register (right)
  drawPixelRect(ctx, x + w - 34, y + 20, 24, 24, '#24150C');
  drawPixelRect(ctx, x + w - 32, y + 24, 20, 18, '#B5894B');
  drawPixelRect(ctx, x + w - 30, y + 16, 13, 9, '#3B2416');
  drawPixelRect(ctx, x + w - 28, y + 18, 9, 5, '#B8DCBE');
  drawPixelRect(ctx, x + w - 29, y + 29, 14, 3, '#F6E8CC');
  drawPixelRect(ctx, x + w - 29, y + 35, 14, 3, '#6E3F22');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FAF3E3';
  ctx.font = '700 13px "DotGothic16", "Zen Maru Gothic", monospace';
  ctx.fillText('厨房・レジ', x + w / 2, y + 33);
  ctx.fillStyle = '#E5C68A';
  ctx.font = '700 9px "DotGothic16", monospace';
  ctx.fillText('ESPRESSO', x + w / 2, y + 48);
}

function drawTakeoutArea(
  ctx: CanvasRenderingContext2D,
  isSeatSelectMode: boolean,
  pulse: number,
): void {
  const tr = TAKEOUT_RECT;

  if (isSeatSelectMode) {
    roundRectPath(ctx, tr.x - 3, tr.y - 3, tr.w + 6, tr.h + 6, 14);
    ctx.fillStyle = `rgba(38, 160, 181, ${(0.24 + pulse * 0.22).toFixed(2)})`;
    ctx.fill();
  }

  const fillTop = isSeatSelectMode
    ? pulse > 0.5
      ? '#D4F0F3'
      : '#BCE6EB'
    : '#FAF0DC';
  const fillEdge = isSeatSelectMode ? '#1A6675' : '#A67A4B';
  const stroke = isSeatSelectMode ? '#125461' : '#4A2E1B';

  drawWoodTabletop(
    ctx,
    tr.x,
    tr.y,
    tr.w,
    tr.h,
    12,
    fillTop,
    fillEdge,
    stroke,
    isSeatSelectMode ? 2.8 : 2.2,
    false,
  );

  // Cute pixel takeout bag icon
  const bx = tr.x + 14;
  const by = tr.y + 20;
  drawPixelRect(ctx, bx + 4, by - 4, 11, 5, '#6E3F22');
  drawPixelRect(ctx, bx + 6, by - 2, 7, 3, fillTop);
  drawPixelRect(ctx, bx, by + 1, 19, 24, '#3B2416');
  drawPixelRect(ctx, bx + 2, by + 3, 15, 20, '#D59A5B');
  drawPixelRect(ctx, bx + 2, by + 3, 15, 4, '#E8B87E');
  drawPixelRect(ctx, bx + 7, by + 10, 5, 5, '#6E3F22');

  // Takeout cup next to bag
  drawPixelRect(ctx, bx + 23, by + 7, 11, 18, '#3B2416');
  drawPixelRect(ctx, bx + 25, by + 9, 7, 14, '#FAF3E3');
  drawPixelRect(ctx, bx + 25, by + 13, 7, 5, '#8C5332');
  drawPixelRect(ctx, bx + 22, by + 5, 13, 4, '#593620');

  ctx.textAlign = 'left';
  ctx.fillStyle = isSeatSelectMode ? '#0F4C5C' : '#3B2416';
  ctx.font = '700 17px "DotGothic16", "Zen Maru Gothic", monospace';
  ctx.fillText('持ち帰り', tr.x + 56, tr.y + 32);

  ctx.fillStyle = isSeatSelectMode ? '#146273' : '#7D4D28';
  ctx.font = '700 11px "Zen Maru Gothic", sans-serif';
  ctx.fillText(isSeatSelectMode ? '▶ タップで確定' : 'レジ横受付トレイ', tr.x + 56, tr.y + 52);
}

function drawMobileFoodTruckScene(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  timeSec: number,
): void {
  // Plaza brick/cobblestone backdrop
  ctx.fillStyle = '#B9A489';
  ctx.fillRect(0, 34, FLOOR_LOGICAL_WIDTH, FLOOR_LOGICAL_HEIGHT - 34);
  for (let row = 0; row < 20; row++) {
    const y = 34 + row * 22;
    const off = (row % 2) * 24;
    for (let col = -1; col < 10; col++) {
      const x = col * 48 + off;
      const shade = (row * 5 + col * 3 + 100) % 3;
      ctx.fillStyle = shade === 0 ? '#C9B59B' : shade === 1 ? '#BEA98E' : '#C3AF95';
      ctx.fillRect(x + 1, y + 1, 46, 20);
      ctx.strokeStyle = 'rgba(74, 52, 34, 0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, 48, 22);
    }
  }

  // Subtle green planter bushes in background
  drawPixelPlant(ctx, 18, 290);
  drawPixelPlant(ctx, 386, 290);

  // Header molding bar
  ctx.fillStyle = '#3B2416';
  ctx.fillRect(0, 0, FLOOR_LOGICAL_WIDTH, 34);
  ctx.fillStyle = '#593620';
  ctx.fillRect(0, 29, FLOOR_LOGICAL_WIDTH, 2);
  ctx.fillStyle = '#D4A34C';
  ctx.fillRect(0, 31, FLOOR_LOGICAL_WIDTH, 2);
  ctx.fillStyle = '#24150C';
  ctx.fillRect(0, 33, FLOOR_LOGICAL_WIDTH, 2);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#F8DA8A';
  ctx.font = '700 12px "DotGothic16", "Zen Maru Gothic", monospace';
  ctx.fillText(
    `移動販売 Day ${state.day}/3 · 11:00〜16:00`,
    FLOOR_LOGICAL_WIDTH / 2,
    21,
  );

  // Soft ground shadow under food truck
  roundRectPath(ctx, 26, 240, 368, 26, 12);
  ctx.fillStyle = 'rgba(36, 21, 12, 0.28)';
  ctx.fill();

  // Food truck body (retro cream & coffee-brown van)
  roundRectPath(ctx, 34, 68, 352, 180, 14);
  ctx.fillStyle = '#FAF0DC';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#3B2416';
  ctx.stroke();

  // Lower coffee-brown skirt stripe
  roundRectPath(ctx, 35, 194, 350, 52, 12);
  ctx.fillStyle = '#6E3F22';
  ctx.fill();
  ctx.fillStyle = '#D4A34C';
  ctx.fillRect(36, 192, 348, 5);
  ctx.fillStyle = '#3B2416';
  ctx.fillRect(36, 197, 348, 2);

  // Side cab accent window (right side)
  roundRectPath(ctx, 326, 114, 48, 66, 8);
  ctx.fillStyle = '#9EC4CC';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#3B2416';
  ctx.stroke();
  // Diagonal glass shine
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(334, 122, 10, 40);
  ctx.fillRect(348, 122, 4, 24);

  // Roof signboard
  roundRectPath(ctx, 84, 48, 252, 26, 6);
  ctx.fillStyle = '#4A2E1B';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#24150C';
  ctx.stroke();
  ctx.fillStyle = '#FAF3E3';
  ctx.font = '700 13px "DotGothic16", "Zen Maru Gothic", monospace';
  ctx.fillText('☕ 純喫茶ワーク 移動販売号', 210, 66);

  // Service window opening
  roundRectPath(ctx, 50, 104, 264, 82, 8);
  ctx.fillStyle = '#3A2315';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#24150C';
  ctx.stroke();

  // Warm interior glow
  ctx.fillStyle = '#5B3821';
  ctx.fillRect(54, 108, 256, 74);

  // Espresso machine inside truck window
  drawPixelRect(ctx, 68, 128, 30, 38, '#24150C');
  drawPixelRect(ctx, 70, 130, 26, 34, '#9A543B');
  drawPixelRect(ctx, 73, 133, 20, 12, '#DFBC8B');
  drawPixelRect(ctx, 76, 148, 14, 10, '#3B2416');
  const sy = Math.floor(timeSec * 2) % 4;
  drawPixelRect(ctx, 79, 120 - sy, 3, 3, 'rgba(255, 245, 224, 0.78)');
  drawPixelRect(ctx, 85, 117 - sy, 2, 2, 'rgba(255, 245, 224, 0.56)');

  // Pixel barista standing at counter
  drawPixelCustomerSprite(ctx, 182, 152, 2, 'down');
  // White apron accent
  drawPixelRect(ctx, 177, 156, 10, 8, '#FAF3E3');

  // Takeout bag & cup on pickup ledge
  const ledgeY = 178;
  roundRectPath(ctx, 44, ledgeY, 276, 14, 4);
  ctx.fillStyle = '#D9B182';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#3B2416';
  ctx.stroke();

  drawPixelCupOnTable(ctx, 124, 162, false, timeSec * 1.5);
  // Takeout bag
  drawPixelRect(ctx, 268, 154, 18, 24, '#3B2416');
  drawPixelRect(ctx, 270, 156, 14, 20, '#D59A5B');
  drawPixelRect(ctx, 270, 156, 14, 4, '#E8B87E');
  drawPixelRect(ctx, 275, 163, 4, 4, '#6E3F22');

  // Hanging chalkboard inside window right side
  roundRectPath(ctx, 210, 114, 46, 52, 4);
  ctx.fillStyle = '#2B4031';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#C99C54';
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FAF3E3';
  ctx.font = '700 8px "DotGothic16", monospace';
  ctx.fillText('MENU', 233, 126);
  ctx.fillStyle = '#F8DA8A';
  ctx.fillText(`飲料${state.unlockedDrinks.length}種`, 233, 140);
  ctx.fillStyle = '#DCECE0';
  ctx.fillText(
    state.unlockedSizes.length === 1 ? 'M固定' : 'S/M/L',
    233,
    152,
  );
  ctx.fillText(state.unlockedOptions ? 'OPあり' : 'OPなし', 233, 162);

  // Striped retro awning over service window
  const stripeCount = 10;
  const awningX = 42;
  const awningY = 82;
  const awningW = 280;
  const sw = awningW / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#A8422E' : '#FAF3E3';
    ctx.fillRect(awningX + i * sw, awningY, sw + 0.5, 24);
    ctx.beginPath();
    ctx.arc(awningX + i * sw + sw / 2, awningY + 24, sw / 2, 0, Math.PI);
    ctx.fill();
  }
  ctx.strokeStyle = '#3B2416';
  ctx.lineWidth = 2;
  ctx.strokeRect(awningX, awningY, awningW, 24);

  // Truck emblem on brown skirt
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F8DA8A';
  ctx.font = '700 12px "DotGothic16", "Zen Maru Gothic", monospace';
  ctx.fillText('TAKEOUT ONLY · 持ち帰り専用', 210, 224);

  // Two retro truck wheels
  const wheelXs = [108, 304];
  for (const wx of wheelXs) {
    ctx.beginPath();
    ctx.arc(wx, 248, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#2B1B12';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(wx, 248, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#E5D3B3';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(wx, 248, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#6E3F22';
    ctx.fill();
  }

  // Lower Roped-off Menu & Rule Card
  roundRectPath(ctx, 22, 294, 376, 146, 14);
  ctx.fillStyle = '#FAF3E3';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#4A2E1B';
  ctx.stroke();

  roundRectPath(ctx, 30, 302, 360, 130, 9);
  ctx.strokeStyle = '#C9B18C';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Title strip inside card
  roundRectPath(ctx, 96, 314, 228, 22, 6);
  ctx.fillStyle = '#4A2E1B';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FAF3E3';
  ctx.font = '700 12px "DotGothic16", "Zen Maru Gothic", monospace';
  ctx.fillText('本日の提供メニュー', 210, 329);

  // Drink tags
  const drinkLabels: Record<string, string> = {
    blend: 'ブレンド',
    latte: 'カフェラテ',
    earlgrey: 'アールグレイ',
    milktea: 'ミルクティー',
  };
  const unlockedDrinkText = state.unlockedDrinks.map((d) => drinkLabels[d] ?? d).join(' / ');
  const sizeText = state.unlockedSizes.length === 1 ? 'Mサイズ固定' : 'S・M・Lサイズ';
  const optText = state.unlockedOptions ? '砂糖・ミルク・はちみつ' : 'なし（Day 2で開放）';

  ctx.textAlign = 'left';
  ctx.fillStyle = '#3B2416';
  ctx.font = '700 13px "Zen Maru Gothic", sans-serif';
  ctx.fillText(`ドリンク：${unlockedDrinkText}`, 48, 360);
  ctx.fillText(`サイズ　：${sizeText}`, 48, 381);
  ctx.fillText(`ＯＰ　　：${optText}`, 48, 402);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#8E3226';
  ctx.font = '700 11px "DotGothic16", "Zen Maru Gothic", monospace';
  ctx.fillText('※ 店内席・軽食は準備中（移動販売編）', 210, 424);

  // Outer walnut frame
  ctx.strokeStyle = '#3B2416';
  ctx.lineWidth = 6;
  ctx.strokeRect(0, 0, FLOOR_LOGICAL_WIDTH, FLOOR_LOGICAL_HEIGHT);

  // Subtle time-of-day warmth overlay
  const period = getTimePeriod(state.currentMinute);
  if (period.id === 'cafe' || period.id === 'closed') {
    ctx.fillStyle = 'rgba(235, 154, 62, 0.08)';
    ctx.fillRect(0, 35, FLOOR_LOGICAL_WIDTH, FLOOR_LOGICAL_HEIGHT - 35);
  }
}

export function renderCafeCanvas(
  ctx: CanvasRenderingContext2D,
  state: GameState,
): void {
  const timeSec = performance.now() / 1000;
  ctx.clearRect(0, 0, FLOOR_LOGICAL_WIDTH, FLOOR_LOGICAL_HEIGHT);

  if (!state.allowDineIn) {
    drawMobileFoodTruckScene(ctx, state, timeSec);
    return;
  }

  if (
    !staticBgCanvas ||
    staticBgCanvas.width !== FLOOR_LOGICAL_WIDTH ||
    staticBgCanvas.height !== FLOOR_LOGICAL_HEIGHT
  ) {
    staticBgCanvas = drawStaticBackground();
  }

  const isSeatSelectMode = state.selectedQueueCustomerId !== null;
  const pulse = (Math.sin(timeSec * 5.2) + 1) / 2;

  ctx.drawImage(staticBgCanvas, 0, 0);

  // Header molding sign text
  ctx.textAlign = 'center';
  ctx.fillStyle = isSeatSelectMode ? '#7DE3F0' : '#FAF3E3';
  ctx.font = '700 12px "DotGothic16", "Zen Maru Gothic", monospace';
  ctx.fillText(
    isSeatSelectMode
      ? '▶ 青く光る空席か持ち帰りをタップ！'
      : '☕ 店内フロア（全18席）',
    FLOOR_LOGICAL_WIDTH / 2,
    21,
  );

  drawKitchenCounter(ctx, timeSec);
  drawTakeoutArea(ctx, isSeatSelectMode, pulse);

  for (const seat of state.seats) {
    if (seat.kind === 'solo') drawSoloSeat(ctx, seat, isSeatSelectMode, pulse, timeSec);
    else drawFourSeatTable(ctx, seat, isSeatSelectMode, pulse, timeSec);
  }

  const period = getTimePeriod(state.currentMinute);
  if (period.id === 'morning') {
    ctx.fillStyle = 'rgba(255, 250, 224, 0.06)';
    ctx.fillRect(0, 35, FLOOR_LOGICAL_WIDTH, FLOOR_LOGICAL_HEIGHT - 35);
  } else if (period.id === 'cafe') {
    ctx.fillStyle = 'rgba(245, 178, 86, 0.07)';
    ctx.fillRect(0, 35, FLOOR_LOGICAL_WIDTH, FLOOR_LOGICAL_HEIGHT - 35);
  } else if (period.id === 'evening' || period.id === 'closed') {
    ctx.fillStyle = 'rgba(92, 42, 18, 0.14)';
    ctx.fillRect(0, 35, FLOOR_LOGICAL_WIDTH, FLOOR_LOGICAL_HEIGHT - 35);
  }
}
