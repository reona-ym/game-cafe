import {
  ServiceType,
  calculateOrderTotal,
  computeOrderMismatchPoints,
  createEmptyGroupedOrder,
  generateGroupOrder,
} from '../data/menu';
import {
  BestScoreRecord,
  CampaignState,
  DayNumber,
  DayRecord,
  GameState,
  MistakeType,
  Seat,
  ShopChoice,
  TimePeriodInfo,
  WaitingCustomer,
} from '../types/simulation';

// Mobile food truck hours: 11:00–16:00 (5 hours = half of the usual 10-hour café day)
export const START_MINUTE = 11 * 60; // 11:00
export const END_MINUTE = 16 * 60; // 16:00
export const TOTAL_OPEN_MINUTES = END_MINUTE - START_MINUTE; // 300 min
export const DAY_DURATION_REAL_SEC = 90; // Same clock speed (18 real sec = 1 game hour)
export const GAME_MINUTES_PER_REAL_SEC = TOTAL_OPEN_MINUTES / DAY_DURATION_REAL_SEC;
export const TOTAL_SEAT_CAPACITY = 18; // 6 solo + 3 * 4-seat tables

// App version & minimum compatible version for saved best score records
export const APP_VERSION = '0.2.0';
export const MIN_COMPATIBLE_RECORD_VERSION = '0.2.0';

// Fixed Yen deduction per 1 penalty point (applied at Result screen)
export const PENALTY_YEN_PER_POINT = 300;

export const DAY_UPKEEP_YEN: Record<DayNumber, number> = {
  1: 3000,
  2: 3000,
  3: 4000,
};

export const SHOP_ITEM_PRICE = 3000;

const BEST_SCORE_STORAGE_KEY = 'game-cafe-best-score';
const LEGACY_STORAGE_KEYS = ['game-cafe-v02-best-score'];

function isVersionAtLeast(version: string | undefined, minVersion: string): boolean {
  if (!version || typeof version !== 'string') return false;
  const parse = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('.')
      .map((part) => Number.parseInt(part, 10) || 0);
  const a = parse(version);
  const b = parse(minVersion);
  const len = Math.max(a.length, b.length, 3);
  for (let i = 0; i < len; i++) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    if (av !== bv) return av > bv;
  }
  return true;
}

export function formatGameTime(minuteFloat: number): string {
  const clamped = Math.max(START_MINUTE, Math.min(END_MINUTE, Math.floor(minuteFloat)));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function formatYen(amount: number): string {
  const abs = Math.round(Math.abs(amount)).toLocaleString('ja-JP');
  return amount < 0 ? `-¥${abs}` : `¥${abs}`;
}

export function partyLabel(size: number): string {
  return size === 1 ? '1人客' : `${size}人組`;
}

export function shopChoiceLabel(choice: ShopChoice | null): string {
  if (choice === 'latte') return 'カフェラテ開放';
  if (choice === 'earlgrey') return 'アールグレイ開放';
  return '見送り（追加なし）';
}

export function getTimePeriod(minute: number): TimePeriodInfo {
  if (minute >= END_MINUTE) return { id: 'closed', label: '営業終了' };
  if (minute < 13 * 60 + 30) return { id: 'lunch', label: 'ランチ' };
  if (minute < 14 * 60) return { id: 'transition', label: '昼下がり' };
  return { id: 'cafe', label: 'カフェタイム' };
}

function createInitialSeats(): Seat[] {
  return [
    { id: 'S1', label: '1人席1', kind: 'solo', capacity: 1, status: 'AVAILABLE', occupiedBy: null },
    { id: 'S2', label: '1人席2', kind: 'solo', capacity: 1, status: 'AVAILABLE', occupiedBy: null },
    { id: 'S3', label: '1人席3', kind: 'solo', capacity: 1, status: 'AVAILABLE', occupiedBy: null },
    { id: 'S4', label: '1人席4', kind: 'solo', capacity: 1, status: 'AVAILABLE', occupiedBy: null },
    { id: 'S5', label: '1人席5', kind: 'solo', capacity: 1, status: 'AVAILABLE', occupiedBy: null },
    { id: 'S6', label: '1人席6', kind: 'solo', capacity: 1, status: 'AVAILABLE', occupiedBy: null },
    { id: 'T4_A', label: '4人席A', kind: 'table4', capacity: 4, status: 'AVAILABLE', occupiedBy: null },
    { id: 'T4_B', label: '4人席B', kind: 'table4', capacity: 4, status: 'AVAILABLE', occupiedBy: null },
    { id: 'T4_C', label: '4人席C', kind: 'table4', capacity: 4, status: 'AVAILABLE', occupiedBy: null },
  ];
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

function createCustomer(
  state: GameState,
  forceServiceType?: ServiceType,
  forceSize?: number,
): WaitingCustomer {
  const period = getTimePeriod(state.currentMinute).id;

  const serviceType: ServiceType = !state.allowDineIn
    ? 'takeout'
    : (forceServiceType ??
      (Math.random() < (period === 'lunch' ? 0.34 : 0.24) ? 'takeout' : 'dine_in'));

  let partySize = forceSize ?? 1;
  if (!forceSize) {
    if (serviceType === 'takeout') {
      partySize = pickWeighted([
        { value: 1, weight: 68 },
        { value: 2, weight: 26 },
        { value: 3, weight: 6 },
      ]);
    } else if (period === 'lunch') {
      partySize = pickWeighted([
        { value: 1, weight: 56 },
        { value: 2, weight: 20 },
        { value: 3, weight: 10 },
        { value: 4, weight: 14 },
      ]);
    } else {
      partySize = pickWeighted([
        { value: 1, weight: 28 },
        { value: 2, weight: 28 },
        { value: 3, weight: 20 },
        { value: 4, weight: 24 },
      ]);
    }
  }

  let stayMinutes = 0;
  if (serviceType === 'dine_in') {
    stayMinutes = partySize === 1 ? randRange(36, 54) : randRange(50, 76);
  }

  const patienceMinutes =
    serviceType === 'takeout'
      ? !state.allowDineIn
        ? randRange(70, 92)
        : randRange(54, 74)
      : partySize === 1
        ? randRange(58, 80)
        : randRange(70, 96);

  const boostNewDrink =
    state.day === 3 && (state.shopChoice === 'latte' || state.shopChoice === 'earlgrey')
      ? state.shopChoice
      : null;

  const memberOrders = generateGroupOrder(partySize, period, serviceType, {
    unlockedDrinks: state.unlockedDrinks,
    unlockedSizes: state.unlockedSizes,
    unlockedOptions: state.unlockedOptions,
    allowSides: state.allowSides,
    boostNewDrink,
  });
  const orderTotal = calculateOrderTotal(memberOrders);

  return {
    id: state.nextCustomerId++,
    partySize,
    serviceType,
    stayMinutes,
    patienceMinutes,
    maxPatienceMinutes: patienceMinutes,
    arrivedAtMinute: state.currentMinute,
    memberOrders,
    orderTotal,
  };
}

function getNextSpawnInterval(state: GameState): number {
  const queueLen = state.waitingQueue.length;
  if (!state.allowDineIn) {
    // Calibrated for 90s / 300 game-minute food truck days:
    // Day 1: ~7–8 groups (~¥4,500–¥5,100)
    // Day 2 & Day 3 (none / latte): ~9–11 groups (~¥6,000–¥7,900)
    // Day 3 (earlgrey): ~11–13 groups (~¥6,900–¥8,500)
    if (state.day === 1) {
      if (queueLen === 0) return randRange(36, 48);
      if (queueLen === 1) return randRange(42, 56);
      return randRange(50, 66);
    }
    const speedFactor = state.day === 3 && state.shopChoice === 'earlgrey' ? 0.77 : 1.0;
    if (queueLen === 0) return randRange(25, 35) * speedFactor;
    if (queueLen === 1) return randRange(31, 41) * speedFactor;
    return randRange(39, 51) * speedFactor;
  }

  if (queueLen <= 1) return randRange(4.0, 7.2);
  if (queueLen === 2) return randRange(9.0, 14.0);
  if (queueLen === 3) return randRange(14.0, 21.0);
  return randRange(22.0, 30.0);
}

export function createInitialCampaignState(): CampaignState {
  return {
    day: 1,
    money: 0,
    unlockedDrinks: ['blend'],
    unlockedSizes: ['M'],
    unlockedOptions: false,
    allowSides: false,
    allowDineIn: false,
    shopChoice: null,
    spentOnShop: 0,
    dayHistory: [],
  };
}

export function createDayGameState(campaign: CampaignState): GameState {
  const firstSpawnIn =
    campaign.day === 1 ? 26 : campaign.day === 3 && campaign.shopChoice === 'earlgrey' ? 16 : 20;

  const state: GameState = {
    day: campaign.day,
    allowDineIn: campaign.allowDineIn,
    unlockedDrinks: [...campaign.unlockedDrinks],
    unlockedSizes: [...campaign.unlockedSizes],
    unlockedOptions: campaign.unlockedOptions,
    allowSides: campaign.allowSides,
    shopChoice: campaign.shopChoice,
    currentMinute: START_MINUTE,
    isDayFinished: false,
    nextCustomerId: 1,
    nextSpawnInMinutes: firstSpawnIn,
    seats: createInitialSeats(),
    waitingQueue: [],
    selectedQueueCustomerId: null,
    activeOrder: null,
    stats: {
      revenue: 0,
      penaltyPoints: 0,
      penaltiesYen: 0,
      dineInServedParties: 0,
      dineInServedPeople: 0,
      takeoutServedParties: 0,
      takeoutServedPeople: 0,
      justifiedRefusals: 0,
      lostParties: 0,
      lostPeople: 0,
      lostRevenue: 0,
      mistakes: {
        queue_skip: 0,
        wrong_service_type: 0,
        capacity_short: 0,
        occupied_seat: 0,
        false_full_refusal: 0,
        wrong_order: 0,
      },
      occupancy: {
        soloPersonMinutes: 0,
        table4PersonMinutes: 0,
        elapsedMinutes: 0,
      },
    },
  };

  if (!campaign.allowDineIn) {
    // Start with 2 takeout customers right away at 11:00
    state.waitingQueue.push(createCustomer(state, 'takeout', 1));
    state.waitingQueue.push(
      createCustomer(state, 'takeout', Math.random() < 0.45 ? 2 : 1),
    );
  } else {
    state.waitingQueue.push(createCustomer(state, 'dine_in', 2));
    state.waitingQueue.push(createCustomer(state, 'takeout', 1));
    state.waitingQueue.push(createCustomer(state, 'dine_in', 1));
  }

  return state;
}

export function createInitialGameState(): GameState {
  return createDayGameState(createInitialCampaignState());
}

export function stepGameSimulation(
  state: GameState,
  deltaGameMinutes: number,
): { justFinished: boolean; walkedOutCount: number } {
  if (state.isDayFinished || deltaGameMinutes <= 0) {
    return { justFinished: false, walkedOutCount: 0 };
  }

  const prevMinute = state.currentMinute;
  let nextMinute = prevMinute + deltaGameMinutes;
  let hitClosing = false;

  if (nextMinute >= END_MINUTE) {
    nextMinute = END_MINUTE;
    hitClosing = true;
  }

  const dt = nextMinute - prevMinute;
  state.currentMinute = nextMinute;

  // 1. Occupancy accumulation (actual partySize, even if 4 people sit at a solo seat)
  state.stats.occupancy.elapsedMinutes += dt;
  for (const seat of state.seats) {
    if (seat.status === 'OCCUPIED' && seat.occupiedBy) {
      const pMin = seat.occupiedBy.partySize * dt;
      if (seat.kind === 'solo') state.stats.occupancy.soloPersonMinutes += pMin;
      else state.stats.occupancy.table4PersonMinutes += pMin;
    }
  }

  // 2. Seated timers (no clearing wait)
  for (const seat of state.seats) {
    if (seat.status === 'OCCUPIED' && seat.occupiedBy) {
      seat.occupiedBy.remainingStayMinutes -= dt;
      if (seat.occupiedBy.remainingStayMinutes <= 0) {
        seat.occupiedBy = null;
        seat.status = 'AVAILABLE';
      }
    }
  }

  // 3. Waiting queue patience (freeze patience of currently selected customer while picking seat)
  let walkedOutCount = 0;
  const remainingQueue: WaitingCustomer[] = [];
  for (const cust of state.waitingQueue) {
    if (cust.id === state.selectedQueueCustomerId) {
      remainingQueue.push(cust);
      continue;
    }
    cust.patienceMinutes -= dt;
    if (cust.patienceMinutes <= 0) {
      walkedOutCount += 1;
      state.stats.lostParties += 1;
      state.stats.lostPeople += cust.partySize;
      state.stats.lostRevenue += cust.orderTotal;
    } else {
      remainingQueue.push(cust);
    }
  }
  state.waitingQueue = remainingQueue;

  // 4. Continuous spawning
  const spawnCutoff = state.allowDineIn ? END_MINUTE - 8 : END_MINUTE - 14;
  if (!hitClosing && state.currentMinute < spawnCutoff && state.waitingQueue.length < 7) {
    state.nextSpawnInMinutes -= dt;
    if (state.nextSpawnInMinutes <= 0) {
      state.waitingQueue.push(createCustomer(state));
      state.nextSpawnInMinutes = getNextSpawnInterval(state);
    }
  }

  // 5. Closing bell
  if (hitClosing) {
    state.isDayFinished = true;
    state.selectedQueueCustomerId = null;
    state.activeOrder = null;
    state.waitingQueue = [];
    return { justFinished: true, walkedOutCount };
  }

  return { justFinished: false, walkedOutCount };
}

function addPenalty(state: GameState, type: MistakeType, points: number): void {
  if (points <= 0) return;
  state.stats.mistakes[type] += points;
  state.stats.penaltyPoints += points;
  state.stats.penaltiesYen = state.stats.penaltyPoints * PENALTY_YEN_PER_POINT;
}

export function canGuideCustomerNow(state: GameState, cust: WaitingCustomer): boolean {
  if (cust.serviceType === 'takeout') return true;
  return state.seats.some((s) => s.status === 'AVAILABLE' && s.capacity >= cust.partySize);
}

/**
 * Returns the ID of the earliest customer in the queue who can currently be guided.
 */
export function findFirstGuidableCustomerId(state: GameState): number | null {
  for (const cust of state.waitingQueue) {
    if (canGuideCustomerNow(state, cust)) {
      return cust.id;
    }
  }
  return null;
}

export function toggleQueueSelection(
  state: GameState,
  customerId: number,
): 'selected' | 'canceled' | 'ignored' {
  if (state.isDayFinished || state.activeOrder !== null) return 'ignored';
  if (state.selectedQueueCustomerId === customerId) {
    state.selectedQueueCustomerId = null;
    return 'canceled';
  }
  const exists = state.waitingQueue.some((c) => c.id === customerId);
  if (!exists) return 'ignored';
  state.selectedQueueCustomerId = customerId;
  return 'selected';
}

export interface ActionResult {
  ok: boolean;
  tone: 'success' | 'error' | 'info';
  message: string;
}

/**
 * Confirms seat (or takeout) for the currently selected waiting customer.
 * Always transitions immediately into Order Mode, recording any penalties.
 */
export function commitSeatOrTakeout(
  state: GameState,
  target: { type: 'seat'; seatId: string } | { type: 'takeout' },
): ActionResult {
  const selectedId = state.selectedQueueCustomerId;
  if (selectedId === null) {
    return { ok: false, tone: 'info', message: '先に左の待ち行列から客を選んでください' };
  }

  const idx = state.waitingQueue.findIndex((c) => c.id === selectedId);
  if (idx === -1) {
    state.selectedQueueCustomerId = null;
    return { ok: false, tone: 'error', message: '選択した客が見つかりません' };
  }

  const cust = state.waitingQueue[idx];
  const penaltyNotes: string[] = [];
  let addedPoints = 0;

  // 1. Queue skip check against the earliest currently guidable customer
  const firstGuidableId = findFirstGuidableCustomerId(state);
  if (firstGuidableId !== null && cust.id !== firstGuidableId) {
    addPenalty(state, 'queue_skip', cust.partySize);
    addedPoints += cust.partySize;
    penaltyNotes.push(`順番飛ばし+${cust.partySize}pt`);
  }

  let destinationLabel = '持ち帰り';
  let destinationKind: 'seat' | 'takeout' = 'takeout';

  if (target.type === 'takeout') {
    destinationKind = 'takeout';
    destinationLabel = '持ち帰り';
    if (cust.serviceType !== 'takeout') {
      addPenalty(state, 'wrong_service_type', cust.partySize);
      addedPoints += cust.partySize;
      penaltyNotes.push(`区分違い+${cust.partySize}pt`);
    }
  } else {
    const seat = state.seats.find((s) => s.id === target.seatId);
    if (!seat) {
      return { ok: false, tone: 'error', message: '席が見つかりません' };
    }
    destinationKind = 'seat';
    destinationLabel = seat.label;

    if (cust.serviceType === 'takeout') {
      addPenalty(state, 'wrong_service_type', cust.partySize);
      addedPoints += cust.partySize;
      penaltyNotes.push(`区分違い+${cust.partySize}pt`);
    }
    if (seat.status === 'OCCUPIED') {
      addPenalty(state, 'occupied_seat', cust.partySize);
      addedPoints += cust.partySize;
      penaltyNotes.push(`バッティング+${cust.partySize}pt`);
    }
    if (seat.capacity < cust.partySize) {
      addPenalty(state, 'capacity_short', cust.partySize);
      addedPoints += cust.partySize;
      penaltyNotes.push(`定員不足+${cust.partySize}pt`);
    }

    // Seat them immediately (even 4 people in a 1-person seat, or overwriting on collision)
    const stay = cust.stayMinutes > 0 ? cust.stayMinutes : 30;
    seat.status = 'OCCUPIED';
    seat.occupiedBy = {
      customerId: cust.id,
      partySize: cust.partySize,
      remainingStayMinutes: stay,
      totalStayMinutes: stay,
      seatedAtMinute: state.currentMinute,
    };
  }

  // Remove from queue & enter Order Mode
  state.waitingQueue.splice(idx, 1);
  state.selectedQueueCustomerId = null;
  state.activeOrder = {
    customer: cust,
    destinationLabel,
    destinationKind,
    input: createEmptyGroupedOrder(),
  };

  if (addedPoints > 0) {
    return {
      ok: true,
      tone: 'error',
      message: `${penaltyNotes.join(' / ')}`,
    };
  }

  return {
    ok: true,
    tone: 'info',
    message: `${partyLabel(cust.partySize)} → ${destinationLabel} を確定。注文を入力してください`,
  };
}

export function submitFullHouseRefusal(state: GameState): ActionResult {
  const selectedId = state.selectedQueueCustomerId;
  if (selectedId === null) {
    return { ok: false, tone: 'info', message: '先に待ち行列から客を選んでください' };
  }
  const idx = state.waitingQueue.findIndex((c) => c.id === selectedId);
  if (idx === -1) {
    state.selectedQueueCustomerId = null;
    return { ok: false, tone: 'error', message: '客が見つかりません' };
  }
  const cust = state.waitingQueue[idx];

  if (canGuideCustomerNow(state, cust)) {
    addPenalty(state, 'false_full_refusal', cust.partySize);
    return {
      ok: false,
      tone: 'error',
      message: `誤断り +${cust.partySize}pt：まだ案内できます`,
    };
  }

  // Justified refusal — remove from queue with 0 penalty!
  state.waitingQueue.splice(idx, 1);
  state.selectedQueueCustomerId = null;
  state.stats.justifiedRefusals += 1;
  return {
    ok: true,
    tone: 'success',
    message: `満席のため ${partyLabel(cust.partySize)} を丁寧にお断りしました（減点なし）`,
  };
}

export function commitActiveOrder(state: GameState): ActionResult {
  const session = state.activeOrder;
  if (!session) {
    return { ok: false, tone: 'info', message: '入力中の注文がありません' };
  }

  const cust = session.customer;
  const diff = computeOrderMismatchPoints(cust.memberOrders, session.input);

  if (diff.points > 0) {
    addPenalty(state, 'wrong_order', diff.points);
  }

  state.stats.revenue += cust.orderTotal;
  if (cust.serviceType === 'takeout') {
    state.stats.takeoutServedParties += 1;
    state.stats.takeoutServedPeople += cust.partySize;
  } else {
    state.stats.dineInServedParties += 1;
    state.stats.dineInServedPeople += cust.partySize;
  }

  state.activeOrder = null;

  if (diff.points > 0) {
    return {
      ok: true,
      tone: 'error',
      message: `完了 +${formatYen(cust.orderTotal)} / 注文誤差 +${diff.points}pt`,
    };
  }

  return {
    ok: true,
    tone: 'success',
    message: `完璧！ +${formatYen(cust.orderTotal)}（${partyLabel(cust.partySize)}完了）`,
  };
}

export function startOrderFromQueue(state: GameState, customerId: number): ActionResult {
  if (state.isDayFinished || state.activeOrder !== null) {
    return { ok: false, tone: 'info', message: '現在は受付できません' };
  }
  const idx = state.waitingQueue.findIndex((c) => c.id === customerId);
  if (idx === -1) {
    return { ok: false, tone: 'error', message: '選択した客が見つかりません' };
  }

  const cust = state.waitingQueue[idx];
  const penaltyNotes: string[] = [];
  let addedPoints = 0;

  const firstGuidableId = findFirstGuidableCustomerId(state);
  if (firstGuidableId !== null && cust.id !== firstGuidableId) {
    addPenalty(state, 'queue_skip', cust.partySize);
    addedPoints += cust.partySize;
    penaltyNotes.push(`順番飛ばし+${cust.partySize}pt`);
  }

  state.waitingQueue.splice(idx, 1);
  state.selectedQueueCustomerId = null;
  state.activeOrder = {
    customer: cust,
    destinationLabel: '持ち帰り',
    destinationKind: 'takeout',
    input: createEmptyGroupedOrder(),
  };

  if (addedPoints > 0) {
    return {
      ok: true,
      tone: 'error',
      message: `${penaltyNotes.join(' / ')}`,
    };
  }

  return {
    ok: true,
    tone: 'info',
    message: `${partyLabel(cust.partySize)}の注文を受け付けました`,
  };
}

export function finalizeCurrentDay(
  campaign: CampaignState,
  state: GameState,
): {
  nextCampaign: CampaignState;
  record: DayRecord;
  isGameOver: boolean;
} {
  const upkeep = DAY_UPKEEP_YEN[state.day];
  const revenue = state.stats.revenue;
  const penaltyPoints = state.stats.penaltyPoints;
  const penaltiesYen = state.stats.penaltiesYen;
  const net = revenue - penaltiesYen - upkeep;
  const balanceAfter = campaign.money + net;

  const record: DayRecord = {
    day: state.day,
    revenue,
    penaltyPoints,
    penaltiesYen,
    upkeep,
    net,
    balanceAfter,
    servedParties: state.stats.dineInServedParties + state.stats.takeoutServedParties,
    servedPeople: state.stats.dineInServedPeople + state.stats.takeoutServedPeople,
    lostParties: state.stats.lostParties,
    lostRevenue: state.stats.lostRevenue,
    mistakes: { ...state.stats.mistakes },
  };

  const nextCampaign: CampaignState = {
    ...campaign,
    money: balanceAfter,
    dayHistory: [...campaign.dayHistory, record],
  };

  return {
    nextCampaign,
    record,
    isGameOver: balanceAfter < 0,
  };
}

export function applyDayTransitionUnlock(campaign: CampaignState): CampaignState {
  if (campaign.day === 1) {
    return {
      ...campaign,
      day: 2,
      unlockedSizes: ['S', 'M', 'L'],
      unlockedOptions: true,
    };
  }
  return campaign;
}

export function applyShopChoice(campaign: CampaignState, choice: ShopChoice): CampaignState {
  if (campaign.day !== 2) return campaign;

  if (choice === 'latte' && campaign.money >= SHOP_ITEM_PRICE) {
    return {
      ...campaign,
      day: 3,
      money: campaign.money - SHOP_ITEM_PRICE,
      spentOnShop: campaign.spentOnShop + SHOP_ITEM_PRICE,
      shopChoice: 'latte',
      unlockedDrinks: campaign.unlockedDrinks.includes('latte')
        ? campaign.unlockedDrinks
        : [...campaign.unlockedDrinks, 'latte'],
    };
  }

  if (choice === 'earlgrey' && campaign.money >= SHOP_ITEM_PRICE) {
    return {
      ...campaign,
      day: 3,
      money: campaign.money - SHOP_ITEM_PRICE,
      spentOnShop: campaign.spentOnShop + SHOP_ITEM_PRICE,
      shopChoice: 'earlgrey',
      unlockedDrinks: campaign.unlockedDrinks.includes('earlgrey')
        ? campaign.unlockedDrinks
        : [...campaign.unlockedDrinks, 'earlgrey'],
    };
  }

  return {
    ...campaign,
    day: 3,
    shopChoice: 'none',
  };
}

export function getCampaignTotals(campaign: CampaignState): {
  totalRevenue: number;
  totalPenaltyPoints: number;
  totalPenaltiesYen: number;
  totalUpkeep: number;
  totalProfit: number;
  finalMoney: number;
  shopChoice: ShopChoice;
} {
  let totalRevenue = 0;
  let totalPenaltyPoints = 0;
  let totalPenaltiesYen = 0;
  let totalUpkeep = 0;
  let totalProfit = 0;
  for (const r of campaign.dayHistory) {
    totalRevenue += r.revenue;
    totalPenaltyPoints += r.penaltyPoints;
    totalPenaltiesYen += r.penaltiesYen;
    totalUpkeep += r.upkeep;
    totalProfit += r.net;
  }
  return {
    totalRevenue,
    totalPenaltyPoints,
    totalPenaltiesYen,
    totalUpkeep,
    totalProfit,
    finalMoney: campaign.money,
    shopChoice: campaign.shopChoice ?? 'none',
  };
}

export function computeFinalScore(state: GameState): number {
  return state.stats.revenue - state.stats.penaltiesYen;
}

export function computeOccupancyPercent(state: GameState): number {
  const elapsed = Math.max(1, state.stats.occupancy.elapsedMinutes);
  const totalPMin =
    state.stats.occupancy.soloPersonMinutes + state.stats.occupancy.table4PersonMinutes;
  return (totalPMin / (TOTAL_SEAT_CAPACITY * elapsed)) * 100;
}

export function computeRank(totalProfit: number): 'S' | 'A' | 'B' | 'C' {
  if (totalProfit >= 8500) return 'S';
  if (totalProfit >= 6500) return 'A';
  if (totalProfit >= 4000) return 'B';
  return 'C';
}

export function loadBestScore(): BestScoreRecord | null {
  try {
    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      window.localStorage.removeItem(legacyKey);
    }
    const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BestScoreRecord>;
    if (
      typeof parsed.totalProfit !== 'number' ||
      typeof parsed.finalMoney !== 'number' ||
      !isVersionAtLeast(parsed.version, MIN_COMPATIBLE_RECORD_VERSION)
    ) {
      window.localStorage.removeItem(BEST_SCORE_STORAGE_KEY);
      return null;
    }
    return parsed as BestScoreRecord;
  } catch {
    return null;
  }
}

export function saveBestScoreIfHigher(campaign: CampaignState): {
  isNewBest: boolean;
  best: BestScoreRecord;
} {
  const totals = getCampaignTotals(campaign);
  const current: BestScoreRecord = {
    version: APP_VERSION,
    finalMoney: totals.finalMoney,
    totalProfit: totals.totalProfit,
    totalRevenue: totals.totalRevenue,
    totalPenaltyPoints: totals.totalPenaltyPoints,
    shopChoice: totals.shopChoice,
    achievedAt: new Date().toLocaleDateString('ja-JP'),
  };

  const prev = loadBestScore();
  if (!prev || current.totalProfit > prev.totalProfit) {
    try {
      window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, JSON.stringify(current));
    } catch {
      // Ignore storage quota errors
    }
    return { isNewBest: true, best: current };
  }
  return { isNewBest: false, best: prev };
}
