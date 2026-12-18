// 天気に合わせた背景演出（雨粒・雪・稲光・星）
// JS版は $("#fx").append(...) で足していたが、ここでは「sky と night から何を出すか」を返すだけ
import type { Sky } from "@/lib/types";

// 描くたびに位置が変わらないよう、番号から決まる「ばらばらっぽい数」を使う（Math.random は使わない）
const rnd = (i: number, seed: number, a: number, b: number) => {
  const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
  return a + (x - Math.floor(x)) * (b - a);
};
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export default function SkyFx({ sky, night }: { sky: Sky; night: boolean }) {
  return (
    <div id="fx" aria-hidden="true">
      {(sky === "rain" || sky === "thunder") &&
        range(80).map((i) => (
          <span
            key={`d${i}`}
            className="drop"
            style={{
              left: `${rnd(i, 1, 0, 100)}%`,
              animationDuration: `${rnd(i, 2, 0.5, 0.9)}s`,
              animationDelay: `${rnd(i, 3, 0, 1)}s`,
            }}
          />
        ))}
      {sky === "thunder" && <div className="flash" />}
      {sky === "snow" &&
        range(50).map((i) => (
          <span
            key={`s${i}`}
            className="flake"
            style={{
              left: `${rnd(i, 4, -5, 100)}%`,
              fontSize: `${rnd(i, 5, 8, 18)}px`,
              animationDuration: `${rnd(i, 6, 5, 11)}s`,
              animationDelay: `${rnd(i, 7, -10, 0)}s`,
            }}
          >
            ❄
          </span>
        ))}
      {night &&
        (sky === "clear" || sky === "clouds") &&
        range(70).map((i) => (
          <span
            key={`t${i}`}
            className="star"
            style={{ left: `${rnd(i, 8, 0, 100)}%`, top: `${rnd(i, 9, 0, 60)}%`, animationDelay: `${rnd(i, 10, 0, 3)}s` }}
          />
        ))}
    </div>
  );
}
