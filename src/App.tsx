import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Trophy, Volume2, VolumeX, X } from 'lucide-react';
import { GroupedOrderInput, createEmptyGroupedOrder } from './data/menu';
import {
  APP_VERSION,
  GAME_MINUTES_PER_REAL_SEC,
  PENALTY_YEN_PER_POINT,
  START_MINUTE,
  TOTAL_OPEN_MINUTES,
  commitActiveOrder,
  commitSeatOrTakeout,
  createInitialGameState,
  formatGameTime,
  formatYen,
  getTimePeriod,
  loadBestScore,
  partyLabel,
  saveBestScoreIfHigher,
  stepGameSimulation,
  submitFullHouseRefusal,
  toggleQueueSelection,
} from './engine/simulationEngine';
import {
  FLOOR_LOGICAL_HEIGHT,
  FLOOR_LOGICAL_WIDTH,
  hitTestFloorCanvas,
  renderCafeCanvas,
} from './canvas/renderCafeCanvas';
import {
  ActiveOrderSession,
  BestScoreRecord,
  FeedbackMessage,
  GamePhase,
  GameState,
} from './types/simulation';
import { OrderInputPanel } from './components/OrderInputPanel';
import { ResultModal } from './components/ResultModal';
import {
  getSfxMuted,
  playClosingBell,
  playError,
  playSuccess,
  playTap,
  playTurnAway,
  setSfxMuted,
} from './audio/sfx';

interface HudSnapshot {
  currentMinute: number;
  revenue: number;
  penaltyPoints: number;
  penaltiesYen: number;
  waitingQueue: GameState['waitingQueue'];
  selectedQueueCustomerId: number | null;
  activeOrder: ActiveOrderSession | null;
  isDayFinished: boolean;
}

function extractSnapshot(state: GameState): HudSnapshot {
  return {
    currentMinute: state.currentMinute,
    revenue: state.stats.revenue,
    penaltyPoints: state.stats.penaltyPoints,
    penaltiesYen: state.stats.penaltiesYen,
    waitingQueue: state.waitingQueue.map((c) => ({ ...c })),
    selectedQueueCustomerId: state.selectedQueueCustomerId,
    activeOrder: state.activeOrder
      ? {
          customer: state.activeOrder.customer,
          destinationLabel: state.activeOrder.destinationLabel,
          destinationKind: state.activeOrder.destinationKind,
          input: {
            drinkSizes: {
              blend: { ...state.activeOrder.input.drinkSizes.blend },
              latte: { ...state.activeOrder.input.drinkSizes.latte },
              earlgrey: { ...state.activeOrder.input.drinkSizes.earlgrey },
              milktea: { ...state.activeOrder.input.drinkSizes.milktea },
            },
            options: { ...state.activeOrder.input.options },
            sides: { ...state.activeOrder.input.sides },
          },
        }
      : null,
    isDayFinished: state.isDayFinished,
  };
}

export default function App() {
  const simRef = useRef<GameState>(createInitialGameState());
  const pausedRef = useRef(false);
  const feedbackTimerRef = useRef<number | null>(null);
  const feedbackIdRef = useRef(1);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);

  const [phase, setPhase] = useState<GamePhase>('TITLE');
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(() => getSfxMuted());
  const [hud, setHud] = useState<HudSnapshot>(() => extractSnapshot(simRef.current));
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);
  const [bestRecord, setBestRecord] = useState<BestScoreRecord | null>(() => loadBestScore());
  const [resultSummary, setResultSummary] = useState<{
    best: BestScoreRecord;
    isNewBest: boolean;
  } | null>(null);

  const showFeedback = useCallback((tone: FeedbackMessage['tone'], message: string) => {
    const id = feedbackIdRef.current++;
    setFeedback({ id, tone, message });
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback((curr) => (curr?.id === id ? null : curr));
    }, 2600);
  }, []);

  const syncHud = useCallback(() => {
    setHud(extractSnapshot(simRef.current));
  }, []);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;

    const rect = wrap.getBoundingClientRect();
    const availW = Math.max(200, rect.width - 8);
    const availH = Math.max(150, rect.height - 8);

    const scale = Math.min(availW / FLOOR_LOGICAL_WIDTH, availH / FLOOR_LOGICAL_HEIGHT);
    const cssW = Math.floor(FLOOR_LOGICAL_WIDTH * scale);
    const cssH = Math.floor(FLOOR_LOGICAL_HEIGHT * scale);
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
    renderCafeCanvas(ctx, simRef.current);
    ctx.restore();
  }, []);

  const handleStartGame = useCallback(() => {
    playTap();
    simRef.current = createInitialGameState();
    pausedRef.current = false;
    setIsPaused(false);
    setResultSummary(null);
    setFeedback(null);
    setPhase('PLAYING');
    syncHud();
    drawFrame();
  }, [drawFrame, syncHud]);

  const handleTogglePause = useCallback(() => {
    playTap();
    const next = !pausedRef.current;
    pausedRef.current = next;
    setIsPaused(next);
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = !isMuted;
    setSfxMuted(next);
    setIsMuted(next);
  }, [isMuted]);

  const handleToggleQueueCustomer = useCallback(
    (customerId: number) => {
      if (phase !== 'PLAYING' || pausedRef.current || simRef.current.activeOrder) return;
      const result = toggleQueueSelection(simRef.current, customerId);
      if (result === 'ignored') return;
      playTap();
      syncHud();
      drawFrame();
    },
    [drawFrame, phase, syncHud],
  );

  const handleCancelQueueSelection = useCallback(() => {
    const selectedId = simRef.current.selectedQueueCustomerId;
    if (selectedId === null) return;
    toggleQueueSelection(simRef.current, selectedId);
    playTap();
    syncHud();
    drawFrame();
  }, [drawFrame, syncHud]);

  const handleRefuseFull = useCallback(() => {
    if (phase !== 'PLAYING' || pausedRef.current || simRef.current.activeOrder) return;
    const res = submitFullHouseRefusal(simRef.current);
    if (res.ok) {
      playTurnAway();
    } else {
      playError();
    }
    showFeedback(res.tone, res.message);
    syncHud();
    drawFrame();
  }, [drawFrame, phase, showFeedback, syncHud]);

  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (phase !== 'PLAYING' || pausedRef.current || simRef.current.activeOrder) return;
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const lx = ((e.clientX - rect.left) / rect.width) * FLOOR_LOGICAL_WIDTH;
      const ly = ((e.clientY - rect.top) / rect.height) * FLOOR_LOGICAL_HEIGHT;
      const hit = hitTestFloorCanvas(lx, ly);
      if (!hit) return;

      const res = commitSeatOrTakeout(simRef.current, hit);
      if (res.tone === 'error') {
        playError();
      } else {
        playTap();
      }
      showFeedback(res.tone, res.message);
      syncHud();
      drawFrame();
    },
    [drawFrame, phase, showFeedback, syncHud],
  );

  const handleChangeOrderInput = useCallback(
    (updater: (prev: GroupedOrderInput) => GroupedOrderInput) => {
      const active = simRef.current.activeOrder;
      if (!active) return;
      active.input = updater(active.input);
      syncHud();
    },
    [syncHud],
  );

  const handleResetOrderInput = useCallback(() => {
    const active = simRef.current.activeOrder;
    if (!active) return;
    active.input = createEmptyGroupedOrder();
    syncHud();
  }, [syncHud]);

  const handleConfirmOrder = useCallback(() => {
    const res = commitActiveOrder(simRef.current);
    if (res.tone === 'error') {
      playError();
    } else {
      playSuccess();
    }
    showFeedback(res.tone, res.message);
    syncHud();
    drawFrame();
  }, [drawFrame, showFeedback, syncHud]);

  // Main 3-minute game loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudAccum = 0;

    const loop = (now: number) => {
      const rawDtSec = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      if (phase === 'PLAYING' && !pausedRef.current && !simRef.current.isDayFinished) {
        const deltaGameMin = rawDtSec * GAME_MINUTES_PER_REAL_SEC;
        const { justFinished, walkedOutCount } = stepGameSimulation(simRef.current, deltaGameMin);

        if (walkedOutCount > 0) {
          showFeedback('info', `${walkedOutCount}組が待ち切れず帰宅しました`);
        }

        if (justFinished) {
          playClosingBell();
          const saved = saveBestScoreIfHigher(simRef.current);
          setBestRecord(saved.best);
          setResultSummary(saved);
          setPhase('FINISHED');
          syncHud();
        } else {
          hudAccum += rawDtSec;
          if (hudAccum >= 0.12) {
            hudAccum = 0;
            syncHud();
          }
        }
      }

      drawFrame();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [drawFrame, phase, showFeedback, syncHud]);

  // Redraw on resize
  useEffect(() => {
    const wrap = canvasWrapRef.current;
    if (!wrap) return;
    const observer = new ResizeObserver(() => {
      drawFrame();
    });
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [drawFrame]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const period = getTimePeriod(hud.currentMinute);
  const dayProgressPct = Math.min(
    100,
    Math.max(0, ((hud.currentMinute - START_MINUTE) / TOTAL_OPEN_MINUTES) * 100),
  );
  const selectedCustomer =
    hud.selectedQueueCustomerId !== null
      ? hud.waitingQueue.find((c) => c.id === hud.selectedQueueCustomerId) ?? null
      : null;

  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col bg-[#F6F7F9] text-slate-900 select-none">
      {/* Compact Single-Row Header Bar (40px, Pixel 9a landscape friendly) */}
      <header className="relative shrink-0 h-10 bg-white border-b border-slate-200 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-baseline gap-1.5 shrink-0">
          <h1 className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
            カフェ経営
          </h1>
          <span className="text-[11px] font-mono-num text-slate-400 whitespace-nowrap">
            v{APP_VERSION}
          </span>
        </div>

        <div className="flex items-baseline gap-2 shrink-0 text-xs">
          <span className="text-sm font-bold font-mono-num text-slate-900 whitespace-nowrap">
            {formatGameTime(hud.currentMinute)}
            <span className="text-[11px] font-medium text-slate-400 ml-0.5">/20:00</span>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-semibold text-slate-700 whitespace-nowrap">{period.label}</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono-num font-bold text-slate-900 whitespace-nowrap">
            売上 {formatYen(hud.revenue)}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span
            className={`font-mono-num font-semibold whitespace-nowrap ${
              hud.penaltyPoints > 0 ? 'text-red-600' : 'text-slate-500'
            }`}
          >
            ペナルティ {hud.penaltyPoints}pt
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? '音をオンにする' : '音をオフにする'}
            className="p-1.5 text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          {phase === 'PLAYING' && (
            <button
              type="button"
              onClick={handleTogglePause}
              className={`px-2 py-1 text-xs font-semibold rounded-md border inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                isPaused
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {isPaused ? '再開' : '停止'}
            </button>
          )}

          <button
            type="button"
            onClick={handleStartGame}
            aria-label="最初からやり直す"
            className="px-2 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">リトライ</span>
          </button>
        </div>

        {/* Hairline progress line */}
        <div className="pointer-events-none absolute left-0 right-0 bottom-0 h-[2px] bg-slate-100">
          <div
            className="h-full bg-slate-900 transition-[width] duration-150"
            style={{ width: `${dayProgressPct}%` }}
          />
        </div>
      </header>

      {/* Main Play Area */}
      <main className="flex-1 min-h-0 relative overflow-hidden">
        {/* Floor Screen: Left Waiting Queue + Right Interactive Canvas */}
        <div className="h-full w-full flex min-h-0">
          {/* Left Waiting Queue Column */}
          <aside className="w-[210px] sm:w-[228px] shrink-0 bg-[#ECEFF4] border-r border-slate-300 flex flex-col min-h-0 pl-[env(safe-area-inset-left)]">
            <div className="px-2.5 py-1.5 border-b border-slate-300/80 flex items-baseline justify-between shrink-0 bg-white/60">
              <span className="text-xs font-bold text-slate-900">待ち行列</span>
              <span className="text-[11px] font-mono-num font-semibold text-slate-600">
                {hud.waitingQueue.length}組
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
              {hud.waitingQueue.length === 0 ? (
                <div className="h-full flex items-center justify-center text-center text-[11px] text-slate-500 px-2">
                  次のお客さまがまもなく来店します
                </div>
              ) : (
                hud.waitingQueue.map((cust) => {
                  const ratio = Math.max(
                    0,
                    Math.min(1, cust.patienceMinutes / cust.maxPatienceMinutes),
                  );
                  const isUrgent = ratio < 0.28;
                  const isSelected = hud.selectedQueueCustomerId === cust.id;
                  const interactive = phase === 'PLAYING' && !isPaused && !hud.activeOrder;

                  return (
                    <button
                      key={cust.id}
                      type="button"
                      disabled={!interactive}
                      onClick={() => handleToggleQueueCustomer(cust.id)}
                      className={`w-full text-left p-2 rounded-lg border-2 transition-all ${
                        isSelected
                          ? 'bg-blue-50 border-blue-600 shadow-xs cursor-pointer'
                          : interactive
                            ? isUrgent
                              ? 'bg-red-50 border-red-400 hover:border-blue-500 active:scale-[0.98] cursor-pointer'
                              : 'bg-white border-slate-300 hover:border-blue-500 active:scale-[0.98] cursor-pointer'
                            : 'bg-white/60 border-slate-200 opacity-70 cursor-default'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-1">
                        <span
                          className={`text-xs font-bold ${
                            isSelected ? 'text-blue-900' : 'text-slate-900'
                          }`}
                        >
                          {partyLabel(cust.partySize)}
                        </span>
                        <span
                          className={`text-[10px] font-bold ${
                            cust.serviceType === 'takeout'
                              ? 'text-orange-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {cust.serviceType === 'takeout' ? '持帰' : '店内'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-1 mt-1">
                        <span
                          className={`text-[10px] ${
                            isSelected ? 'text-blue-700 font-semibold' : 'text-slate-500'
                          }`}
                        >
                          {isSelected ? '選択中（再タップで解除）' : 'タップで選択'}
                        </span>
                        <span
                          className={`text-[10px] font-mono-num font-semibold ${
                            isUrgent ? 'text-red-600' : 'text-slate-500'
                          }`}
                        >
                          {Math.ceil(ratio * 100)}%
                        </span>
                      </div>

                      <div className="mt-1 h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isUrgent
                              ? 'bg-red-500'
                              : ratio < 0.55
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                          }`}
                          style={{ width: `${ratio * 100}%` }}
                        />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Interactive Floor Canvas + Bottom Selection Strip */}
          <div className="flex-1 min-w-0 flex flex-col min-h-0 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)]">
            <div
              ref={canvasWrapRef}
              className="flex-1 min-h-0 flex items-center justify-center p-1"
            >
              <canvas
                ref={canvasRef}
                onPointerDown={handleCanvasPointerDown}
                className={`rounded-lg border border-slate-200 bg-white shadow-xs ${
                  selectedCustomer && !isPaused ? 'cursor-pointer' : 'cursor-default'
                }`}
              />
            </div>

            {/* Selection Mode Action Strip */}
            <div className="shrink-0 h-11 bg-white border-t border-slate-200 px-3 flex items-center justify-between gap-2">
              {selectedCustomer ? (
                <>
                  <div className="flex items-baseline gap-2 min-w-0 text-xs">
                    <span className="font-bold text-blue-800 whitespace-nowrap truncate">
                      選択中：{partyLabel(selectedCustomer.partySize)}（
                      {selectedCustomer.serviceType === 'takeout' ? '持帰' : '店内'}）→ 空席または持ち帰りをタップ
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleCancelQueueSelection}
                      className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      選択解除
                    </button>
                    <button
                      type="button"
                      onClick={handleRefuseFull}
                      className="px-2.5 py-1 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 whitespace-nowrap cursor-pointer"
                    >
                      今満席で断る
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-xs text-slate-500 truncate">
                  左の待ち行列から客をタップして選んでください（再タップで解除・先頭外はペナルティ）
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full-Screen 4-Row Grouped Order Input Overlay */}
        {phase === 'PLAYING' && hud.activeOrder && (
          <div className="absolute inset-0 z-20">
            <OrderInputPanel
              session={hud.activeOrder}
              onChangeInput={handleChangeOrderInput}
              onResetInput={handleResetOrderInput}
              onConfirm={handleConfirmOrder}
            />
          </div>
        )}

        {/* Non-blocking Transient Feedback Toast */}
        {feedback && phase === 'PLAYING' && (
          <div
            className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-40 max-w-[90vw]"
            role="status"
          >
            <div
              className={`px-3.5 py-1.5 rounded-lg border shadow-md text-xs font-bold whitespace-nowrap truncate ${
                feedback.tone === 'success'
                  ? 'bg-emerald-600 border-emerald-700 text-white'
                  : feedback.tone === 'error'
                    ? 'bg-red-600 border-red-700 text-white'
                    : 'bg-slate-900 border-slate-800 text-white'
              }`}
            >
              {feedback.message}
            </div>
          </div>
        )}

        {/* Pause Overlay */}
        {phase === 'PLAYING' && isPaused && (
          <div className="absolute inset-0 z-30 bg-slate-900/40 flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-xl shadow-xl px-6 py-5 text-center space-y-3">
              <div className="text-base font-bold text-slate-900">一時停止中</div>
              <button
                type="button"
                onClick={handleTogglePause}
                className="px-5 py-2 text-xs font-bold text-white bg-slate-900 rounded-lg hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                営業を再開する
              </button>
            </div>
          </div>
        )}

        {/* Title Screen Overlay */}
        {phase === 'TITLE' && (
          <div className="absolute inset-0 z-30 bg-slate-900/45 flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-md p-5 space-y-4">
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-xl font-bold text-slate-900">カフェ経営</h2>
                  <span className="text-xs font-mono-num text-slate-500">
                    v{APP_VERSION} · 1日勝負（約3分）
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  10:00〜20:00 の1日をさばき、最終スコアと座席稼働率を競う接客ゲームです。
                </p>
              </div>

              <ol className="text-xs text-slate-700 space-y-1.5 bg-slate-50 border border-slate-200 rounded-lg p-3">
                <li>1. 待機客を選ぶ（再タップで解除・案内可能な先頭以外は減点）</li>
                <li>2. 青くなった空席または持ち帰りをタップして案内先を確定</li>
                <li>3. 薄オレンジの順にボタンで加算入力（右端で段ごとに0リセット）</li>
                <li className="text-slate-500 pt-0.5 border-t border-slate-200 mt-1">
                  ※ ミスは1ptごとにリザルトで売上から {formatYen(PENALTY_YEN_PER_POINT)} 減点されます
                </li>
              </ol>

              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="text-xs text-slate-600 font-mono-num">
                  {bestRecord ? (
                    <span className="inline-flex items-center gap-1">
                      <Trophy className="w-3.5 h-3.5 text-amber-600" />
                      ベスト {formatYen(bestRecord.finalScore)} ·{' '}
                      {bestRecord.occupancyPercent.toFixed(1)}% · {bestRecord.penaltyPoints}pt
                    </span>
                  ) : (
                    <span>ベスト記録：まだなし</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleStartGame}
                  className="px-5 py-2.5 text-xs font-bold text-white bg-slate-900 rounded-lg hover:bg-slate-800 active:scale-[0.98] transition-all inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  営業スタート
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* End-of-Day Competitive Result Modal */}
      {phase === 'FINISHED' && resultSummary && (
        <ResultModal
          state={simRef.current}
          best={resultSummary.best}
          isNewBest={resultSummary.isNewBest}
          onRetry={handleStartGame}
        />
      )}
    </div>
  );
}
