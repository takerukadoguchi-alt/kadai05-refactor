// 5日間の天気＋選んだ日の3時間ごと
// JS版は selectedDay を変数で持って renderDays() を呼び直していた → ここでは親の状態 selectedDay を受け取る
import type { Unit } from "@/lib/types";
import { ICON, representative, t, type Day } from "@/lib/weather";

type Props = {
  days: Day[];
  unit: Unit;
  selected: number;
  onSelect: (i: number) => void;
};

export default function DaysCard({ days, unit, selected, onSelect }: Props) {
  const current = days[selected] ?? days[0];
  return (
    <section className="card">
      <h2>
        5日間の天気 <small>（タップで3時間ごとの詳細）</small>
      </h2>
      <div className="days">
        {days.map((day, i) => {
          const temps = day.items.map((x) => x.main.temp);
          const rep = representative(day.items);
          const pop = Math.max(...day.items.map((x) => x.pop || 0));
          return (
            <div key={day.label} className={`day ${day === current ? "active" : ""}`} onClick={() => onSelect(i)}>
              <div className="bold">
                {i === 0 ? "今日" : day.label}（{day.week}）
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element -- 外部のアイコン画像をそのまま使う */}
              <img src={`${ICON}${rep.weather[0].icon.replace("n", "d")}@2x.png`} alt={rep.weather[0].description} />
              <div>
                <span className="max">{t(Math.max(...temps), unit)}</span> /{" "}
                <span className="min">{t(Math.min(...temps), unit)}</span>
              </div>
              <div className="p">☂ {Math.round(pop * 100)}%</div>
            </div>
          );
        })}
      </div>

      <div className="hours">
        {current?.items.map((item) => (
          <div key={item.dt}>
            <div className="bold">{new Date(item.dt * 1000).getHours()}:00</div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${ICON}${item.weather[0].icon}.png`} alt="" />
            <div>{t(item.main.temp, unit)}</div>
            <div className="p">☂{Math.round((item.pop || 0) * 100)}%</div>
          </div>
        ))}
      </div>
    </section>
  );
}
