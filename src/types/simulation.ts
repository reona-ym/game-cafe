import { DrinkId, GroupedOrderInput, MemberOrder, ServiceType, SizeId } from '../data/menu';

export type GamePhase =
  | 'TITLE'
  | 'PLAYING'
  | 'DAY_RESULT'
  | 'SHOP'
  | 'GAME_OVER'
  | 'CAMPAIGN_CLEAR';

export type DayNumber = 1 | 2 | 3;
export type ShopChoice = 'latte' | 'earlgrey' | 'none';

export type SeatKind = 'solo' | 'table4';
export type SeatStatus = 'AVAILABLE' | 'OCCUPIED';

export interface SeatedPartyInfo {
  customerId: number;
  partySize: number;
  remainingStayMinutes: number;
  totalStayMinutes: number;
  seatedAtMinute: number;
}

export interface Seat {
  id: string;
  label: string;
  kind: SeatKind;
  capacity: number;
  status: SeatStatus;
  occupiedBy: SeatedPartyInfo | null;
}

export interface WaitingCustomer {
  id: number;
  partySize: number;
  serviceType: ServiceType;
  stayMinutes: number;
  patienceMinutes: number;
  maxPatienceMinutes: number;
  arrivedAtMinute: number;
  memberOrders: MemberOrder[];
  orderTotal: number;
}

export interface ActiveOrderSession {
  customer: WaitingCustomer;
  destinationLabel: string;
  destinationKind: 'seat' | 'takeout';
  input: GroupedOrderInput;
}

export type MistakeType =
  | 'queue_skip'
  | 'wrong_service_type'
  | 'capacity_short'
  | 'occupied_seat'
  | 'false_full_refusal'
  | 'wrong_order';

export interface MistakeBreakdown {
  queue_skip: number;
  wrong_service_type: number;
  capacity_short: number;
  occupied_seat: number;
  false_full_refusal: number;
  wrong_order: number;
}

export interface OccupancyAccumulators {
  soloPersonMinutes: number;
  table4PersonMinutes: number;
  elapsedMinutes: number;
}

export interface SimulationStats {
  revenue: number;
  penaltyPoints: number;
  penaltiesYen: number;
  dineInServedParties: number;
  dineInServedPeople: number;
  takeoutServedParties: number;
  takeoutServedPeople: number;
  justifiedRefusals: number;
  lostParties: number;
  lostPeople: number;
  lostRevenue: number;
  mistakes: MistakeBreakdown;
  occupancy: OccupancyAccumulators;
}

export interface DayRecord {
  day: DayNumber;
  revenue: number;
  penaltyPoints: number;
  penaltiesYen: number;
  upkeep: number;
  net: number;
  balanceAfter: number;
  servedParties: number;
  servedPeople: number;
  lostParties: number;
  lostRevenue: number;
  mistakes: MistakeBreakdown;
}

export interface CampaignState {
  day: DayNumber;
  money: number;
  unlockedDrinks: DrinkId[];
  unlockedSizes: SizeId[];
  unlockedOptions: boolean;
  allowSides: boolean;
  allowDineIn: boolean;
  shopChoice: ShopChoice | null;
  spentOnShop: number;
  dayHistory: DayRecord[];
}

export interface BestScoreRecord {
  version: string;
  finalMoney: number;
  totalProfit: number;
  totalRevenue: number;
  totalPenaltyPoints: number;
  shopChoice: ShopChoice;
  achievedAt: string;
}

export type TimePeriodId = 'morning' | 'lunch' | 'transition' | 'cafe' | 'evening' | 'closed';

export interface TimePeriodInfo {
  id: TimePeriodId;
  label: string;
}

export interface FeedbackMessage {
  id: number;
  tone: 'success' | 'error' | 'info';
  message: string;
}

export interface GameState {
  day: DayNumber;
  allowDineIn: boolean;
  unlockedDrinks: DrinkId[];
  unlockedSizes: SizeId[];
  unlockedOptions: boolean;
  allowSides: boolean;
  shopChoice: ShopChoice | null;
  currentMinute: number;
  isDayFinished: boolean;
  nextCustomerId: number;
  nextSpawnInMinutes: number;
  seats: Seat[];
  waitingQueue: WaitingCustomer[];
  selectedQueueCustomerId: number | null;
  activeOrder: ActiveOrderSession | null;
  stats: SimulationStats;
}
