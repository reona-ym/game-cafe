import { GameState, Seat } from '../types/simulation';
import { partyLabel } from '../engine/simulationEngine';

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
  roundRectPath(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = trackColor;
  ctx.fill();
  if (clamped > 0.01) {
    roundRectPath(ctx, x, y, Math.max(h, w * clamped), h, h / 2);
    ctx.fillStyle = fillColor;
    ctx.fill();
  }
}

function drawSoloSeat(ctx: CanvasRenderingContext2D, seat: Seat, isSeatSelectMode: boolean): void {
  const r = SEAT_RECTS[seat.id];
  if (!r) return;
  const isOcc = seat.status === 'OCCUPIED' && seat.occupiedBy !== null;

  // Colorless neutral styling when NOT in Seat Selection Mode.
  // In Seat Selection Mode, empty seats turn BLUE!
  let fill = '#FFFFFF';
  let stroke = '#CBD5E1';
  let lineWidth = 1.6;
  let titleColor = '#475569';
  let statusColor = '#64748B';
  let barTrack = '#E2E8F0';
  let barFill = '#64748B';

  if (isOcc) {
    fill = '#F1F5F9';
    stroke = '#94A3B8';
    titleColor = '#475569';
    statusColor = '#334155';
  } else if (isSeatSelectMode) {
    fill = '#DBEAFE';
    stroke = '#2563EB';
    lineWidth = 2.6;
    titleColor = '#1E40AF';
    statusColor = '#1D4ED8';
    barTrack = '#BFDBFE';
    barFill = '#2563EB';
  }

  roundRectPath(ctx, r.x, r.y, r.w, r.h, 10);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = stroke;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = titleColor;
  ctx.font = '700 12px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
  ctx.fillText(seat.label, r.x + r.w / 2, r.y + 20);

  if (!isOcc) {
    ctx.fillStyle = statusColor;
    ctx.font = '700 16px "Noto Sans JP", sans-serif';
    ctx.fillText(isSeatSelectMode ? '空席（選択）' : '空席', r.x + r.w / 2, r.y + 49);
  } else if (seat.occupiedBy) {
    const mins = Math.max(1, Math.ceil(seat.occupiedBy.remainingStayMinutes));
    const ratio = seat.occupiedBy.remainingStayMinutes / seat.occupiedBy.totalStayMinutes;
    const pCount = seat.occupiedBy.partySize;

    ctx.fillStyle = statusColor;
    ctx.font = '700 14px "JetBrains Mono", "Noto Sans JP", monospace';
    ctx.fillText(
      pCount > 1 ? `${pCount}人 · 残${mins}分` : `残${mins}分`,
      r.x + r.w / 2,
      r.y + 46,
    );

    drawProgressBar(ctx, r.x + 12, r.y + r.h - 13, r.w - 24, 6, ratio, barTrack, barFill);
  }
}

function drawFourSeatTable(
  ctx: CanvasRenderingContext2D,
  seat: Seat,
  isSeatSelectMode: boolean,
): void {
  const r = SEAT_RECTS[seat.id];
  if (!r) return;
  const isOcc = seat.status === 'OCCUPIED' && seat.occupiedBy !== null;
  const partySize = seat.occupiedBy?.partySize ?? 0;

  let fill = '#FFFFFF';
  let stroke = '#CBD5E1';
  let lineWidth = 1.6;
  let chairFill = '#F8FAFC';
  let chairStroke = '#CBD5E1';
  let statusColor = '#64748B';
  let subColor = '#94A3B8';

  if (isOcc) {
    fill = '#F1F5F9';
    stroke = '#94A3B8';
    chairFill = '#E2E8F0';
    chairStroke = '#94A3B8';
    statusColor = '#334155';
  } else if (isSeatSelectMode) {
    fill = '#DBEAFE';
    stroke = '#2563EB';
    lineWidth = 2.8;
    chairFill = '#BFDBFE';
    chairStroke = '#2563EB';
    statusColor = '#1D4ED8';
    subColor = '#1E40AF';
  }

  // 4 chairs
  const chairs = [
    { cx: r.x + 42, cy: r.y - 11 },
    { cx: r.x + r.w - 76, cy: r.y - 11 },
    { cx: r.x + 42, cy: r.y + r.h - 1 },
    { cx: r.x + r.w - 76, cy: r.y + r.h - 1 },
  ];
  chairs.forEach((c, idx) => {
    roundRectPath(ctx, c.cx, c.cy, 34, 12, 4);
    ctx.fillStyle = chairFill;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = chairStroke;
    ctx.stroke();

    if (isOcc && idx < partySize) {
      ctx.beginPath();
      ctx.arc(c.cx + 17, c.cy + 6, 4.3, 0, Math.PI * 2);
      ctx.fillStyle = '#475569';
      ctx.fill();
    }
  });

  // Tabletop
  roundRectPath(ctx, r.x, r.y, r.w, r.h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = stroke;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = isSeatSelectMode && !isOcc ? '#1E3A8A' : '#0F172A';
  ctx.font = '700 15px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
  ctx.fillText(seat.label, r.x + r.w / 2, r.y + 30);

  if (!isOcc) {
    ctx.fillStyle = statusColor;
    ctx.font = '700 20px "Noto Sans JP", sans-serif';
    ctx.fillText('空席（4名）', r.x + r.w / 2, r.y + 72);
    ctx.fillStyle = subColor;
    ctx.font = '600 11px "Noto Sans JP", sans-serif';
    ctx.fillText(
      isSeatSelectMode ? 'タップして席を確定' : '1〜4人組を案内可能',
      r.x + r.w / 2,
      r.y + 96,
    );
  } else if (seat.occupiedBy) {
    const mins = Math.max(1, Math.ceil(seat.occupiedBy.remainingStayMinutes));
    const ratio = seat.occupiedBy.remainingStayMinutes / seat.occupiedBy.totalStayMinutes;

    ctx.fillStyle = statusColor;
    ctx.font = '700 18px "JetBrains Mono", "Noto Sans JP", monospace';
    ctx.fillText(`${partyLabel(seat.occupiedBy.partySize)} · 残${mins}分`, r.x + r.w / 2, r.y + 68);

    drawProgressBar(ctx, r.x + 22, r.y + r.h - 24, r.w - 44, 9, ratio, '#CBD5E1', '#64748B');
  }
}

export function renderCafeCanvas(
  ctx: CanvasRenderingContext2D,
  state: GameState,
): void {
  const isSeatSelectMode = state.selectedQueueCustomerId !== null;

  ctx.clearRect(0, 0, FLOOR_LOGICAL_WIDTH, FLOOR_LOGICAL_HEIGHT);

  // Background
  ctx.fillStyle = '#F6F7F9';
  ctx.fillRect(0, 0, FLOOR_LOGICAL_WIDTH, FLOOR_LOGICAL_HEIGHT);

  // Subtle floor grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  for (let gx = 40; gx < FLOOR_LOGICAL_WIDTH; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 42);
    ctx.lineTo(gx, FLOOR_LOGICAL_HEIGHT);
    ctx.stroke();
  }
  for (let gy = 40; gy < FLOOR_LOGICAL_HEIGHT; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(FLOOR_LOGICAL_WIDTH, gy);
    ctx.stroke();
  }

  // Header strip & mode-aware legend
  ctx.textAlign = 'left';
  ctx.fillStyle = isSeatSelectMode ? '#1D4ED8' : '#0F172A';
  ctx.font = '700 14px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
  ctx.fillText(
    isSeatSelectMode
      ? '座席選択モード：青色の空席または持ち帰りをタップ'
      : '店内フロア（計18席 · 待機客を選ぶと空席が青く光ります）',
    24,
    28,
  );

  // Kitchen & Register block
  roundRectPath(ctx, 492, 58, 244, 62, 10);
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 14px "Noto Sans JP", sans-serif';
  ctx.fillText('厨房・お会計レジ', 614, 95);

  // Takeout button right next to Register (neutral when idle, blue accent in Seat Selection Mode)
  const tr = TAKEOUT_RECT;
  roundRectPath(ctx, tr.x, tr.y, tr.w, tr.h, 12);
  ctx.fillStyle = isSeatSelectMode ? '#EFF6FF' : '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = isSeatSelectMode ? 2.6 : 1.6;
  ctx.strokeStyle = isSeatSelectMode ? '#0284C7' : '#CBD5E1';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = isSeatSelectMode ? '#0369A1' : '#334155';
  ctx.font = '700 19px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
  ctx.fillText('持ち帰り（レジ横）', tr.x + tr.w / 2, tr.y + 42);

  ctx.fillStyle = isSeatSelectMode ? '#0284C7' : '#64748B';
  ctx.font = '600 12px "Noto Sans JP", sans-serif';
  ctx.fillText(
    isSeatSelectMode ? 'タップして持ち帰りで確定' : 'テイクアウト受付',
    tr.x + tr.w / 2,
    tr.y + 66,
  );

  // Section divider label
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = '600 11px "Noto Sans JP", sans-serif';
  ctx.fillText('テーブル席（4人掛け × 3卓）', 24, 250);

  // Seats
  for (const seat of state.seats) {
    if (seat.kind === 'solo') drawSoloSeat(ctx, seat, isSeatSelectMode);
    else drawFourSeatTable(ctx, seat, isSeatSelectMode);
  }
}
