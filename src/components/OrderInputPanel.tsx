import { useState } from 'react';
import { Check, Lock, RotateCcw } from 'lucide-react';
import {
  DrinkId,
  GroupedOrderInput,
  MENU_DRINKS,
  MENU_OPTIONS,
  MENU_SIDES,
  MENU_SIZES,
  SizeId,
  getDrinkSizeSummary,
  getGroupedTotals,
} from '../data/menu';
import { ActiveOrderSession } from '../types/simulation';
import { formatGameTime, partyLabel } from '../engine/simulationEngine';
import { playTap } from '../audio/sfx';
import {
  PixelDrinkIcon,
  PixelOptionIcon,
  PixelSideIcon,
  PixelTakeoutBag,
} from './PixelIcons';

interface OrderInputPanelProps {
  session: ActiveOrderSession;
  unlockedDrinks: DrinkId[];
  unlockedSizes: SizeId[];
  unlockedOptions: boolean;
  allowSides: boolean;
  onChangeInput: (updater: (prev: GroupedOrderInput) => GroupedOrderInput) => void;
  onResetInput: () => void;
  onConfirm: () => void;
}

type GuideStep = 1 | 2 | 3 | 4 | 'done';

const CIRCLE_NUMBERS = ['①', '②', '③', '④'];

export function OrderInputPanel({
  session,
  unlockedDrinks,
  unlockedSizes,
  unlockedOptions,
  allowSides,
  onChangeInput,
  onResetInput,
  onConfirm,
}: OrderInputPanelProps) {
  const [selectedDrink, setSelectedDrink] = useState<DrinkId | null>(null);
  const [guideStep, setGuideStep] = useState<GuideStep>(1);

  const { customer, destinationLabel, input } = session;
  const isTakeout = customer.serviceType === 'takeout';
  const totals = getGroupedTotals(input);
  const activeDrinkInfo = selectedDrink
    ? MENU_DRINKS.find((d) => d.id === selectedDrink) ?? null
    : null;

  const handleSelectDrink = (drinkId: DrinkId) => {
    if (!unlockedDrinks.includes(drinkId)) return;
    playTap();
    setSelectedDrink(drinkId);
    setGuideStep(2);
  };

  const handleAddSize = (sizeId: SizeId) => {
    if (!selectedDrink || !unlockedSizes.includes(sizeId)) return;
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
    if (unlockedOptions) {
      setGuideStep(3);
    } else if (allowSides) {
      setGuideStep(4);
    } else {
      setGuideStep('done');
    }
  };

  const handleResetSizesForActiveDrink = () => {
    if (!selectedDrink) return;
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
    if (!unlockedOptions) return;
    playTap();
    onChangeInput((prev) => ({
      ...prev,
      options: {
        ...prev.options,
        [optionId]: prev.options[optionId] + 1,
      },
    }));
    setGuideStep(allowSides ? 4 : 'done');
  };

  const handleResetOptions = () => {
    if (!unlockedOptions) return;
    playTap();
    onChangeInput((prev) => ({
      ...prev,
      options: { sugar: 0, milk: 0, honey: 0 },
    }));
    setGuideStep(allowSides ? 4 : 'done');
  };

  const handleAddSide = (sideId: 'sandwich' | 'toast' | 'cheesecake') => {
    if (!allowSides) return;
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
    if (!allowSides) return;
    playTap();
    onChangeInput((prev) => ({
      ...prev,
      sides: { sandwich: 0, toast: 0, cheesecake: 0 },
    }));
  };

  const handleResetAll = () => {
    playTap();
    onResetInput();
    setSelectedDrink(null);
    setGuideStep(1);
  };

  const isDrinkRowGuided = guideStep === 1;
  const isSizeRowGuided = guideStep === 2;
  const isOptionRowGuided = guideStep === 3 && unlockedOptions;
  const isSideRowGuided = guideStep === 4 && allowSides;
  const isReadyToConfirm = guideStep === 'done';

  const activeDrinkHasSizes = selectedDrink
    ? input.drinkSizes[selectedDrink].S +
        input.drinkSizes[selectedDrink].M +
        input.drinkSizes[selectedDrink].L >
      0
    : false;

  return (
    <div className="h-full w-full flex flex-col cafe-wall-bg text-[#2B1B12] select-none">
      {/* Compact Sub-header */}
      <div className="shrink-0 h-9 wood-bar border-b-2 border-[#24150C] px-3 flex items-center justify-between gap-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] text-[#FAF3E3]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-bold font-pixel text-[#FAF3E3] whitespace-nowrap">
            {partyLabel(customer.partySize)} → {destinationLabel}
          </span>
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded border whitespace-nowrap ${
              isTakeout
                ? 'bg-[#FDE6C4] border-[#B86320] text-[#7D3A08]'
                : 'bg-[#DCECE0] border-[#3F6F46] text-[#274B2C]'
            }`}
          >
            {isTakeout && <PixelTakeoutBag className="w-2.5 h-2.5" />}
            {isTakeout ? '持ち帰り' : '店内利用'}
          </span>
          <span aria-hidden="true" className="text-[#8C6543] text-xs">
            ·
          </span>
          <span className="text-[11px] font-mono-num text-[#E5CFA9] whitespace-nowrap">
            {formatGameTime(customer.arrivedAtMinute)} 受付
          </span>
        </div>

        <span className="text-[11px] font-bold text-[#E5CFA9] whitespace-nowrap hidden sm:inline">
          ボタンで加算 · 各段右端で0リセット
        </span>
      </div>

      {/* Main Stacked Portrait Workspace: Top Slip Paper / Bottom 4-Row Buttons */}
      <div className="flex-1 min-h-0 flex flex-col">
        {/* Top: Full-Width Party Order Sentences (Retro Slip Paper) */}
        <section className="flex-[38] min-h-0 border-b-[3px] border-[#3B2416] slip-paper flex flex-col">
          <div className="shrink-0 px-3 py-1.5 border-b-2 border-[#7A5233] bg-[#EAD6B0] flex items-baseline justify-between gap-2">
            <span className="text-xs font-bold font-pixel text-[#2B1B12]">注文伝票</span>
            <span className="text-[10px] font-bold text-[#6A4A33] whitespace-nowrap">
              全員分まとめて入力
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2">
            {customer.memberOrders.map((order, idx) => (
              <div
                key={order.memberIndex}
                className="rounded-lg border-2 border-[#7A5233] bg-[#FFFDF6] px-3 py-2 text-[13px] font-bold leading-snug text-[#2B1B12] shadow-[0_2px_0_rgba(74,46,27,0.22)]"
              >
                <span className="font-pixel text-[#8E3226] mr-1">
                  {CIRCLE_NUMBERS[idx] ?? `${idx + 1}.`}
                </span>
                <span>「{order.sentence}」</span>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom: Full-Width Framed Drink+Size Set + Separate Option Row + Side Row (Thumb Zone) */}
        <section className="flex-[62] min-h-0 flex flex-col p-2 gap-1.5 overflow-y-auto">
          {/* Paired Set Frame: Row 1 (Drinks) + Row 2 (Sizes) */}
          <div className="flex-[2] min-h-0 rounded-xl bg-[#EFE0C2] retro-panel p-1.5 flex flex-col gap-1">
            <div className="text-[10px] font-bold text-[#4A2E1B] px-1 flex items-baseline justify-between">
              <span>ドリンク・サイズ（セット）</span>
              <span
                className={`font-bold font-pixel whitespace-nowrap ${
                  activeDrinkInfo ? 'text-[#145866]' : 'text-[#7A5A42]'
                }`}
              >
                選択中：{activeDrinkInfo ? activeDrinkInfo.shortName : '未選択'}
              </span>
            </div>

            {/* Row 1: 4 Drinks */}
            <div
              className={`flex-1 min-h-0 rounded-lg p-1 flex flex-col gap-0.5 transition-colors border-2 ${
                isDrinkRowGuided
                  ? 'bg-[#FCE3BC] border-[#D97724]'
                  : 'bg-transparent border-transparent'
              }`}
            >
              <div className="text-[10px] font-bold px-0.5 flex items-baseline justify-between leading-none">
                <span className={isDrinkRowGuided ? 'text-[#8A3B08]' : 'text-[#6A4A33]'}>
                  1. ドリンク
                </span>
                {isDrinkRowGuided && (
                  <span className="text-[#8A3B08] font-pixel font-bold">◀ 次ここ</span>
                )}
              </div>
              <div className="flex-1 min-h-[42px] grid grid-cols-4 gap-1.5">
                {MENU_DRINKS.map((drink) => {
                  const isUnlocked = unlockedDrinks.includes(drink.id);
                  const isSelected = selectedDrink === drink.id;
                  const summary = getDrinkSizeSummary(input.drinkSizes[drink.id]);
                  const hasAny = summary.length > 0;
                  const lockLabel = drink.id === 'milktea' ? '準備中' : 'Day3〜';

                  if (!isUnlocked) {
                    return (
                      <button
                        key={drink.id}
                        type="button"
                        disabled
                        className="rounded-lg px-1 py-0.5 flex flex-col items-center justify-center leading-tight bg-[#DFD1B5] border-2 border-[#A89174] text-[#7D654C] opacity-65 cursor-not-allowed"
                      >
                        <Lock className="w-3.5 h-3.5 mb-0.5" />
                        <span className="text-[10px] font-bold whitespace-nowrap">
                          {drink.shortName}
                        </span>
                        <span className="text-[9px] font-mono-num font-bold">{lockLabel}</span>
                      </button>
                    );
                  }

                  return (
                    <button
                      key={drink.id}
                      type="button"
                      onClick={() => handleSelectDrink(drink.id)}
                      className={`rounded-lg px-1 py-0.5 flex flex-col items-center justify-center leading-tight retro-btn cursor-pointer ${
                        isSelected
                          ? 'bg-[#1F7A8C] border-[#0F4C5C] text-[#FAF3E3]'
                          : hasAny
                            ? 'bg-[#D7F0F2] border-[#1F7A8C] text-[#0F4C5C]'
                            : 'bg-[#FAF3E3] text-[#2B1B12]'
                      }`}
                    >
                      <PixelDrinkIcon drinkId={drink.id} className="w-5 h-5" />
                      <span className="text-[10px] sm:text-[11px] font-bold whitespace-nowrap">
                        {drink.shortName}
                      </span>
                      <span
                        className={`text-[10px] font-mono-num font-bold min-h-[12px] ${
                          isSelected
                            ? 'text-[#D7F0F2]'
                            : hasAny
                              ? 'text-[#145866]'
                              : 'text-[#9C7A58]'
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
              className={`flex-1 min-h-0 rounded-lg p-1 flex flex-col gap-0.5 transition-colors border-2 ${
                isSizeRowGuided
                  ? 'bg-[#FCE3BC] border-[#D97724]'
                  : 'bg-transparent border-transparent'
              }`}
            >
              <div className="text-[10px] font-bold px-0.5 flex items-baseline justify-between leading-none">
                <span className={isSizeRowGuided ? 'text-[#8A3B08]' : 'text-[#6A4A33]'}>
                  {activeDrinkInfo
                    ? `2. サイズ（${activeDrinkInfo.shortName}）`
                    : '2. サイズ（先にドリンクを選択）'}
                </span>
                {isSizeRowGuided && (
                  <span className="text-[#8A3B08] font-pixel font-bold">◀ 次ここ</span>
                )}
              </div>
              <div className="flex-1 min-h-[38px] grid grid-cols-4 gap-1.5">
                {MENU_SIZES.map((size) => {
                  const isUnlocked = unlockedSizes.includes(size.id);
                  const count = selectedDrink ? input.drinkSizes[selectedDrink][size.id] : 0;
                  const active = count > 0;
                  const disabled = !selectedDrink || !isUnlocked;

                  if (!isUnlocked) {
                    return (
                      <button
                        key={size.id}
                        type="button"
                        disabled
                        className="rounded-lg px-1 py-0.5 flex flex-col items-center justify-center leading-none bg-[#DFD1B5] border-2 border-[#A89174] text-[#7D654C] opacity-65 cursor-not-allowed"
                      >
                        <span className="text-xs font-bold font-pixel inline-flex items-center gap-0.5">
                          <Lock className="w-2.5 h-2.5" />
                          {size.name}
                        </span>
                        <span className="text-[9px] font-mono-num font-bold mt-0.5">Day2〜</span>
                      </button>
                    );
                  }

                  return (
                    <button
                      key={size.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleAddSize(size.id)}
                      className={`rounded-lg px-1.5 py-0.5 flex items-center justify-center gap-1 retro-btn ${
                        disabled
                          ? 'bg-[#E5D7BC] text-[#8E7358] opacity-55 cursor-not-allowed'
                          : active
                            ? 'bg-[#4A2E1B] border-[#24150C] text-[#FAF3E3] cursor-pointer'
                            : 'bg-[#FAF3E3] text-[#2B1B12] cursor-pointer'
                      }`}
                    >
                      <span className="text-sm font-bold font-pixel">{size.name}</span>
                      {active && (
                        <span className="text-xs font-mono-num font-bold text-[#F8DA8A]">
                          ×{count}
                        </span>
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={!selectedDrink}
                  onClick={handleResetSizesForActiveDrink}
                  className={`rounded-lg px-1 py-0.5 flex items-center justify-center gap-1 text-[11px] font-bold whitespace-nowrap retro-btn ${
                    !selectedDrink
                      ? 'bg-[#E5D7BC] text-[#8E7358] opacity-55 cursor-not-allowed'
                      : activeDrinkHasSizes
                        ? 'bg-[#E8D2AB] text-[#2B1B12] cursor-pointer'
                        : 'bg-[#DFCEAE] text-[#8A6B4A] cursor-pointer'
                  }`}
                >
                  <RotateCcw className="w-3 h-3 shrink-0" />
                  <span>0</span>
                </button>
              </div>
            </div>
          </div>

          {/* Row 3: 3 Options (Separate panel, inner row box identical to Rows 1 & 2 for exact alignment) */}
          <div className="flex-1 min-h-0 rounded-xl bg-[#EFE0C2] retro-panel p-1.5 flex flex-col">
            <div
              className={`flex-1 min-h-0 rounded-lg p-1 flex flex-col gap-0.5 transition-colors border-2 ${
                isOptionRowGuided
                  ? 'bg-[#FCE3BC] border-[#D97724]'
                  : 'bg-transparent border-transparent'
              }`}
            >
              <div className="text-[10px] font-bold px-0.5 flex items-baseline justify-between leading-none">
                <span className={isOptionRowGuided ? 'text-[#8A3B08]' : 'text-[#6A4A33]'}>
                  3. オプション（全員合計）
                </span>
                {isOptionRowGuided ? (
                  <span className="text-[#8A3B08] font-pixel font-bold">◀ 次ここ</span>
                ) : !unlockedOptions ? (
                  <span className="text-[#7D654C] font-mono-num font-bold inline-flex items-center gap-0.5">
                    <Lock className="w-2.5 h-2.5" />
                    Day2〜
                  </span>
                ) : null}
              </div>
              <div className="flex-1 min-h-[38px] grid grid-cols-4 gap-1.5">
                {MENU_OPTIONS.map((opt) => {
                  const count = input.options[opt.id];
                  const active = count > 0;

                  if (!unlockedOptions) {
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled
                        className="rounded-lg px-1 py-0.5 flex flex-col items-center justify-center leading-none bg-[#DFD1B5] border-2 border-[#A89174] text-[#7D654C] opacity-65 cursor-not-allowed"
                      >
                        <span className="text-[11px] font-bold whitespace-nowrap">{opt.name}</span>
                        <span className="text-[9px] font-mono-num mt-0.5">Day2〜</span>
                      </button>
                    );
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleAddOption(opt.id)}
                      className={`rounded-lg px-1 py-0.5 flex items-center justify-center gap-1 retro-btn cursor-pointer ${
                        active
                          ? 'bg-[#C97622] border-[#6E3B0C] text-[#FAF3E3]'
                          : 'bg-[#FAF3E3] text-[#2B1B12]'
                      }`}
                    >
                      <PixelOptionIcon optionId={opt.id} className="w-4 h-4 shrink-0" />
                      <span className="text-[11px] sm:text-xs font-bold whitespace-nowrap">
                        {opt.name}
                      </span>
                      {active && (
                        <span className="text-xs font-mono-num font-bold text-[#FFF3D1]">
                          ×{count}
                        </span>
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={!unlockedOptions}
                  onClick={handleResetOptions}
                  className={`rounded-lg px-1 py-0.5 flex items-center justify-center gap-1 text-[11px] font-bold whitespace-nowrap retro-btn ${
                    !unlockedOptions
                      ? 'bg-[#DFD1B5] border-[#A89174] text-[#7D654C] opacity-55 cursor-not-allowed'
                      : totals.options > 0
                        ? 'bg-[#E8D2AB] text-[#2B1B12] cursor-pointer'
                        : 'bg-[#DFCEAE] text-[#8A6B4A] cursor-pointer'
                  }`}
                >
                  <RotateCcw className="w-3 h-3 shrink-0" />
                  <span>0</span>
                </button>
              </div>
            </div>
          </div>

          {/* Row 4: 3 Sides (Separate panel, inner row box identical to Rows 1 & 2 for exact alignment) */}
          <div className="flex-1 min-h-0 rounded-xl bg-[#EFE0C2] retro-panel p-1.5 flex flex-col">
            <div
              className={`flex-1 min-h-0 rounded-lg p-1 flex flex-col gap-0.5 transition-colors border-2 ${
                isSideRowGuided
                  ? 'bg-[#FCE3BC] border-[#D97724]'
                  : 'bg-transparent border-transparent'
              }`}
            >
              <div className="text-[10px] font-bold px-0.5 flex items-baseline justify-between leading-none">
                <span className={isSideRowGuided ? 'text-[#8A3B08]' : 'text-[#6A4A33]'}>
                  4. 軽食（全員合計）
                </span>
                {isSideRowGuided ? (
                  <span className="text-[#8A3B08] font-pixel font-bold">◀ 次ここ</span>
                ) : !allowSides ? (
                  <span className="text-[#7D654C] font-bold inline-flex items-center gap-0.5">
                    <Lock className="w-2.5 h-2.5" />
                    移動販売外
                  </span>
                ) : null}
              </div>
              <div className="flex-1 min-h-[38px] grid grid-cols-4 gap-1.5">
                {MENU_SIDES.map((side) => {
                  const count = input.sides[side.id];
                  const active = count > 0;

                  if (!allowSides) {
                    return (
                      <button
                        key={side.id}
                        type="button"
                        disabled
                        className="rounded-lg px-1 py-0.5 flex flex-col items-center justify-center leading-none bg-[#DFD1B5] border-2 border-[#A89174] text-[#7D654C] opacity-60 cursor-not-allowed"
                      >
                        <span className="text-[10px] font-bold whitespace-nowrap">
                          {side.shortName}
                        </span>
                        <span className="text-[9px] mt-0.5">対象外</span>
                      </button>
                    );
                  }

                  return (
                    <button
                      key={side.id}
                      type="button"
                      onClick={() => handleAddSide(side.id)}
                      className={`rounded-lg px-1 py-0.5 flex flex-col items-center justify-center leading-tight retro-btn cursor-pointer ${
                        active
                          ? 'bg-[#3F6F46] border-[#1E3B23] text-[#FAF3E3]'
                          : 'bg-[#FAF3E3] text-[#2B1B12]'
                      }`}
                    >
                      <div className="flex items-center gap-1">
                        <PixelSideIcon sideId={side.id} className="w-4 h-4 shrink-0" />
                        <span className="text-[10px] sm:text-[11px] font-bold whitespace-nowrap">
                          {side.shortName}
                        </span>
                      </div>
                      {active && (
                        <span className="text-[10px] font-mono-num font-bold text-[#DCECE0]">
                          ×{count}
                        </span>
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={!allowSides}
                  onClick={handleResetSides}
                  className={`rounded-lg px-1 py-0.5 flex items-center justify-center gap-1 text-[11px] font-bold whitespace-nowrap retro-btn ${
                    !allowSides
                      ? 'bg-[#DFD1B5] border-[#A89174] text-[#7D654C] opacity-55 cursor-not-allowed'
                      : totals.sides > 0
                        ? 'bg-[#E8D2AB] text-[#2B1B12] cursor-pointer'
                        : 'bg-[#DFCEAE] text-[#8A6B4A] cursor-pointer'
                  }`}
                >
                  <RotateCcw className="w-3 h-3 shrink-0" />
                  <span>0</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Totals & Confirm Bar */}
      <div className="shrink-0 h-12 wood-bar border-t-2 border-[#24150C] px-2.5 flex items-center justify-between gap-2 pb-[env(safe-area-inset-bottom)] text-[#FAF3E3]">
        <div className="flex items-baseline gap-1.5 min-w-0 text-[11px] font-mono-num font-bold text-[#F3DFBC] truncate">
          <span className="whitespace-nowrap">飲料{totals.drinks}</span>
          {unlockedOptions && (
            <>
              <span aria-hidden="true" className="text-[#8C6543]">
                ·
              </span>
              <span className="whitespace-nowrap">OP{totals.options}</span>
            </>
          )}
          {allowSides && (
            <>
              <span aria-hidden="true" className="text-[#8C6543]">
                ·
              </span>
              <span className="whitespace-nowrap">軽食{totals.sides}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleResetAll}
            className="px-2.5 py-2 text-xs font-bold text-[#2B1B12] bg-[#F2DFBC] rounded-md retro-btn inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            全リセット
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 text-xs font-bold font-pixel text-[#FAF3E3] bg-[#3F6F46] rounded-md retro-btn inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
              isReadyToConfirm ? 'ring-2 ring-[#F8DA8A] ring-offset-1 ring-offset-[#3B2416]' : ''
            }`}
          >
            <Check className="w-3.5 h-3.5" />
            確定！
          </button>
        </div>
      </div>
    </div>
  );
}
