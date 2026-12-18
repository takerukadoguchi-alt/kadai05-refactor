// OpenWeather「5 day / 3 hour forecast」の、このアプリで使う所だけの型
// https://openweathermap.org/forecast5

export type ForecastItem = {
  dt: number; // UNIX 時刻（秒）
  main: {
    temp: number;
    feels_like: number;
    humidity: number;
    temp_min: number;
    temp_max: number;
  };
  weather: { id: number; main: string; description: string; icon: string }[];
  clouds: { all: number };
  wind: { speed: number };
  pop?: number; // 降水確率 0〜1
};

export type Forecast = {
  list: ForecastItem[];
  city: { name: string; timezone: number; coord?: { lat: number; lon: number } };
};

/** /api/forecast が返す形（画面とサーバーの約束） */
export type ForecastResult = {
  mock: boolean; // ダミーデータかどうか
  failed?: boolean; // 本物を取りに行って失敗したか
  reason?: string; // モックになった理由・エラーの説明
  data: Forecast;
};

// Open-Meteo（この後の雨）
export type RainData = {
  minutely_15: { time: string[]; precipitation: number[] };
  hourly: { time: string[]; precipitation: number[]; precipitation_probability: number[] };
};

export type Sky = "clear" | "clouds" | "rain" | "snow" | "thunder";
export type Unit = "C" | "F";

// 雨雲レーダー（気象庁ナウキャスト）の 1 コマ
export type RadarFrame = {
  time: string; // ISO 時刻
  forecast: boolean; // true = 予測（これから）、false = 実況（これまで）
  url: string; // 地図タイルの URL（{z}/{x}/{y} を Leaflet が埋める）
};
