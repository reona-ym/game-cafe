import { RuleFrequency, SeatingRules, SimulationStats } from '../types/simulation';
import { TOTAL_SEAT_CAPACITY, formatYen } from '../engine/simulationEngine';

interface ControlPanelProps {
  stats: SimulationStats;
  currentSeatedPeople: number;
  waitingCount: number;
  rules: SeatingRules;
  onUpdateRules: (patch: Partial<SeatingRules>, logNote?: string) => void;
}

const FREQUENCY_OPTIONS: Array<{ value: RuleFrequency; label: string }> = [
  { value: 'always', label: '常に許可' },
  { value: 'queue3plus', label: '3組以上で許可' },
  { value: 'never', label: '禁止' },
];

export function ControlPanel({
  stats,
  currentSeatedPeople,
  waitingCount,
  rules,
  onUpdateRules,
}: ControlPanelProps) {
  return (
    <div className="flex flex-col">
      {/* Real-time Statistics */}
      <section className="p-3.5 border-b border-slate-200">
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-900">リアルタイム統計</h2>
          <span className="text-xs text-slate-500 font-mono-num">
            店内 {currentSeatedPeople}/{TOTAL_SEAT_CAPACITY}名 · 待ち {waitingCount}組
          </span>
        </div>

        <div className="grid grid-cols-2 border border-slate-200 rounded-lg overflow-hidden bg-slate-50/40">
          <div className="p-3 border-r border-b border-slate-200 bg-white">
            <div className="text-xs text-slate-500 mb-1">現在の売上</div>
            <div className="text-xl font-bold text-slate-900 font-mono-num">
              {formatYen(stats.revenue)}
            </div>
          </div>

          <div className="p-3 border-b border-slate-200 bg-white">
            <div className="text-xs text-slate-500 mb-1">案内できた客数</div>
            <div className="text-xl font-bold text-slate-900 font-mono-num">
              {stats.servedParties}組
              <span className="text-xs font-medium text-slate-500 ml-1">
                ({stats.servedPeople}名)
              </span>
            </div>
          </div>

          <div className="p-3 border-r border-slate-200 bg-white">
            <div className="text-xs text-slate-500 mb-1">待ち切れ帰宅</div>
            <div
              className={`text-lg font-bold font-mono-num ${
                stats.lostParties > 0 ? 'text-red-600' : 'text-slate-900'
              }`}
            >
              {stats.lostParties}組
              <span className="text-xs font-medium text-slate-500 ml-1">
                ({stats.lostPeople}名)
              </span>
            </div>
          </div>

          <div className="p-3 bg-white">
            <div className="text-xs text-slate-500 mb-1">機会損失金額</div>
            <div
              className={`text-lg font-bold font-mono-num ${
                stats.lostRevenue > 0 ? 'text-red-600' : 'text-slate-900'
              }`}
            >
              {stats.lostRevenue > 0 ? `-${formatYen(stats.lostRevenue)}` : '0円'}
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-500 font-mono-num">
          <span>相席成立: {stats.sharedSeatingCount}回</span>
          <span aria-hidden="true">·</span>
          <span>限界例外案内: {stats.exceptionSeatingCount}回</span>
        </div>
      </section>

      {/* Seating Policy Rules */}
      <section className="p-4 space-y-4 flex-1">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-bold text-slate-900">座席案内ルール設定</h2>
          <span className="text-xs text-slate-500">営業中も即時反映</span>
        </div>

        {/* Rule 1 */}
        <div>
          <label className="block text-xs font-semibold text-slate-800 mb-1.5">
            1. 1人客を4人席に通す
          </label>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {FREQUENCY_OPTIONS.map((opt) => {
              const active = rules.soloToFourSeat === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    onUpdateRules(
                      { soloToFourSeat: opt.value },
                      `ルール変更：1人客を4人席に通す →「${opt.label}」`,
                    )
                  }
                  className={`py-1.5 px-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Rule 2 */}
        <div>
          <label className="block text-xs font-semibold text-slate-800 mb-1.5">
            2. 2〜3人組を8人席に通す
          </label>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {FREQUENCY_OPTIONS.map((opt) => {
              const active = rules.smallGroupToEightSeat === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    onUpdateRules(
                      { smallGroupToEightSeat: opt.value },
                      `ルール変更：2〜3人組を8人席に通す →「${opt.label}」`,
                    )
                  }
                  className={`py-1.5 px-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Rule 3 */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-semibold text-slate-800">
              3. 我慢限界時の例外案内
            </label>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              {[
                { value: true, label: 'ON' },
                { value: false, label: 'OFF' },
              ].map((opt) => {
                const active = rules.exceptionOnLowPatience === opt.value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() =>
                      onUpdateRules(
                        { exceptionOnLowPatience: opt.value },
                        `ルール変更：我慢限界時の例外案内 →「${opt.label}」`,
                      )
                    }
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500">
            残り我慢ゲージ25%未満で上記ルールを無視し、空いている大きい席へ案内します。
          </p>
        </div>

        {/* Rule 4 */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-semibold text-slate-800">
              4. 8人席の相席（4人組＋4人組）
            </label>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              {[
                { value: true, label: '許可' },
                { value: false, label: '禁止' },
              ].map((opt) => {
                const active = rules.allowEightSeatSharing === opt.value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() =>
                      onUpdateRules(
                        { allowEightSeatSharing: opt.value },
                        `ルール変更：8人席の相席 →「${opt.label}」`,
                      )
                    }
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500">
            許可すると回転率が上がりますが、相席成立時の客単価が10%下がります。
          </p>
        </div>

        {/* Staff count verification setting */}
        <div className="pt-3 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-800">ホール店員数</div>
              <div className="text-[11px] text-slate-500">案内・片付け速度の検証用</div>
            </div>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              {([1, 2] as const).map((count) => {
                const active = rules.staffCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() =>
                      onUpdateRules(
                        { staffCount: count },
                        `人員変更：ホール店員を「${count}名」に変更`,
                      )
                    }
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {count}名
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
