// spot：どこの天気かの目印 / place：その地点の住所（APIの地名は細かさがバラバラなので自分で決める）
export const cities = {
  tokyo: { name: "東京", spot: "東京駅付近", place: "東京都千代田区丸の内", lat: 35.681236, lon: 139.767125 },
  osaka: { name: "大阪", spot: "大阪駅・梅田付近", place: "大阪府大阪市北区梅田", lat: 34.702485, lon: 135.495951 },
  sapporo: { name: "札幌", spot: "札幌駅付近", place: "北海道札幌市北区北6条西", lat: 43.068661, lon: 141.350755 },
  naha: { name: "那覇", spot: "沖縄県庁付近", place: "沖縄県那覇市泉崎", lat: 26.212401, lon: 127.680932 },
} as const;

export type CityKey = keyof typeof cities | "here";

export function isCityKey(k: string | null): k is keyof typeof cities {
  return k !== null && k in cities;
}
