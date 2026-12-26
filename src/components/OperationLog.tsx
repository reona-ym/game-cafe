import { useState } from 'react';
import { LogCategory, OperationLogEntry } from '../types/simulation';

interface OperationLogProps {
  logs: OperationLogEntry[];
}

type LogFilter = 'all' | 'seating' | 'loss' | 'rule';

const CATEGORY_LABEL: Record<LogCategory, string> = {
  seat: '着席',
  checkout: '会計',
  loss: '損失',
  clear: '片付',
  rule: '設定',
  system: '営業',
};

const CATEGORY_COLOR: Record<LogCategory, string> = {
  seat: 'text-blue-700',
  checkout: 'text-emerald-700',
  loss: 'text-red-600',
  clear: 'text-amber-700',
  rule: 'text-slate-700',
  system: 'text-slate-500',
};

export function OperationLog({ logs }: OperationLogProps) {
  const [filter, setFilter] = useState<LogFilter>('all');

  const filteredLogs = logs.filter((entry) => {
    if (filter === 'all') return true;
    if (filter === 'seating') return entry.category === 'seat' || entry.category === 'checkout';
    if (filter === 'loss') return entry.category === 'loss';
    if (filter === 'rule') return entry.category === 'rule' || entry.category === 'system';
    return true;
  });

  return (
    <section className="h-36 shrink-0 border-t border-slate-200 bg-white flex flex-col">
      <div className="px-4 py-1.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-bold text-slate-900">営業ログ</h2>
          <span className="text-[11px] text-slate-500 font-mono-num">
            {filteredLogs.length}件
          </span>
        </div>

        <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
          {(
            [
              { id: 'all', label: 'すべて' },
              { id: 'seating', label: '着席・会計' },
              { id: 'loss', label: '機会損失' },
              { id: 'rule', label: '設定・営業' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-1.5 divide-y divide-slate-100">
        {filteredLogs.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-400">
            該当するログはありません
          </div>
        ) : (
          filteredLogs.map((entry) => (
            <div
              key={entry.id}
              className="py-1 flex items-baseline gap-2.5 text-xs leading-snug"
            >
              <span className="font-mono-num text-[11px] text-slate-400 shrink-0">
                {entry.timeText}
              </span>
              <span
                className={`font-semibold text-[11px] w-8 shrink-0 ${CATEGORY_COLOR[entry.category]}`}
              >
                {CATEGORY_LABEL[entry.category]}
              </span>
              <span
                className={`truncate ${
                  entry.category === 'loss' ? 'text-red-700 font-medium' : 'text-slate-700'
                }`}
                title={entry.message}
              >
                {entry.message}
              </span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
