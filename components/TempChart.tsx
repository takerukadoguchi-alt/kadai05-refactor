// 24時間の気温グラフ（SVG を自分で描く）
// JS版は文字列で <svg> を組み立てて .html() で入れていたが、ここでは JSX でそのまま書く
import type { ForecastItem, Unit } from "@/lib/types";
import { t } from "@/lib/weather";

export default function TempChart({ items, unit }: { items: ForecastItem[]; unit: Unit }) {
  const W = 800, H = 220, padX = 40, top = 40, bottom = 170;
  const temps = items.map((x) => x.main.temp);
  const max = Math.max(...temps) + 1;
  const min = Math.min(...temps) - 1;
  const x = (i: number) => padX + (i * (W - padX * 2)) / (items.length - 1);
  const y = (v: number) => top + ((max - v) / (max - min)) * (bottom - top - 30);

  return (
    <div id="chart">
      <svg viewBox={`0 0 ${W} ${H}`}>
        {items.map((it, i) => {
          const ph = (it.pop || 0) * 60;
          return (
            <g key={`b${it.dt}`}>
              <rect className="bar" x={x(i) - 14} y={bottom - ph} width={28} height={ph} rx={4} />
              <text className="pop" x={x(i)} y={bottom + 14} textAnchor="middle">
                {Math.round((it.pop || 0) * 100)}%
              </text>
              <text x={x(i)} y={bottom + 36} textAnchor="middle">
                {new Date(it.dt * 1000).getHours()}時
              </text>
            </g>
          );
        })}
        <polyline className="line" points={items.map((it, i) => `${x(i)},${y(it.main.temp)}`).join(" ")} />
        {items.map((it, i) => (
          <g key={`p${it.dt}`}>
            <circle className="dot" cx={x(i)} cy={y(it.main.temp)} r={4} />
            <text x={x(i)} y={y(it.main.temp) - 10} textAnchor="middle" fontWeight="bold">
              {t(it.main.temp, unit)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
