import { useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import {
  DrinkId,
  GroupedOrderInput,
  MENU_DRINKS,
  MENU_OPTIONS,
  MENU_SIDES,
  MENU_SIZES,
  getDrinkSizeSummary,
  getGroupedTotals,
} from '../data/menu';
import { ActiveOrderSession } from '../types/simulation';
import { formatGameTime, partyLabel } from '../engine/simulationEngine';
import { playTap } from '../audio/sfx';

interface OrderInputPanelProps {
  session: ActiveOrderSession;
  onChangeInput: (updater: (prev: GroupedOrderInput) => GroupedOrderInput) => void;
  onResetInput: () => void;
  onConfirm: () => void;
}

type GuideStep = 1 | 2 | 3 | 4;

const CIRCLE_NUMBERS = ['①', '②', '③', '④'];

export function OrderInputPanel({
  session,
  onChangeInput,
  onResetInput,
  onConfirm,
}: OrderInputPanelProps) {
  const [selectedDrink, setSelectedDrink] = useState<DrinkId>('blend');
  const [guideStep, setGuideStep] = useState<GuideStep>(1);

  const { customer, destinationLabel, input } = session;
  const isTakeout = customer.serviceType === 'takeout';
  const totals = getGroupedTotals(input);
  const activeDrinkInfo = MENU_DRINKS.find((d) => d.id === selectedDrink) ?? MENU_DRINKS[0];

  const handleSelectDrink = (drinkId: DrinkId) => {
    playTap();
    setSelectedDrink(drinkId);
    setGuideStep(2);
  };

  const handleAddSize = (sizeId: 'S' | 'M' | 'L') => {
    playTap();
    onChangeInput((prev) => ({
      ...prev,
      drinkSizes: {
        ...prev.drinkSizes,
        [selectedDrink]: {
          ...prev.drinkSizes[selectedDrink],
          [sizeId]: prev.drinkSizes[selectedDrink][sizeId] + 1,
        },
      },
    }));
    setGuideStep(3);
  };

  const handleResetSizesForActiveDrink = () => {
    playTap();
    onChangeInput((prev) => ({
      ...prev,
      drinkSizes: {
        ...prev.drinkSizes,
        [selectedDrink]: { S: 0, M: 0, L: 0 },
      },
    }));
  };

  const handleAddOption = (optionId: 'sugar' | 'milk' | 'honey') => {
    playTap();
    onChangeInput((prev) => ({
      ...prev,
      options: {
        ...prev.options,
        [optionId]: prev.options[optionId] + 1,
      },
    }));
    setGuideStep(4);
  };

  const handleResetOptions = () => {
    playTap();
    onChangeInput((prev) => ({
      ...prev,
      options: { sugar: 0, milk: 0, honey: 0 },
    }));
    setGuideStep(4);
  };

  const handleAddSide = (sideId: 'sandwich' | 'toast' | 'cheesecake') => {
    playTap();
    onChangeInput((prev) => ({
      ...prev,
      sides: {
        ...prev.sides,
        [sideId]: prev.sides[sideId] + 1,
      },
    }));
  };

  const handleResetSides = () => {
    playTap();
    onChangeInput((prev) => ({
      ...prev,
      sides: { sandwich: 0, toast: 0, cheesecake: 0 },
    }));
  };

  const handleResetAll = () => {
    playTap();
    onResetInput();
    setGuideStep(1);
  };

  const isDrinkRowGuided = guideStep === 1;
  const isSizeRowGuided = guideStep === 2;
  const isOptionRowGuided = guideStep === 3;
  const isSideRowGuided = guideStep === 4;

  const activeDrinkHasSizes =
    input.drinkSizes[selectedDrink].S +
      input.drinkSizes[selectedDrink].M +
      input.drinkSizes[selectedDrink].L >
    0;

  return (
    <div className="h-full w-full flex flex-col bg-[#F6F7F9] text-slate-900 select-none">
      {/* Compact Sub-header */}
      <div className="shrink-0 h-9 bg-white border-b border-slate-200 px-3 flex items-center justify-between gap-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="text-xs font-bold text-slate-900 whitespace-nowrap">
            {partyLabel(customer.partySize)} → {destinationLabel}
          </span>
          <span
            className={`text-[11px] font-bold whitespace-nowrap ${
              isTakeout ? 'text-orange-700' : 'text-emerald-700'
            }`}
          >
            {isTakeout ? '持ち帰り希望' : '店内利用'}
          </span>
          <span aria-hidden="true" className="text-slate-300 text-xs">
            ·
          </span>
          <span className="text-[11px] font-mono-num text-slate-500 whitespace-nowrap">
            {formatGameTime(customer.arrivedAtMinute)} 受付
          </span>
        </div>

        <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap hidden sm:inline">
          ボタンで加算 · 各段右端で0リセット
        </span>
      </div>

      {/* Main 2-column Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-12 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        {/* Left: All Party Members' Order Sentences */}
        <section className="col-span-5 min-h-0 border-r border-slate-200 bg-white flex flex-col">
          <div className="shrink-0 px-3 py-1.5 border-b border-slate-100 flex items-baseline justify-between gap-2">
            <span className="text-xs font-bold text-slate-900">注文内容</span>
            <span className="text-[10px] font-semibold text-slate-500 whitespace-nowrap">
              全員分まとめて入力
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1.5">
            {customer.memberOrders.map((order, idx) => (
              <div
                key={order.memberIndex}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs leading-snug text-slate-900"
              >
                <span className="font-bold text-slate-700 mr-1">
                  {CIRCLE_NUMBERS[idx] ?? `${idx + 1}.`}
                </span>
                <span>「{order.sentence}」</span>
              </div>
            ))}
          </div>
        </section>

        {/* Right: Framed Drink+Size Set + Separate Option Row + Side Row */}
        <section className="col-span-7 min-h-0 flex flex-col p-2 gap-1.5 overflow-y-auto">
          {/* Paired Set Frame: Row 1 (Drinks) + Row 2 (Sizes) */}
          <div className="flex-[2] min-h-0 rounded-xl border-2 border-slate-400/80 bg-white p-1.5 flex flex-col gap-1">
            <div className="text-[10px] font-bold text-slate-600 px-0.5 flex items-baseline justify-between">
              <span>ドリンク・サイズ（セット）</span>
              <span className="text-blue-700 font-semibold whitespace-nowrap">
                選択中：{activeDrinkInfo.shortName}
              </span>
            </div>

            {/* Row 1: 4 Drinks */}
            <div
              className={`flex-1 min-h-0 rounded-lg p-1 flex flex-col gap-0.5 transition-colors border ${
                isDrinkRowGuided
                  ? 'bg-orange-100/90 border-orange-300'
                  : 'bg-transparent border-transparent'
              }`}
            >
              <div className="text-[10px] font-bold px-0.5 flex items-baseline justify-between leading-none">
                <span className={isDrinkRowGuided ? 'text-orange-900' : 'text-slate-500'}>
                  1. ドリンク
                </span>
                {isDrinkRowGuided && (
                  <span className="text-orange-800 font-bold">次ここ</span>
                )}
              </div>
              <div className="flex-1 min-h-[38px] grid grid-cols-4 gap-1.5">
                {MENU_DRINKS.map((drink) => {
                  const isSelected = selectedDrink === drink.id;
                  const summary = getDrinkSizeSummary(input.drinkSizes[drink.id]);
                  const hasAny = summary.length > 0;
                  return (
                    <button
                      key={drink.id}
                      type="button"
                      onClick={() => handleSelectDrink(drink.id)}
                      className={`rounded-lg border-2 px-1 py-0.5 flex flex-col items-center justify-center leading-tight transition-all active:scale-[0.97] cursor-pointer ${
                        isSelected
                          ? 'bg-blue-600 border-blue-700 text-white shadow-xs'
                          : hasAny
                            ? 'bg-blue-50 border-blue-300 text-blue-900 hover:border-blue-500'
                            : 'bg-white border-slate-300 text-slate-800 hover:border-slate-500'
                      }`}
                    >
                      <span className="text-[11px] sm:text-xs font-bold whitespace-nowrap">
                        {drink.shortName}
                      </span>
                      <span
                        className={`text-[10px] font-mono-num font-bold min-h-[12px] ${
                          isSelected
                            ? 'text-blue-100'
                            : hasAny
                              ? 'text-blue-700'
                              : 'text-slate-400'
                        }`}
                      >
                        {summary || '—'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row 2: 3 Sizes + Right-Side Row Reset */}
            <div
              className={`flex-1 min-h-0 rounded-lg p-1 flex flex-col gap-0.5 transition-colors border ${
                isSizeRowGuided
                  ? 'bg-orange-100/90 border-orange-300'
                  : 'bg-transparent border-transparent'
              }`}
            >
              <div className="text-[10px] font-bold px-0.5 flex items-baseline justify-between leading-none">
                <span className={isSizeRowGuided ? 'text-orange-900' : 'text-slate-500'}>
                  2. サイズ（{activeDrinkInfo.shortName}）
                </span>
                {isSizeRowGuided && (
                  <span className="text-orange-800 font-bold">次ここ</span>
                )}
              </div>
              <div className="flex-1 min-h-[38px] grid grid-cols-4 gap-1.5">
                {MENU_SIZES.map((size) => {
                  const count = input.drinkSizes[selectedDrink][size.id];
                  const active = count > 0;
                  return (
                    <button
                      key={size.id}
                      type="button"
                      onClick={() => handleAddSize(size.id)}
                      className={`rounded-lg border-2 px-1.5 py-0.5 flex items-center justify-center gap-1 transition-all active:scale-[0.97] cursor-pointer ${
                        active
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-white border-slate-300 text-slate-800 hover:border-slate-500'
                      }`}
                    >
                      <span className="text-sm font-bold">{size.name}</span>
                      {active && (
                        <span className="text-xs font-mono-num font-bold text-amber-300">
                          ×{count}
                        </span>
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={handleResetSizesForActiveDrink}
                  className={`rounded-lg border px-1 py-0.5 flex items-center justify-center gap-1 text-[11px] font-bold whitespace-nowrap transition-all active:scale-[0.97] cursor-pointer ${
                    activeDrinkHasSizes
                      ? 'bg-slate-100 border-slate-400 text-slate-800 hover:bg-slate-200'
                      : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100'
                  }`}
                >
                  <RotateCcw className="w-3 h-3 shrink-0" />
                  <span>0</span>
                </button>
              </div>
            </div>
          </div>

          {/* Row 3: 3 Options (Separate from Drink+Size frame) + Right-Side Row Reset */}
          <div
            className={`flex-1 min-h-0 rounded-xl border p-1.5 flex flex-col justify-center gap-0.5 transition-colors ${
              isOptionRowGuided
                ? 'bg-orange-100/90 border-orange-300'
                : 'bg-white border-slate-200'
            }`}
          >
            <div className="text-[10px] font-bold px-0.5 flex items-baseline justify-between leading-none">
              <span className={isOptionRowGuided ? 'text-orange-900' : 'text-slate-500'}>
                3. オプション（全員合計）
              </span>
              {isOptionRowGuided && (
                <span className="text-orange-800 font-bold">次ここ</span>
              )}
            </div>
            <div className="flex-1 min-h-[38px] grid grid-cols-4 gap-1.5">
              {MENU_OPTIONS.map((opt) => {
                const count = input.options[opt.id];
                const active = count > 0;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleAddOption(opt.id)}
                    className={`rounded-lg border-2 px-1 py-0.5 flex items-center justify-center gap-1 transition-all active:scale-[0.97] cursor-pointer ${
                      active
                        ? 'bg-amber-600 border-amber-700 text-white'
                        : 'bg-white border-slate-300 text-slate-800 hover:border-slate-500'
                    }`}
                  >
                    <span className="text-xs sm:text-sm font-bold whitespace-nowrap">{opt.name}</span>
                    {active && (
                      <span className="text-xs font-mono-num font-bold text-amber-100">
                        ×{count}
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleResetOptions}
                className={`rounded-lg border px-1 py-0.5 flex items-center justify-center gap-1 text-[11px] font-bold whitespace-nowrap transition-all active:scale-[0.97] cursor-pointer ${
                  totals.options > 0
                    ? 'bg-slate-100 border-slate-400 text-slate-800 hover:bg-slate-200'
                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                }`}
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                <span>0</span>
              </button>
            </div>
          </div>

          {/* Row 4: 3 Sides (Separate from Drink+Size frame) + Right-Side Row Reset */}
          <div
            className={`flex-1 min-h-0 rounded-xl border p-1.5 flex flex-col justify-center gap-0.5 transition-colors ${
              isSideRowGuided
                ? 'bg-orange-100/90 border-orange-300'
                : 'bg-white border-slate-200'
            }`}
          >
            <div className="text-[10px] font-bold px-0.5 flex items-baseline justify-between leading-none">
              <span className={isSideRowGuided ? 'text-orange-900' : 'text-slate-500'}>
                4. 軽食（全員合計）
              </span>
              {isSideRowGuided && (
                <span className="text-orange-800 font-bold">次ここ</span>
              )}
            </div>
            <div className="flex-1 min-h-[38px] grid grid-cols-4 gap-1.5">
              {MENU_SIDES.map((side) => {
                const count = input.sides[side.id];
                const active = count > 0;
                return (
                  <button
                    key={side.id}
                    type="button"
                    onClick={() => handleAddSide(side.id)}
                    className={`rounded-lg border-2 px-1 py-0.5 flex items-center justify-center gap-1 transition-all active:scale-[0.97] cursor-pointer ${
                      active
                        ? 'bg-emerald-700 border-emerald-800 text-white'
                        : 'bg-white border-slate-300 text-slate-800 hover:border-slate-500'
                    }`}
                  >
                    <span className="text-[11px] sm:text-xs font-bold whitespace-nowrap">
                      {side.shortName}
                    </span>
                    {active && (
                      <span className="text-xs font-mono-num font-bold text-emerald-100">
                        ×{count}
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleResetSides}
                className={`rounded-lg border px-1 py-0.5 flex items-center justify-center gap-1 text-[11px] font-bold whitespace-nowrap transition-all active:scale-[0.97] cursor-pointer ${
                  totals.sides > 0
                    ? 'bg-slate-100 border-slate-400 text-slate-800 hover:bg-slate-200'
                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                }`}
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                <span>0</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Totals & Confirm Bar */}
      <div className="shrink-0 h-11 bg-white border-t border-slate-200 px-3 flex items-center justify-between gap-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-baseline gap-2 min-w-0 text-xs font-mono-num font-semibold text-slate-700">
          <span className="whitespace-nowrap">ドリンク {totals.drinks}杯</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="whitespace-nowrap">OP {totals.options}</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="whitespace-nowrap">軽食 {totals.sides}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleResetAll}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            全リセット
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-5 py-1.5 text-xs font-bold text-white bg-slate-900 border border-slate-900 rounded-md hover:bg-slate-800 active:scale-[0.98] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            確定
          </button>
        </div>
      </div>
    </div>
  );
}
