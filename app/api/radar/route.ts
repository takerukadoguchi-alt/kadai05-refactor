// 雨雲レーダー（気象庁 高解像度降水ナウキャスト）の「コマ」の一覧を返す
// 気象庁の時刻一覧 JSON はブラウザから直接読めない（CORS）ので、ここ（サーバー側）で中継する。
// 地図タイルの画像そのものは <img> で読めるので、ブラウザから直接取りに行く。
//
// 返す形：{ frames: [{ time: "2026-12-18T12:10:00+09:00", forecast: false, url: "https://.../{z}/{x}/{y}.png" }, ...] }
import type { RadarFrame } from "@/lib/types";

const BASE = "https://www.jma.go.jp/bosai/jmatile/data/nowc";
const PAST_FRAMES = 12; // 過去 1 時間（5 分ごと）

type TargetTime = { basetime: string; validtime: string; elements: string[] };

// "20261218031000"（UTC）→ ISO 文字列（日本時間）
function toIso(utc: string) {
  const d = new Date(
    Date.UTC(+utc.slice(0, 4), +utc.slice(4, 6) - 1, +utc.slice(6, 8), +utc.slice(8, 10), +utc.slice(10, 12)),
  );
  return d.toISOString();
}

const tileUrl = (t: TargetTime) => `${BASE}/${t.basetime}/none/${t.validtime}/surf/hrpns/{z}/{x}/{y}.png`;

async function getTimes(name: "N1" | "N2"): Promise<TargetTime[]> {
  // 毎回いちばん新しい一覧を取る。
  // （Next.js の revalidate でキャッシュすると、期限切れ後の最初の 1 回は古い一覧が返り、
  //   しばらく放置した後に開くと何時間も前のレーダーが出てしまうため。呼ぶのはページを開いたときと 5 分ごとだけ）
  const res = await fetch(`${BASE}/targetTimes_${name}.json`, {
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

export async function GET() {
  try {
    const [past, future] = await Promise.all([getTimes("N1"), getTimes("N2")]);
    const byTime = (a: TargetTime, b: TargetTime) => a.validtime.localeCompare(b.validtime);

    const frames: RadarFrame[] = [
      // 実況（過去）：新しい順に来るので、新しい 13 コマ（いま＋1時間前まで）を古い順に並べる
      ...past
        .filter((t) => t.elements.includes("hrpns"))
        .sort(byTime)
        .slice(-(PAST_FRAMES + 1))
        .map((t) => ({ time: toIso(t.validtime), forecast: false, url: tileUrl(t) })),
      // 予測（この先 1 時間）
      ...future
        .filter((t) => t.elements.includes("hrpns"))
        .sort(byTime)
        .map((t) => ({ time: toIso(t.validtime), forecast: true, url: tileUrl(t) })),
    ];
    return Response.json({ frames });
  } catch {
    return Response.json({ error: "雨雲レーダーの時刻を取得できませんでした" }, { status: 502 });
  }
}
