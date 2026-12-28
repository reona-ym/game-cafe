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
  S: 'bg-[#D99126] text-[#FFF9EB] border-[#7A4B0C]',
  A: 'bg-[#1F7A8C] text-[#FAF3E3] border-[#0F4C5C]',
  B: 'bg-[#3F6F46] text-[#FAF3E3] border-[#1E3B23]',
  C: 'bg-[#6A4A33] text-[#FAF3E3] border-[#3B2416]',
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
    <div className="fixed inset-0 z-50 bg-[#1F120A]/65 flex items-center justify-center p-3">
      <div className="bg-[#FAF3E3] retro-panel rounded-2xl w-full max-w-2xl max-h-[94dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 h-3.5 awning-trim border-b-2 border-[#3B2416]" />

        {/* Header */}
        <div className="shrink-0 px-4 py-2.5 bg-[#EAD6B0] border-b-2 border-[#6A4429] flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="text-base font-bold font-pixel text-[#2B1B12] whitespace-nowrap">
              本日の営業日報
            </h2>
            <span className="text-xs font-mono-num text-[#6A4A33] whitespace-nowrap">
              10:00〜20:00
            </span>
          </div>
          {isNewBest && (
            <span className="inline-flex items-center gap-1 text-xs font-bold font-pixel text-[#8E3226] bg-[#FCE8E3] border border-[#B83B2A] px-2 py-0.5 rounded whitespace-nowrap">
              <Trophy className="w-3.5 h-3.5 text-[#C98A28]" />
              ベスト更新！
            </span>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 slip-paper">
          {/* Primary Score Row */}
          <div className="flex items-center justify-between gap-4 pb-3 border-b-2 border-dashed border-[#8A6548]">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-[#6A4A33]">最終スコア（売上 − 減点）</div>
              <div className="text-3xl font-bold font-mono-num tracking-tight text-[#2B1B12]">
                {formatYen(finalScore)}
              </div>
              <div className="text-xs font-mono-num font-bold text-[#5C3D28] mt-0.5 flex flex-wrap items-baseline gap-x-2">
                <span>売上 {formatYen(stats.revenue)}</span>
                <span aria-hidden="true" className="text-[#9C7A58]">
                  ·
                </span>
                <span className={stats.penaltyPoints > 0 ? 'text-[#B83B2A]' : ''}>
                  減点 {stats.penaltyPoints}pt（{formatYen(-stats.penaltiesYen)}）
                </span>
                <span aria-hidden="true" className="text-[#9C7A58]">
                  ·
                </span>
                <span>自己ベスト {formatYen(best.finalScore)}</span>
              </div>
            </div>

            <div
              className={`shrink-0 w-16 h-16 rounded-xl border-[3px] shadow-[0_3px_0_rgba(36,21,12,0.3)] flex flex-col items-center justify-center animate-stamp-pop ${RANK_STYLE[rank]}`}
            >
              <span className="text-[9px] font-bold leading-none opacity-90">評価</span>
              <span className="text-3xl font-bold leading-tight font-pixel">{rank}</span>
            </div>
          </div>

          {/* 2-Column Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {/* Service & Occupancy Breakdown */}
            <div className="bg-[#FFFDF6] border-2 border-[#7A5233] rounded-xl p-3 space-y-2 shadow-[0_2px_0_rgba(74,46,27,0.2)]">
              <div className="flex items-baseline justify-between border-b border-dashed border-[#B09070] pb-1.5">
                <span className="font-bold font-pixel text-[#2B1B12]">稼働率・接客実績</span>
                <span className="text-base font-bold font-mono-num text-[#3F6F46]">
                  {occupancy.toFixed(1)}%
                </span>
              </div>
              <div className="space-y-1 text-[#3B2416] font-mono-num">
                <div className="flex justify-between">
                  <span className="font-sans font-bold">店内案内</span>
                  <span className="font-bold">
                    {stats.dineInServedParties}組（{stats.dineInServedPeople}人）
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans font-bold">持ち帰り</span>
                  <span className="font-bold">
                    {stats.takeoutServedParties}組（{stats.takeoutServedPeople}人）
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans font-bold">満席お断り（適正）</span>
                  <span className="font-bold">{stats.justifiedRefusals}組</span>
                </div>
                <div className="flex justify-between text-[#7A5A42]">
                  <span className="font-sans font-bold">待ち離脱（機会損失）</span>
                  <span>
                    {stats.lostParties}組 / {formatYen(stats.lostRevenue)}
                  </span>
                </div>
              </div>
            </div>

            {/* 6-Category Penalty Breakdown */}
            <div className="bg-[#FFFDF6] border-2 border-[#7A5233] rounded-xl p-3 space-y-2 shadow-[0_2px_0_rgba(74,46,27,0.2)]">
              <div className="flex items-baseline justify-between border-b border-dashed border-[#B09070] pb-1.5">
                <span className="font-bold font-pixel text-[#2B1B12]">ペナルティ内訳</span>
                <span className="text-[11px] font-mono-num text-[#6A4A33]">
                  1pt = {formatYen(-PENALTY_YEN_PER_POINT)}
                </span>
              </div>
              <div className="space-y-1 font-mono-num">
                {penaltyRows.map((row) => (
                  <div
                    key={row.label}
                    className={`flex justify-between ${
                      row.pts > 0 ? 'text-[#B83B2A] font-bold' : 'text-[#7A5A42]'
                    }`}
                  >
                    <span className="font-sans font-bold">{row.label}</span>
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
        <div className="shrink-0 px-4 py-2.5 border-t-2 border-[#24150C] wood-bar flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onRetry}
            className="px-5 py-2 text-xs font-bold font-pixel text-[#FAF3E3] bg-[#8E3226] rounded-lg retro-btn inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            もう1日チャレンジ
          </button>
        </div>
      </div>
    </div>
  );
}
