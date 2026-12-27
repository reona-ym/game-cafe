import { generateGroupOrder, getShortGroupOrderSummary } from '../data/menu';
import {
  LogCategory,
  OperationLogEntry,
  Point,
  Seat,
  SeatingRules,
  SimulationState,
  StaffMember,
  TimePeriodInfo,
  WaitingCustomer,
} from '../types/simulation';

export const START_MINUTE = 10 * 60; // 10:00
export const END_MINUTE = 20 * 60; // 20:00
export const TOTAL_OPEN_MINUTES = END_MINUTE - START_MINUTE; // 600 min
export const GAME_MINUTES_PER_REAL_SEC = 3.0; // 1x = 3 game min/sec -> ~200s per full day
export const TOTAL_SEAT_CAPACITY = 19; // 3 counter + 2*4 table + 8 table
export const CLEAR_DURATION_GAME_MINUTES = 7.5; // 2.5 real seconds at 1x speed
export const STAFF_MOVE_SPEED_PER_GAME_MIN = 155; // Logical canvas units per game minute

export const DEFAULT_RULES: SeatingRules = {
  soloToFourSeat: 'queue3plus',
  smallGroupToEightSeat: 'queue3plus',
  exceptionOnLowPatience: true,
  allowEightSeatSharing: true,
  staffCount: 2,
};

const QUEUE_RECEPTION_POINT: Point = { x: 235, y: 128 };

export function formatGameTime(minuteFloat: number): string {
  const clamped = Math.max(START_MINUTE, Math.min(END_MINUTE, Math.floor(minuteFloat)));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function formatYen(amount: number): string {
  return `${Math.round(amount).toLocaleString('ja-JP')}円`;
}

export function getTimePeriod(minute: number): TimePeriodInfo {
  if (minute >= END_MINUTE) {
    return {
      id: 'closed',
      label: '営業終了',
      description: '本日の営業を終了しました',
    };
  }
  if (minute < 11 * 60 + 30) {
    return {
      id: 'morning',
      label: 'モーニング',
      description: '1人〜2人客中心の穏やかな時間帯',
    };
  }
  if (minute < 13 * 60 + 30) {
    return {
      id: 'lunch',
      label: 'ランチピーク',
      description: '来店頻度高・1人客（滞在短め・我慢短め）が集中',
    };
  }
  if (minute < 14 * 60) {
    return {
      id: 'transition',
      label: 'アイドル移行',
      description: 'ランチとカフェタイムの間の落ち着いた時間帯',
    };
  }
  if (minute < 17 * 60) {
    return {
      id: 'cafe',
      label: 'カフェタイム',
      description: '2〜4人組・6〜8人組（滞在長め・単価高め）が増加',
    };
  }
  return {
    id: 'evening',
    label: 'イブニング',
    description: '仕事帰りやディナー利用が混在する時間帯',
  };
}

function createInitialSeats(): Seat[] {
  return [
    {
      id: 'C1',
      label: 'カウンター1',
      kind: 'counter',
      capacity: 1,
      status: 'AVAILABLE',
      position: { x: 405, y: 148 },
      approachPoint: { x: 405, y: 205 },
      occupiedBy: null,
      clearingProgress: 0,
      reservedByStaffId: null,
    },
    {
      id: 'C2',
      label: 'カウンター2',
      kind: 'counter',
      capacity: 1,
      status: 'AVAILABLE',
      position: { x: 520, y: 148 },
      approachPoint: { x: 520, y: 205 },
      occupiedBy: null,
      clearingProgress: 0,
      reservedByStaffId: null,
    },
    {
      id: 'C3',
      label: 'カウンター3',
      kind: 'counter',
      capacity: 1,
      status: 'AVAILABLE',
      position: { x: 635, y: 148 },
      approachPoint: { x: 635, y: 205 },
      occupiedBy: null,
      clearingProgress: 0,
      reservedByStaffId: null,
    },
    {
      id: 'T4_A',
      label: '4人席A',
      kind: 'table4',
      capacity: 4,
      status: 'AVAILABLE',
      position: { x: 475, y: 334 },
      approachPoint: { x: 372, y: 334 },
      occupiedBy: null,
      clearingProgress: 0,
      reservedByStaffId: null,
    },
    {
      id: 'T4_B',
      label: '4人席B',
      kind: 'table4',
      capacity: 4,
      status: 'AVAILABLE',
      position: { x: 475, y: 500 },
      approachPoint: { x: 372, y: 500 },
      occupiedBy: null,
      clearingProgress: 0,
      reservedByStaffId: null,
    },
    {
      id: 'T8_L',
      label: '8人席(上)',
      kind: 'table8_half',
      capacity: 4,
      status: 'AVAILABLE',
      position: { x: 815, y: 348 },
      approachPoint: { x: 695, y: 348 },
      occupiedBy: null,
      clearingProgress: 0,
      reservedByStaffId: null,
      partnerSeatId: 'T8_R',
    },
    {
      id: 'T8_R',
      label: '8人席(下)',
      kind: 'table8_half',
      capacity: 4,
      status: 'AVAILABLE',
      position: { x: 815, y: 488 },
      approachPoint: { x: 695, y: 488 },
      occupiedBy: null,
      clearingProgress: 0,
      reservedByStaffId: null,
      partnerSeatId: 'T8_L',
    },
  ];
}

function createInitialStaff(): StaffMember[] {
  return [
    {
      id: 'staff_1',
      name: '店員A',
      state: 'IDLE',
      position: { x: 455, y: 238 },
      homePosition: { x: 455, y: 238 },
      targetSeatId: null,
      targetCustomer: null,
      clearDurationGameMinutes: CLEAR_DURATION_GAME_MINUTES,
      clearElapsedGameMinutes: 0,
    },
    {
      id: 'staff_2',
      name: '店員B',
      state: 'IDLE',
      position: { x: 595, y: 238 },
      homePosition: { x: 595, y: 238 },
      targetSeatId: null,
      targetCustomer: null,
      clearDurationGameMinutes: CLEAR_DURATION_GAME_MINUTES,
      clearElapsedGameMinutes: 0,
    },
  ];
}

export function createInitialSimulationState(): SimulationState {
  return {
    currentMinute: START_MINUTE,
    isDayFinished: false,
    nextCustomerId: 1,
    nextLogId: 2,
    nextSpawnInMinutes: 0.8,
    seats: createInitialSeats(),
    waitingQueue: [],
    staff: createInitialStaff(),
    pendingOrderPreviews: [],
    logs: [
      {
        id: 1,
        timeMinute: START_MINUTE,
        timeText: formatGameTime(START_MINUTE),
        category: 'system',
        message: '10:00 開店しました。本日の営業を開始します。',
      },
    ],
    stats: {
      revenue: 0,
      servedParties: 0,
      servedPeople: 0,
      lostParties: 0,
      lostPeople: 0,
      lostRevenue: 0,
      sharedSeatingCount: 0,
      exceptionSeatingCount: 0,
      occupancy: {
        counterPersonMinutes: 0,
        table4PersonMinutes: 0,
        table8PersonMinutes: 0,
        elapsedMinutes: 0,
      },
    },
  };
}

export function appendLog(
  state: SimulationState,
  category: LogCategory,
  message: string,
  minuteOverride?: number,
): void {
  const minute = minuteOverride ?? state.currentMinute;
  const entry: OperationLogEntry = {
    id: state.nextLogId++,
    timeMinute: minute,
    timeText: formatGameTime(minute),
    category,
    message,
  };
  state.logs.unshift(entry);
  if (state.logs.length > 250) {
    state.logs.length = 250;
  }
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function pickWeighted<T>(items: Array<{ value: T; weight: number }>): T {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item.value;
  }
  return items[items.length - 1].value;
}

function getNextSpawnInterval(minute: number): number {
  if (minute < 11 * 60 + 30) {
    return randRange(7.2, 12.8);
  }
  if (minute < 13 * 60 + 30) {
    return randRange(3.2, 6.0);
  }
  if (minute < 14 * 60) {
    return randRange(6.2, 10.0);
  }
  if (minute < 17 * 60) {
    return randRange(4.2, 7.8);
  }
  return randRange(6.8, 11.2);
}

function spawnCustomerForPeriod(state: SimulationState): void {
  const minute = state.currentMinute;
  const period = getTimePeriod(minute).id;

  let partySize = 1;
  let stayMinutes = 25;
  let patienceMinutes = 25;
  let unitPrice = 1000;

  if (period === 'morning') {
    partySize = pickWeighted([
      { value: 1, weight: 55 },
      { value: 2, weight: 30 },
      { value: 3, weight: 10 },
      { value: 4, weight: 5 },
    ]);
    stayMinutes = partySize === 1 ? randRange(20, 34) : randRange(30, 46);
    patienceMinutes = partySize === 1 ? randRange(22, 30) : randRange(28, 38);
    unitPrice = Math.round(randRange(850, 1100) / 50) * 50;
  } else if (period === 'lunch') {
    partySize = pickWeighted([
      { value: 1, weight: 64 },
      { value: 2, weight: 18 },
      { value: 3, weight: 8 },
      { value: 4, weight: 10 },
    ]);
    stayMinutes = partySize === 1 ? randRange(16, 26) : randRange(26, 38);
    patienceMinutes = partySize === 1 ? randRange(15, 22) : randRange(20, 28);
    unitPrice = Math.round(randRange(1050, 1350) / 50) * 50;
  } else if (period === 'transition') {
    partySize = pickWeighted([
      { value: 1, weight: 40 },
      { value: 2, weight: 30 },
      { value: 3, weight: 15 },
      { value: 4, weight: 15 },
    ]);
    stayMinutes = randRange(28, 44);
    patienceMinutes = randRange(24, 34);
    unitPrice = Math.round(randRange(1100, 1400) / 50) * 50;
  } else if (period === 'cafe') {
    partySize = pickWeighted([
      { value: 1, weight: 20 },
      { value: 2, weight: 28 },
      { value: 3, weight: 22 },
      { value: 4, weight: 30 },
    ]);
    if (partySize === 1) {
      stayMinutes = randRange(32, 46);
      patienceMinutes = randRange(24, 32);
      unitPrice = Math.round(randRange(1200, 1500) / 50) * 50;
    } else {
      stayMinutes = randRange(44, 68);
      patienceMinutes = randRange(30, 42);
      unitPrice = Math.round(randRange(1400, 1800) / 50) * 50;
    }
  } else {
    // evening
    partySize = pickWeighted([
      { value: 1, weight: 36 },
      { value: 2, weight: 30 },
      { value: 3, weight: 16 },
      { value: 4, weight: 18 },
    ]);
    stayMinutes =
      partySize === 1
        ? randRange(24, 38)
        : randRange(36, 56);
    patienceMinutes = randRange(26, 36);
    unitPrice = Math.round(randRange(1200, 1600) / 50) * 50;
  }

  // Cap queue visually/logically at 10 waiting parties; if over 10, immediate walkout
  if (state.waitingQueue.length >= 10) {
    const lostAmount = partySize * unitPrice;
    state.stats.lostParties += 1;
    state.stats.lostPeople += partySize;
    state.stats.lostRevenue += lostAmount;
    appendLog(
      state,
      'loss',
      `${formatGameTime(minute)} ${partyLabel(partySize)}が行列過多のため入店せず帰宅（損失 -${formatYen(lostAmount)}）`,
    );
    return;
  }

  const customer: WaitingCustomer = {
    id: state.nextCustomerId++,
    partySize,
    unitPrice,
    stayMinutes,
    patienceMinutes,
    maxPatienceMinutes: patienceMinutes,
    arrivedAtMinute: minute,
    assignedStaffId: null,
    isExceptionalUrgent: false,
    memberOrders: generateGroupOrder(partySize, period),
  };
  state.waitingQueue.push(customer);
}

export function partyLabel(size: number): string {
  return size === 1 ? '1人客' : `${size}人組`;
}

function getRuleAllowsSeatKind(
  party: WaitingCustomer,
  targetKind: 'counter' | 'table4' | 'table8',
  queueLength: number,
  rules: SeatingRules,
): { allowed: boolean; isException: boolean } {
  const ratio = party.patienceMinutes / party.maxPatienceMinutes;
  const isUrgent = rules.exceptionOnLowPatience && ratio < 0.25;

  if (party.partySize === 1) {
    if (targetKind === 'counter') return { allowed: true, isException: false };
    if (targetKind === 'table4') {
      if (rules.soloToFourSeat === 'always') return { allowed: true, isException: false };
      if (rules.soloToFourSeat === 'queue3plus' && queueLength >= 3) {
        return { allowed: true, isException: false };
      }
      if (isUrgent) return { allowed: true, isException: true };
      return { allowed: false, isException: false };
    }
    if (targetKind === 'table8') {
      return isUrgent ? { allowed: true, isException: true } : { allowed: false, isException: false };
    }
  }

  if (party.partySize === 2 || party.partySize === 3) {
    if (targetKind === 'counter') return { allowed: false, isException: false };
    if (targetKind === 'table4') return { allowed: true, isException: false };
    if (targetKind === 'table8') {
      if (rules.smallGroupToEightSeat === 'always') return { allowed: true, isException: false };
      if (rules.smallGroupToEightSeat === 'queue3plus' && queueLength >= 3) {
        return { allowed: true, isException: false };
      }
      if (isUrgent) return { allowed: true, isException: true };
      return { allowed: false, isException: false };
    }
  }

  if (party.partySize === 4) {
    if (targetKind === 'counter') return { allowed: false, isException: false };
    if (targetKind === 'table4') return { allowed: true, isException: false };
    if (targetKind === 'table8') return { allowed: true, isException: false };
  }

  // 5-8 people
  if (targetKind === 'table8') return { allowed: true, isException: false };
  return { allowed: false, isException: false };
}

interface SeatMatch {
  seat: Seat;
  occupiesWholeEightTable: boolean;
  isException: boolean;
}

function isSeatFree(seat: Seat): boolean {
  return seat.status === 'AVAILABLE' && seat.reservedByStaffId === null;
}

function findBestSeatForParty(
  party: WaitingCustomer,
  seats: Seat[],
  queueLength: number,
  rules: SeatingRules,
): SeatMatch | null {
  // 1. Try Counter for solo customers
  if (party.partySize === 1) {
    const freeCounter = seats.find((s) => s.kind === 'counter' && isSeatFree(s));
    if (freeCounter) {
      return { seat: freeCounter, occupiesWholeEightTable: false, isException: false };
    }
  }

  // 2. Try 4-seat table for 1..4 customers
  if (party.partySize <= 4) {
    const check4 = getRuleAllowsSeatKind(party, 'table4', queueLength, rules);
    if (check4.allowed) {
      const freeTable4 = seats.find((s) => s.kind === 'table4' && isSeatFree(s));
      if (freeTable4) {
        return { seat: freeTable4, occupiesWholeEightTable: false, isException: check4.isException };
      }
    }
  }

  // 3. Try 8-seat table
  const check8 = getRuleAllowsSeatKind(party, 'table8', queueLength, rules);
  if (!check8.allowed) return null;

  const t8L = seats.find((s) => s.id === 'T8_L');
  const t8R = seats.find((s) => s.id === 'T8_R');
  if (!t8L || !t8R) return null;

  const bothFree = isSeatFree(t8L) && isSeatFree(t8R);

  // 5..8 people ALWAYS require both halves
  if (party.partySize >= 5) {
    if (bothFree) {
      return { seat: t8L, occupiesWholeEightTable: true, isException: false };
    }
    return null;
  }

  // 1..4 people at 8-seat table
  if (rules.allowEightSeatSharing) {
    // Prefer half that already has a guest in the partner half (keeps full 8-seat capacity free longer when possible!)
    // Actually: if one half is OCCUPIED (not whole table) and the other is FREE -> sit in the free half (creates sharing!)
    // Otherwise if both halves are free -> sit in T8_L (leaving T8_R open for another <=4 group).
    if (isSeatFree(t8L) && t8R.status === 'OCCUPIED' && !t8R.occupiedBy?.isWholeEightTable) {
      return { seat: t8L, occupiesWholeEightTable: false, isException: check8.isException };
    }
    if (isSeatFree(t8R) && t8L.status === 'OCCUPIED' && !t8L.occupiedBy?.isWholeEightTable) {
      return { seat: t8R, occupiesWholeEightTable: false, isException: check8.isException };
    }
    if (isSeatFree(t8L) && t8R.status !== 'LINKED_OCCUPIED' && t8R.status !== 'LINKED_CLEARING') {
      return { seat: t8L, occupiesWholeEightTable: false, isException: check8.isException };
    }
    if (isSeatFree(t8R) && t8L.status !== 'LINKED_OCCUPIED' && t8L.status !== 'LINKED_CLEARING') {
      return { seat: t8R, occupiesWholeEightTable: false, isException: check8.isException };
    }
  } else {
    // Sharing prohibited -> must take the entire 8-seat table exclusively
    if (bothFree) {
      return { seat: t8L, occupiesWholeEightTable: true, isException: check8.isException };
    }
  }

  return null;
}

function moveTowards(current: Point, target: Point, maxDist: number): { point: Point; arrived: boolean } {
  const dx = target.x - current.x;
  const dy = target.y - current.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= maxDist || dist < 0.5) {
    return { point: { x: target.x, y: target.y }, arrived: true };
  }
  const ratio = maxDist / dist;
  return {
    point: {
      x: current.x + dx * ratio,
      y: current.y + dy * ratio,
    },
    arrived: false,
  };
}

function getSeatDisplayNameForLog(seat: Seat, occupiesWholeEight: boolean): string {
  if (seat.kind === 'counter') return 'カウンター席';
  if (seat.kind === 'table4') return seat.label;
  return occupiesWholeEight ? '8人席' : seat.label;
}

function finalizeSeatCheckout(state: SimulationState, seat: Seat, isClosing: boolean): void {
  if (seat.status !== 'OCCUPIED' || !seat.occupiedBy) return;

  const info = seat.occupiedBy;
  const finalBill = info.isSharedDiscount
    ? Math.round((info.baseTotal * 0.9) / 10) * 10
    : info.baseTotal;

  state.stats.revenue += finalBill;

  const shareTag = info.isSharedDiscount ? '・相席10%引' : '';
  if (!isClosing) {
    appendLog(
      state,
      'checkout',
      `${formatGameTime(state.currentMinute)} ${partyLabel(info.partySize)}がお会計・退店（+${formatYen(finalBill)}${shareTag}）`,
    );
  }

  const wasWholeEight = info.isWholeEightTable;
  seat.occupiedBy = null;
  seat.status = 'NEEDS_CLEARING';
  seat.clearingProgress = 0;

  if (wasWholeEight && seat.partnerSeatId) {
    const partner = state.seats.find((s) => s.id === seat.partnerSeatId);
    if (partner) {
      partner.occupiedBy = null;
      partner.status = 'LINKED_CLEARING';
      partner.clearingProgress = 0;
    }
  }
}

export function stepSimulation(
  state: SimulationState,
  deltaGameMinutes: number,
  rules: SeatingRules,
): void {
  if (state.isDayFinished || deltaGameMinutes <= 0) return;

  const prevMinute = state.currentMinute;
  let nextMinute = prevMinute + deltaGameMinutes;
  let hitClosing = false;

  if (nextMinute >= END_MINUTE) {
    nextMinute = END_MINUTE;
    hitClosing = true;
  }

  const dt = nextMinute - prevMinute;
  state.currentMinute = nextMinute;

  // 1. Update occupancy accumulators
  state.stats.occupancy.elapsedMinutes += dt;
  for (const seat of state.seats) {
    if (seat.status === 'OCCUPIED' && seat.occupiedBy) {
      const pMin = seat.occupiedBy.partySize * dt;
      if (seat.kind === 'counter') {
        state.stats.occupancy.counterPersonMinutes += pMin;
      } else if (seat.kind === 'table4') {
        state.stats.occupancy.table4PersonMinutes += pMin;
      } else {
        state.stats.occupancy.table8PersonMinutes += pMin;
      }
    }
  }

  // 2. Spawn customers (stop new arrivals after 19:45)
  if (!hitClosing && state.currentMinute < END_MINUTE - 15) {
    state.nextSpawnInMinutes -= dt;
    if (state.nextSpawnInMinutes <= 0) {
      spawnCustomerForPeriod(state);
      state.nextSpawnInMinutes = getNextSpawnInterval(state.currentMinute);
    }
  }

  // 3. Update seated customers' stay timers
  for (const seat of state.seats) {
    if (seat.status === 'OCCUPIED' && seat.occupiedBy) {
      seat.occupiedBy.remainingStayMinutes -= dt;
      if (seat.occupiedBy.remainingStayMinutes <= 0 && !hitClosing) {
        finalizeSeatCheckout(state, seat, false);
      }
    }
  }

  // 4. Update waiting customers' patience
  const remainingQueue: WaitingCustomer[] = [];
  for (const customer of state.waitingQueue) {
    // Once a staff member is actively walking over to seat them, freeze patience so they don't vanish mid-greeting
    if (customer.assignedStaffId !== null) {
      remainingQueue.push(customer);
      continue;
    }

    customer.patienceMinutes -= dt;
    if (customer.patienceMinutes <= 0) {
      const lostAmount = customer.partySize * customer.unitPrice;
      state.stats.lostParties += 1;
      state.stats.lostPeople += customer.partySize;
      state.stats.lostRevenue += lostAmount;
      appendLog(
        state,
        'loss',
        `${formatGameTime(state.currentMinute)} ${partyLabel(customer.partySize)}が満席・待ち切れのため帰宅（損失 -${formatYen(lostAmount)}）`,
      );
    } else {
      remainingQueue.push(customer);
    }
  }
  state.waitingQueue = remainingQueue;

  // 5. Assign tasks to idle active staff
  const activeStaffIds = rules.staffCount === 1 ? ['staff_1'] : ['staff_1', 'staff_2'];
  const dirtySeatsExist = state.seats.some(
    (s) => s.status === 'NEEDS_CLEARING' && s.reservedByStaffId === null,
  );

  for (const staff of state.staff) {
    if (!activeStaffIds.includes(staff.id)) continue;
    if (staff.state !== 'IDLE') continue;

    // Check if an urgent customer (<25% patience) can be seated immediately
    const queueLen = state.waitingQueue.length;
    const unseated = state.waitingQueue.filter((c) => c.assignedStaffId === null);

    // Sort candidates: urgent (<25%) first, then FIFO arrival order
    const prioritized = [...unseated].sort((a, b) => {
      const aUrgent = a.patienceMinutes / a.maxPatienceMinutes < 0.25 ? 0 : 1;
      const bUrgent = b.patienceMinutes / b.maxPatienceMinutes < 0.25 ? 0 : 1;
      if (aUrgent !== bUrgent) return aUrgent - bUrgent;
      return a.arrivedAtMinute - b.arrivedAtMinute;
    });

    let assignedSeating = false;
    for (const candidate of prioritized) {
      const match = findBestSeatForParty(candidate, state.seats, queueLen, rules);
      if (match) {
        candidate.assignedStaffId = staff.id;
        candidate.isExceptionalUrgent = match.isException;
        match.seat.reservedByStaffId = staff.id;
        if (match.occupiesWholeEightTable && match.seat.partnerSeatId) {
          const partner = state.seats.find((s) => s.id === match.seat.partnerSeatId);
          if (partner) partner.reservedByStaffId = staff.id;
        }
        staff.state = 'MOVING_TO_QUEUE';
        staff.targetSeatId = match.seat.id;
        staff.targetCustomer = {
          ...candidate,
          // Store whole-table intent inside a temporary flag via customer
        };
        assignedSeating = true;
        break;
      }
    }

    // If no one can be seated (or no one is waiting), clear dirty tables
    if (!assignedSeating && dirtySeatsExist) {
      const dirtySeat = state.seats.find(
        (s) => s.status === 'NEEDS_CLEARING' && s.reservedByStaffId === null,
      );
      if (dirtySeat) {
        dirtySeat.reservedByStaffId = staff.id;
        staff.state = 'MOVING_TO_CLEAR';
        staff.targetSeatId = dirtySeat.id;
        staff.clearElapsedGameMinutes = 0;
      }
    }
  }

  // 6. Update staff movement and actions
  const stepDist = STAFF_MOVE_SPEED_PER_GAME_MIN * dt;
  for (const staff of state.staff) {
    if (staff.state === 'IDLE') {
      // Drift cleanly back to home position
      const moved = moveTowards(staff.position, staff.homePosition, stepDist * 0.85);
      staff.position = moved.point;
      continue;
    }

    if (staff.state === 'MOVING_TO_QUEUE') {
      const moved = moveTowards(staff.position, QUEUE_RECEPTION_POINT, stepDist);
      staff.position = moved.point;
      if (moved.arrived && staff.targetCustomer && staff.targetSeatId) {
        // Remove customer from waiting queue and begin guiding to seat
        const idx = state.waitingQueue.findIndex((c) => c.id === staff.targetCustomer!.id);
        if (idx !== -1) {
          state.waitingQueue.splice(idx, 1);
        }

        const seat = state.seats.find((s) => s.id === staff.targetSeatId);
        const partner = seat?.partnerSeatId
          ? state.seats.find((s) => s.id === seat.partnerSeatId)
          : undefined;
        const willOccupyWholeEight =
          seat?.kind === 'table8_half' &&
          (staff.targetCustomer.partySize >= 5 || !rules.allowEightSeatSharing) &&
          partner?.reservedByStaffId === staff.id;
        const seatLabel = seat ? getSeatDisplayNameForLog(seat, willOccupyWholeEight) : '店内席';

        state.pendingOrderPreviews.push({
          customerId: staff.targetCustomer.id,
          partySize: staff.targetCustomer.partySize,
          targetSeatId: staff.targetSeatId,
          targetSeatLabel: seatLabel,
          isWholeEightTable: willOccupyWholeEight,
          orders: staff.targetCustomer.memberOrders,
          createdAtMinute: state.currentMinute,
        });

        staff.state = 'GUIDING_TO_SEAT';
      }
      continue;
    }

    if (staff.state === 'GUIDING_TO_SEAT') {
      const seat = state.seats.find((s) => s.id === staff.targetSeatId);
      const cust = staff.targetCustomer;
      if (!seat || !cust) {
        staff.state = 'IDLE';
        staff.targetSeatId = null;
        staff.targetCustomer = null;
        continue;
      }

      const moved = moveTowards(staff.position, seat.approachPoint, stepDist);
      staff.position = moved.point;

      if (moved.arrived) {
        // Determine whole-table vs half-table for 8-seat
        const partner = seat.partnerSeatId
          ? state.seats.find((s) => s.id === seat.partnerSeatId)
          : undefined;

        const occupiesWholeEight =
          seat.kind === 'table8_half' &&
          (cust.partySize >= 5 || !rules.allowEightSeatSharing) &&
          partner?.reservedByStaffId === staff.id;

        // Check if partner half is currently occupied -> 相席成立!
        let isSharedNow = false;
        if (
          seat.kind === 'table8_half' &&
          !occupiesWholeEight &&
          partner &&
          partner.status === 'OCCUPIED' &&
          partner.occupiedBy &&
          !partner.occupiedBy.isWholeEightTable
        ) {
          isSharedNow = true;
          partner.occupiedBy.isSharedDiscount = true;
          state.stats.sharedSeatingCount += 1;
        }

        seat.status = 'OCCUPIED';
        seat.reservedByStaffId = null;
        seat.occupiedBy = {
          customerId: cust.id,
          partySize: cust.partySize,
          unitPrice: cust.unitPrice,
          baseTotal: cust.partySize * cust.unitPrice,
          remainingStayMinutes: cust.stayMinutes,
          totalStayMinutes: cust.stayMinutes,
          isWholeEightTable: occupiesWholeEight,
          isSharedDiscount: isSharedNow,
          seatedAtMinute: state.currentMinute,
          memberOrders: cust.memberOrders,
        };

        if (occupiesWholeEight && partner) {
          partner.status = 'LINKED_OCCUPIED';
          partner.reservedByStaffId = null;
          partner.occupiedBy = null;
        } else if (partner && partner.reservedByStaffId === staff.id) {
          partner.reservedByStaffId = null;
        }

        state.stats.servedParties += 1;
        state.stats.servedPeople += cust.partySize;
        if (cust.isExceptionalUrgent) {
          state.stats.exceptionSeatingCount += 1;
        }

        const seatName = getSeatDisplayNameForLog(seat, occupiesWholeEight);
        const notes: string[] = [];
        if (cust.isExceptionalUrgent) notes.push('我慢限界例外');
        if (isSharedNow) notes.push('相席成立・単価-10%');
        const noteStr = notes.length > 0 ? `（${notes.join(' / ')}）` : '';
        const orderSnippet = getShortGroupOrderSummary(cust.memberOrders);
        const orderStr = orderSnippet ? `｜注文: ${orderSnippet}` : '';

        appendLog(
          state,
          'seat',
          `${formatGameTime(state.currentMinute)} ${partyLabel(cust.partySize)}が${seatName}に着席${noteStr}${orderStr}`,
        );

        staff.state = 'IDLE';
        staff.targetSeatId = null;
        staff.targetCustomer = null;
      }
      continue;
    }

    if (staff.state === 'MOVING_TO_CLEAR') {
      const seat = state.seats.find((s) => s.id === staff.targetSeatId);
      if (!seat || seat.status !== 'NEEDS_CLEARING') {
        if (seat && seat.reservedByStaffId === staff.id) {
          seat.reservedByStaffId = null;
        }
        staff.state = 'IDLE';
        staff.targetSeatId = null;
        continue;
      }

      const moved = moveTowards(staff.position, seat.approachPoint, stepDist);
      staff.position = moved.point;
      if (moved.arrived) {
        staff.state = 'CLEARING';
        staff.clearElapsedGameMinutes = 0;
      }
      continue;
    }

    if (staff.state === 'CLEARING') {
      const seat = state.seats.find((s) => s.id === staff.targetSeatId);
      if (!seat || seat.status !== 'NEEDS_CLEARING') {
        staff.state = 'IDLE';
        staff.targetSeatId = null;
        continue;
      }

      staff.clearElapsedGameMinutes += dt;
      seat.clearingProgress = Math.min(1, staff.clearElapsedGameMinutes / staff.clearDurationGameMinutes);

      if (staff.clearElapsedGameMinutes >= staff.clearDurationGameMinutes) {
        seat.status = 'AVAILABLE';
        seat.clearingProgress = 0;
        seat.reservedByStaffId = null;

        if (seat.partnerSeatId) {
          const partner = state.seats.find((s) => s.id === seat.partnerSeatId);
          if (partner && partner.status === 'LINKED_CLEARING') {
            partner.status = 'AVAILABLE';
            partner.clearingProgress = 0;
            partner.reservedByStaffId = null;
          }
        }

        staff.state = 'IDLE';
        staff.targetSeatId = null;
        staff.clearElapsedGameMinutes = 0;
      }
    }
  }

  // 7. Handle 20:00 closing settlement
  if (hitClosing) {
    state.isDayFinished = true;

    // Settle any customer currently being guided by staff
    let settledParties = 0;
    let settledAmount = 0;
    for (const staff of state.staff) {
      if (staff.state === 'GUIDING_TO_SEAT' && staff.targetCustomer) {
        const bill = staff.targetCustomer.partySize * staff.targetCustomer.unitPrice;
        state.stats.revenue += bill;
        state.stats.servedParties += 1;
        state.stats.servedPeople += staff.targetCustomer.partySize;
        settledParties += 1;
        settledAmount += bill;
      }
      staff.state = 'IDLE';
      staff.targetCustomer = null;
      staff.targetSeatId = null;
    }

    for (const seat of state.seats) {
      if (seat.status === 'OCCUPIED' && seat.occupiedBy) {
        const info = seat.occupiedBy;
        const bill = info.isSharedDiscount
          ? Math.round((info.baseTotal * 0.9) / 10) * 10
          : info.baseTotal;
        settledParties += 1;
        settledAmount += bill;
        finalizeSeatCheckout(state, seat, true);
      }
    }

    if (settledParties > 0) {
      appendLog(
        state,
        'checkout',
        `20:00 閉店精算：店内の${settledParties}組がお会計完了（+${formatYen(settledAmount)}）`,
      );
    }

    if (state.waitingQueue.length > 0) {
      appendLog(
        state,
        'system',
        `20:00 閉店時刻のため、待機中${state.waitingQueue.length}組のご案内を終了しました。`,
      );
      state.waitingQueue = [];
    }

    appendLog(
      state,
      'system',
      `20:00 本日の営業を終了しました（総売上 ${formatYen(state.stats.revenue)}）`,
    );
  }
}

export interface OccupancyBreakdown {
  overallPercent: number;
  counterPercent: number;
  table4Percent: number;
  table8Percent: number;
}

export function computeOccupancyBreakdown(state: SimulationState): OccupancyBreakdown {
  const elapsed = Math.max(1, state.stats.occupancy.elapsedMinutes);
  const { counterPersonMinutes, table4PersonMinutes, table8PersonMinutes } = state.stats.occupancy;
  const totalPersonMinutes = counterPersonMinutes + table4PersonMinutes + table8PersonMinutes;

  return {
    overallPercent: (totalPersonMinutes / (TOTAL_SEAT_CAPACITY * elapsed)) * 100,
    counterPercent: (counterPersonMinutes / (3 * elapsed)) * 100,
    table4Percent: (table4PersonMinutes / (8 * elapsed)) * 100,
    table8Percent: (table8PersonMinutes / (8 * elapsed)) * 100,
  };
}
