"use client";
// お天気5日間（JS版 index.html + js/app.js を Next.js に置き換えたもの）
//
// JS版：データが来たら $("#now-temp").text(...) のように、画面を「直接」書き換えていた
// この版：画面に関わるものを「状態（useState）」で持ち、状態を変えると React が画面を描き直す
//
//   JS版で書き換えていた所           → この版の状態
//   #area #place #cities .active     → target（いま見ている地点）
//   #now-* #tip-* #chart #days       → forecast（OpenWeather のデータ）
//   「📍 地点を確認中…」             → loading
//   #mode（MOCK / ERROR）            → forecast.mock / forecast.reason / error
//   #rain-msg「読み込み中…」など      → rain / rainLoading / rainError
//   .day.active                      → selectedDay
//   #unit °C/°F                      → unit
//   body の class（背景）            → skyOverride / forceNight ＋ forecast から計算

import { useEffect, useState } from "react";
import { cities, isCityKey, type CityKey } from "@/lib/cities";
import { makeDemoRain } from "@/lib/mock";
import type { ForecastResult, RainData, Sky, Unit } from "@/lib/types";
import {
  ICON,
  bestTime,
  groupByDay,
  laundryAdvice,
  skyOf,
  t,
  umbrellaAdvice,
  wearAdvice,
} from "@/lib/weather";
import SkyFx from "./SkyFx";
import TempChart from "./TempChart";
import DaysCard from "./DaysCard";
import RainCard from "./RainCard";
import RadarCard from "./RadarCard";
import PressureCard from "./PressureCard";

type Target = { key: CityKey; lat: number; lon: number; name: string };

// 地点を決める（前回見た都市があればそれ、なければ東京）
function cityTarget(key: keyof typeof cities): Target {
  const c = cities[key];
  return { key, lat: c.lat, lon: c.lon, name: c.name };
}

export default function WeatherApp() {
  // ---- 状態 ----
  // localStorage はブラウザにしかないので、この部品はブラウザだけで動かしている（app/page.tsx の ssr: false）
  const [unit, setUnit] = useState<Unit>(() => (localStorage.getItem("unit") === "F" ? "F" : "C"));
  const [target, setTarget] = useState<Target>(() => {
    const saved = localStorage.getItem("city");
    return cityTarget(isCityKey(saved) ? saved : "tokyo");
  });
  const [forceMock] = useState(() => new URLSearchParams(location.search).has("mock")); // ?mock で強制モック

  const [forecast, setForecast] = useState<ForecastResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState(0);

  const [rain, setRain] = useState<RainData | null>(null);
  const [rainAt, setRainAt] = useState(0); // 雨のデータを受け取った時刻
  const [rainLoading, setRainLoading] = useState(true);
  const [rainError, setRainError] = useState(false);

  const [skyOverride, setSkyOverride] = useState<Sky | null>(null); // モック確認用の背景
  const [forceNight, setForceNight] = useState(false);

  // ---- 地点（target）が変わったら、天気を取りに行く ----
  useEffect(() => {
    let ignore = false; // 連打したとき、古い結果で上書きしないため
    const q = new URLSearchParams({ city: target.key, lat: String(target.lat), lon: String(target.lon) });
    if (forceMock) q.set("mock", "");

    // OpenWeather（自分のサーバー /api/forecast 経由。キーはサーバーだけが知っている）
    fetch(`/api/forecast?${q}`)
      .then((res) => {
        if (!res.ok) throw new Error(`${res.status}`);
        return res.json() as Promise<ForecastResult>;
      })
      .then((result) => {
        if (ignore) return;
        setForecast(result);
        setError(null);
      })
      .catch(() => {
        if (!ignore) setError("天気を取れませんでした。通信を確認してください");
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    // この後の雨（Open-Meteo・キー不要なのでブラウザから直接）
    const rainUrl =
      "https://api.open-meteo.com/v1/forecast" +
      `?latitude=${target.lat}&longitude=${target.lon}` +
      "&minutely_15=precipitation&hourly=precipitation_probability,precipitation" +
      "&forecast_minutely_15=16&forecast_hours=13&timezone=Asia%2FTokyo";
    fetch(rainUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`${res.status}`);
        return res.json() as Promise<RainData>;
      })
      .then((data) => {
        if (ignore) return;
        setRain(data);
        setRainAt(Date.now());
        setRainError(false);
      })
      .catch(() => {
        if (!ignore) setRainError(true);
      })
      .finally(() => {
        if (!ignore) setRainLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [target, forceMock]);

  // ---- ボタンを押したとき ----
  function choose(next: Target) {
    localStorage.setItem("city", next.key);
    setLoading(true);
    setRainLoading(true);
    setSkyOverride(null);
    setTarget(next); // ← これで上の useEffect が動き直す
  }

  function chooseHere() {
    const isMock = forceMock || forecast?.mock;
    // モックのときは位置情報を使わず、東京駅の座標で代用（JS版と同じ）
    if (isMock || !navigator.geolocation) {
      return choose({ key: "here", lat: cities.tokyo.lat, lon: cities.tokyo.lon, name: "現在地" });
    }
    navigator.geolocation.getCurrentPosition(
      (p) => choose({ key: "here", lat: p.coords.latitude, lon: p.coords.longitude, name: "現在地" }),
      () => alert("位置情報を取得できませんでした"),
    );
  }

  function toggleUnit() {
    const next = unit === "C" ? "F" : "C";
    localStorage.setItem("unit", next);
    setUnit(next);
  }

  function demoRain(pattern: "start" | "stop") {
    setRain(makeDemoRain(pattern));
    setRainAt(Date.now());
    setRainError(false);
  }

  // ---- 状態から、画面に出すものを計算する ----
  const list = forecast?.data.list ?? [];
  const now = list[0];
  const days = groupByDay(list);
  const day = selectedDay < days.length ? selectedDay : 0;

  const sky = skyOverride ?? (now ? skyOf(now.weather[0].id) : "clear");
  const night = forceNight || (!skyOverride && !!now?.weather[0].icon.endsWith("n"));

  // 「東京のどこ？」：住所＋目印＋地図リンク
  const c = target.key === "here" ? null : cities[target.key];
  const coord = forecast?.data.city.coord;
  const spot =
    target.key === "here" && (forecast?.mock || !coord) ? "現在地（モックのため東京駅の座標）" : (c?.spot ?? "現在地");
  const mapLat = coord?.lat ?? target.lat;
  const mapLon = coord?.lon ?? target.lon;
  const mapUrl = `https://www.openstreetmap.org/?mlat=${mapLat}&mlon=${mapLon}#map=15/${mapLat}/${mapLon}`;

  return (
    <div className={`app sky-${sky}${night ? " night" : ""}`}>
      <SkyFx sky={sky} night={night} />

      <main className="wrap">
        <header className="top">
          <h1>{target.name} の天気5日間</h1>
          <p className="place">
            {loading || !forecast ? (
              "📍 地点を確認中…"
            ) : (
              <>
                📍 {c ? c.place : forecast.data.city.name}（{spot}）
                <a href={mapUrl} target="_blank" rel="noopener">
                  地図で見る
                </a>
              </>
            )}
          </p>
          <div className="controls">
            <div className="chips">
              {(Object.keys(cities) as (keyof typeof cities)[]).map((k) => (
                <button key={k} className={target.key === k ? "active" : ""} onClick={() => choose(cityTarget(k))}>
                  {cities[k].name}
                </button>
              ))}
              <button className={target.key === "here" ? "active" : ""} onClick={chooseHere}>
                📍 現在地
              </button>
            </div>
            <button className="unit" title="摂氏/華氏の切り替え" onClick={toggleUnit}>
              °{unit}
            </button>
          </div>
          <p className="mode">
            {error && (
              <>
                <span className="badge">ERROR</span>
                {error}
              </>
            )}
            {!error && forecast?.mock && (
              <>
                <span className="badge">{forecast.failed ? "ERROR" : "MOCK"}</span>
                {forecast.reason}
              </>
            )}
          </p>
        </header>

        {now && (
          <>
            {/* いまの天気 */}
            <section className="card now">
              <div className="now-main">
                {/* eslint-disable-next-line @next/next/no-img-element -- 外部のアイコン画像をそのまま使う */}
                <img src={`${ICON}${now.weather[0].icon}@4x.png`} alt={now.weather[0].description} />
                <div>
                  <div className="big">{t(now.main.temp, unit)}</div>
                  <div className="desc">{now.weather[0].description}</div>
                </div>
              </div>
              <ul className="now-detail">
                <li>体感 <b>{t(now.main.feels_like, unit)}</b></li>
                <li>湿度 <b>{now.main.humidity}%</b></li>
                <li>風 <b>{now.wind.speed.toFixed(1)}m/s</b></li>
                <li>降水確率 <b>{Math.round((now.pop || 0) * 100)}%</b></li>
              </ul>
            </section>

            {/* 今日のアドバイス */}
            <section className="advice">
              <Tip ico="👕" label="服装" text={wearAdvice(now.main.feels_like)} />
              <Tip ico="☂️" label="傘" text={umbrellaAdvice(Math.max(...list.slice(0, 4).map((x) => x.pop || 0)))} />
              <Tip ico="🧺" label="洗濯" text={laundryAdvice(list.slice(0, 8))} />
              <Tip ico="🚶" label="おでかけベストタイム" text={bestTime(list.slice(0, 8))} />
            </section>
          </>
        )}

        <RainCard loading={rainLoading} error={rainError} data={rain} nowMs={rainAt} />
        <RadarCard lat={target.lat} lon={target.lon} />
        <PressureCard lat={target.lat} lon={target.lon} mock={forceMock} />

        {now && (
          <>
            <section className="card">
              <h2>これから24時間</h2>
              <TempChart items={list.slice(0, 9)} unit={unit} />
            </section>
            <DaysCard days={days} unit={unit} selected={day} onSelect={setSelectedDay} />
          </>
        )}

        {/* モック確認用：天気を切り替えて背景を試す（モックのときだけ出す） */}
        {forecast?.mock && (
          <section className="card debug">
            <h2>🧪 モック確認用パネル</h2>
            <p>
              背景演出を試す：
              {(
                [
                  ["clear", "晴れ"],
                  ["clouds", "くもり"],
                  ["rain", "雨"],
                  ["snow", "雪"],
                  ["thunder", "雷"],
                ] as const
              ).map(([s, label]) => (
                <button key={s} onClick={() => setSkyOverride(s)}>
                  {label}
                </button>
              ))}
              <label>
                <input type="checkbox" checked={forceNight} onChange={(e) => setForceNight(e.target.checked)} /> 夜にする
              </label>
            </p>
            <p>
              雨の予報を試す：
              <button onClick={() => demoRain("start")}>これから降り出す</button>
              <button onClick={() => demoRain("stop")}>いま降っていて止む</button>
              <small>（都市を押し直すと本物のデータに戻ります）</small>
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

function Tip({ ico, label, text }: { ico: string; label: string; text: string }) {
  return (
    <div className="card tip">
      <span className="tip-ico">{ico}</span>
      <div>
        <small>{label}</small>
        <p>{text}</p>
      </div>
    </div>
  );
}
