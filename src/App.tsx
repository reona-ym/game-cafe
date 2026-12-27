import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FastForward,
  FileText,
  Pause,
  Play,
  RotateCcw,
  ScrollText,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  DEFAULT_RULES,
  GAME_MINUTES_PER_REAL_SEC,
  START_MINUTE,
  TOTAL_OPEN_MINUTES,
  appendLog,
  createInitialSimulationState,
  formatGameTime,
  formatYen,
  getTimePeriod,
  stepSimulation,
} from './engine/simulationEngine';
import {
  FloorVisualState,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  renderCafeCanvas,
} from './canvas/renderCafeCanvas';
import {
  OrderPreviewEvent,
  SeatingRules,
  SimSpeed,
  SimulationState,
} from './types/simulation';
import { ControlPanel } from './components/ControlPanel';
import {
  ActiveOrderPreview,
  ORDER_PREVIEW_DURATION_SEC,
  OrderPreviewPanel,
} from './components/OrderPreviewPanel';
import { OperationLog } from './components/OperationLog';
import { ResultModal } from './components/ResultModal';

type DrawerTab = 'none' | 'settings' | 'log';

const FLOOR_PAUSE_SEC = 2.4;

interface HudSnapshot {
  currentMinute: number;
  isDayFinished: boolean;
  stats: SimulationState['stats'];
  logs: SimulationState['logs'];
  waitingCount: number;
  currentSeatedPeople: number;
  activePreview: ActiveOrderPreview | null;
  queuedPreviewCount: number;
}

function extractSnapshot(
  state: SimulationState,
  activePreview: ActiveOrderPreview | null,
  queuedPreviewCount: number,
): HudSnapshot {
  const currentSeatedPeople = state.seats.reduce((sum, s) => {
    if (s.status === 'OCCUPIED' && s.occupiedBy) {
      return sum + s.occupiedBy.partySize;
    }
    return sum;
  }, 0);

  return {
    currentMinute: state.currentMinute,
    isDayFinished: state.isDayFinished,
    stats: {
      ...state.stats,
      occupancy: { ...state.stats.occupancy },
    },
    logs: [...state.logs],
    waitingCount: state.waitingQueue.length,
    currentSeatedPeople,
    activePreview: activePreview ? { ...activePreview } : null,
    queuedPreviewCount,
  };
}

export default function App() {
  const simRef = useRef<SimulationState>(createInitialSimulationState());
  const rulesRef = useRef<SeatingRules>({ ...DEFAULT_RULES });
  const speedRef = useRef<SimSpeed>(1);

  // Real-time order preview & guaranteed floor interval state (non-blocking to simulation)
  const previewQueueRef = useRef<OrderPreviewEvent[]>([]);
  const activePreviewRef = useRef<ActiveOrderPreview | null>(null);
  const floorPauseRemainingRef = useRef<number>(0);
  const recentSeatHighlightRef = useRef<FloorVisualState['recentSeatHighlight']>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);

  const [rules, setRules] = useState<SeatingRules>(() => ({ ...DEFAULT_RULES }));
  const [speed, setSpeed] = useState<SimSpeed>(1);
  const [hud, setHud] = useState<HudSnapshot>(() =>
    extractSnapshot(simRef.current, null, 0),
  );
  const [showResultModal, setShowResultModal] = useState(false);
  const [activeDrawer, setActiveDrawer] = useState<DrawerTab>('none');
  const [dismissedPreviewId, setDismissedPreviewId] = useState<number | null>(null);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;

    const rect = wrap.getBoundingClientRect();
    const availW = Math.max(240, rect.width - 12);
    const availH = Math.max(180, rect.height - 12);

    const scale = Math.min(availW / LOGICAL_WIDTH, availH / LOGICAL_HEIGHT);
    const cssW = Math.floor(LOGICAL_WIDTH * scale);
    const cssH = Math.floor(LOGICAL_HEIGHT * scale);
    const dpr = window.devicePixelRatio || 1;

    const targetPxW = Math.floor(cssW * dpr);
    const targetPxH = Math.floor(cssH * dpr);
    if (canvas.width !== targetPxW || canvas.height !== targetPxH) {
      canvas.width = targetPxW;
      canvas.height = targetPxH;
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr * scale, dpr * scale);
    renderCafeCanvas(ctx, simRef.current, rulesRef.current, {
      nowMs: performance.now(),
      floorPauseRemainingSec: floorPauseRemainingRef.current,
      queuedPreviewCount: previewQueueRef.current.length,
      recentSeatHighlight: recentSeatHighlightRef.current,
    });
    ctx.restore();
  }, []);

  const handleUpdateRules = useCallback(
    (patch: Partial<SeatingRules>, logNote?: string) => {
      const next = { ...rulesRef.current, ...patch };
      rulesRef.current = next;
      setRules(next);

      if (logNote) {
        appendLog(
          simRef.current,
          'rule',
          `${formatGameTime(simRef.current.currentMinute)} ${logNote}`,
        );
        setHud(
          extractSnapshot(
            simRef.current,
            activePreviewRef.current,
            previewQueueRef.current.length,
          ),
        );
      }
      drawFrame();
    },
    [drawFrame],
  );

  const handleSpeedChange = useCallback((nextSpeed: SimSpeed) => {
    speedRef.current = nextSpeed;
    setSpeed(nextSpeed);
  }, []);

  const handleReset = useCallback(() => {
    simRef.current = createInitialSimulationState();
    previewQueueRef.current = [];
    activePreviewRef.current = null;
    floorPauseRemainingRef.current = 0;
    recentSeatHighlightRef.current = null;
    speedRef.current = 1;
    setSpeed(1);
    setDismissedPreviewId(null);
    setActiveDrawer('none');
    setShowResultModal(false);
    setHud(extractSnapshot(simRef.current, null, 0));
    drawFrame();
  }, [drawFrame]);

  const handleDismissPreview = useCallback((customerId: number) => {
    setDismissedPreviewId(customerId);
    if (activePreviewRef.current?.event.customerId === customerId) {
      recentSeatHighlightRef.current = {
        seatId: activePreviewRef.current.event.targetSeatId,
        isWholeEightTable: activePreviewRef.current.event.isWholeEightTable,
        partySize: activePreviewRef.current.event.partySize,
        targetSeatLabel: activePreviewRef.current.event.targetSeatLabel,
      };
      activePreviewRef.current = null;
      floorPauseRemainingRef.current = FLOOR_PAUSE_SEC;
      setHud(
        extractSnapshot(
          simRef.current,
          null,
          previewQueueRef.current.length,
        ),
      );
    }
  }, []);

  const toggleDrawer = useCallback((tab: Exclude<DrawerTab, 'none'>) => {
    setActiveDrawer((prev) => (prev === tab ? 'none' : tab));
  }, []);

  // Main animation & simulation loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;

    const loop = (now: number) => {
      const rawDtSec = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const currentSpeed = speedRef.current;
      const state = simRef.current;

      if (currentSpeed > 0 && !state.isDayFinished) {
        const deltaGameMin = rawDtSec * GAME_MINUTES_PER_REAL_SEC * currentSpeed;
        const prevLogCount = state.logs.length;
        const prevTopLogId = state.logs[0]?.id;
        const wasFinished = state.isDayFinished;

        stepSimulation(state, deltaGameMin, rulesRef.current);

        // Drain newly emitted order preview events into local display queue
        let previewChanged = false;
        if (state.pendingOrderPreviews.length > 0) {
          previewQueueRef.current.push(...state.pendingOrderPreviews);
          state.pendingOrderPreviews.length = 0;
          if (previewQueueRef.current.length > 4) {
            previewQueueRef.current.splice(0, previewQueueRef.current.length - 4);
          }
          previewChanged = true;
        }

        // Advance active order preview timer (never pauses simulation)
        if (activePreviewRef.current) {
          activePreviewRef.current.remainingSec -= rawDtSec;
          if (activePreviewRef.current.remainingSec <= 0) {
            const ended = activePreviewRef.current.event;
            recentSeatHighlightRef.current = {
              seatId: ended.targetSeatId,
              isWholeEightTable: ended.isWholeEightTable,
              partySize: ended.partySize,
              targetSeatLabel: ended.targetSeatLabel,
            };
            activePreviewRef.current = null;
            floorPauseRemainingRef.current = FLOOR_PAUSE_SEC;
            previewChanged = true;
          }
        } else if (floorPauseRemainingRef.current > 0) {
          // Guaranteed floor visibility between orders
          floorPauseRemainingRef.current = Math.max(0, floorPauseRemainingRef.current - rawDtSec);
          if (floorPauseRemainingRef.current <= 0) {
            recentSeatHighlightRef.current = null;
            previewChanged = true;
          }
        }

        // Open next queued order preview ONLY after the guaranteed floor pause finishes
        if (
          !activePreviewRef.current &&
          floorPauseRemainingRef.current <= 0 &&
          previewQueueRef.current.length > 0
        ) {
          const nextEvent = previewQueueRef.current.shift()!;
          activePreviewRef.current = {
            event: nextEvent,
            remainingSec: ORDER_PREVIEW_DURATION_SEC,
          };
          recentSeatHighlightRef.current = null;
          previewChanged = true;
        }

        hudSyncAccum += rawDtSec;
        const logChanged =
          state.logs.length !== prevLogCount || state.logs[0]?.id !== prevTopLogId;

        const syncInterval = activePreviewRef.current ? 0.04 : 0.1;
        if (!wasFinished && state.isDayFinished) {
          speedRef.current = 0;
          setSpeed(0);
          setHud(
            extractSnapshot(
              state,
              activePreviewRef.current,
              previewQueueRef.current.length,
            ),
          );
          setShowResultModal(true);
        } else if (previewChanged || logChanged || hudSyncAccum >= syncInterval) {
          hudSyncAccum = 0;
          setHud(
            extractSnapshot(
              state,
              activePreviewRef.current,
              previewQueueRef.current.length,
            ),
          );
        }
      }

      drawFrame();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [drawFrame]);

  // Redraw on container resize
  useEffect(() => {
    const wrap = canvasWrapRef.current;
    if (!wrap) return;
    const observer = new ResizeObserver(() => {
      drawFrame();
    });
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [drawFrame]);

  const period = getTimePeriod(hud.currentMinute);
  const dayProgressPct = Math.min(
    100,
    Math.max(0, ((hud.currentMinute - START_MINUTE) / TOTAL_OPEN_MINUTES) * 100),
  );

  const isOrderFullscreenVisible =
    hud.activePreview !== null &&
    dismissedPreviewId !== hud.activePreview.event.customerId &&
    activeDrawer === 'none' &&
    !showResultModal;

  const isOrderDismissedButActive =
    hud.activePreview !== null &&
    dismissedPreviewId === hud.activePreview.event.customerId &&
    activeDrawer === 'none' &&
    !showResultModal;

  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col bg-[#F6F7F9] text-slate-900">
      {/* Compact Single-Row Header Bar (40px, tuned for Pixel 9a landscape & scaled on PC) */}
      <header className="relative shrink-0 h-10 bg-white border-b border-slate-200 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] flex items-center justify-between gap-2 overflow-x-auto">
        {/* Left: Short title & version */}
        <div className="flex items-baseline gap-1.5 shrink-0">
          <h1 className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
            カフェ経営
          </h1>
          <span className="text-[11px] text-slate-400 font-mono-num whitespace-nowrap">
            v0.0.1
          </span>
        </div>

        {/* Center: Clock, period, and live revenue */}
        <div className="flex items-baseline gap-1.5 shrink-0 text-xs">
          <span className="text-sm font-bold font-mono-num text-slate-900 whitespace-nowrap">
            {formatGameTime(hud.currentMinute)}
          </span>
          <span className="text-[11px] text-slate-400 font-mono-num whitespace-nowrap">
            /20:00
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-semibold text-slate-700 whitespace-nowrap">
            {period.label}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono-num font-semibold text-slate-900 whitespace-nowrap">
            売上 {formatYen(hud.stats.revenue)}
          </span>
        </div>

        {/* Right: Drawers, playback controls & reset */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => toggleDrawer('settings')}
            className={`px-2 py-1 text-xs font-semibold rounded-md border inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
              activeDrawer === 'settings'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            設定
          </button>

          <button
            type="button"
            onClick={() => toggleDrawer('log')}
            className={`px-2 py-1 text-xs font-semibold rounded-md border inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
              activeDrawer === 'log'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5" />
            ログ
          </button>

          <div
            className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md"
            role="group"
            aria-label="再生速度"
          >
            <button
              type="button"
              onClick={() => handleSpeedChange(0)}
              disabled={hud.isDayFinished}
              aria-label="一時停止"
              className={`px-1.5 py-0.5 text-xs font-semibold rounded inline-flex items-center transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                speed === 0
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleSpeedChange(1)}
              disabled={hud.isDayFinished}
              className={`px-1.5 py-0.5 text-[11px] font-semibold rounded inline-flex items-center gap-0.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                speed === 1
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Play className="w-3 h-3" />
              1x
            </button>
            <button
              type="button"
              onClick={() => handleSpeedChange(2)}
              disabled={hud.isDayFinished}
              className={`px-1.5 py-0.5 text-[11px] font-semibold rounded inline-flex items-center gap-0.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                speed === 2
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FastForward className="w-3 h-3" />
              2x
            </button>
          </div>

          {hud.isDayFinished && !showResultModal && (
            <button
              type="button"
              onClick={() => setShowResultModal(true)}
              className="px-2 py-1 text-xs font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              結果
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            aria-label="リセット"
            className="px-2 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">リセット</span>
          </button>
        </div>

        {/* Hairline day progress bar along bottom edge of header */}
        <div className="pointer-events-none absolute left-0 right-0 bottom-0 h-[2px] bg-slate-100">
          <div
            className="h-full bg-slate-900 transition-[width] duration-150"
            style={{ width: `${dayProgressPct}%` }}
          />
        </div>
      </header>

      {/* Main Stage: Full-Area Floor Canvas OR Full-Screen 5s Order View */}
      <main className="flex-1 min-h-0 relative overflow-hidden">
        {/* Floor & Waiting Queue Canvas (always mounted & maximizing viewport) */}
        <div
          ref={canvasWrapRef}
          className="h-full w-full flex items-center justify-center p-1.5 pl-[max(0.375rem,env(safe-area-inset-left))] pr-[max(0.375rem,env(safe-area-inset-right))] pb-[max(0.375rem,env(safe-area-inset-bottom))]"
        >
          <canvas
            ref={canvasRef}
            className="rounded-lg border border-slate-200 bg-white shadow-xs"
          />
        </div>

        {/* Floating reopen trigger if user dismissed the active 5s order view */}
        {isOrderDismissedButActive && hud.activePreview && (
          <button
            type="button"
            onClick={() => setDismissedPreviewId(null)}
            className="absolute right-[max(0.75rem,env(safe-area-inset-right))] bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10 px-3 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg shadow-md hover:bg-blue-700 active:scale-[0.98] transition-all inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            注文を表示
            <span className="font-mono-num text-[11px] opacity-90">
              ({hud.activePreview.remainingSec.toFixed(1)}s)
            </span>
          </button>
        )}

        {/* Full-Screen Order & Choices Preview */}
        {isOrderFullscreenVisible && hud.activePreview && (
          <div className="absolute inset-0 z-20">
            <OrderPreviewPanel
              activePreview={hud.activePreview}
              queuedPreviewCount={hud.queuedPreviewCount}
              onDismiss={() =>
                handleDismissPreview(hud.activePreview!.event.customerId)
              }
            />
          </div>
        )}

        {/* Slide-Over Drawer for Settings/Stats & Operation Log */}
        {activeDrawer !== 'none' && (
          <div className="absolute inset-0 z-30 flex justify-end">
            <button
              type="button"
              aria-label="パネルを閉じる"
              onClick={() => setActiveDrawer('none')}
              className="flex-1 bg-slate-900/30 cursor-pointer"
            />
            <aside className="w-[380px] max-w-[90vw] h-full bg-white border-l border-slate-200 shadow-xl flex flex-col min-h-0 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)]">
              <div className="h-10 shrink-0 px-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <h2 className="text-xs font-bold text-slate-900">
                  {activeDrawer === 'settings' ? '統計・座席案内ルール設定' : '営業ログ'}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveDrawer('none')}
                  aria-label="閉じる"
                  className="p-1 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-200/70 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto">
                {activeDrawer === 'settings' ? (
                  <ControlPanel
                    stats={hud.stats}
                    currentSeatedPeople={hud.currentSeatedPeople}
                    waitingCount={hud.waitingCount}
                    rules={rules}
                    onUpdateRules={handleUpdateRules}
                  />
                ) : (
                  <OperationLog logs={hud.logs} />
                )}
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* End-of-Day Result Modal */}
      {showResultModal && hud.isDayFinished && (
        <ResultModal
          state={simRef.current}
          rules={rules}
          onReset={handleReset}
          onClose={() => setShowResultModal(false)}
        />
      )}
    </div>
  );
}
