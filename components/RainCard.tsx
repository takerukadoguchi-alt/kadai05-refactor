// この後の雨（Open-Meteo）の表示だけを受け持つ部品
// 読み込み中・失敗・データ の 3 つを、親から受け取った状態で出し分ける
import type { RainData } from "@/lib/types";
import { hm, isWet, summarizeRain } from "@/lib/weather";

type Props = {
  loading: boolean;
  error: boolean;
  data: RainData | null;
  nowMs: number; // 「いま」（いつの時点で計算したか）
};

export default function RainCard({ loading, error, data, nowMs }: Props) {
  const rain = data && !loading && !error ? summarizeRain(data, nowMs) : null;

  return (
    <section className="card rain">
      <h2>
        🌂 この後の雨 <small>（15分ごと・3時間先まで）</small>
      </h2>
      {loading && <p className="rain-msg">読み込み中…</p>}
      {error && !loading && <p className="rain-msg">雨の予報を取得できませんでした</p>}
      {rain && (
        <>
          <p className="rain-msg">{rain.message}</p>
          <p className="rain-sub">12時間の最大降水確率 {rain.maxProb}%</p>
          <div className="rain-bars">
            {rain.slots.map((s) => {
              const mmh = s.mm * 4;
              const height = mmh <= 0 ? 2 : Math.max(8, Math.min(1, mmh / 20) * 70);
              return (
                <div key={s.time.getTime()} className="rbar" title={`${hm(s.time)} ${mmh.toFixed(1)}mm/h`}>
                  <div className={`rfill ${isWet(s) ? "wet" : ""}`} style={{ height }} />
                  <small>{s.time.getMinutes() === 0 ? s.time.getHours() + "時" : ""}</small>
                </div>
              );
            })}
          </div>
        </>
      )}
      <p className="credit">
        雨の予報：
        <a href="https://open-meteo.com/" target="_blank" rel="noopener">
          Weather data by Open-Meteo.com
        </a>
        （CC BY 4.0）
      </p>
    </section>
  );
}
