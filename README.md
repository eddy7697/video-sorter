# Video Sorter

> 自用桌面工具：用視覺化的方式整理一整個資料夾的影片或圖片，拖曳排序、批次重新命名、一鍵合併。

[![Electron](https://img.shields.io/badge/Electron-33-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind](https://img.shields.io/badge/Tailwind-3-38B2AC?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

---

## 解決什麼問題

當你有一個資料夾，裡面有上百個檔名隨機（雜湊、時間戳、`imagine-fbeebb10.mp4` 之類）但內容是循序漸進的影片或圖片，要丟進剪輯軟體或閱讀器之前，得一個一個打開確認順序——這個工具就是為了讓那件事在五分鐘內結束。

## 功能總覽

工具內有兩個獨立模式，**影片**與**圖片**，共用同一套排序/重新命名介面。標題列上的膠囊按鈕一鍵切換，兩個模式各自記住自己的來源/輸出資料夾。

### 共通
- 一鍵掃描資料夾、卡片網格顯示縮圖
- 拖曳排序（dnd-kit，動畫絲滑）
- **多選**：`Ctrl + 點擊`／`Shift + 點擊` 像 Windows 檔案總管一樣
- **批次刪除**：`Delete` 鍵移除（從清單，不動原始檔），`Esc` 取消選取，`Ctrl+A` 全選，30 秒內可整批復原
- **排序預設**：依檔名 / 修改時間 / 反轉 / 隨機
- **匯出**：複製到指定資料夾，並用 `001.mp4`、`002.mp4`…重新命名（檔名前面的 0 會根據總數自動補齊位數）
- 自動記住上次的來源與輸出資料夾，下次開啟直接還原；歷史紀錄保留最近 8 個資料夾
- 全暗色 UI，自訂 titlebar 與視窗控制按鈕

### 影片模式
- 支援 `mp4` / `mov` / `m4v` / `webm` / `mkv`
- 卡片縮圖：自動抓第 0.5 秒畫面（純 canvas，零依賴）
- **Hover 卡片自動動態預覽**前幾秒
- 點卡片打開**底部毛玻璃播放器**（不自動播放）
- 鍵盤捷徑：`Space` 播放/暫停、`← →` 前後 5 秒（`Shift` 改為 1 秒）、`M` 靜音、`Esc` 關閉
- **「設為縮圖」**：在播放器拖到想要的畫面，按一下就把那一格存成卡片封面
- **合併** → 用 ffmpeg 拼成單一影片
  - 編碼參數一致時用 `concat demuxer` **無損瞬時拼接**
  - 不一致自動 fallback `H.264 + AAC` 重新編碼
  - 內建 `ffmpeg-static`，使用者不用自己裝

### 圖片模式
- 支援 `jpg` / `jpeg` / `png` / `webp` / `gif` / `bmp` / `tiff`
- 卡片直接用原圖當縮圖（完整顯示、不裁切）
- 點卡片大圖預覽
- **合併為 PDF** → 用 `pdf-lib` 把圖片嵌入 PDF，每張一頁，頁面尺寸＝原圖尺寸（**無損、無邊框**）
  - 目前 PDF 合併僅內嵌 JPG / PNG（pdf-lib 限制）。其他格式仍可預覽、排序、重新命名匯出，合併時會被跳過

---

## 開發

```bash
# 安裝依賴
npm install

# 開發模式（熱重載 + DevTools 自動開啟）
npm run dev

# 型別檢查
npm run typecheck
```

## 打包

```bash
# 建構未打包資料夾（dist/win-unpacked/Video Sorter.exe 可直接執行）
npm run pack

# 包成 portable zip
npm run pack:zip   # → dist/Video-Sorter-<version>-portable.zip

# 完整 NSIS 安裝檔 + 單檔 portable.exe
npm run dist
```

> **注意（Windows）：** 完整的 `npm run dist` 會在解壓 `winCodeSign` 快取的時候建立 darwin `.dylib` 符號連結。Windows 預設不允許非管理員建立符號連結，所以會卡住。解決方式擇一：
> - **設定 → 開發人員 → 啟用「開發人員模式」**（一次性，建議）
> - 或以系統管理員身分執行終端機
>
> 如果只是自用，跑 `npm run pack:zip` 產出 portable zip 就夠了——這條路徑不需要 winCodeSign。

---

## 技術組合

| 層 | 套件 |
|---|---|
| 殼層 | Electron 33 + electron-vite |
| UI | React 18 + TypeScript 5 + Tailwind CSS |
| 狀態 | Zustand |
| 拖曳 | @dnd-kit |
| 動畫 | framer-motion |
| 圖示 | lucide-react |
| 影片合併 | ffmpeg-static（child_process 直接呼叫 ffmpeg） |
| PDF 合併 | pdf-lib |

## 架構小筆記

- **影片來源 URL：** 使用 `file://` URL 配合 `webSecurity: false`。原本嘗試過自訂 `media://` protocol（`protocol.handle` 配 `protocol.registerSchemesAsPrivileged` 給滿所有特權），但 Chromium 的 `HTMLMediaElement` 有一條獨立的 URL 安全白名單，會把所有自訂 scheme 拒於門外（錯誤訊息：`Media load rejected by URL safety check`）——對於只讀本機檔案的自用工具，`webSecurity: false` 是最直接的解。
- **路徑編碼：** 對每個 path segment 做 `encodeURIComponent`，這樣 Windows 的磁碟代號 `C:` 會被編成 `C%3A`，不會被 URL 解析器當成 `host:port` 吞掉，Unicode 也能完整保留。

## 授權

自用、非商業用途。

## 致謝

開發過程由 Claude Code 協作完成。
