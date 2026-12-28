import { RotateCcw, Trophy } from 'lucide-react';
import { BestScoreRecord, GameState } from '../types/simulation';
import {
  PENALTY_YEN_PER_POINT,
  computeFinalScore,
  computeOccupancyPercent,
  computeRank,
  formatYen,
} from '../engine/simulationEngine';

interface ResultModalProps {
  state: GameState;
  best: BestScoreRecord;
  isNewBest: boolean;
  onRetry: () => void;
}

const RANK_STYLE: Record<'S' | 'A' | 'B' | 'C', string> = {
  S: 'bg-amber-500 text-white border-amber-600',
  A: 'bg-blue-600 text-white border-blue-700',
  B: 'bg-emerald-600 text-white border-emerald-700',
  C: 'bg-slate-700 text-white border-slate-800',
};

export function ResultModal({ state, best, isNewBest, onRetry }: ResultModalProps) {
  const finalScore = computeFinalScore(state);
  const occupancy = computeOccupancyPercent(state);
  const rank = computeRank(finalScore);
  const { stats } = state;

  const penaltyRows: Array<{ label: string; pts: number }> = [
    { label: '順番飛ばし', pts: stats.mistakes.queue_skip },
    { label: '区分違い', pts: stats.mistakes.wrong_service_type },
    { label: '定員不足', pts: stats.mistakes.capacity_short },
    { label: 'バッティング', pts: stats.mistakes.occupied_seat },
    { label: '誤断り', pts: stats.mistakes.false_full_refusal },
    { label: '注文誤差', pts: stats.mistakes.wrong_order },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[94dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="text-base font-bold text-slate-900 whitespace-nowrap">
              本日の営業リザルト
            </h2>
            <span className="text-xs font-mono-num text-slate-500 whitespace-nowrap">
              10:00〜20:00
            </span>
          </div>
          {isNewBest && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 whitespace-nowrap">
              <Trophy className="w-3.5 h-3.5" />
              ベスト更新
            </span>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
          {/* Primary Score Row */}
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-500">最終スコア（売上 − ペナルティ）</div>
              <div className="text-3xl font-bold font-mono-num tracking-tight text-slate-900">
                {formatYen(finalScore)}
              </div>
              <div className="text-xs font-mono-num text-slate-600 mt-0.5 flex flex-wrap items-baseline gap-x-2">
                <span>売上 {formatYen(stats.revenue)}</span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className={stats.penaltyPoints > 0 ? 'text-red-600 font-semibold' : ''}>
                  減点 {stats.penaltyPoints}pt（{formatYen(-stats.penaltiesYen)}）
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>自己ベスト {formatYen(best.finalScore)}</span>
              </div>
            </div>

            <div
              className={`shrink-0 w-14 h-14 rounded-xl border-2 flex flex-col items-center justify-center ${RANK_STYLE[rank]}`}
            >
              <span className="text-[9px] font-semibold leading-none opacity-85">評価</span>
              <span className="text-2xl font-bold leading-tight font-mono-num">{rank}</span>
            </div>
          </div>

          {/* 2-Column Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {/* Service & Occupancy Breakdown */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
              <div className="flex items-baseline justify-between border-b border-slate-200 pb-1.5">
                <span className="font-bold text-slate-900">稼働率・接客実績</span>
                <span className="text-base font-bold font-mono-num text-slate-900">
                  {occupancy.toFixed(1)}%
                </span>
              </div>
              <div className="space-y-1 text-slate-700 font-mono-num">
                <div className="flex justify-between">
                  <span className="font-sans">店内案内</span>
                  <span className="font-semibold">
                    {stats.dineInServedParties}組（{stats.dineInServedPeople}人）
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans">持ち帰り</span>
                  <span className="font-semibold">
                    {stats.takeoutServedParties}組（{stats.takeoutServedPeople}人）
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans">満席お断り（適正）</span>
                  <span className="font-semibold">{stats.justifiedRefusals}組</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span className="font-sans">待ち離脱（機会損失）</span>
                  <span>
                    {stats.lostParties}組 / {formatYen(stats.lostRevenue)}
                  </span>
                </div>
              </div>
            </div>

            {/* 6-Category Penalty Breakdown */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
              <div className="flex items-baseline justify-between border-b border-slate-200 pb-1.5">
                <span className="font-bold text-slate-900">ペナルティ内訳</span>
                <span className="text-[11px] font-mono-num text-slate-500">
                  1pt = {formatYen(-PENALTY_YEN_PER_POINT)}
                </span>
              </div>
              <div className="space-y-1 font-mono-num">
                {penaltyRows.map((row) => (
                  <div
                    key={row.label}
                    className={`flex justify-between ${
                      row.pts > 0 ? 'text-red-700 font-semibold' : 'text-slate-500'
                    }`}
                  >
                    <span className="font-sans">{row.label}</span>
                    <span>
                      {row.pts}pt（{formatYen(-row.pts * PENALTY_YEN_PER_POINT)}）
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-4 py-2.5 border-t border-slate-200 bg-white flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onRetry}
            className="px-5 py-2 text-xs font-bold text-white bg-slate-900 rounded-lg hover:bg-slate-800 active:scale-[0.98] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            もう1日チャレンジ
          </button>
        </div>
      </div>
    </div>
  );
}
