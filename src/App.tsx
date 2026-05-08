import { useState, useCallback } from 'react';
import { RotateCcw } from 'lucide-react';

const TOTAL_HOLES = 18;

type Mode = 'ball' | 'select';

interface GroupRange {
  start: number;
  end: number;
}

interface ResultItem {
  add: number[];
  num: number;
  formula: string;
}

function getEndOf(n: number, barAfter: boolean[]): number[] {
  const endOf = new Array(n).fill(0);
  let start = 0;
  for (let i = 0; i < n - 1; i++) {
    if (barAfter[i]) {
      for (let j = start; j <= i; j++) endOf[j] = i;
      start = i + 1;
    }
  }
  for (let j = start; j < n; j++) endOf[j] = n - 1;
  return endOf;
}

function getTransition(state: number, entry: number, endOf: number[], n: number): number {
  if (entry >= n) return state;
  const segEnd = endOf[entry];
  let i = entry;
  while (i <= segEnd && (state >> i) & 1) i++;
  if (i <= segEnd) return state | (1 << i);
  return state;
}

function bitCount(num: number): number {
  return num.toString(2).replace(/0/g, '').length;
}

export default function App() {
  const [n, setN] = useState(5);
  const [nInput, setNInput] = useState('5');
  const [states, setStates] = useState<boolean[]>(new Array(5).fill(false));
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [groupRanges, setGroupRanges] = useState<GroupRange[]>([{ start: 0, end: 5 }]);
  const [barAfter, setBarAfter] = useState<boolean[]>(new Array(4).fill(false));
  const [mode, setMode] = useState<Mode>('ball');
  const [output, setOutput] = useState('結果表示エリア');

  const initHoles = useCallback(() => {
    const parsed = parseInt(nInput) || 5;
    const newN = Math.min(18, Math.max(5, parsed));
    setN(newN);
    setStates(new Array(newN).fill(false));
    setSelected(new Set());
    setGroupRanges([{ start: 0, end: newN }]);
    setBarAfter(new Array(newN - 1).fill(false));
    setOutput('結果表示エリア');
  }, [nInput]);

  const toggleBall = (i: number) => {
    setStates(prev => {
      const next = [...prev];
      next[i] = !next[i];
      return next;
    });
  };

  const toggleSelect = (i: number) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const handleHoleClick = (i: number) => {
    if (mode === 'ball') toggleBall(i);
    else toggleSelect(i);
  };

  const toggleBar = (pos: number) => {
    setBarAfter(prev => {
      const next = [...prev];
      next[pos] = !next[pos];
      return next;
    });
  };

  const groupSelected = () => {
    if (selected.size === 0) return;
    const arr = Array.from(selected).sort((a, b) => a - b);
    const a = arr[0];
    const b = arr[arr.length - 1] + 1;
    const hIdx = groupRanges.findIndex(r => r.start <= a && b <= r.end);
    if (hIdx === -1) {
      alert('グループを跨いで選択できません');
      return;
    }
    const { start: ga, end: gb } = groupRanges[hIdx];
    const nr: GroupRange[] = [...groupRanges.slice(0, hIdx)];
    if (ga < a) nr.push({ start: ga, end: a });
    nr.push({ start: a, end: b });
    if (b < gb) nr.push({ start: b, end: gb });
    nr.push(...groupRanges.slice(hIdx + 1));
    setGroupRanges(nr);
    setSelected(new Set());
  };

  const toggleBarButton = () => {
    if (selected.size === 0) {
      alert('穴を選択してください');
      return;
    }
    const idx = Math.min(...selected);
    const gIdx = groupRanges.findIndex(r => r.start <= idx && idx < r.end);
    if (gIdx !== -1 && gIdx < groupRanges.length - 1) {
      toggleBar(groupRanges[gIdx].end - 1);
    }
  };

  const calculate = () => {
    const endOf = getEndOf(n, barAfter);

    let stateBit = 0;
    states.forEach((s, i) => { if (s) stateBit |= 1 << i; });

    const masks = groupRanges.map(({ start, end }) => {
      let m = 0;
      for (let i = start; i < end; i++) m |= 1 << i;
      return m;
    });

    const before = masks.map(m => bitCount(stateBit & m));
    const caps = groupRanges.map((r, i) => (r.end - r.start) - before[i]);

    const addOptions: number[][] = [];
    for (let i = 0; i < masks.length; i++) {
      if (caps[i] >= 2) {
        const a = new Array(masks.length).fill(0);
        a[i] = 2;
        addOptions.push(a);
      }
      for (let j = i + 1; j < masks.length; j++) {
        if (caps[i] >= 1 && caps[j] >= 1) {
          const a = new Array(masks.length).fill(0);
          a[i] = 1;
          a[j] = 1;
          addOptions.push(a);
        }
      }
    }

    const resList: ResultItem[] = [];

    addOptions.forEach(add => {
      const classes: Record<number, number> = {};
      for (let e1 = 0; e1 < TOTAL_HOLES; e1++) {
        const s1 = getTransition(stateBit, e1, endOf, n);
        const after1 = masks.map(m => bitCount(s1 & m));
        const d1 = after1.map((v, i) => v - before[i]);
        const rem = add.map((v, i) => v - d1[i]);
        if (rem.some(r => r < 0) || rem.reduce((a, b) => a + b, 0) !== 1) continue;

        let w = 0;
        for (let e2 = 0; e2 < TOTAL_HOLES; e2++) {
          const s2 = getTransition(s1, e2, endOf, n);
          const after2 = masks.map(m => bitCount(s2 & m));
          const d2 = after2.map((v, i) => v - after1[i]);
          if (d2.every((v, i) => v === rem[i])) w++;
        }
        if (w > 0) classes[w] = (classes[w] || 0) + 1;
      }

      const ws = Object.keys(classes).map(Number).sort((a, b) => b - a);
      if (ws.length > 0) {
        const totalC = ws.reduce((s, w) => s + classes[w], 0);
        let num = 0;
        ws.forEach(w => (num += classes[w] * w));
        const formula =
          `(${totalC}/18) * (` +
          ws.map(w => `(${classes[w]}/${totalC})*(${w}/18)`).join(' + ') +
          ')';
        resList.push({ add, num, formula });
      }
    });

    resList.sort((a, b) => b.num - a.num);

    let txt = `現在: [${before}]\n容量: [${caps}]\n\n`;
    resList.forEach((r, idx) => {
      txt += `${idx + 1}. 予想: ${r.add
        .map((v, gi) => (v > 0 ? `G${gi + 1}:${v}` : ''))
        .filter(s => s)
        .join(', ')}\n`;
      txt += `P = ${r.num}/324\n式: ${r.formula}\n\n`;
    });

    setOutput(resList.length ? txt : '候補なし');
  };

  const resetAll = () => {
    if (confirm('リセットしますか？')) initHoles();
  };

  // Build visual segments
  const segments: React.ReactNode[] = [];
  groupRanges.forEach((range, gIdx) => {
    for (let i = range.start; i < range.end; i++) {
      const filled = states[i];
      const sel = selected.has(i);
      segments.push(
        <div key={`hole-${i}`} className="flex flex-col items-center flex-shrink-0 mx-1">
          <button
            onClick={() => handleHoleClick(i)}
            className={[
              'w-9 h-9 rounded-full border-2 flex items-center justify-center transition-all duration-100 focus:outline-none focus:ring-2 focus:ring-offset-1',
              filled
                ? 'bg-red-500 border-red-600 shadow-inner focus:ring-red-400'
                : 'bg-white border-gray-300 hover:border-gray-400 focus:ring-blue-400',
              sel ? 'ring-2 ring-offset-2 ring-gray-800' : '',
            ].join(' ')}
            aria-label={`穴 ${i + 1}`}
          >
            {filled && (
              <span className="w-3.5 h-3.5 rounded-full bg-red-300 opacity-70 block" />
            )}
          </button>
          <span className="text-[10px] text-gray-400 mt-1 select-none leading-none">{i + 1}</span>
        </div>
      );
    }

    if (gIdx < groupRanges.length - 1) {
      const sepPos = range.end - 1;
      const hasBar = barAfter[sepPos];
      segments.push(
        <button
          key={`sep-${gIdx}`}
          onClick={() => toggleBar(sepPos)}
          className={[
            'flex-shrink-0 mx-1 w-7 h-9 flex items-center justify-center rounded-md font-bold text-sm transition-all focus:outline-none',
            hasBar
              ? 'bg-amber-400 text-white hover:bg-amber-500 shadow-sm'
              : 'bg-gray-100 text-gray-400 hover:bg-gray-200',
          ].join(' ')}
          title="BAR切替"
        >
          |
        </button>
      );
    }
  });

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-100 to-gray-200 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center text-xl">
              🍣
            </div>
            <div>
              <h1 className="text-white font-bold text-lg tracking-wide leading-tight">
                がっぽり寿司極み
              </h1>
              <p className="text-red-200 text-xs mt-0.5">シミュレーター</p>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-3">
          {/* Mode selector */}
          <div className="flex gap-1 bg-gray-100 p-1 rounded-xl">
            <button
              onClick={() => setMode('ball')}
              className={[
                'flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all',
                mode === 'ball'
                  ? 'bg-white text-red-500 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700',
              ].join(' ')}
            >
              ● / ○ 切替
            </button>
            <button
              onClick={() => setMode('select')}
              className={[
                'flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all',
                mode === 'select'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700',
              ].join(' ')}
            >
              枠選択
            </button>
          </div>

          {/* Controls */}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              value={nInput}
              min={5}
              max={18}
              onChange={e => setNInput(e.target.value)}
              className="px-3 py-2.5 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-red-400 focus:border-transparent"
              placeholder="穴の数 (5〜18)"
            />
            <button
              onClick={initHoles}
              className="px-3 py-2.5 rounded-lg bg-gray-600 text-white text-sm font-semibold hover:bg-gray-700 active:scale-95 transition-all"
            >
              穴作成
            </button>
            <button
              onClick={groupSelected}
              className="px-3 py-2.5 rounded-lg bg-blue-500 text-white text-sm font-semibold hover:bg-blue-600 active:scale-95 transition-all"
            >
              GROUP化
            </button>
            <button
              onClick={toggleBarButton}
              className="px-3 py-2.5 rounded-lg bg-amber-500 text-white text-sm font-semibold hover:bg-amber-600 active:scale-95 transition-all"
            >
              BAR 設定
            </button>
          </div>

          {/* GO button */}
          <button
            onClick={calculate}
            className="w-full py-3 rounded-xl bg-green-500 text-white font-bold text-base hover:bg-green-600 active:scale-95 transition-all shadow-sm"
          >
            GO! 確率計算
          </button>

          {/* Visual area */}
          <div className="overflow-x-auto bg-gray-50 border border-gray-200 rounded-xl p-3 min-h-[76px] flex items-center">
            <div className="flex items-center flex-nowrap min-w-max">
              {segments}
            </div>
          </div>

          {/* Output */}
          <pre
            className="w-full h-60 font-mono text-xs p-3 bg-gray-900 text-emerald-400 rounded-xl overflow-y-auto whitespace-pre-wrap break-words leading-relaxed border border-gray-800"
          >
            {output}
          </pre>

          {/* Reset */}
          <button
            onClick={resetAll}
            className="w-full flex items-center justify-center gap-1.5 py-2 text-gray-400 text-xs hover:text-gray-600 transition-colors"
          >
            <RotateCcw size={12} />
            全リセット
          </button>
        </div>
      </div>
    </div>
  );
}
