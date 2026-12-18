// モックデータ（APIキーなしでも画面を確認できるように）
// OpenWeather 5day/3hour API と同じ形のデータを作る（JS版 js/mock.js と同じ中身）
import type { Forecast, ForecastItem, Sky } from "./types";

const presets: Record<string, { base: number; pattern: Sky[] }> = {
  tokyo: { base: 9, pattern: ["clear", "clouds", "rain", "clouds", "clear"] },
  osaka: { base: 10, pattern: ["clouds", "rain", "rain", "clear", "clear"] },
  sapporo: { base: -2, pattern: ["snow", "snow", "clouds", "snow", "clear"] },
  naha: { base: 19, pattern: ["clear", "clear", "thunder", "rain", "clouds"] },
  here: { base: 8, pattern: ["clouds", "clear", "clear", "rain", "clouds"] },
};

const types: Record<Sky, { id: number; main: string; description: string; icon: string; pop: number }> = {
  clear: { id: 800, main: "Clear", description: "晴天", icon: "01", pop: 0.0 },
  clouds: { id: 803, main: "Clouds", description: "曇りがち", icon: "04", pop: 0.2 },
  rain: { id: 500, main: "Rain", description: "小雨", icon: "10", pop: 0.8 },
  snow: { id: 600, main: "Snow", description: "弱い雪", icon: "13", pop: 0.7 },
  thunder: { id: 211, main: "Thunderstorm", description: "雷雨", icon: "11", pop: 0.9 },
};

export function makeMockForecast(cityKey: string, cityName: string): Forecast {
  const preset = presets[cityKey] ?? presets.tokyo;

  // 3時間区切りの開始時刻
  const start = new Date();
  start.setMinutes(0, 0, 0);
  start.setHours(Math.ceil(start.getHours() / 3) * 3);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const list: ForecastItem[] = [];
  for (let i = 0; i < 40; i++) {
    const d = new Date(start.getTime() + i * 3 * 3600 * 1000);
    const h = d.getHours();
    // カレンダーの日付で天気を切り替える（今日=0, 明日=1 ...）
    const day0 = new Date(d);
    day0.setHours(0, 0, 0, 0);
    const dayIndex = Math.min(4, Math.round((day0.getTime() - today.getTime()) / 86400000));
    const t = types[preset.pattern[dayIndex]];
    const wobble = Math.sin(i * 1.7) * 0.8;
    const temp = preset.base + 5 * Math.cos(((h - 14) / 24) * 2 * Math.PI) + wobble - (t.pop > 0.5 ? 2 : 0);
    const night = h < 6 || h >= 18;
    list.push({
      dt: Math.floor(d.getTime() / 1000),
      main: {
        temp,
        feels_like: temp - 2 - (t.pop > 0.5 ? 1 : 0),
        humidity: Math.round(45 + t.pop * 45 + (night ? 8 : 0)),
        temp_min: temp - 1,
        temp_max: temp + 1,
      },
      weather: [{ id: t.id, main: t.main, description: t.description, icon: t.icon + (night ? "n" : "d") }],
      clouds: { all: Math.round(t.pop * 100) },
      wind: { speed: 2 + Math.abs(Math.sin(i)) * 4 },
      pop: Math.max(0, Math.min(1, t.pop + Math.sin(i * 2.3) * 0.1)),
    });
  }
  return { list, city: { name: cityName, timezone: 32400 } };
}

// モック確認用：雨が降り出す／止むデータを作る（JS版 demoRain の作る所）
export function makeDemoRain(pattern: "start" | "stop") {
  const base = new Date();
  base.setSeconds(0, 0);
  base.setMinutes(Math.floor(base.getMinutes() / 15) * 15);
  const pad = (n: number) => String(n).padStart(2, "0");
  const iso = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const m = { time: [] as string[], precipitation: [] as number[] };
  const h = { time: [] as string[], precipitation: [] as number[], precipitation_probability: [] as number[] };
  for (let i = 0; i < 16; i++) {
    m.time.push(iso(new Date(base.getTime() + i * 900000)));
    m.precipitation.push(
      pattern === "start"
        ? i >= 5 ? [0.2, 0.6, 1.5, 3, 2, 1][Math.min(5, i - 5)] : 0
        : i < 6 ? [2, 1.5, 1, 0.5, 0.2, 0.1][i] : 0,
    );
  }
  const hb = new Date(base);
  hb.setMinutes(0);
  for (let i = 0; i < 13; i++) {
    h.time.push(iso(new Date(hb.getTime() + i * 3600000)));
    h.precipitation.push(0);
    h.precipitation_probability.push(i < 4 ? 80 : 20);
  }
  return { minutely_15: m, hourly: h };
}
