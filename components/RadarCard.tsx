// 雨雲レーダー：気象庁の高解像度降水ナウキャストを、地図の上でアニメーションさせる
// - 過去 1 時間（実況）→ いま → この先 1 時間（予測）を 5 分ごとにパラパラ漫画のように切り替える
// - 地図は Leaflet。Leaflet は「地図という DOM」を自分で持つので、React からは useRef で預かって操作する
//   （この部品は WeatherApp の中＝ブラウザだけで描かれるので、Leaflet をそのまま import できる）
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { RadarFrame } from "@/lib/types";

const PLAY_MS = 500; // 1 コマを見せる時間
const REFRESH_MS = 5 * 60 * 1000; // 5 分ごとに新しいコマを取り直す
const RAIN_OPACITY = 0.75;

// 気象庁の雨の強さの色（mm/h）
const LEGEND = [
  { color: "#F2F2FF", label: "1未満" },
  { color: "#A0D2FF", label: "1" },
  { color: "#218CFF", label: "5" },
  { color: "#0041FF", label: "10" },
  { color: "#FAF500", label: "20" },
  { color: "#FF9900", label: "30" },
  { color: "#FF2800", label: "50" },
  { color: "#B40068", label: "80〜" },
];

const hhmm = (iso: string) =>
  new Date(iso).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tokyo" });

type Props = { lat: number; lon: number };

export default function RadarCard({ lat, lon }: Props) {
  // ---- 状態（画面に出すもの） ----
  const [frames, setFrames] = useState<RadarFrame[]>([]);
  const [index, setIndex] = useState(0); // いま見せているコマ
  const [playing, setPlaying] = useState(true);
  const [error, setError] = useState(false);

  // ---- Leaflet の物（画面の描き直しとは関係ないので、状態ではなく ref に入れる） ----
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const layersRef = useRef<L.TileLayer[]>([]);

  // ① 地図を 1 回だけ作る（部品が消えるときに片付ける）
  useEffect(() => {
    if (!boxRef.current) return;
    const map = L.map(boxRef.current, { zoomControl: true, attributionControl: true }).setView([lat, lon], 8);
    L.tileLayer("https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png", {
      attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank">地理院タイル</a>',
      minZoom: 4,
      maxZoom: 13,
    }).addTo(map);
    markerRef.current = L.circleMarker([lat, lon], {
      radius: 7,
      color: "#fff",
      weight: 3,
      fillColor: "#e5483b",
      fillOpacity: 1,
    }).addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // 地図は最初の 1 回だけ作る。地点が変わったときは ② で動かす
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ② 地点が変わったら、地図の真ん中と印を動かす
  useEffect(() => {
    mapRef.current?.setView([lat, lon], 8);
    markerRef.current?.setLatLng([lat, lon]);
  }, [lat, lon]);

  // ③ コマの一覧を取りに行く（5 分ごとに取り直す）
  useEffect(() => {
    let ignore = false;
    function load() {
      fetch("/api/radar")
        .then((res) => {
          if (!res.ok) throw new Error(`${res.status}`);
          return res.json() as Promise<{ frames: RadarFrame[] }>;
        })
        .then(({ frames }) => {
          if (ignore) return;
          setFrames(frames);
          setIndex(frames.findLastIndex((f) => !f.forecast)); // 最初は「いま」のコマ
          setError(false);
        })
        .catch(() => {
          if (!ignore) setError(true);
        });
    }
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      ignore = true;
      clearInterval(timer);
    };
  }, []);

  // ④ コマが届いたら、コマの数だけ雨雲の層を地図に重ねる（最初は全部透明）
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const layers = frames.map((f) =>
      L.tileLayer(f.url, {
        opacity: 0,
        maxNativeZoom: 10, // 気象庁のタイルはズーム 10 まで。それ以上は拡大して使う
        maxZoom: 13,
        attribution: '<a href="https://www.jma.go.jp/bosai/nowc/" target="_blank">気象庁 高解像度降水ナウキャスト</a>',
      }).addTo(map),
    );
    layersRef.current = layers;
    return () => {
      layers.forEach((layer) => layer.remove());
    };
  }, [frames]);

  // ⑤ 見せるコマが変わったら、そのコマの層だけ見えるようにする
  useEffect(() => {
    layersRef.current.forEach((layer, i) => layer.setOpacity(i === index ? RAIN_OPACITY : 0));
  }, [index, frames]);

  // ⑥ 再生中は、一定時間ごとに次のコマへ（最後まで行ったら最初に戻る）
  useEffect(() => {
    if (!playing || frames.length === 0) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % frames.length), PLAY_MS);
    return () => clearInterval(timer);
  }, [playing, frames.length]);

  // ---- 画面に出すものを計算 ----
  const frame = frames[index];
  const nowIndex = frames.findLastIndex((f) => !f.forecast);
  const diffMin = frame && nowIndex >= 0 ? (index - nowIndex) * 5 : 0;
  const when = diffMin === 0 ? "いま" : diffMin > 0 ? `${diffMin}分後` : `${-diffMin}分前`;

  return (
    <section className="card radar">
      <h2>
        🛰 雨雲レーダー <small>（1時間前 → いま → 1時間後・5分ごと）</small>
      </h2>

      <div className="radar-wrap">
        {/* この div の中身は Leaflet が作る（React は触らない） */}
        <div className="radar-map" ref={boxRef} />
        {frame && (
          <div className={`radar-time ${frame.forecast ? "future" : ""}`}>
            <b>{hhmm(frame.time)}</b> {frame.forecast ? "予測" : "実況"}（{when}）
          </div>
        )}
      </div>

      {error && <p className="radar-error">雨雲レーダーを取得できませんでした</p>}
      {!error && frames.length === 0 && <p className="radar-error">読み込み中…</p>}

      {frames.length > 0 && (
        <div className="radar-controls">
          <button onClick={() => setPlaying(!playing)} aria-label={playing ? "一時停止" : "再生"}>
            {playing ? "⏸" : "▶"}
          </button>
          <div className="radar-slider">
            <input
              type="range"
              min={0}
              max={frames.length - 1}
              value={index}
              aria-label="時刻"
              onChange={(e) => {
                setPlaying(false); // 自分で動かしたら止める
                setIndex(Number(e.target.value));
              }}
            />
            {/* 「いま」の位置に目印 */}
            <span className="radar-now" style={{ left: `${(nowIndex / Math.max(1, frames.length - 1)) * 100}%` }}>
              いま
            </span>
          </div>
          <button
            onClick={() => {
              setPlaying(false);
              setIndex(nowIndex);
            }}
          >
            いまに戻る
          </button>
        </div>
      )}

      <div className="radar-legend">
        <span>mm/h</span>
        {LEGEND.map((l) => (
          <span key={l.label}>
            <i style={{ background: l.color }} />
            {l.label}
          </span>
        ))}
      </div>
      <p className="credit">
        雨雲：
        <a href="https://www.jma.go.jp/bosai/nowc/" target="_blank" rel="noopener">
          気象庁 高解像度降水ナウキャスト
        </a>
        を加工して作成 ／ 地図：
        <a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">
          地理院タイル
        </a>
        ／ 日本国内のみ
      </p>
    </section>
  );
}
