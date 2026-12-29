import { ArrowRight, RotateCcw, Trophy } from 'lucide-react';
import { BestScoreRecord, CampaignState, DayRecord } from '../types/simulation';
import {
  PENALTY_YEN_PER_POINT,
  computeRank,
  formatYen,
  getCampaignTotals,
  shopChoiceLabel,
} from '../engine/simulationEngine';

interface ResultModalProps {
  mode: 'DAY_RESULT' | 'GAME_OVER' | 'CAMPAIGN_CLEAR';
  campaign: CampaignState;
  dayRecord?: DayRecord;
  best?: BestScoreRecord;
  isNewBest?: boolean;
  onProceed: () => void;
  onRetry: () => void;
}

const RANK_STYLE: Record<'S' | 'A' | 'B' | 'C', string> = {
  S: 'bg-[#D99126] text-[#FFF9EB] border-[#7A4B0C]',
  A: 'bg-[#1F7A8C] text-[#FAF3E3] border-[#0F4C5C]',
  B: 'bg-[#3F6F46] text-[#FAF3E3] border-[#1E3B23]',
  C: 'bg-[#6A4A33] text-[#FAF3E3] border-[#3B2416]',
};

export function ResultModal({
  mode,
  campaign,
  dayRecord,
  best,
  isNewBest,
  onProceed,
  onRetry,
}: ResultModalProps) {
  const totals = getCampaignTotals(campaign);
  const rank = computeRank(totals.totalProfit);

  const title =
    mode === 'DAY_RESULT' && dayRecord
      ? `Day ${dayRecord.day} 営業日報`
      : mode === 'GAME_OVER'
        ? '資金ショート（閉店）'
        : '移動販売 3日間リザルト';

  const penaltyRows = dayRecord
    ? [
        { label: '順番飛ばし', pts: dayRecord.mistakes.queue_skip },
        { label: '区分違い', pts: dayRecord.mistakes.wrong_service_type },
        { label: '定員不足', pts: dayRecord.mistakes.capacity_short },
        { label: 'バッティング', pts: dayRecord.mistakes.occupied_seat },
        { label: '誤断り', pts: dayRecord.mistakes.false_full_refusal },
        { label: '注文誤差', pts: dayRecord.mistakes.wrong_order },
      ]
    : [];

  return (
    <div className="fixed inset-0 z-50 bg-[#1F120A]/68 flex items-center justify-center p-3">
      <div className="bg-[#FAF3E3] retro-panel rounded-2xl w-full max-w-[456px] max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 h-3.5 awning-trim border-b-2 border-[#3B2416]" />

        {/* Header */}
        <div className="shrink-0 px-4 py-2.5 bg-[#EAD6B0] border-b-2 border-[#6A4429] flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="text-base font-bold font-pixel text-[#2B1B12] whitespace-nowrap">
              {title}
            </h2>
            <span className="text-[11px] font-mono-num text-[#6A4A33] whitespace-nowrap">
              11:00〜16:00
            </span>
          </div>
          {mode === 'CAMPAIGN_CLEAR' && isNewBest && (
            <span className="inline-flex items-center gap-1 text-xs font-bold font-pixel text-[#8E3226] bg-[#FCE8E3] border border-[#B83B2A] px-2 py-0.5 rounded whitespace-nowrap">
              <Trophy className="w-3.5 h-3.5 text-[#C98A28]" />
              ベスト更新！
            </span>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 slip-paper">
          {mode === 'DAY_RESULT' && dayRecord && (
            <>
              <div className="pb-3 border-b-2 border-dashed border-[#8A6548] space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-bold text-[#6A4A33]">本日の収支（維持費後）</span>
                  <span
                    className={`text-2xl font-bold font-mono-num ${
                      dayRecord.net < 0 ? 'text-[#B83B2A]' : 'text-[#2B1B12]'
                    }`}
                  >
                    {dayRecord.net >= 0 ? `+${formatYen(dayRecord.net)}` : formatYen(dayRecord.net)}
                  </span>
                </div>

                <div className="bg-[#FFFDF6] border-2 border-[#7A5233] rounded-xl p-3 space-y-1.5 text-xs font-mono-num">
                  <div className="flex justify-between text-[#2B1B12]">
                    <span className="font-sans font-bold">売上（{dayRecord.servedParties}組 / {dayRecord.servedPeople}杯）</span>
                    <span className="font-bold">+{formatYen(dayRecord.revenue)}</span>
                  </div>
                  <div
                    className={`flex justify-between ${
                      dayRecord.penaltyPoints > 0 ? 'text-[#B83B2A] font-bold' : 'text-[#7A5A42]'
                    }`}
                  >
                    <span className="font-sans font-bold">
                      減点（{dayRecord.penaltyPoints}pt × -{formatYen(PENALTY_YEN_PER_POINT)}）
                    </span>
                    <span>{formatYen(-dayRecord.penaltiesYen)}</span>
                  </div>
                  <div className="flex justify-between text-[#5C3D28]">
                    <span className="font-sans font-bold">維持費（Day {dayRecord.day}）</span>
                    <span>{formatYen(-dayRecord.upkeep)}</span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-dashed border-[#B09070] text-sm font-bold text-[#2B1B12]">
                    <span className="font-sans">精算後の所持金</span>
                    <span className={dayRecord.balanceAfter < 0 ? 'text-[#B83B2A]' : 'text-[#3F6F46]'}>
                      {formatYen(dayRecord.balanceAfter)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick Info Row */}
              <div className="bg-[#FFFDF6] border-2 border-[#7A5233] rounded-xl p-3 space-y-1.5 text-xs">
                <div className="flex items-baseline justify-between border-b border-dashed border-[#B09070] pb-1">
                  <span className="font-bold font-pixel text-[#2B1B12]">ミス内訳・離脱</span>
                  <span className="font-mono-num text-[11px] text-[#7A5A42]">
                    離脱 {dayRecord.lostParties}組
                  </span>
                </div>
                <div className="space-y-1 font-mono-num">
                  {penaltyRows
                    .filter((r) => r.pts > 0)
                    .map((row) => (
                      <div key={row.label} className="flex justify-between text-[#B83B2A] font-bold">
                        <span className="font-sans">{row.label}</span>
                        <span>
                          {row.pts}pt（{formatYen(-row.pts * PENALTY_YEN_PER_POINT)}）
                        </span>
                      </div>
                    ))}
                  {dayRecord.penaltyPoints === 0 && (
                    <div className="text-[#3F6F46] font-sans font-bold">
                      ノーミス営業でした！
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {mode === 'GAME_OVER' && (
            <div className="space-y-3">
              <div className="rounded-xl border-2 border-[#B83B2A] bg-[#FCE8E3] p-4 text-center space-y-1.5">
                <div className="text-sm font-bold font-pixel text-[#8E3226]">
                  維持費を支払い切れませんでした
                </div>
                <div className="text-2xl font-bold font-mono-num text-[#B83B2A]">
                  所持金 {formatYen(campaign.money)}
                </div>
                <div className="text-xs font-bold text-[#6E2A20]">
                  Day {campaign.day} 終了時点で資金ショートとなりました。
                </div>
              </div>

              <div className="bg-[#FFFDF6] border-2 border-[#7A5233] rounded-xl p-3 space-y-1.5 text-xs font-mono-num">
                {campaign.dayHistory.map((r) => (
                  <div key={r.day} className="flex justify-between text-[#3B2416]">
                    <span className="font-sans font-bold">Day {r.day} 収支</span>
                    <span className={r.net < 0 ? 'text-[#B83B2A] font-bold' : ''}>
                      {r.net >= 0 ? `+${formatYen(r.net)}` : formatYen(r.net)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {mode === 'CAMPAIGN_CLEAR' && (
            <>
              {/* Hero Rank + Operating Profit Summary */}
              <div className="flex items-center justify-between gap-4 pb-3 border-b-2 border-dashed border-[#8A6548]">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-[#6A4A33]">
                    3日間 累計営業利益（投資前）
                  </div>
                  <div className="text-3xl font-bold font-mono-num tracking-tight text-[#2B1B12]">
                    {totals.totalProfit >= 0
                      ? `+${formatYen(totals.totalProfit)}`
                      : formatYen(totals.totalProfit)}
                  </div>
                  <div className="text-xs font-mono-num font-bold text-[#5C3D28] mt-0.5 flex flex-wrap items-baseline gap-x-2">
                    <span>最終所持金 {formatYen(totals.finalMoney)}</span>
                    {best && (
                      <>
                        <span aria-hidden="true" className="text-[#9C7A58]">
                          ·
                        </span>
                        <span>ベスト +{formatYen(best.totalProfit)}</span>
                      </>
                    )}
                  </div>
                </div>

                <div
                  className={`shrink-0 w-16 h-16 rounded-xl border-[3px] shadow-[0_3px_0_rgba(36,21,12,0.3)] flex flex-col items-center justify-center animate-stamp-pop ${RANK_STYLE[rank]}`}
                >
                  <span className="text-[9px] font-bold leading-none opacity-90">評価</span>
                  <span className="text-3xl font-bold leading-tight font-pixel">{rank}</span>
                </div>
              </div>

              {/* Day-by-Day Table */}
              <div className="bg-[#FFFDF6] border-2 border-[#7A5233] rounded-xl p-3 space-y-2 text-xs">
                <div className="flex items-baseline justify-between border-b border-dashed border-[#B09070] pb-1.5">
                  <span className="font-bold font-pixel text-[#2B1B12]">日別サマリー</span>
                  <span className="text-[11px] font-bold text-[#145866]">
                    選択：{shopChoiceLabel(totals.shopChoice)}
                  </span>
                </div>
                <div className="space-y-1.5 font-mono-num">
                  {campaign.dayHistory.map((r) => (
                    <div
                      key={r.day}
                      className="flex items-baseline justify-between gap-2 text-[#3B2416]"
                    >
                      <span className="font-sans font-bold whitespace-nowrap">Day {r.day}</span>
                      <span className="text-[11px] text-[#6A4A33] truncate">
                        売上{formatYen(r.revenue)} / 減点{r.penaltyPoints}pt / 維持{formatYen(r.upkeep)}
                      </span>
                      <span
                        className={`font-bold whitespace-nowrap ${
                          r.net < 0 ? 'text-[#B83B2A]' : 'text-[#3F6F46]'
                        }`}
                      >
                        {r.net >= 0 ? `+${formatYen(r.net)}` : formatYen(r.net)}
                      </span>
                    </div>
                  ))}
                  {campaign.spentOnShop > 0 && (
                    <div className="flex justify-between pt-1.5 border-t border-dashed border-[#B09070] text-[#5C3D28]">
                      <span className="font-sans font-bold">Day 3 投資（新ドリンク）</span>
                      <span>{formatYen(-campaign.spentOnShop)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Strategy Insight Note */}
              <div className="rounded-xl border-2 border-[#7A5233] bg-[#F5EBCE] p-3 text-xs font-bold text-[#3B2416] leading-relaxed">
                {totals.shopChoice === 'none'
                  ? '※ 投資を見送ったため現金は残りましたが、Day 3 の維持費上昇（¥4,000）で単日利益が伸び悩みました。次は新ドリンクを試してみましょう！'
                  : `※ ${shopChoiceLabel(totals.shopChoice)}で稼ぐ力がアップしました（投資¥3,000は回収途中のため現金より営業利益で伸びを確認できます）。`}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 px-4 py-2.5 border-t-2 border-[#24150C] wood-bar flex items-center justify-end gap-2">
          {mode === 'DAY_RESULT' ? (
            <button
              type="button"
              onClick={onProceed}
              className="px-5 py-2 text-xs font-bold font-pixel text-[#FAF3E3] bg-[#3F6F46] rounded-lg retro-btn inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <span>
                {campaign.money < 0
                  ? '結果へ進む'
                  : campaign.day >= 3
                    ? '3日間リザルトへ'
                    : '翌日準備へ'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onRetry}
              className="px-5 py-2 text-xs font-bold font-pixel text-[#FAF3E3] bg-[#8E3226] rounded-lg retro-btn inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Day 1 から挑戦
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
