# ①課題名
お天気5日間アプリ（Next.js 版）

## ②課題内容（どんな作品か）
- 第4回課題の「お天気5日間」（JavaScript + jQuery）を、Next.js（16.4・React 19.3）で動くように置き換えたお天気アプリ
- 都市を選ぶと、現在の天気・5日間の予報・気温グラフ・雨の予報・服装などのアドバイスを表示
- 新機能：**雨雲レーダー 🛰** … 気象庁の「高解像度降水ナウキャスト」を地図に重ね、1時間前 → いま → 1時間後 の雨雲を5分ごとにアニメーション表示（▶/⏸、スライダー、「いまに戻る」ボタン付き）
- 新機能：**気圧と体調予報 🌀** … 気圧の上がり下がりをグラフにし、3時間で何 hPa 変わるかで「安定 / やや注意 / 注意 / 警戒」の4段階を48時間先まで表示。いちばん近い注意の時間帯を「明日 11時ごろから気圧が下がりそう」のように一言で出す（基準はアプリ独自の目安で、医学的な診断ではありません）

## ③アプリのデプロイURL
https://kadai05-refactor-red.vercel.app

- GitHub: https://github.com/takerukadoguchi-alt/kadai05-refactor
- URL の末尾に `?mock` を付けると、ダミーデータ（「明日、低気圧が来る」など）で動作を確認できます

## ④アプリのログイン用IDまたはPassword（ある場合）
- なし（ログイン不要）

## ⑤工夫した点・こだわった点
- jQuery で画面を直接書き換えていた所を、`useState` の状態を変えると React が画面を描き直す形に置き換えた（`loading` / `error` での出し分け、`selectedDay` / `unit` / `skyOverride` などの状態）
- OpenWeather の API キーは `.env.local` に置き、サーバー側の Route Handler（`app/api/forecast/route.ts`）だけが OpenWeather を呼ぶようにして、キーがブラウザに出ないようにした。キーがないときはダミーデータで動く
- 雨雲レーダーは、気象庁の「コマの時刻一覧」をサーバー側（`app/api/radar/route.ts`）で中継し、ブラウザからは CORS で読めない問題を回避。地図は Leaflet＋地理院タイル
- 気圧の注意レベルの計算は `lib/pressure.ts` に React を使わない関数として分け、画面（`components/PressureCard.tsx`）と分離した

## ⑥難しかった点・次回トライしたいこと（又は機能）
- 雨雲レーダーで、しばらく放置してから開くと数時間前の古いコマが出る不具合があった。時刻一覧のキャッシュが期限切れ後の最初の1回だけ古い一覧を返していたのが原因で、毎回最新を取るように直した
- Vercel への公開で、GitHub とのログイン連携だけでは足りず、Vercel の GitHub App のインストールも必要だった。API キーは Vercel の Environment Variables に手元と同じ名前（`OPENWEATHER_API_KEY`）で登録した
- 次回は、世界の朝食メモの方に今回学んだことを適用したい

## ⑦フリー項目（感想、シェアしたいこと等なんでも）
- [感想]
  - ローカルで動かしてた時は、すぐに止まってしまって、npm run devする必要があった。Vercelで公開するとそこが変わるんだろうか
- [参考記事]
  - 1. [Next.jsアプリをVercelにデプロイして公開する方法（Zenn）](https://zenn.dev/moton/articles/a9190b25faf3de)
  - 2. [OpenWeather 5 day forecast API](https://openweathermap.org/forecast5)
- [データの出典]
  - 天気データ：[OpenWeather](https://openweathermap.org/)
  - 雨の予報・気圧：[Weather data by Open-Meteo.com](https://open-meteo.com/)（CC BY 4.0）
  - 雨雲：気象庁 高解像度降水ナウキャストを加工して作成 ／ 地図：地理院タイル
- [手元での動かし方]
  ```bash
  npm install
  cp .env.example .env.local   # OPENWEATHER_API_KEY= に自分のキーを入れる（空ならダミーデータで動く）
  npm run dev
  ```
