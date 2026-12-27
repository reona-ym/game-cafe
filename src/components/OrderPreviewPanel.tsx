import { EyeOff } from 'lucide-react';
import {
  DrinkId,
  MENU_DRINKS,
  MENU_OPTIONS,
  MENU_SIDES,
  MENU_SIZES,
  MemberOrder,
  OptionId,
  SideId,
  SizeId,
} from '../data/menu';
import { formatGameTime, partyLabel } from '../engine/simulationEngine';
import { OrderPreviewEvent } from '../types/simulation';

export const ORDER_PREVIEW_DURATION_SEC = 4.2;
const FINAL_HOLD_SEC = 0.55;
const ACTIVE_SELECT_WINDOW_SEC = ORDER_PREVIEW_DURATION_SEC - FINAL_HOLD_SEC;

export interface ActiveOrderPreview {
  event: OrderPreviewEvent;
  remainingSec: number;
}

interface OrderPreviewPanelProps {
  activePreview: ActiveOrderPreview;
  queuedPreviewCount: number;
  onDismiss: () => void;
}

const CIRCLED_NUMBERS = ['①', '②', '③', '④'];

type AnimStep =
  | { memberIndex: number; kind: 'drink'; id: DrinkId }
  | { memberIndex: number; kind: 'size'; id: SizeId }
  | { memberIndex: number; kind: 'option'; id: OptionId }
  | { memberIndex: number; kind: 'side'; id: SideId };

function buildOrderAnimationSteps(orders: MemberOrder[]): AnimStep[] {
  const steps: AnimStep[] = [];
  for (const order of orders) {
    steps.push({ memberIndex: order.memberIndex, kind: 'drink', id: order.drinkId });
    steps.push({ memberIndex: order.memberIndex, kind: 'size', id: order.size });
    for (const optId of order.options) {
      steps.push({ memberIndex: order.memberIndex, kind: 'option', id: optId });
    }
    if (order.sideId) {
      steps.push({ memberIndex: order.memberIndex, kind: 'side', id: order.sideId });
    }
  }
  return steps;
}

function computeOrderAnimFrame(orders: MemberOrder[], elapsedSec: number) {
  const steps = buildOrderAnimationSteps(orders);
  const drinks: Record<DrinkId, number> = { blend: 0, latte: 0, earlgrey: 0, milktea: 0 };
  const sizes: Record<SizeId, number> = { M: 0, L: 0 };
  const options: Record<OptionId, number> = { sugar: 0, milk: 0, honey: 0 };
  const sides: Record<SideId, number> = {
    sandwich: 0,
    toast: 0,
    cheesecake: 0,
    shortcake: 0,
  };

  if (steps.length === 0) {
    return {
      totalSteps: 0,
      shownCount: 0,
      activeStep: null as AnimStep | null,
      activeMemberIndex: null as number | null,
      completedMembers: new Set<number>(),
      isComplete: true,
      counts: { drinks, sizes, options, sides },
    };
  }

  const clampedElapsed = Math.max(0, Math.min(ORDER_PREVIEW_DURATION_SEC, elapsedSec));
  const isComplete = clampedElapsed >= ACTIVE_SELECT_WINDOW_SEC;
  const stepDuration = ACTIVE_SELECT_WINDOW_SEC / steps.length;
  const currentStepIndex = isComplete
    ? steps.length - 1
    : Math.min(steps.length - 1, Math.floor(clampedElapsed / stepDuration));

  for (let i = 0; i <= currentStepIndex; i++) {
    const step = steps[i];
    if (step.kind === 'drink') drinks[step.id] += 1;
    else if (step.kind === 'size') sizes[step.id] += 1;
    else if (step.kind === 'option') options[step.id] += 1;
    else sides[step.id] += 1;
  }

  const activeStep = isComplete ? null : steps[currentStepIndex];
  const activeMemberIndex = activeStep ? activeStep.memberIndex : null;
  const completedMembers = new Set<number>();

  if (isComplete) {
    for (const order of orders) completedMembers.add(order.memberIndex);
  } else if (activeMemberIndex !== null) {
    for (const order of orders) {
      if (order.memberIndex < activeMemberIndex) {
        completedMembers.add(order.memberIndex);
      }
    }
  }

  return {
    totalSteps: steps.length,
    shownCount: currentStepIndex + 1,
    activeStep,
    activeMemberIndex,
    completedMembers,
    isComplete,
    counts: { drinks, sizes, options, sides },
  };
}

function getButtonClasses(count: number, isCurrent: boolean): string {
  const base =
    'h-full w-full px-1.5 rounded-lg border-2 flex flex-col items-center justify-center leading-tight cursor-default transition-all duration-120 motion-reduce:transition-none';
  if (isCurrent) {
    return `${base} bg-blue-600 border-blue-700 text-white font-bold scale-[1.04] shadow-sm`;
  }
  if (count > 0) {
    return `${base} bg-blue-50 border-blue-600 text-blue-900 font-bold`;
  }
  return `${base} bg-slate-50 border-slate-200 text-slate-400 font-medium`;
}

export function OrderPreviewPanel({
  activePreview,
  queuedPreviewCount,
  onDismiss,
}: OrderPreviewPanelProps) {
  const elapsedSec = ORDER_PREVIEW_DURATION_SEC - activePreview.remainingSec;
  const anim = computeOrderAnimFrame(activePreview.event.orders, elapsedSec);
  const progressRatio = Math.max(
    0,
    Math.min(1, activePreview.remainingSec / ORDER_PREVIEW_DURATION_SEC),
  );

  return (
    <section
      className="h-full w-full flex flex-col bg-[#F6F7F9] overflow-hidden"
      aria-label="注文内容プレビュー"
    >
      {/* Compact Sub-header with countdown and dismiss button */}
      <div className="shrink-0 bg-white border-b border-slate-200 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]">
        <div className="h-10 flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="text-sm font-bold text-slate-900 whitespace-nowrap shrink-0">
              {partyLabel(activePreview.event.partySize)} → {activePreview.event.targetSeatLabel}
            </h2>
            <span className="text-xs text-slate-500 font-mono-num whitespace-nowrap shrink-0">
              {formatGameTime(activePreview.event.createdAtMinute)} 受付
            </span>
            <span aria-hidden="true" className="text-slate-300 shrink-0">
              ·
            </span>
            <span className="text-xs text-slate-500 whitespace-nowrap truncate">
              閲覧用・入力無効（全自動表示）
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-mono-num font-semibold text-slate-700 whitespace-nowrap">
              残 {activePreview.remainingSec.toFixed(1)}s
              {queuedPreviewCount > 0 ? ` · 次${queuedPreviewCount}組` : ''}
            </span>
            <button
              type="button"
              onClick={onDismiss}
              className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 active:scale-[0.98] transition-all inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5" />
              フロアを見る
            </button>
          </div>
        </div>

        {/* Hairline countdown bar */}
        <div className="h-0.5 w-full bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-blue-600 transition-[width] duration-75"
            style={{ width: `${progressRatio * 100}%` }}
          />
        </div>
      </div>

      {/* Main 2-column full-screen stage (tuned for 915×412 landscape & scales up on PC) */}
      <div className="flex-1 min-h-0 grid grid-cols-12 gap-3 p-3 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {/* Left: All party members' order sentences with sequential active highlight */}
        <div className="col-span-5 min-h-0 bg-white border border-slate-200 rounded-xl p-3 flex flex-col">
          <div className="flex items-baseline justify-between mb-2 shrink-0">
            <span className="text-xs font-bold text-slate-900">注文セリフ（全員分）</span>
            <span className="text-[11px] text-slate-500 font-mono-num">
              {activePreview.event.partySize}名
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto flex flex-col justify-center gap-2">
            {activePreview.event.orders.map((order, idx) => {
              const isCurrent = anim.activeMemberIndex === order.memberIndex;
              const isDone = anim.completedMembers.has(order.memberIndex);
              return (
                <div
                  key={`${activePreview.event.customerId}-${order.memberIndex}`}
                  className={`p-2.5 rounded-lg border-2 transition-colors duration-150 motion-reduce:transition-none ${
                    isCurrent
                      ? 'bg-blue-50 border-blue-600'
                      : isDone
                        ? 'bg-white border-emerald-200'
                        : 'bg-slate-50 border-slate-200 opacity-65'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2 mb-0.5">
                    <span
                      className={`text-[11px] font-bold ${
                        isCurrent
                          ? 'text-blue-700'
                          : isDone
                            ? 'text-emerald-700'
                            : 'text-slate-400'
                      }`}
                    >
                      {CIRCLED_NUMBERS[idx] ?? `${order.memberIndex}.`} お客さま{order.memberIndex}
                    </span>
                    <span
                      className={`text-[10px] font-bold whitespace-nowrap ${
                        isCurrent
                          ? 'text-blue-700'
                          : isDone
                            ? 'text-emerald-700'
                            : 'text-slate-400'
                      }`}
                    >
                      {isCurrent ? '入力中' : isDone ? '済' : '待機'}
                    </span>
                  </div>
                  <p
                    className={`text-[clamp(12px,1.5vw,16.5px)] leading-snug font-medium ${
                      isCurrent
                        ? 'text-slate-900'
                        : isDone
                          ? 'text-slate-700'
                          : 'text-slate-500'
                    }`}
                  >
                    「{order.sentence}」
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Touch-sized read-only order slip button mockup with sequential selection animation */}
        <div className="col-span-7 min-h-0 bg-white border border-slate-200 rounded-xl p-3 flex flex-col select-none">
          <div className="flex items-baseline justify-between mb-2 shrink-0">
            <span className="text-xs font-bold text-slate-900">
              伝票ボタン配置案（操作不可）
            </span>
            <span className="text-[11px] font-mono-num text-slate-500">
              {anim.isComplete
                ? `全${anim.totalSteps}項目 選択完了`
                : `選択中 ${anim.shownCount} / ${anim.totalSteps}`}
            </span>
          </div>

          <div className="flex-1 min-h-0 flex flex-col gap-2.5">
            {/* Drinks (4) */}
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="text-[11px] font-semibold text-slate-500 mb-1 shrink-0">
                ドリンク（4種）
              </div>
              <div className="flex-1 min-h-[46px] grid grid-cols-4 gap-2">
                {MENU_DRINKS.map((drink) => {
                  const count = anim.counts.drinks[drink.id];
                  const isCurrent =
                    anim.activeStep?.kind === 'drink' && anim.activeStep.id === drink.id;
                  return (
                    <button
                      key={drink.id}
                      type="button"
                      disabled
                      className={getButtonClasses(count, isCurrent)}
                    >
                      <span className="text-[clamp(11px,1.3vw,15px)] text-center">
                        {drink.shortName}
                      </span>
                      {count > 0 && (
                        <span
                          className={`font-mono-num text-[11px] mt-0.5 ${
                            isCurrent ? 'text-blue-100' : 'text-blue-700'
                          }`}
                        >
                          ×{count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sizes (2) + Options (3) */}
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="text-[11px] font-semibold text-slate-500 mb-1 shrink-0">
                サイズ（2種）・オプション（3種）
              </div>
              <div className="flex-1 min-h-[46px] grid grid-cols-5 gap-2">
                {MENU_SIZES.map((size) => {
                  const count = anim.counts.sizes[size.id];
                  const isCurrent =
                    anim.activeStep?.kind === 'size' && anim.activeStep.id === size.id;
                  return (
                    <button
                      key={size.id}
                      type="button"
                      disabled
                      className={getButtonClasses(count, isCurrent)}
                    >
                      <span className="text-[clamp(12px,1.35vw,16px)]">{size.id}</span>
                      {count > 0 && (
                        <span
                          className={`font-mono-num text-[11px] mt-0.5 ${
                            isCurrent ? 'text-blue-100' : 'text-blue-700'
                          }`}
                        >
                          ×{count}
                        </span>
                      )}
                    </button>
                  );
                })}
                {MENU_OPTIONS.map((opt) => {
                  const count = anim.counts.options[opt.id];
                  const isCurrent =
                    anim.activeStep?.kind === 'option' && anim.activeStep.id === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled
                      className={getButtonClasses(count, isCurrent)}
                    >
                      <span className="text-[clamp(11px,1.3vw,15px)] whitespace-nowrap">
                        {opt.name}
                      </span>
                      {count > 0 && (
                        <span
                          className={`font-mono-num text-[11px] mt-0.5 ${
                            isCurrent ? 'text-blue-100' : 'text-blue-700'
                          }`}
                        >
                          ×{count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sides (4) */}
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="text-[11px] font-semibold text-slate-500 mb-1 shrink-0">
                サイド（軽食2種・ケーキ2種）
              </div>
              <div className="flex-1 min-h-[46px] grid grid-cols-4 gap-2">
                {MENU_SIDES.map((side) => {
                  const count = anim.counts.sides[side.id];
                  const isCurrent =
                    anim.activeStep?.kind === 'side' && anim.activeStep.id === side.id;
                  return (
                    <button
                      key={side.id}
                      type="button"
                      disabled
                      className={getButtonClasses(count, isCurrent)}
                    >
                      <span className="text-[clamp(11px,1.3vw,15px)] text-center">
                        {side.shortName}
                      </span>
                      {count > 0 && (
                        <span
                          className={`font-mono-num text-[11px] mt-0.5 ${
                            isCurrent ? 'text-blue-100' : 'text-blue-700'
                          }`}
                        >
                          ×{count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
