// 気圧の変化から「体調に気をつけたい時間」を見つける（React を使わない、ふつうの計算）
//
// 考え方：気圧そのものの高さより「短い時間でどれだけ変わったか」が大事。
// 各時刻について「3時間前と比べて何 hPa 変わったか」を見て、4段階に分ける。
// ※ 目安を出すためのアプリ独自の基準で、医学的な診断ではない。

export type PressureData = {
  utc_offset_seconds: number;
  hourly: { time: string[]; surface_pressure: (number | null)[] };
};

export type Level = 0 | 1 | 2 | 3;

// レベルごとの名前・色・アイコン（顔の表情で「つらさ」が一目で分かるように）
export const LEVELS: { label: string; color: string; icon: string }[] = [
  { label: "安定", color: "#5cc98a", icon: "🙂" },
  { label: "やや注意", color: "#f2c94c", icon: "😐" },
  { label: "注意", color: "#f2994a", icon: "😣" },
  { label: "警戒", color: "#eb5757", icon: "🤕" },
];

export type PressurePoint = {
  ms: number; // その時刻（ミリ秒）
  time: string; // "2026-12-18T04:00"（現地時刻）
  hPa: number;
  diff3: number; // 3時間前との差（下がるとマイナス）
  level: Level;
};

// 3時間の変化量 → 注意レベル
export function levelOf(diff3: number): Level {
  if (diff3 <= -3) return 3; // 急に下がっている
  if (diff3 <= -2) return 2;
  if (diff3 <= -1 || diff3 >= 2) return 1; // ゆるく下がる／急に上がる
  return 0;
}

export function toPoints(data: PressureData): PressurePoint[] {
  const { time, surface_pressure } = data.hourly;
  const off = data.utc_offset_seconds * 1000;
  const pts: PressurePoint[] = [];
  time.forEach((tm, i) => {
    const hPa = surface_pressure[i];
    if (hPa == null) return;
    const before = surface_pressure[i - 3];
    const diff3 = before == null ? 0 : hPa - before;
    // "2026-12-18T04:00" は現地時刻なので、UTC として読んでから時差を引く
    pts.push({ ms: Date.parse(tm + ":00Z") - off, time: tm, hPa, diff3, level: levelOf(diff3) });
  });
  return pts;
}

export type Window = { from: PressurePoint; to: PressurePoint; level: Level; drop: number };

// これから先で、レベルが minLevel 以上の時間帯をまとめる
export function findWindows(pts: PressurePoint[], nowMs: number, minLevel: Level = 2): Window[] {
  const wins: Window[] = [];
  let cur: Window | null = null;
  for (const p of pts) {
    if (p.ms < nowMs - 3600_000) continue; // 過去は見ない（いまの1時間は含める）
    if (p.level >= minLevel) {
      if (!cur) cur = { from: p, to: p, level: p.level, drop: 0 };
      cur.to = p;
      cur.level = Math.max(cur.level, p.level) as Level;
    } else if (cur) {
      wins.push(cur);
      cur = null;
    }
  }
  if (cur) wins.push(cur);
  // その時間帯の始まりの3時間前 → 終わりまでで、何 hPa 下がるか
  for (const w of wins) {
    const start = pts.find((p) => p.ms >= w.from.ms - 3 * 3600_000) ?? w.from;
    w.drop = w.to.hPa - start.hPa;
  }
  return wins;
}

// "2026-12-18T04:00" → "今日 4時" / "明日 4時" / "12/20 4時"
export function whenLabel(time: string, todayIso: string): string {
  const d = time.slice(0, 10);
  const h = Number(time.slice(11, 13));
  const diffDays = Math.round((Date.parse(d) - Date.parse(todayIso)) / 86400_000);
  const day = diffDays === 0 ? "今日" : diffDays === 1 ? "明日" : diffDays === 2 ? "あさって" : `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  return `${day} ${h}時`;
}

// いまの現地の日付 "2026-12-18"
export function localDate(nowMs: number, offsetSec: number): string {
  return new Date(nowMs + offsetSec * 1000).toISOString().slice(0, 10);
}

// モック用：明日の朝に低気圧が近づくデータ
export function makeDemoPressure(nowMs: number): PressureData {
  const off = 9 * 3600;
  const start = Math.floor(nowMs / 3600_000) * 3600_000 - 12 * 3600_000;
  const time: string[] = [];
  const surface_pressure: number[] = [];
  for (let i = 0; i < 61; i++) {
    const ms = start + i * 3600_000;
    time.push(new Date(ms + off * 1000).toISOString().slice(0, 16));
    // 18時間後あたりから一気に下がり、30時間後あたりから戻る
    const k = i - 12;
    const dip = k < 16 ? 0 : k < 26 ? -(k - 16) * 1.1 : -11 + (k - 26) * 0.6;
    surface_pressure.push(Math.round((1013 + Math.sin(i / 4) * 0.6 + Math.min(0, dip)) * 10) / 10);
  }
  return { utc_offset_seconds: off, hourly: { time, surface_pressure } };
}
