import {
  MENU_DRINKS,
  MENU_OPTIONS,
  MENU_SIDES,
  MENU_SIZES,
  countOrderSelections,
} from '../data/menu';
import { formatGameTime, partyLabel } from '../engine/simulationEngine';
import { OrderPreviewEvent } from '../types/simulation';

export const ORDER_PREVIEW_DURATION_SEC = 5.0;

interface ActiveOrderPreview {
  event: OrderPreviewEvent;
  remainingSec: number;
}

interface OrderPreviewPanelProps {
  activePreview: ActiveOrderPreview | null;
  queuedPreviewCount: number;
}

const CIRCLED_NUMBERS = ['①', '②', '③', '④'];

export function OrderPreviewPanel({
  activePreview,
  queuedPreviewCount,
}: OrderPreviewPanelProps) {
  const counts = activePreview ? countOrderSelections(activePreview.event.orders) : null;
  const progressRatio = activePreview
    ? Math.max(0, Math.min(1, activePreview.remainingSec / ORDER_PREVIEW_DURATION_SEC))
    : 0;

  return (
    <section className="p-3.5 border-b border-slate-200 bg-white">
      <div className="flex items-baseline justify-between gap-2 mb-2">
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="text-sm font-bold text-slate-900 whitespace-nowrap">
            注文プレビュー
          </h2>
          <span className="text-[11px] text-slate-500 whitespace-nowrap">
            自動表示 · 入力無効
          </span>
        </div>

        <span className="text-[11px] font-mono-num text-slate-500 whitespace-nowrap shrink-0">
          {activePreview
            ? `残 ${activePreview.remainingSec.toFixed(1)}s${queuedPreviewCount > 0 ? ` · 次${queuedPreviewCount}組` : ''}`
            : '待機中'}
        </span>
      </div>

      {/* 5-second countdown progress bar */}
      <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden mb-2.5">
        <div
          className="h-full bg-blue-600 rounded-full transition-[width] duration-100"
          style={{ width: `${progressRatio * 100}%` }}
        />
      </div>

      {/* Customer Dialogue Area */}
      <div className="border border-slate-200 rounded-lg bg-slate-50 p-2.5 mb-2.5 min-h-[96px] flex flex-col">
        {activePreview ? (
          <>
            <div className="flex items-baseline justify-between text-[11px] text-slate-600 mb-1.5">
              <span className="font-semibold text-slate-900">
                {partyLabel(activePreview.event.partySize)} → {activePreview.event.targetSeatLabel}
              </span>
              <span className="font-mono-num text-slate-400">
                {formatGameTime(activePreview.event.createdAtMinute)} 受付
              </span>
            </div>

            <div className="space-y-1">
              {activePreview.event.orders.map((order, idx) => (
                <p
                  key={`${activePreview.event.customerId}-${order.memberIndex}`}
                  className="text-xs leading-snug text-slate-800"
                >
                  <span className="font-semibold text-slate-500 mr-1">
                    {CIRCLED_NUMBERS[idx] ?? `${order.memberIndex}.`}
                  </span>
                  「{order.sentence}」
                </p>
              ))}
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-center text-xs text-slate-400 px-2">
            店員が待ち行列から案内を始めると、ここに1〜4人分の注文セリフが約5秒間自動表示されます。
          </div>
        )}
      </div>

      {/* Read-only Order Slip Button Layout Mockup */}
      <div>
        <div className="flex items-baseline justify-between mb-1.5">
          <span className="text-[11px] font-semibold text-slate-700">
            伝票ボタン配置案（閲覧用・操作不可）
          </span>
          <span className="text-[11px] text-slate-400">
            青枠＝注文に含まれる項目
          </span>
        </div>

        <div className="space-y-1.5 select-none">
          {/* Drinks (4) */}
          <div className="grid grid-cols-4 gap-1">
            {MENU_DRINKS.map((drink) => {
              const count = counts?.drinks[drink.id] ?? 0;
              const active = count > 0;
              return (
                <button
                  key={drink.id}
                  type="button"
                  disabled
                  aria-label={`${drink.name} ${count}点`}
                  className={`px-1 py-1.5 rounded-md border text-[11px] font-medium leading-tight text-center cursor-default transition-colors ${
                    active
                      ? 'bg-blue-50 border-blue-500 text-blue-800 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-400'
                  }`}
                >
                  <span className="block truncate">{drink.shortName}</span>
                  {active && (
                    <span className="font-mono-num text-[10px] text-blue-600">×{count}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Sizes (2) + Options (3) */}
          <div className="grid grid-cols-5 gap-1">
            {MENU_SIZES.map((size) => {
              const count = counts?.sizes[size.id] ?? 0;
              const active = count > 0;
              return (
                <button
                  key={size.id}
                  type="button"
                  disabled
                  className={`px-1 py-1 rounded-md border text-[11px] font-medium cursor-default whitespace-nowrap ${
                    active
                      ? 'bg-blue-50 border-blue-500 text-blue-800 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-400'
                  }`}
                >
                  {size.id}
                  {active ? `×${count}` : ''}
                </button>
              );
            })}
            {MENU_OPTIONS.map((opt) => {
              const count = counts?.options[opt.id] ?? 0;
              const active = count > 0;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled
                  className={`px-1 py-1 rounded-md border text-[11px] font-medium cursor-default whitespace-nowrap ${
                    active
                      ? 'bg-blue-50 border-blue-500 text-blue-800 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-400'
                  }`}
                >
                  {opt.name}
                  {active ? `×${count}` : ''}
                </button>
              );
            })}
          </div>

          {/* Sides (4) */}
          <div className="grid grid-cols-4 gap-1">
            {MENU_SIDES.map((side) => {
              const count = counts?.sides[side.id] ?? 0;
              const active = count > 0;
              return (
                <button
                  key={side.id}
                  type="button"
                  disabled
                  className={`px-1 py-1.5 rounded-md border text-[11px] font-medium leading-tight text-center cursor-default ${
                    active
                      ? 'bg-blue-50 border-blue-500 text-blue-800 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-400'
                  }`}
                >
                  <span className="block truncate">{side.shortName}</span>
                  {active && (
                    <span className="font-mono-num text-[10px] text-blue-600">×{count}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
