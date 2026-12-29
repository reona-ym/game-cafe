import { Lock, Play, Sparkles, TrendingUp, Users } from 'lucide-react';
import { CampaignState, DayNumber, ShopChoice } from '../types/simulation';
import { DAY_UPKEEP_YEN, SHOP_ITEM_PRICE, formatYen } from '../engine/simulationEngine';
import { PixelDrinkIcon } from './PixelIcons';

interface ShopModalProps {
  campaign: CampaignState;
  onStartDay2: () => void;
  onChooseDay3: (choice: ShopChoice) => void;
}

export function ShopModal({ campaign, onStartDay2, onChooseDay3 }: ShopModalProps) {
  const nextDay = (campaign.day + 1) as DayNumber;
  const nextUpkeep = DAY_UPKEEP_YEN[nextDay];
  const canAfford = campaign.money >= SHOP_ITEM_PRICE;

  return (
    <div className="fixed inset-0 z-50 bg-[#1F120A]/70 flex items-center justify-center p-3">
      <div className="bg-[#FAF3E3] retro-panel rounded-2xl w-full max-w-[456px] max-h-[92dvh] flex flex-col overflow-hidden">
        <div className="shrink-0 h-3.5 awning-trim border-b-2 border-[#3B2416]" />

        {/* Header */}
        <div className="shrink-0 px-4 py-2.5 bg-[#EAD6B0] border-b-2 border-[#6A4429] flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="text-base font-bold font-pixel text-[#2B1B12] whitespace-nowrap">
              翌日準備 · Day {nextDay}
            </h2>
            <span className="text-[11px] font-mono-num text-[#6A4A33] whitespace-nowrap">
              11:00〜16:00
            </span>
          </div>
          <span className="text-xs font-mono-num font-bold text-[#2B1B12] bg-[#FFFDF6] border-2 border-[#7A5233] px-2 py-0.5 rounded whitespace-nowrap">
            所持 {formatYen(campaign.money)}
          </span>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 slip-paper">
          {/* Next Day Upkeep Notice */}
          <div className="rounded-xl border-2 border-[#7A5233] bg-[#FFFDF6] px-3 py-2 flex items-center justify-between text-xs font-bold">
            <span className="text-[#4A2E1B]">Day {nextDay} の維持費</span>
            <span
              className={`font-mono-num text-sm ${
                nextUpkeep > DAY_UPKEEP_YEN[campaign.day] ? 'text-[#B83B2A]' : 'text-[#2B1B12]'
              }`}
            >
              {formatYen(nextUpkeep)}
              {nextUpkeep > DAY_UPKEEP_YEN[campaign.day] && (
                <span className="ml-1 text-[10px] font-sans">（+{formatYen(1000)}上昇）</span>
              )}
            </span>
          </div>

          {campaign.day === 1 ? (
            /* Day 1 -> Day 2 Automatic Unlock Preview */
            <div className="space-y-3">
              <div className="rounded-xl border-2 border-[#3F6F46] bg-[#EDF5EE] p-3.5 space-y-2.5 shadow-[0_2px_0_rgba(30,59,35,0.25)]">
                <div className="flex items-center gap-1.5 text-sm font-bold font-pixel text-[#274B2C]">
                  <Sparkles className="w-4 h-4 text-[#C98A28] shrink-0" />
                  <span>Day 2 でメニューが開放！</span>
                </div>
                <ul className="text-xs font-bold text-[#2B1B12] space-y-1.5 leading-relaxed">
                  <li className="flex items-baseline gap-1.5">
                    <span className="text-[#3F6F46]">・</span>
                    <span>
                      ブレンドの <span className="font-pixel">S / M / L</span> サイズが開放！
                      （S¥420 / M¥480 / L¥560）
                    </span>
                  </li>
                  <li className="flex items-baseline gap-1.5">
                    <span className="text-[#3F6F46]">・</span>
                    <span>
                      オプション3種（<strong>砂糖・ミルク・はちみつ</strong>）が一斉開放！
                    </span>
                  </li>
                  <li className="flex items-baseline gap-1.5">
                    <span className="text-[#3F6F46]">・</span>
                    <span>来客ペースも上がり、単価アップを狙えます。</span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={onStartDay2}
                className="w-full py-3 text-sm font-bold font-pixel text-[#FAF3E3] bg-[#3F6F46] rounded-xl retro-btn inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                Day 2 営業開始（90秒）
              </button>
            </div>
          ) : (
            /* Day 2 -> Day 3 Menu Investment Choice */
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-[#4A2E1B] leading-snug">
                明日から維持費が <strong className="text-[#B83B2A]">{formatYen(nextUpkeep)}</strong>{' '}
                に上がります。新メニューに投資しますか？（所持金的に片方のみの選択です）
              </div>

              {/* Choice 1: Cafe Latte */}
              <button
                type="button"
                disabled={!canAfford}
                onClick={() => onChooseDay3('latte')}
                className={`w-full text-left rounded-xl p-3 border-2 transition-all flex items-center gap-3 ${
                  canAfford
                    ? 'bg-[#FFFDF6] border-[#6E3F22] hover:bg-[#FFF5E4] retro-card cursor-pointer'
                    : 'bg-[#DFD1B5] border-[#A89174] opacity-60 cursor-not-allowed'
                }`}
              >
                <div className="shrink-0 w-11 h-11 rounded-lg bg-[#EFE0C2] border-2 border-[#6A4429] flex items-center justify-center">
                  <PixelDrinkIcon drinkId="latte" className="w-8 h-8" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-bold font-pixel text-[#2B1B12] inline-flex items-center gap-1">
                      {!canAfford && <Lock className="w-3.5 h-3.5" />}
                      カフェラテ開放
                    </span>
                    <span className="text-xs font-mono-num font-bold text-[#8E3226] whitespace-nowrap">
                      {formatYen(SHOP_ITEM_PRICE)}
                    </span>
                  </div>
                  <div className="text-[11px] font-bold text-[#5C3D28] mt-0.5 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 text-[#1F7A8C] shrink-0" />
                    <span>高単価（S¥480 / M¥550 / L¥640）で稼ぐ</span>
                  </div>
                </div>
              </button>

              {/* Choice 2: Earl Grey */}
              <button
                type="button"
                disabled={!canAfford}
                onClick={() => onChooseDay3('earlgrey')}
                className={`w-full text-left rounded-xl p-3 border-2 transition-all flex items-center gap-3 ${
                  canAfford
                    ? 'bg-[#FFFDF6] border-[#6E3F22] hover:bg-[#FFF5E4] retro-card cursor-pointer'
                    : 'bg-[#DFD1B5] border-[#A89174] opacity-60 cursor-not-allowed'
                }`}
              >
                <div className="shrink-0 w-11 h-11 rounded-lg bg-[#EFE0C2] border-2 border-[#6A4429] flex items-center justify-center">
                  <PixelDrinkIcon drinkId="earlgrey" className="w-8 h-8" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-bold font-pixel text-[#2B1B12] inline-flex items-center gap-1">
                      {!canAfford && <Lock className="w-3.5 h-3.5" />}
                      アールグレイ開放
                    </span>
                    <span className="text-xs font-mono-num font-bold text-[#8E3226] whitespace-nowrap">
                      {formatYen(SHOP_ITEM_PRICE)}
                    </span>
                  </div>
                  <div className="text-[11px] font-bold text-[#5C3D28] mt-0.5 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-[#3F6F46] shrink-0" />
                    <span>来客ペース増（約+25%・S¥440〜L¥580）</span>
                  </div>
                </div>
              </button>

              {/* Choice 3: Skip */}
              <button
                type="button"
                onClick={() => onChooseDay3('none')}
                className="w-full text-left rounded-xl p-3 border-2 border-[#8A6B4A] bg-[#EFE5CF] hover:bg-[#E8DBBF] retro-card cursor-pointer"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-bold font-pixel text-[#4A2E1B]">
                    どちらも選ばない（見送り）
                  </span>
                  <span className="text-xs font-mono-num font-bold text-[#5C3D28] whitespace-nowrap">
                    ¥0
                  </span>
                </div>
                <div className="text-[11px] font-bold text-[#6A4A33] mt-0.5">
                  現金は残りますが、売上水準は Day 2 のまま維持費だけ上がります。
                </div>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
