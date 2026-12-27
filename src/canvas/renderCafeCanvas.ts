import { Seat, SeatingRules, SimulationState, StaffMember } from '../types/simulation';
import { formatYen, partyLabel } from '../engine/simulationEngine';

export const LOGICAL_WIDTH = 1000;
export const LOGICAL_HEIGHT = 620;

export interface FloorVisualState {
  nowMs: number;
  floorPauseRemainingSec: number;
  queuedPreviewCount: number;
  recentSeatHighlight: {
    seatId: string;
    isWholeEightTable: boolean;
    partySize: number;
    targetSeatLabel: string;
  } | null;
}

const COLORS = {
  bgFloor: '#F6F7F9',
  bgQueue: '#ECEFF4',
  wallStroke: '#CBD5E1',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  availFill: '#ECFDF5',
  availStroke: '#10B981',
  availText: '#047857',
  occFill: '#EFF6FF',
  occStroke: '#2563EB',
  occText: '#1D4ED8',
  clearFill: '#FFFBEB',
  clearStroke: '#F59E0B',
  clearText: '#B45309',
  urgentFill: '#FEF2F2',
  urgentStroke: '#EF4444',
  urgentText: '#B91C1C',
};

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

function getSeatColors(status: Seat['status'], isReserved: boolean) {
  if (status === 'OCCUPIED' || status === 'LINKED_OCCUPIED') {
    return {
      fill: COLORS.occFill,
      stroke: COLORS.occStroke,
      text: COLORS.occText,
      chairFill: '#BFDBFE',
    };
  }
  if (status === 'NEEDS_CLEARING' || status === 'LINKED_CLEARING') {
    return {
      fill: COLORS.clearFill,
      stroke: COLORS.clearStroke,
      text: COLORS.clearText,
      chairFill: '#FDE68A',
    };
  }
  return {
    fill: COLORS.availFill,
    stroke: isReserved ? '#059669' : COLORS.availStroke,
    text: COLORS.availText,
    chairFill: '#A7F3D0',
  };
}

function drawChair(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke: string,
  hasGuest: boolean,
): void {
  roundRectPath(ctx, x, y, w, h, 4);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = stroke;
  ctx.stroke();

  if (hasGuest) {
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = '#2563EB';
    ctx.fill();
  }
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

function drawCounterSeat(ctx: CanvasRenderingContext2D, seat: Seat): void {
  const w = 78;
  const h = 62;
  const x = seat.position.x - w / 2;
  const y = seat.position.y - h / 2;
  const palette = getSeatColors(seat.status, seat.reservedByStaffId !== null);

  // Stool circle behind/under seat pad
  ctx.beginPath();
  ctx.arc(seat.position.x, y - 6, 10, 0, Math.PI * 2);
  ctx.fillStyle = palette.chairFill;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = palette.stroke;
  ctx.stroke();

  // Seat card
  roundRectPath(ctx, x, y, w, h, 8);
  ctx.fillStyle = palette.fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = palette.stroke;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textSecondary;
  ctx.font = '600 11px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
  ctx.fillText(seat.label, seat.position.x, y + 16);

  if (seat.status === 'AVAILABLE') {
    ctx.fillStyle = palette.text;
    ctx.font = '700 13px "Noto Sans JP", sans-serif';
    ctx.fillText(seat.reservedByStaffId ? '案内予定' : '空席', seat.position.x, y + 40);
  } else if (seat.status === 'OCCUPIED' && seat.occupiedBy) {
    const mins = Math.max(1, Math.ceil(seat.occupiedBy.remainingStayMinutes));
    const ratio = seat.occupiedBy.remainingStayMinutes / seat.occupiedBy.totalStayMinutes;

    // Guest circle
    ctx.beginPath();
    ctx.arc(seat.position.x - 20, y + 34, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#2563EB';
    ctx.fill();

    ctx.fillStyle = palette.text;
    ctx.font = '700 12px "JetBrains Mono", "Noto Sans JP", monospace';
    ctx.fillText(`残${mins}分`, seat.position.x + 11, y + 38);

    drawProgressBar(ctx, x + 8, y + h - 10, w - 16, 5, ratio, '#DBEAFE', '#2563EB');
  } else if (seat.status === 'NEEDS_CLEARING') {
    ctx.fillStyle = palette.text;
    ctx.font = '700 11px "Noto Sans JP", sans-serif';
    const isCleaning = seat.clearingProgress > 0;
    ctx.fillText(isCleaning ? '片付け中' : '片付け待ち', seat.position.x, y + 38);
    if (isCleaning) {
      drawProgressBar(
        ctx,
        x + 8,
        y + h - 10,
        w - 16,
        5,
        seat.clearingProgress,
        '#FEF3C7',
        '#D97706',
      );
    }
  }
}

function drawFourSeatTable(ctx: CanvasRenderingContext2D, seat: Seat): void {
  const tw = 152;
  const th = 78;
  const tx = seat.position.x - tw / 2;
  const ty = seat.position.y - th / 2;
  const palette = getSeatColors(seat.status, seat.reservedByStaffId !== null);
  const partySize = seat.occupiedBy?.partySize ?? 0;

  // 4 chairs (2 top, 2 bottom)
  const chairOffsets = [
    { cx: tx + 26, cy: ty - 18 },
    { cx: tx + tw - 54, cy: ty - 18 },
    { cx: tx + 26, cy: ty + th + 4 },
    { cx: tx + tw - 54, cy: ty + th + 4 },
  ];
  chairOffsets.forEach((c, idx) => {
    drawChair(
      ctx,
      c.cx,
      c.cy,
      28,
      14,
      palette.chairFill,
      palette.stroke,
      seat.status === 'OCCUPIED' && idx < partySize,
    );
  });

  // Tabletop
  roundRectPath(ctx, tx, ty, tw, th, 10);
  ctx.fillStyle = palette.fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = palette.stroke;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textPrimary;
  ctx.font = '700 13px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
  ctx.fillText(seat.label, seat.position.x, ty + 23);

  if (seat.status === 'AVAILABLE') {
    ctx.fillStyle = palette.text;
    ctx.font = '700 14px "Noto Sans JP", sans-serif';
    ctx.fillText(seat.reservedByStaffId ? '案内予定' : '空席（4席）', seat.position.x, ty + 48);
  } else if (seat.status === 'OCCUPIED' && seat.occupiedBy) {
    const mins = Math.max(1, Math.ceil(seat.occupiedBy.remainingStayMinutes));
    const ratio = seat.occupiedBy.remainingStayMinutes / seat.occupiedBy.totalStayMinutes;

    ctx.fillStyle = palette.text;
    ctx.font = '700 13px "JetBrains Mono", "Noto Sans JP", sans-serif';
    ctx.fillText(
      `${partyLabel(seat.occupiedBy.partySize)} · 残${mins}分`,
      seat.position.x,
      ty + 46,
    );

    drawProgressBar(ctx, tx + 16, ty + th - 14, tw - 32, 6, ratio, '#DBEAFE', '#2563EB');
  } else if (seat.status === 'NEEDS_CLEARING') {
    const isCleaning = seat.clearingProgress > 0;
    ctx.fillStyle = palette.text;
    ctx.font = '700 13px "Noto Sans JP", sans-serif';
    ctx.fillText(isCleaning ? '片付け中...' : '片付け待ち', seat.position.x, ty + 47);
    if (isCleaning) {
      drawProgressBar(
        ctx,
        tx + 16,
        ty + th - 14,
        tw - 32,
        6,
        seat.clearingProgress,
        '#FEF3C7',
        '#D97706',
      );
    }
  }
}

function drawEightSeatTable(
  ctx: CanvasRenderingContext2D,
  seatL: Seat,
  seatR: Seat,
  allowSharing: boolean,
): void {
  const tw = 152;
  const th = 276;
  const centerX = 815;
  const centerY = 418;
  const tx = centerX - tw / 2;
  const ty = centerY - th / 2;
  const halfH = th / 2;

  const isUnifiedOccupied = Boolean(
    seatL.status === 'OCCUPIED' &&
      seatL.occupiedBy?.isWholeEightTable &&
      seatR.status === 'LINKED_OCCUPIED',
  );
  const isUnifiedClearing =
    seatL.status === 'NEEDS_CLEARING' && seatR.status === 'LINKED_CLEARING';

  // Draw 8 chairs (4 on left side, 4 on right side)
  const topChairs = [
    { x: tx - 18, y: ty + 24 },
    { x: tx - 18, y: ty + 78 },
    { x: tx + tw + 4, y: ty + 24 },
    { x: tx + tw + 4, y: ty + 78 },
  ];
  const botChairs = [
    { x: tx - 18, y: ty + halfH + 24 },
    { x: tx - 18, y: ty + halfH + 78 },
    { x: tx + tw + 4, y: ty + halfH + 24 },
    { x: tx + tw + 4, y: ty + halfH + 78 },
  ];

  if (isUnifiedOccupied || isUnifiedClearing) {
    const palette = getSeatColors(seatL.status, seatL.reservedByStaffId !== null);
    const partySize = seatL.occupiedBy?.partySize ?? 0;

    [...topChairs, ...botChairs].forEach((c, idx) => {
      drawChair(
        ctx,
        c.x,
        c.y,
        14,
        30,
        palette.chairFill,
        palette.stroke,
        isUnifiedOccupied && idx < partySize,
      );
    });

    roundRectPath(ctx, tx, ty, tw, th, 12);
    ctx.fillStyle = palette.fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = palette.stroke;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.textPrimary;
    ctx.font = '700 14px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
    ctx.fillText('8人掛けテーブル', centerX, centerY - 26);

    if (isUnifiedOccupied && seatL.occupiedBy) {
      const mins = Math.max(1, Math.ceil(seatL.occupiedBy.remainingStayMinutes));
      const ratio = seatL.occupiedBy.remainingStayMinutes / seatL.occupiedBy.totalStayMinutes;

      ctx.fillStyle = palette.text;
      ctx.font = '700 14px "JetBrains Mono", "Noto Sans JP", monospace';
      ctx.fillText(`${partyLabel(seatL.occupiedBy.partySize)} 利用中`, centerX, centerY + 2);
      ctx.font = '700 16px "JetBrains Mono", "Noto Sans JP", monospace';
      ctx.fillText(`残 ${mins}分`, centerX, centerY + 26);

      drawProgressBar(ctx, tx + 20, centerY + 42, tw - 40, 7, ratio, '#DBEAFE', '#2563EB');
    } else if (isUnifiedClearing) {
      const isCleaning = seatL.clearingProgress > 0;
      ctx.fillStyle = palette.text;
      ctx.font = '700 14px "Noto Sans JP", sans-serif';
      ctx.fillText(isCleaning ? '片付け中...' : '片付け待ち', centerX, centerY + 6);
      if (isCleaning) {
        drawProgressBar(
          ctx,
          tx + 20,
          centerY + 24,
          tw - 40,
          7,
          seatL.clearingProgress,
          '#FEF3C7',
          '#D97706',
        );
      }
    }
    return;
  }

  // Split rendering (supports independent halves & 相席)
  const palL = getSeatColors(seatL.status, seatL.reservedByStaffId !== null);
  const palR = getSeatColors(seatR.status, seatR.reservedByStaffId !== null);

  topChairs.forEach((c, idx) => {
    drawChair(
      ctx,
      c.x,
      c.y,
      14,
      30,
      palL.chairFill,
      palL.stroke,
      seatL.status === 'OCCUPIED' && idx < (seatL.occupiedBy?.partySize ?? 0),
    );
  });
  botChairs.forEach((c, idx) => {
    drawChair(
      ctx,
      c.x,
      c.y,
      14,
      30,
      palR.chairFill,
      palR.stroke,
      seatR.status === 'OCCUPIED' && idx < (seatR.occupiedBy?.partySize ?? 0),
    );
  });

  // Top half box
  ctx.save();
  ctx.beginPath();
  ctx.rect(tx - 2, ty - 2, tw + 4, halfH + 2);
  ctx.clip();
  roundRectPath(ctx, tx, ty, tw, th, 12);
  ctx.fillStyle = palL.fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = palL.stroke;
  ctx.stroke();
  ctx.restore();

  // Bottom half box
  ctx.save();
  ctx.beginPath();
  ctx.rect(tx - 2, ty + halfH, tw + 4, halfH + 2);
  ctx.clip();
  roundRectPath(ctx, tx, ty, tw, th, 12);
  ctx.fillStyle = palR.fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = palR.stroke;
  ctx.stroke();
  ctx.restore();

  // Middle divider line
  ctx.beginPath();
  if (allowSharing) {
    ctx.setLineDash([5, 4]);
  }
  ctx.moveTo(tx + 4, centerY);
  ctx.lineTo(tx + tw - 4, centerY);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#94A3B8';
  ctx.stroke();
  ctx.setLineDash([]);

  const renderHalfContent = (seat: Seat, palette: ReturnType<typeof getSeatColors>, midY: number) => {
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.textSecondary;
    ctx.font = '600 12px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
    ctx.fillText(seat.label, centerX, midY - 34);

    if (seat.status === 'AVAILABLE') {
      ctx.fillStyle = palette.text;
      ctx.font = '700 13px "Noto Sans JP", sans-serif';
      ctx.fillText(seat.reservedByStaffId ? '案内予定' : '空席（4席）', centerX, midY + 4);
    } else if (seat.status === 'OCCUPIED' && seat.occupiedBy) {
      const mins = Math.max(1, Math.ceil(seat.occupiedBy.remainingStayMinutes));
      const ratio = seat.occupiedBy.remainingStayMinutes / seat.occupiedBy.totalStayMinutes;

      ctx.fillStyle = palette.text;
      ctx.font = '700 13px "JetBrains Mono", "Noto Sans JP", monospace';
      ctx.fillText(
        `${partyLabel(seat.occupiedBy.partySize)} · 残${mins}分`,
        centerX,
        midY - 4,
      );

      if (seat.occupiedBy.isSharedDiscount) {
        ctx.fillStyle = '#0369A1';
        ctx.font = '600 11px "Noto Sans JP", sans-serif';
        ctx.fillText('相席中 (単価-10%)', centerX, midY + 15);
      }

      drawProgressBar(ctx, tx + 16, midY + 26, tw - 32, 6, ratio, '#DBEAFE', '#2563EB');
    } else if (seat.status === 'NEEDS_CLEARING') {
      const isCleaning = seat.clearingProgress > 0;
      ctx.fillStyle = palette.text;
      ctx.font = '700 13px "Noto Sans JP", sans-serif';
      ctx.fillText(isCleaning ? '片付け中...' : '片付け待ち', centerX, midY + 2);
      if (isCleaning) {
        drawProgressBar(
          ctx,
          tx + 16,
          midY + 18,
          tw - 32,
          6,
          seat.clearingProgress,
          '#FEF3C7',
          '#D97706',
        );
      }
    }
  };

  renderHalfContent(seatL, palL, ty + halfH / 2);
  renderHalfContent(seatR, palR, ty + halfH + halfH / 2);

  // Sharing mode caption at bottom of 8-seat table
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textMuted;
  ctx.font = '500 11px "Noto Sans JP", sans-serif';
  ctx.fillText(
    allowSharing ? '8人席（相席許可：4席×2分割可）' : '8人席（相席禁止：1組貸切）',
    centerX,
    ty + th + 20,
  );
}

function drawWaitingQueue(
  ctx: CanvasRenderingContext2D,
  state: SimulationState,
  nowMs: number,
): Map<number, { x: number; y: number }> {
  const cardRightAnchors = new Map<number, { x: number; y: number }>();

  // Left background
  ctx.fillStyle = COLORS.bgQueue;
  ctx.fillRect(0, 0, 268, LOGICAL_HEIGHT);

  // Dividing wall with reception pass-through
  ctx.strokeStyle = COLORS.wallStroke;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(268, 0);
  ctx.lineTo(268, 86);
  ctx.moveTo(268, 178);
  ctx.lineTo(268, LOGICAL_HEIGHT);
  ctx.stroke();

  // Header
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textPrimary;
  ctx.font = '700 14px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
  ctx.fillText('入り口・待ち行列', 16, 30);

  ctx.textAlign = 'right';
  ctx.fillStyle = state.waitingQueue.length >= 3 ? '#B45309' : COLORS.textSecondary;
  ctx.font = '700 12px "JetBrains Mono", "Noto Sans JP", monospace';
  ctx.fillText(`待機 ${state.waitingQueue.length}組`, 252, 30);

  // Reception marker
  roundRectPath(ctx, 16, 56, 236, 40, 6);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#CBD5E1';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.textSecondary;
  ctx.font = '600 12px "Noto Sans JP", sans-serif';
  ctx.fillText('受付・ご案内口（先頭）', 134, 80);

  // Entrance door at bottom
  roundRectPath(ctx, 56, 580, 156, 28, 6);
  ctx.fillStyle = '#E2E8F0';
  ctx.fill();
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = COLORS.textPrimary;
  ctx.font = '600 11px "Noto Sans JP", sans-serif';
  ctx.fillText('カフェ入り口 (IN)', 134, 598);

  if (state.waitingQueue.length === 0) {
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '500 13px "Noto Sans JP", sans-serif';
    ctx.fillText('現在、お待ちのお客さまはいません', 134, 290);
    return cardRightAnchors;
  }

  const maxVisible = 8;
  const visible = state.waitingQueue.slice(0, maxVisible);
  const startY = 108;
  const cardH = 52;
  const gap = 6;
  const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.008);

  visible.forEach((cust, index) => {
    const y = startY + index * (cardH + gap);
    const ratio = Math.max(0, Math.min(1, cust.patienceMinutes / cust.maxPatienceMinutes));
    const isUrgent = ratio < 0.25;
    const isAssigned = cust.assignedStaffId !== null;

    if (isAssigned) {
      cardRightAnchors.set(cust.id, { x: 254, y: y + cardH / 2 });

      // Animated soft outer selection halo
      roundRectPath(ctx, 12, y - 3, 244, cardH + 6, 10);
      ctx.fillStyle = `rgba(37, 99, 235, ${0.09 + pulse * 0.09})`;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = `rgba(37, 99, 235, ${0.55 + pulse * 0.45})`;
      ctx.stroke();

      // Left pointer triangle marking selected customer
      ctx.beginPath();
      ctx.moveTo(4, y + cardH / 2 - 6);
      ctx.lineTo(12, y + cardH / 2);
      ctx.lineTo(4, y + cardH / 2 + 6);
      ctx.closePath();
      ctx.fillStyle = '#2563EB';
      ctx.fill();
    }

    roundRectPath(ctx, 16, y, 236, cardH, 8);
    ctx.fillStyle = isAssigned ? '#EFF6FF' : isUrgent ? COLORS.urgentFill : '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = isUrgent || isAssigned ? 2.2 : 1;
    ctx.strokeStyle = isAssigned ? '#2563EB' : isUrgent ? COLORS.urgentStroke : '#CBD5E1';
    ctx.stroke();

    // Party circles graphic on left
    const dotsToDraw = Math.min(4, cust.partySize);
    for (let i = 0; i < dotsToDraw; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cx = dotsToDraw === 1 ? 36 : 30 + col * 12;
      const cy = dotsToDraw <= 2 ? y + 23 : y + 17 + row * 12;
      ctx.beginPath();
      ctx.arc(cx, cy, 4.8, 0, Math.PI * 2);
      ctx.fillStyle = isAssigned ? '#1D4ED8' : isUrgent ? '#DC2626' : '#334155';
      ctx.fill();
    }

    // Party label & spend
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.textPrimary;
    ctx.font = '700 13px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
    ctx.fillText(partyLabel(cust.partySize), 54, y + 22);

    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '500 11px "JetBrains Mono", "Noto Sans JP", monospace';
    ctx.fillText(`見込 ${formatYen(cust.partySize * cust.unitPrice)}`, 104, y + 22);

    // Status tag right
    if (isAssigned) {
      roundRectPath(ctx, 198, y + 9, 46, 18, 4);
      ctx.fillStyle = '#1D4ED8';
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 10px "Noto Sans JP", sans-serif';
      ctx.fillText('選択中', 221, y + 21);
    } else if (isUrgent) {
      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.urgentText;
      ctx.font = '700 11px "Noto Sans JP", sans-serif';
      ctx.fillText(`限界 ${Math.ceil(ratio * 100)}%`, 242, y + 22);
    } else {
      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.textMuted;
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillText(`我慢 ${Math.ceil(ratio * 100)}%`, 242, y + 22);
    }

    // Patience gauge bar
    const barColor = isUrgent ? '#EF4444' : ratio < 0.5 ? '#F59E0B' : '#10B981';
    drawProgressBar(ctx, 26, y + 34, 216, 7, ratio, '#E2E8F0', barColor);
  });

  if (state.waitingQueue.length > maxVisible) {
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.textSecondary;
    ctx.font = '600 12px "Noto Sans JP", sans-serif';
    ctx.fillText(`ほか +${state.waitingQueue.length - maxVisible}組 待機中`, 134, 570);
  }

  return cardRightAnchors;
}

function drawStaffMember(ctx: CanvasRenderingContext2D, staff: StaffMember): void {
  const { x, y } = staff.position;

  // If guiding a customer, draw the customer group trailing slightly behind
  if (staff.state === 'GUIDING_TO_SEAT' && staff.targetCustomer) {
    const count = Math.min(4, staff.targetCustomer.partySize);
    const gx = x - 26;
    const gy = y + 8;
    for (let i = 0; i < count; i++) {
      ctx.beginPath();
      ctx.arc(gx - (i % 2) * 10, gy + Math.floor(i / 2) * 10, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#2563EB';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
    }
  }

  // Staff icon circle
  ctx.beginPath();
  ctx.arc(x, y, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  // Short ID letter inside
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(staff.id === 'staff_1' ? 'A' : 'B', x, y + 4);

  // Action label
  let actionLabel = '待機';
  if (staff.state === 'MOVING_TO_QUEUE') actionLabel = 'お迎え';
  else if (staff.state === 'GUIDING_TO_SEAT') actionLabel = 'ご案内';
  else if (staff.state === 'MOVING_TO_CLEAR') actionLabel = '移動中';
  else if (staff.state === 'CLEARING') actionLabel = '片付け中';

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 11px "Noto Sans JP", sans-serif';
  ctx.fillText(`${staff.name}·${actionLabel}`, x, y + 29);
}

function getSeatRect(
  seat: Seat,
  isWholeEightTable: boolean,
): { x: number; y: number; w: number; h: number } {
  if (seat.kind === 'counter') {
    return { x: seat.position.x - 39, y: seat.position.y - 31, w: 78, h: 62 };
  }
  if (seat.kind === 'table4') {
    return { x: seat.position.x - 76, y: seat.position.y - 39, w: 152, h: 78 };
  }
  if (isWholeEightTable) {
    return { x: 815 - 76, y: 418 - 138, w: 152, h: 276 };
  }
  return { x: seat.position.x - 76, y: seat.position.y - 69, w: 152, h: 138 };
}

function drawSeatSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  seat: Seat,
  isWholeEightTable: boolean,
  badgeText: string,
  nowMs: number,
  colorHex: string,
  fillRgba: string,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.008);
  const r = getSeatRect(seat, isWholeEightTable);
  const pad = 7 + pulse * 3;
  const x = r.x - pad;
  const y = r.y - pad;
  const w = r.w + pad * 2;
  const h = r.h + pad * 2;

  // Soft target glow
  roundRectPath(ctx, x, y, w, h, 12);
  ctx.fillStyle = fillRgba;
  ctx.fill();

  // Animated dashed selection frame
  ctx.save();
  ctx.setLineDash([7, 5]);
  ctx.lineDashOffset = -(nowMs * 0.03) % 24;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = colorHex;
  roundRectPath(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.restore();

  // Crisp corner target brackets
  const bLen = 14;
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  const corners = [
    // top-left
    [
      [x, y + bLen],
      [x, y],
      [x + bLen, y],
    ],
    // top-right
    [
      [x + w - bLen, y],
      [x + w, y],
      [x + w, y + bLen],
    ],
    // bottom-left
    [
      [x, y + h - bLen],
      [x, y + h],
      [x + bLen, y + h],
    ],
    // bottom-right
    [
      [x + w - bLen, y + h],
      [x + w, y + h],
      [x + w, y + h - bLen],
    ],
  ];
  corners.forEach(([p1, p2, p3]) => {
    ctx.beginPath();
    ctx.moveTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.lineTo(p3[0], p3[1]);
    ctx.stroke();
  });
  ctx.lineCap = 'butt';

  // Badge label directly above the selected seat
  ctx.font = '700 11px "Noto Sans JP", sans-serif';
  const textW = ctx.measureText(badgeText).width;
  const bw = textW + 16;
  const bh = 21;
  const bx = Math.max(276, Math.min(LOGICAL_WIDTH - bw - 8, r.x + r.w / 2 - bw / 2));
  const by = r.y - 31;

  roundRectPath(ctx, bx, by, bw, bh, 5);
  ctx.fillStyle = colorHex;
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(badgeText, bx + bw / 2, by + 14);
}

function drawGuideArrow(
  ctx: CanvasRenderingContext2D,
  from: { x: number; y: number },
  to: { x: number; y: number },
  nowMs: number,
  colorHex: string,
): void {
  const midX = (from.x + to.x) * 0.5;
  const ctrlY = Math.min(from.y, to.y) - 24;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.quadraticCurveTo(midX, ctrlY, to.x, to.y);
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = -(nowMs * 0.04) % 28;
  ctx.lineWidth = 3;
  ctx.strokeStyle = colorHex;
  ctx.stroke();
  ctx.restore();

  // Compute arrowhead angle from curve tangent near end
  const dx = to.x - midX;
  const dy = to.y - ctrlY;
  const angle = Math.atan2(dy, dx);
  const headLen = 10;

  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - headLen * Math.cos(angle - Math.PI / 6),
    to.y - headLen * Math.sin(angle - Math.PI / 6),
  );
  ctx.lineTo(
    to.x - headLen * Math.cos(angle + Math.PI / 6),
    to.y - headLen * Math.sin(angle + Math.PI / 6),
  );
  ctx.closePath();
  ctx.fillStyle = colorHex;
  ctx.fill();
}

export function renderCafeCanvas(
  ctx: CanvasRenderingContext2D,
  state: SimulationState,
  rules: SeatingRules,
  visual?: FloorVisualState,
): void {
  const nowMs = visual?.nowMs ?? 0;
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // 1. Floor background
  ctx.fillStyle = COLORS.bgFloor;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Subtle architectural floor grid on dining floor
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  for (let gx = 280; gx < LOGICAL_WIDTH; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 52);
    ctx.lineTo(gx, LOGICAL_HEIGHT);
    ctx.stroke();
  }
  for (let gy = 60; gy < LOGICAL_HEIGHT; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(268, gy);
    ctx.lineTo(LOGICAL_WIDTH, gy);
    ctx.stroke();
  }

  // 2. Left Queue Zone (returns coordinates of selected customer cards)
  const queueAnchors = drawWaitingQueue(ctx, state, nowMs);

  // 3. Floor Header & Color Legend
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textPrimary;
  ctx.font = '700 14px "Plus Jakarta Sans", "Noto Sans JP", sans-serif';
  ctx.fillText('店内フロア（計19席）', 288, 30);

  const legendItems = [
    { label: '空席', fill: COLORS.availFill, stroke: COLORS.availStroke },
    { label: '使用中', fill: COLORS.occFill, stroke: COLORS.occStroke },
    { label: '片付け待ち', fill: COLORS.clearFill, stroke: COLORS.clearStroke },
  ];
  let lx = 665;
  legendItems.forEach((item) => {
    roundRectPath(ctx, lx, 16, 14, 14, 3);
    ctx.fillStyle = item.fill;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = item.stroke;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.textSecondary;
    ctx.font = '600 12px "Noto Sans JP", sans-serif';
    ctx.fillText(item.label, lx + 20, 27);
    lx += item.label.length * 13 + 36;
  });

  // 4. Service Counter Bar
  roundRectPath(ctx, 336, 62, 368, 46, 8);
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '600 12px "Noto Sans JP", sans-serif';
  ctx.fillText('カウンターバー / ドリンク提供', 520, 90);

  // Kitchen / Register architectural block (top-right)
  roundRectPath(ctx, 738, 62, 232, 114, 10);
  ctx.fillStyle = '#E2E8F0';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = COLORS.textSecondary;
  ctx.font = '700 12px "Noto Sans JP", sans-serif';
  ctx.fillText('厨房・レジ', 854, 92);

  // Simple espresso machine & register shapes
  roundRectPath(ctx, 764, 108, 64, 46, 6);
  ctx.fillStyle = '#CBD5E1';
  ctx.fill();
  ctx.fillStyle = COLORS.textSecondary;
  ctx.font = '600 11px "Noto Sans JP", sans-serif';
  ctx.fillText('エスプレッソ', 796, 135);

  roundRectPath(ctx, 850, 108, 94, 46, 6);
  ctx.fillStyle = '#CBD5E1';
  ctx.fill();
  ctx.fillStyle = COLORS.textSecondary;
  ctx.fillText('お会計レジ', 897, 135);

  // 5. Seats
  for (const seat of state.seats) {
    if (seat.kind === 'counter') {
      drawCounterSeat(ctx, seat);
    } else if (seat.kind === 'table4') {
      drawFourSeatTable(ctx, seat);
    }
  }

  const t8L = state.seats.find((s) => s.id === 'T8_L');
  const t8R = state.seats.find((s) => s.id === 'T8_R');
  if (t8L && t8R) {
    drawEightSeatTable(ctx, t8L, t8R, rules.allowEightSeatSharing);
  }

  // 5.5 Visual highlights for selected waiting customer -> selected open seat
  let statusBannerText: string | null = null;
  let hasActiveSeatingSelection = false;

  for (const staff of state.staff) {
    if (
      (staff.state === 'MOVING_TO_QUEUE' || staff.state === 'GUIDING_TO_SEAT') &&
      staff.targetSeatId &&
      staff.targetCustomer
    ) {
      const seat = state.seats.find((s) => s.id === staff.targetSeatId);
      if (!seat) continue;

      hasActiveSeatingSelection = true;
      const partner = seat.partnerSeatId
        ? state.seats.find((s) => s.id === seat.partnerSeatId)
        : undefined;
      const isWholeEight =
        seat.kind === 'table8_half' &&
        (staff.targetCustomer.partySize >= 5 || !rules.allowEightSeatSharing) &&
        partner?.reservedByStaffId === staff.id;

      const labelText =
        staff.state === 'MOVING_TO_QUEUE'
          ? `空席を選択：${partyLabel(staff.targetCustomer.partySize)}用`
          : `案内先：${partyLabel(staff.targetCustomer.partySize)}`;

      drawSeatSelectionOverlay(
        ctx,
        seat,
        isWholeEight,
        labelText,
        nowMs,
        '#2563EB',
        'rgba(37, 99, 235, 0.08)',
      );

      const fromAnchor =
        staff.state === 'MOVING_TO_QUEUE'
          ? queueAnchors.get(staff.targetCustomer.id) ?? { x: 254, y: 134 }
          : staff.position;

      drawGuideArrow(ctx, fromAnchor, seat.approachPoint, nowMs, '#2563EB');

      const seatDisplay = isWholeEight ? '8人席' : seat.label;
      statusBannerText =
        staff.state === 'MOVING_TO_QUEUE'
          ? `待機客（${partyLabel(staff.targetCustomer.partySize)}）を選択 → 空席（${seatDisplay}）を選択中`
          : `${partyLabel(staff.targetCustomer.partySize)}を空席（${seatDisplay}）へ案内中`;
    } else if (staff.state === 'MOVING_TO_CLEAR' && staff.targetSeatId) {
      const seat = state.seats.find((s) => s.id === staff.targetSeatId);
      if (seat && seat.status === 'NEEDS_CLEARING') {
        drawSeatSelectionOverlay(
          ctx,
          seat,
          false,
          '片付けへ移動',
          nowMs,
          '#D97706',
          'rgba(245, 158, 11, 0.08)',
        );
      }
    }
  }

  // If no live seating arrow, briefly show the seat chosen during the recent order beat
  if (!hasActiveSeatingSelection && visual?.recentSeatHighlight) {
    const rec = visual.recentSeatHighlight;
    const seat = state.seats.find((s) => s.id === rec.seatId);
    if (seat) {
      drawSeatSelectionOverlay(
        ctx,
        seat,
        rec.isWholeEightTable,
        `着席：${partyLabel(rec.partySize)}`,
        nowMs,
        '#059669',
        'rgba(16, 185, 129, 0.08)',
      );
      if (!statusBannerText) {
        statusBannerText = `${partyLabel(rec.partySize)} → ${rec.targetSeatLabel} へ着席完了`;
      }
    }
  }

  // 6. Staff icons
  for (const staff of state.staff) {
    const isVisible =
      staff.id === 'staff_1' || rules.staffCount === 2 || staff.state !== 'IDLE';
    if (isVisible) {
      drawStaffMember(ctx, staff);
    }
  }

  // 7. Compact bottom-of-floor status bar during selection or guaranteed floor pause
  const pauseSec = visual?.floorPauseRemainingSec ?? 0;
  const queuedCount = visual?.queuedPreviewCount ?? 0;
  let rightNote = '';
  if (pauseSec > 0.05 && queuedCount > 0) {
    rightNote = `次の注文まで ${pauseSec.toFixed(1)}s（待ち${queuedCount}組）`;
  } else if (pauseSec > 0.05) {
    rightNote = `フロア確認中（${pauseSec.toFixed(1)}s）`;
  }

  if (statusBannerText || rightNote) {
    const bx = 286;
    const by = 576;
    const bw = 694;
    const bh = 32;
    roundRectPath(ctx, bx, by, bw, bh, 8);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#CBD5E1';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 12px "Noto Sans JP", sans-serif';
    ctx.fillText(statusBannerText ?? '空席・待ち行列を確認中', bx + 14, by + 20);

    if (rightNote) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#1D4ED8';
      ctx.font = '700 11px "JetBrains Mono", "Noto Sans JP", monospace';
      ctx.fillText(rightNote, bx + bw - 14, by + 20);
    }
  }
}
