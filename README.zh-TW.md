# Nocturne Residences · 夜曲

[English](./README.md) · **繁體中文**

> 信義大道上的互動 **3D 石材住宅**：在瀏覽器裡探索樓層、戶型、室內與預約

**This project is released under the MIT License** — 本專案以 MIT 授權釋出，是全權保留預設之外的明確例外，全文見 [LICENSE](./LICENSE)

<p align="center">
  <img src="./docs/hero.png" alt="夜曲住宅夜景主畫面，石材塔樓與城市大道" width="920" />
</p>

<p align="center">
  <a href="https://reikama414.github.io/nocturne-residences/">線上演示</a>
  ·
  <a href="https://github.com/ReiKama414/nocturne-residences">Star</a>
  ·
  <a href="https://reikama414.vercel.app/">個人網站</a>
  ·
  <a href="#快速開始">快速開始</a>
  ·
  <a href="#license--權限">授權</a>
</p>

---

## 為什麼做

豪宅官網常停在靜態渲染。夜曲是會動的模型：拆樓層、打開戶型、走進房間、比較平面，並在同一頁送出賞屋預約

---

## 亮點

- **八層住宅** — 石材柱列、青銅豎鰭、交錯陽台、大廳書庫與退縮的頂層
- **三十戶配備家具** — 七種平面（練習曲到月光），含銷售釘、平面圖與狀態
- **剖面 · 炸開 · 導覽** — 切開量體、拉開樓層，或跑自動鏡頭
- **日 · 暮 · 夜** — 在程序化城市大道上插值照明
- **比較 · 收藏 · 預約** — 僅存本機的短名單與前端預約表單

---

## 技術棧

| 層級 | 選用 |
| --- | --- |
| UI | React 19 · TypeScript · Vite |
| 3D | Three.js · React Three Fiber · Drei · Postprocessing |
| 動態 | GSAP · camera-controls |
| 狀態 | Zustand |
| 字型 | Cormorant Garamond · Jost |

---

## 快速開始

```bash
npm install
npm run dev
```

Vite 使用連接埠 **5183**。沒有後端

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 開發伺服器，連接埠 5183 |
| `npm run build` | 型別檢查並產出正式建置 |
| `npm run preview` | 預覽正式建置 |
| `npm run typecheck` | 只做型別檢查 |

---

## 操作

| 操作 | 行為 |
| --- | --- |
| 懸停／點樓層 | 高亮該層，再溶解上方樓板 |
| 戶型釘 | 對準一戶，顯示平面與細節 |
| 進入房間 | 以固定視點室內巡覽 |
| 剖面／炸開 | 切開或拉開樓層 |
| 視角預設 | 自由 · 等角 · 正面 · 俯視 |
| 時段 | 日 · 暮 · 夜 |
| 導覽 | 自動環繞；一拖就停 |
| 比較／收藏 | 最多三戶；收藏寫入 `localStorage` |
| 預約 | 僅前端驗證與確認 |
| Esc | 往回退：室內 → 戶型 → 樓層 → 總覽 |

---

## 專案結構

```
nocturne-residences/
├── docs/                  # README 截圖
├── public/
├── scripts/               # 本機 QA／擷取腳本（跑站不必）
├── src/
│   ├── data/              # 量體、平面、戶型、價格
│   ├── lib/               # 材質、貼圖、組建、著色器補丁
│   ├── scene/             # 建築、城市、相機、大氣
│   ├── state/             # Zustand
│   ├── ui/                # 介面、平面 SVG、預約
│   ├── workers/           # 貼圖與樓層幾何 worker
│   ├── App.tsx
│   └── main.tsx
├── LICENSE
├── README.md
└── README.zh-TW.md
```

| 路徑 | 用途 |
| --- | --- |
| `src/data/building.ts` | 樓層、模板、戶型、計價 |
| `src/scene/Building.tsx` | 塔樓量體與室內 |
| `src/scene/City.tsx` | 實例化大道與車流 |
| `src/ui/Interface.tsx` | 主視覺、樓層列、面板 |
| `src/workers/atelier.worker.ts` | 主執行緒外的貼圖／幾何 |

---

## 備註

- 預約沒有伺服器或 CRM，只在瀏覽器驗證與確認
- 室內巡覽是固定房間相機，不是自由第一人稱行走
- `scripts/` 是本機 Playwright 擷取工具，需另裝 Playwright，不屬於網站建置

---

## 連結

| | |
| --- | --- |
| 線上演示 | [GitHub Pages](https://reikama414.github.io/nocturne-residences/) |
| 倉庫 | [nocturne-residences](https://github.com/ReiKama414/nocturne-residences) |
| 作者 | [ReiKama414](https://github.com/ReiKama414) |
| 作品集 | [個人網站](https://reikama414.vercel.app/) |
| 授權全文 | [LICENSE](./LICENSE) |

---

## License / 權限

**This project is released under the MIT License** — 本專案以 MIT 授權釋出，是全權保留預設之外的明確例外

Copyright (c) 2026 ReiKama414

- [GitHub](https://github.com/ReiKama414/nocturne-residences)
- [個人網站](https://reikama414.vercel.app/)
- [授權全文](./LICENSE)

---

<sub>Nocturne Residences · 夜曲 · 互動 3D 住宅 · ReiKama414 · MIT License</sub>
