// 画面に出す文字を作る関数たち（JS版 app.js から、そのまま移したもの）
// どれも「データを受け取って値を返す」だけ。画面（DOM）には触らない。
import type { ForecastItem, RainData, Sky, Unit } from "./types";

export const ICON = "https://openweathermap.org/img/wn/"; // アイコンの URL

// 温度の表示（°C / °F）
export function t(c: number, unit: Unit) {
  return unit === "C" ? Math.round(c) + "°" : Math.round((c * 9) / 5 + 32) + "°F";
}

const hourOf = (x: ForecastItem) => new Date(x.dt * 1000).getHours();

// 日ごとにまとめる
export type Day = { label: string; week: string; items: ForecastItem[] };
export function groupByDay(list: ForecastItem[]): Day[] {
  const days: Record<string, Day> = {};
  list.forEach((item) => {
    const d = new Date(item.dt * 1000);
    const k = d.getMonth() + 1 + "/" + d.getDate();
    if (!days[k]) days[k] = { label: k, week: "日月火水木金土"[d.getDay()], items: [] };
    days[k].items.push(item);
  });
  return Object.values(days).slice(0, 5);
}

// 昼の12時に近いものを代表にする
export function representative(items: ForecastItem[]) {
  return items.reduce((a, b) => (Math.abs(hourOf(a) - 12) <= Math.abs(hourOf(b) - 12) ? a : b));
}

//＝＝＝ アドバイス ＝＝＝
export function wearAdvice(feels: number) {
  if (feels >= 25) return "半袖でOK";
  if (feels >= 20) return "長袖シャツ1枚で";
  if (feels >= 15) return "薄手のジャケットを";
  if (feels >= 10) return "セーター＋ジャケット";
  if (feels >= 5) return "コートが必要";
  return "ダウン・マフラー・手袋で完全防備";
}
export function umbrellaAdvice(pop: number) {
  if (pop >= 0.5) return `傘を持っていこう（最大${Math.round(pop * 100)}%）`;
  if (pop >= 0.3) return `折りたたみ傘があると安心（${Math.round(pop * 100)}%）`;
  return "傘はいらなそう";
}
export function laundryAdvice(items: ForecastItem[]) {
  const day = items.filter((x) => hourOf(x) >= 9 && hourOf(x) <= 15);
  if (day.length === 0) return "今日はもう夜。明日に期待";
  const pop = Math.max(...day.map((x) => x.pop || 0));
  const hum = day.reduce((s, x) => s + x.main.humidity, 0) / day.length;
  if (pop >= 0.5) return "部屋干しにしよう";
  if (pop < 0.2 && hum < 60) return "外干し日和！";
  return "外干しOK、早めに取り込もう";
}
export function bestTime(items: ForecastItem[]) {
  const cand = items.filter((x) => hourOf(x) >= 6 && hourOf(x) <= 15);
  if (cand.length === 0) return "今日はおうちでゆっくり";
  const score = (x: ForecastItem) => -(x.pop || 0) * 100 - Math.abs(x.main.feels_like - 20) - x.wind.speed;
  const best = cand.reduce((a, b) => (score(a) >= score(b) ? a : b));
  const h = hourOf(best);
  return `${h}:00〜${h + 3}:00 ごろ`;
}

//＝＝＝ 背景 ＝＝＝
export function skyOf(id: number): Sky {
  if (id >= 200 && id < 300) return "thunder";
  if (id >= 300 && id < 600) return "rain";
  if (id >= 600 && id < 700) return "snow";
  if (id === 800) return "clear";
  return "clouds";
}

//＝＝＝ この後の雨（Open-Meteo） ＝＝＝
// "2026-12-15T14:30"（日本時間）→ Date
const jst = (s: string) => new Date(s + ":00+09:00");
export const hm = (d: Date) => d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0");

// 15分の降水量(mm) → 1時間あたり(mm/h)の強さ
function rainLevel(mm15: number) {
  const mmh = mm15 * 4;
  if (mmh < 0.2) return "";
  if (mmh < 1) return "弱い雨";
  if (mmh < 10) return "雨";
  if (mmh < 20) return "やや強い雨";
  return "強い雨";
}

export type RainSlot = { time: Date; mm: number };
export const isWet = (s: RainSlot) => s.mm >= 0.05;

// Open-Meteo のデータ → 画面に出すもの（文・最大降水確率・15分ごとの枠）
export function summarizeRain(data: RainData, nowMs: number) {
  // まだ終わっていない15分枠だけ使う（3時間ぶん＝12枠）
  const slots: RainSlot[] = data.minutely_15.time
    .map((tm, i) => ({ time: jst(tm), mm: data.minutely_15.precipitation[i] || 0 }))
    .filter((s) => s.time.getTime() + 15 * 60000 > nowMs)
    .slice(0, 12);
  const hours = data.hourly.time
    .map((tm, i) => ({
      time: jst(tm),
      mm: data.hourly.precipitation[i] || 0,
      prob: data.hourly.precipitation_probability[i] || 0,
    }))
    .filter((h) => h.time.getTime() + 3600000 > nowMs)
    .slice(0, 12);

  let message: string;
  if (slots.length && isWet(slots[0])) {
    const stop = slots.find((s) => !isWet(s));
    message =
      `いま${rainLevel(slots[0].mm) || "弱い雨"}が降っています。` +
      (stop ? `${hm(stop.time)}ごろ止みそう` : "この3時間は降り続きそう");
  } else {
    const start = slots.find(isWet);
    if (start) {
      message = `${hm(start.time)}ごろから${rainLevel(start.mm) || "弱い雨"}が降り出しそう`;
    } else {
      // 降水確率が低いのに雨量だけ少し出ている時間は無視する
      const h = hours.find((x) => x.prob >= 50 || (x.mm >= 0.1 && x.prob >= 30));
      message = h ? `${h.time.getHours()}時ごろから雨の可能性（${h.prob}%）` : "この12時間は雨の心配なし";
    }
  }
  const maxProb = Math.max(0, ...hours.map((h) => h.prob));
  return { message, maxProb, slots };
}
