"use client";
// 気圧グラフと「体調に気をつけたい時間」の予報
// データ：Open-Meteo の地上気圧（surface_pressure）。キー不要なのでブラウザから直接取る
import { useEffect, useState } from "react";
import {
  LEVELS,
  findWindows,
  localDate,
  makeDemoPressure,
  toPoints,
  whenLabel,
  type PressureData,
} from "@/lib/pressure";

export default function PressureCard({ lat, lon, mock }: { lat: number; lon: number; mock: boolean }) {
  const [data, setData] = useState<PressureData | null>(null);
  const [at, setAt] = useState(0); // データを受け取った時刻
  const [error, setError] = useState(false);

  useEffect(() => {
    let ignore = false;
    if (mock) {
      // ?mock のときは、明日の朝に気圧が急に下がるデータで試す
      Promise.resolve().then(() => {
        if (ignore) return;
        const now = Date.now();
        setData(makeDemoPressure(now));
        setAt(now);
        setError(false);
      });
      return () => {
        ignore = true;
      };
    }
    const url =
      "https://api.open-meteo.com/v1/forecast" +
      `?latitude=${lat}&longitude=${lon}` +
      "&hourly=surface_pressure&past_hours=12&forecast_hours=49&timezone=Asia%2FTokyo";
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`${res.status}`);
        return res.json() as Promise<PressureData>;
      })
      .then((d) => {
        if (ignore) return;
        setData(d);
        setAt(Date.now());
        setError(false);
      })
      .catch(() => {
        if (!ignore) setError(true);
      });
    return () => {
      ignore = true;
    };
  }, [lat, lon, mock]);

  return (
    <section className="card pressure">
      <h2>
        🌀 気圧と体調予報 <small>（これから48時間）</small>
      </h2>
      {error ? (
        <p>気圧のデータを取れませんでした</p>
      ) : !data ? (
        <p>読み込み中…</p>
      ) : (
        <PressureBody data={data} nowMs={at} />
      )}
      <p className="pressure-note">
        3時間で気圧がどれだけ変わるかから出した、このアプリ独自の目安です（医学的な診断ではありません）。
        データ：Open-Meteo
      </p>
    </section>
  );
}

function PressureBody({ data, nowMs }: { data: PressureData; nowMs: number }) {
  const pts = toPoints(data);
  if (pts.length < 2) return <p>気圧のデータが足りません</p>;

  const today = localDate(nowMs, data.utc_offset_seconds);
  const nowIdx = Math.max(0, pts.findLastIndex((p) => p.ms <= nowMs));
  const nowPt = pts[nowIdx];
  const future = pts.slice(nowIdx);

  // ---- ひとこと ----
  const strong = findWindows(pts, nowMs, 2);
  const mild = findWindows(pts, nowMs, 1);
  const first = strong[0] ?? mild[0];
  let msg: string;
  let sub: string;
  if (nowPt.level >= 2) {
    msg = "いま気圧が下がっています。無理せず休みながら過ごしましょう";
    sub = `3時間で ${nowPt.diff3.toFixed(1)} hPa`;
  } else if (strong[0]) {
    msg = `${whenLabel(first.from.time, today)}ごろから気圧が下がりそう`;
    sub = `${whenLabel(first.to.time, today)}ごろまで／およそ ${first.drop.toFixed(1)} hPa ・ 早めの休息や薬の準備を`;
  } else if (mild[0]) {
    msg =
      first.drop >= 0
        ? `${whenLabel(first.from.time, today)}ごろ、気圧が急に上がります`
        : `${whenLabel(first.from.time, today)}ごろ、気圧がゆるやかに下がります`;
    sub = "大きな変化ではありません。気になる人は少しだけ気をつけて";
  } else {
    msg = "この先48時間、気圧は安定しています";
    sub = "気圧による不調の心配は少なそうです";
  }
  const lv = Math.max(nowPt.level, ...future.map((p) => p.level));

  // ---- グラフ ----
  const W = 800, H = 270, padL = 50, padR = 16, top = 34, bottom = 190;
  const bandY = bottom + 8, bandH = 24;
  const hs = pts.map((p) => p.hPa);
  const max = Math.ceil(Math.max(...hs) + 1);
  const min = Math.floor(Math.min(...hs) - 1);
  const step = (W - padL - padR) / (pts.length - 1);
  const x = (i: number) => padL + i * step;
  const y = (v: number) => top + ((max - v) / (max - min)) * (bottom - top);

  // 同じレベルが続く区間ごとに、真ん中へアイコンを1つ置く（安定の区間と、重なる所は省く）
  const icons: { x: number; level: number; past: boolean }[] = [];
  let s0 = 0;
  pts.forEach((p, i) => {
    const next = pts[i + 1];
    if (next && next.level === p.level) return; // 区間がまだ続く
    const cx = (x(s0) + x(i)) / 2;
    const last = icons[icons.length - 1];
    if (p.level > 0 && (!last || cx - last.x > 22)) icons.push({ x: cx, level: p.level, past: i < nowIdx });
    s0 = i + 1;
  });

  return (
    <>
      <div className="pressure-head">
        <span className="pressure-badge" style={{ background: LEVELS[lv].color }}>
          <span className="pressure-badge-ico">{LEVELS[lv].icon}</span>
          {LEVELS[lv].label}
        </span>
        <div>
          <p className="pressure-msg">{msg}</p>
          <p className="pressure-sub">
            {sub} ・ いま {nowPt.hPa.toFixed(0)} hPa
          </p>
        </div>
      </div>

      <div className="pressure-chart">
        <svg viewBox={`0 0 ${W} ${H}`}>
          {/* 1時間ごとの注意レベル（下の帯） */}
          {pts.map((p, i) => (
            <rect
              key={`lv${p.time}`}
              x={x(i) - step / 2}
              y={bandY}
              width={step + 0.5}
              height={bandH}
              fill={LEVELS[p.level].color}
              opacity={i < nowIdx ? 0.35 : 1}
            />
          ))}
          {/* 帯の上のアイコン */}
          {icons.map((ic) => (
            <text
              key={`ic${ic.x}`}
              x={ic.x}
              y={bandY + bandH / 2 + 6}
              textAnchor="middle"
              className="band-ico"
              opacity={ic.past ? 0.5 : 1}
            >
              {LEVELS[ic.level].icon}
            </text>
          ))}
          {/* 0時の区切りと日付、6時間ごとの時刻 */}
          {pts.map((p, i) => {
            const h = Number(p.time.slice(11, 13));
            if (h % 6 !== 0) return null;
            return (
              <g key={`t${p.time}`}>
                {h === 0 && <line className="day-line" x1={x(i)} x2={x(i)} y1={top} y2={bandY + bandH} />}
                <text x={x(i)} y={bandY + bandH + 20} textAnchor="middle">
                  {h === 0 ? whenLabel(p.time, today).split(" ")[0] : `${h}時`}
                </text>
              </g>
            );
          })}
          {/* 目盛り */}
          {[max, Math.round((max + min) / 2), min].map((v) => (
            <g key={`y${v}`}>
              <line className="grid" x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} />
              <text x={padL - 6} y={y(v) + 4} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          <text x={4} y={12} className="unit-label">（hPa）</text>
          {/* 過去は薄く、これからは濃く */}
          <polyline className="past" points={pts.slice(0, nowIdx + 1).map((p, i) => `${x(i)},${y(p.hPa)}`).join(" ")} />
          <polyline className="line" points={future.map((p, i) => `${x(i + nowIdx)},${y(p.hPa)}`).join(" ")} />
          {/* いま */}
          <line className="now-line" x1={x(nowIdx)} x2={x(nowIdx)} y1={top} y2={bandY + bandH} />
          <circle className="now-dot" cx={x(nowIdx)} cy={y(nowPt.hPa)} r={5} />
          <text x={x(nowIdx)} y={top - 6} textAnchor="middle" className="now-label">いま</text>
        </svg>
      </div>

      <div className="pressure-legend">
        {LEVELS.map((l) => (
          <span key={l.label}>
            <i style={{ background: l.color }}>{l.icon}</i>
            {l.label}
          </span>
        ))}
        <small>（3時間で −1 / −2 / −3 hPa 以上下がると、やや注意 / 注意 / 警戒。+2 以上の急上昇もやや注意）</small>
      </div>
    </>
  );
}
