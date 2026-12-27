import { RotateCcw, X } from 'lucide-react';
import { RuleFrequency, SeatingRules, SimulationState } from '../types/simulation';
import { computeOccupancyBreakdown, formatYen } from '../engine/simulationEngine';

interface ResultModalProps {
  state: SimulationState;
  rules: SeatingRules;
  onReset: () => void;
  onClose: () => void;
}

const FREQ_LABEL: Record<RuleFrequency, string> = {
  always: '常に許可',
  queue3plus: '3組以上で許可',
  never: '禁止',
};

export function ResultModal({ state, rules, onReset, onClose }: ResultModalProps) {
  const occupancy = computeOccupancyBreakdown(state);
  const potentialRevenue = state.stats.revenue + state.stats.lostRevenue;
  const captureRate =
    potentialRevenue > 0 ? Math.round((state.stats.revenue / potentialRevenue) * 100) : 100;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="result-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-xl w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h2 id="result-modal-title" className="text-lg font-bold text-slate-900">
              本日の営業リザルト
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              営業時間 10:00 〜 20:00 · 来店合計 {state.stats.servedParties + state.stats.lostParties}組
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1 min-h-0">
          {/* Primary KPIs */}
          <div className="grid grid-cols-3 border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-4 border-r border-slate-200">
              <div className="text-xs text-slate-500 mb-1">総売上</div>
              <div className="text-2xl font-bold text-slate-900 font-mono-num">
                {formatYen(state.stats.revenue)}
              </div>
              <div className="text-xs text-slate-500 mt-1 font-mono-num">
                案内 {state.stats.servedParties}組 ({state.stats.servedPeople}名)
              </div>
            </div>

            <div className="p-4 border-r border-slate-200">
              <div className="text-xs text-slate-500 mb-1">機会損失額</div>
              <div
                className={`text-2xl font-bold font-mono-num ${
                  state.stats.lostRevenue > 0 ? 'text-red-600' : 'text-slate-900'
                }`}
              >
                {state.stats.lostRevenue > 0 ? `-${formatYen(state.stats.lostRevenue)}` : '0円'}
              </div>
              <div className="text-xs text-slate-500 mt-1 font-mono-num">
                帰宅 {state.stats.lostParties}組 ({state.stats.lostPeople}名) · 獲得率 {captureRate}%
              </div>
            </div>

            <div className="p-4">
              <div className="text-xs text-slate-500 mb-1">座席稼働率</div>
              <div className="text-2xl font-bold text-blue-700 font-mono-num">
                {occupancy.overallPercent.toFixed(1)}%
              </div>
              <div className="text-xs text-slate-500 mt-1 font-mono-num">
                延べ着席人数 ÷ 19席×10h
              </div>
            </div>
          </div>

          {/* Occupancy Breakdown by Seat Type */}
          <div>
            <h3 className="text-xs font-bold text-slate-800 mb-2.5">
              席種別の稼働率（実着席人数ベース）
            </h3>
            <div className="space-y-2.5">
              {[
                { label: 'カウンター席（1人用×3）', pct: occupancy.counterPercent },
                { label: '4人掛けテーブル（×2卓）', pct: occupancy.table4Percent },
                { label: '8人掛けテーブル（×1卓）', pct: occupancy.table8Percent },
              ].map((row) => (
                <div key={row.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-700 font-medium">{row.label}</span>
                    <span className="font-mono-num font-semibold text-slate-900">
                      {row.pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${Math.min(100, row.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Rule summary */}
          <div className="pt-4 border-t border-slate-200 text-xs text-slate-600 space-y-1">
            <div className="font-semibold text-slate-800 mb-1">終了時の案内ルール設定</div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              <div>1人客→4人席：{FREQ_LABEL[rules.soloToFourSeat]}</div>
              <div>2〜3人組→8人席：{FREQ_LABEL[rules.smallGroupToEightSeat]}</div>
              <div>
                我慢限界例外：{rules.exceptionOnLowPatience ? 'ON' : 'OFF'}（
                {state.stats.exceptionSeatingCount}回発動）
              </div>
              <div>
                8人席相席：{rules.allowEightSeatSharing ? '許可' : '禁止'}（
                {state.stats.sharedSeatingCount}回成立）
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
          >
            閉じてログを見る
          </button>
          <button
            type="button"
            onClick={onReset}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            もう一度プレイ（リセット）
          </button>
        </div>
      </div>
    </div>
  );
}
