"use client";
// WeatherApp は localStorage・location（ブラウザにしかない物）を最初から使うので、
// サーバーでは描かず、ブラウザだけで描く（ssr: false はクライアント部品の中でしか書けない）
import dynamic from "next/dynamic";

const WeatherApp = dynamic(() => import("./WeatherApp"), {
  ssr: false,
  loading: () => <p style={{ padding: 24 }}>読み込み中…</p>,
});

export default WeatherApp;
