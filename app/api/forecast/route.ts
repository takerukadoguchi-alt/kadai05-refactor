// OpenWeather を呼ぶのはこのファイルだけ（サーバー側で動く）。
// APIキーは .env.local の OPENWEATHER_API_KEY から読むので、ブラウザには出ない。
// 例）/api/forecast?city=tokyo&lat=35.68&lon=139.76　（&mock を付けるとダミーデータ）
import { makeMockForecast } from "@/lib/mock";
import { cities, isCityKey } from "@/lib/cities";
import type { Forecast, ForecastResult } from "@/lib/types";

const ENDPOINT = "https://api.openweathermap.org/data/2.5/forecast";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const city = params.get("city") ?? "tokyo";
  const lat = params.get("lat");
  const lon = params.get("lon");
  const key = process.env.OPENWEATHER_API_KEY?.trim();

  // モックのときの地名（現在地は東京駅の座標で代用）
  const mockName = (isCityKey(city) ? cities[city] : cities.tokyo).place;
  // failed：本物を取りに行って失敗したとき（画面では ERROR、キー未設定のときは MOCK と出す）
  const mock = (reason: string, failed = true): ForecastResult => ({
    mock: true,
    failed,
    reason,
    data: makeMockForecast(city, mockName),
  });

  if (!key || params.has("mock")) {
    return Response.json(mock("APIキー未設定のため、ダミーデータで表示しています", false));
  }
  if (!lat || !lon) {
    return Response.json({ error: "lat と lon を指定してください" }, { status: 400 });
  }

  const url = `${ENDPOINT}?${new URLSearchParams({ lat, lon, appid: key, lang: "ja", units: "metric" })}`;
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!res.ok) {
      const why =
        res.status === 401
          ? "APIキーが正しくないか、まだ有効になっていません（発行直後は数時間かかることがあります）"
          : `天気の取得に失敗しました（${res.status}）`;
      return Response.json(mock(`${why}。モックで表示しています`));
    }
    const data = (await res.json()) as Forecast;
    return Response.json({ mock: false, data } satisfies ForecastResult);
  } catch {
    return Response.json(mock("天気サーバーにつながりませんでした。モックで表示しています"));
  }
}
