import { MemberOrder } from '../data/menu';

export type RuleFrequency = 'always' | 'queue3plus' | 'never';

export interface SeatingRules {
  soloToFourSeat: RuleFrequency;
  smallGroupToEightSeat: RuleFrequency;
  exceptionOnLowPatience: boolean;
  allowEightSeatSharing: boolean;
  staffCount: 1 | 2;
}

export type SeatKind = 'counter' | 'table4' | 'table8_half';

export type SeatStatus =
  | 'AVAILABLE'
  | 'OCCUPIED'
  | 'NEEDS_CLEARING'
  | 'LINKED_OCCUPIED' // Used by T8_R when a single party occupies the whole 8-seat table
  | 'LINKED_CLEARING'; // Used by T8_R when whole-table party leaves and T8_L manages clearing

export interface Point {
  x: number;
  y: number;
}

export interface SeatedPartyInfo {
  customerId: number;
  partySize: number;
  unitPrice: number;
  baseTotal: number;
  remainingStayMinutes: number;
  totalStayMinutes: number;
  isWholeEightTable: boolean;
  isSharedDiscount: boolean;
  seatedAtMinute: number;
  memberOrders: MemberOrder[];
}

export interface Seat {
  id: string;
  label: string;
  kind: SeatKind;
  capacity: number;
  status: SeatStatus;
  position: Point;
  approachPoint: Point;
  occupiedBy: SeatedPartyInfo | null;
  clearingProgress: number; // 0 to 1
  reservedByStaffId: string | null;
  partnerSeatId?: string;
}

export interface WaitingCustomer {
  id: number;
  partySize: number;
  unitPrice: number;
  stayMinutes: number;
  patienceMinutes: number;
  maxPatienceMinutes: number;
  arrivedAtMinute: number;
  assignedStaffId: string | null;
  isExceptionalUrgent: boolean;
  memberOrders: MemberOrder[];
}

export interface OrderPreviewEvent {
  customerId: number;
  partySize: number;
  targetSeatId: string;
  targetSeatLabel: string;
  isWholeEightTable: boolean;
  orders: MemberOrder[];
  createdAtMinute: number;
}

export type StaffState =
  | 'IDLE'
  | 'MOVING_TO_QUEUE'
  | 'GUIDING_TO_SEAT'
  | 'MOVING_TO_CLEAR'
  | 'CLEARING';

export interface StaffMember {
  id: string;
  name: string;
  state: StaffState;
  position: Point;
  homePosition: Point;
  targetSeatId: string | null;
  targetCustomer: WaitingCustomer | null;
  clearDurationGameMinutes: number;
  clearElapsedGameMinutes: number;
}

export type LogCategory = 'seat' | 'checkout' | 'loss' | 'clear' | 'rule' | 'system';

export interface OperationLogEntry {
  id: number;
  timeMinute: number;
  timeText: string;
  category: LogCategory;
  message: string;
}

export interface OccupancyAccumulators {
  counterPersonMinutes: number;
  table4PersonMinutes: number;
  table8PersonMinutes: number;
  elapsedMinutes: number;
}

export interface SimulationStats {
  revenue: number;
  servedParties: number;
  servedPeople: number;
  lostParties: number;
  lostPeople: number;
  lostRevenue: number;
  sharedSeatingCount: number;
  exceptionSeatingCount: number;
  occupancy: OccupancyAccumulators;
}

export type TimePeriodId = 'morning' | 'lunch' | 'transition' | 'cafe' | 'evening' | 'closed';

export interface TimePeriodInfo {
  id: TimePeriodId;
  label: string;
  description: string;
}

export type SimSpeed = 0 | 1 | 2;

export interface SimulationState {
  currentMinute: number;
  isDayFinished: boolean;
  nextCustomerId: number;
  nextLogId: number;
  nextSpawnInMinutes: number;
  seats: Seat[];
  waitingQueue: WaitingCustomer[];
  staff: StaffMember[];
  logs: OperationLogEntry[];
  pendingOrderPreviews: OrderPreviewEvent[];
  stats: SimulationStats;
}
