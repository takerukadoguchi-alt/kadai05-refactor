# お天気5日間（Next.js 版）

第4回課題の「お天気5日間」（JavaScript + jQuery）を、Next.js で動くように置き換えたものです。
ひな形は事前動画 V4 の見本（`PRO-course-learning/VIDEO_V4_state`）と同じ設定です（Next.js 16.4・React 19.3）。

## 新機能：雨雲レーダー 🛰

気象庁の「高解像度降水ナウキャスト」を地図に重ね、**1時間前 → いま → 1時間後** の雨雲を 5 分ごとにアニメーションで動かします。
都市を切り替えると地図もその場所へ移動します。▶/⏸ で再生・停止、スライダーで好きな時刻へ、「いまに戻る」で現在に戻れます。

- `components/RadarCard.tsx` … 地図（Leaflet）とアニメーション。コマ番号・再生中かどうかは状態（`useState`）、Leaflet の地図や層は `useRef` で持つ
- `app/api/radar/route.ts` … 気象庁の「コマの時刻一覧」をサーバー側で中継（ブラウザからは CORS で読めないため）。古いコマが出ないよう毎回最新を取る
- 雨雲：気象庁 高解像度降水ナウキャストを加工して作成 ／ 地図：地理院タイル（日本国内のみ）

## 動かし方

```bash
npm install
cp .env.example .env.local   # OPENWEATHER_API_KEY= に自分のキーを入れる（空ならダミーデータで動く）
npm run dev
```

http://localhost:3000 を開きます。`?mock` を付けると、キーがあってもダミーデータで動きます（モック確認用パネルが出る）。

## JS 版から変えた所

| JS 版 | Next.js 版 |
|---|---|
| `$("#now-temp").text(...)` などで画面を直接書き換える | 状態（`useState`）を変えると、React が画面を描き直す |
| 「読み込み中…」「取れませんでした」を `.text()` で入れ替え | `loading` / `error` の状態で出し分け |
| 選んだ日・°C/°F・背景の class を変数や DOM で持つ | `selectedDay` / `unit` / `skyOverride` などの状態 |
| APIキーを `js/config.js` に書き、ブラウザから OpenWeather を呼ぶ | キーは `.env.local`。`app/api/forecast/route.ts`（サーバー側）だけが OpenWeather を呼ぶので、キーがブラウザに出ない |
| 都市を切り替えたら `load()` を呼ぶ | 地点（`target`）の状態を変えると、`useEffect` が天気を取りに行く |

## ファイル

- `components/WeatherApp.tsx` … 画面と状態（JS 版 `index.html` + `js/app.js` のイベント・表示）
- `components/RainCard.tsx` `TempChart.tsx` `DaysCard.tsx` `SkyFx.tsx` … 画面の部品
- `lib/weather.ts` … アドバイス・雨の判定など（JS 版から移した計算だけの関数）
- `lib/mock.ts` … ダミーデータ（JS 版 `js/mock.js`）
- `app/api/forecast/route.ts` … OpenWeather を呼ぶサーバー側の窓口
- `components/RadarCard.tsx` `app/api/radar/route.ts` … 雨雲レーダー
- 天気データ：[OpenWeather](https://openweathermap.org/forecast5)、雨の予報：[Weather data by Open-Meteo.com](https://open-meteo.com/)（CC BY 4.0）
