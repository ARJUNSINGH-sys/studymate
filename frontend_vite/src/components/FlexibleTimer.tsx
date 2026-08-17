import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, Flag, Clock, Hourglass, Plus } from 'lucide-react';

interface FlexibleTimerProps {
  onShowToast: (msg: string, icon?: string) => void;
}

export const FlexibleTimer: React.FC<FlexibleTimerProps> = ({ onShowToast }) => {
  const [timerType, setTimerType] = useState<'pomodoro' | 'stopwatch'>('pomodoro');

  // 1. Pomodoro Countdown State
  const [targetMins, setTargetMins] = useState<number>(25);
  const [customInput, setCustomInput] = useState<string>('25');
  const [cdSecondsLeft, setCdSecondsLeft] = useState<number>(25 * 60);
  const [isCdRunning, setIsCdRunning] = useState<boolean>(false);

  useEffect(() => {
    let timer: any = null;
    if (isCdRunning && cdSecondsLeft > 0) {
      timer = setInterval(() => setCdSecondsLeft((prev) => prev - 1), 1000);
    } else if (cdSecondsLeft === 0 && isCdRunning) {
      setIsCdRunning(false);
      onShowToast(`Timer complete! ${targetMins}m focus session ended.`, '🔔');
    }
    return () => clearInterval(timer);
  }, [isCdRunning, cdSecondsLeft, targetMins, onShowToast]);

  const handleStartPauseCd = () => setIsCdRunning(!isCdRunning);
  const handleResetCd = (mins = targetMins) => {
    setIsCdRunning(false);
    setTargetMins(mins);
    setCdSecondsLeft(mins * 60);
  };

  const handleApplyCustomTime = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(customInput, 10);
    if (!isNaN(parsed) && parsed > 0 && parsed <= 300) {
      handleResetCd(parsed);
      onShowToast(`Set timer to ${parsed} minutes!`, '⏳');
    }
  };

  const formatCountdown = (totalSecs: number) => {
    const m = Math.floor(totalSecs / 60);
    const s = totalSecs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // 2. Precision Stopwatch Count-Up State
  const [swTimeMs, setSwTimeMs] = useState<number>(0);
  const [isSwRunning, setIsSwRunning] = useState<boolean>(false);
  const [laps, setLaps] = useState<number[]>([]);

  useEffect(() => {
    let timer: any = null;
    if (isSwRunning) {
      timer = setInterval(() => setSwTimeMs((prev) => prev + 10), 10);
    }
    return () => clearInterval(timer);
  }, [isSwRunning]);

  const handleStartPauseSw = () => setIsSwRunning(!isSwRunning);
  const handleResetSw = () => {
    setIsSwRunning(false);
    setSwTimeMs(0);
    setLaps([]);
  };

  const handleAddLap = () => {
    if (isSwRunning) {
      setLaps((prev) => [swTimeMs, ...prev]);
    }
  };

  const formatStopwatch = (msTotal: number) => {
    const m = Math.floor(msTotal / 60000);
    const s = Math.floor((msTotal % 60000) / 1000);
    const ms = Math.floor((msTotal % 1000) / 10);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col gap-4 text-slate-200">
      {/* Mode Switcher */}
      <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
        <button
          onClick={() => setTimerType('pomodoro')}
          className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            timerType === 'pomodoro' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Hourglass className="w-3.5 h-3.5" /> Countdown Timer
        </button>
        <button
          onClick={() => setTimerType('stopwatch')}
          className={`flex-1 py-1.5 px-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            timerType === 'stopwatch' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Clock className="w-3.5 h-3.5" /> Precision Stopwatch
        </button>
      </div>

      {/* Mode 1: Pomodoro Countdown */}
      {timerType === 'pomodoro' && (
        <div className="flex flex-col items-center gap-4">
          {/* Quick Presets */}
          <div className="flex flex-wrap justify-center gap-1.5">
            {[10, 15, 25, 45, 60].map((m) => (
              <button
                key={m}
                onClick={() => handleResetCd(m)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  targetMins === m
                    ? 'bg-indigo-600 text-white border border-indigo-400'
                    : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {m}m
              </button>
            ))}
          </div>

          {/* Custom Time Form */}
          <form onSubmit={handleApplyCustomTime} className="flex gap-1.5">
            <input
              type="number"
              min={1}
              max={300}
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              className="w-16 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-center font-mono text-slate-100 focus:outline-none focus:border-indigo-500"
              placeholder="Mins"
            />
            <button
              type="submit"
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Set Custom
            </button>
          </form>

          {/* Large Time Display */}
          <div className="text-4xl font-extrabold font-mono tracking-wider text-slate-100 bg-slate-950 border border-slate-800 px-6 py-3 rounded-2xl shadow-inner">
            {formatCountdown(cdSecondsLeft)}
          </div>

          {/* Controls */}
          <div className="flex gap-3">
            <button
              onClick={handleStartPauseCd}
              className={`px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-lg ${
                isCdRunning
                  ? 'bg-amber-600 hover:bg-amber-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {isCdRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isCdRunning ? 'Pause' : 'Start Timer'}
            </button>
            <button
              onClick={() => handleResetCd()}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-all flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>
      )}

      {/* Mode 2: Precision Stopwatch */}
      {timerType === 'stopwatch' && (
        <div className="flex flex-col items-center gap-4">
          <div className="text-4xl font-extrabold font-mono tracking-wider text-slate-100 bg-slate-950 border border-slate-800 px-6 py-3 rounded-2xl shadow-inner">
            {formatStopwatch(swTimeMs)}
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleStartPauseSw}
              className={`px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-lg ${
                isSwRunning
                  ? 'bg-amber-600 hover:bg-amber-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {isSwRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isSwRunning ? 'Pause' : 'Start'}
            </button>
            <button
              onClick={handleAddLap}
              disabled={!isSwRunning}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl transition-all flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <Flag className="w-3.5 h-3.5" /> Lap
            </button>
            <button
              onClick={handleResetSw}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-all flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>

          {/* Laps List */}
          {laps.length > 0 && (
            <div className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 max-h-36 overflow-y-auto space-y-1">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Recorded Laps</div>
              {laps.map((lapMs, idx) => (
                <div key={idx} className="flex justify-between text-xs font-mono text-slate-300 border-b border-slate-850 pb-1">
                  <span>Lap {laps.length - idx}:</span>
                  <span className="font-bold text-indigo-400">{formatStopwatch(lapMs)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
export default FlexibleTimer;
