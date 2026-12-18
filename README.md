# 日日有味｜Everyday Table

[打開食譜庫](https://jasper-tsai.github.io/everyday-table/)，用菜名、食材或鍋具找一道家常菜。每道食譜都列出分量、備料方式和步驟，並提示你該觀察的色澤或口感。

本站由 GPT-6.3 Astra 完成

| [![番茄炒蛋](docs/media/tomato-eggs/cover.svg)](https://jasper-tsai.github.io/everyday-table/#/r/tomato-eggs) | [![蔥油拌麵](docs/media/scallion-noodles/cover.svg)](https://jasper-tsai.github.io/everyday-table/#/r/scallion-noodles) | [![香煎豆腐](docs/media/pan-tofu/cover.svg)](https://jasper-tsai.github.io/everyday-table/#/r/pan-tofu) | [![南瓜濃湯](docs/media/pumpkin-soup/cover.svg)](https://jasper-tsai.github.io/everyday-table/#/r/pumpkin-soup) |
| :---: | :---: | :---: | :---: |
| [番茄炒蛋](https://jasper-tsai.github.io/everyday-table/#/r/tomato-eggs) | [蔥油拌麵](https://jasper-tsai.github.io/everyday-table/#/r/scallion-noodles) | [香煎豆腐](https://jasper-tsai.github.io/everyday-table/#/r/pan-tofu) | [南瓜濃湯](https://jasper-tsai.github.io/everyday-table/#/r/pumpkin-soup) |

## 本機預覽與測試

從專案根目錄執行下列指令，用 Python 3 啟動靜態伺服器。

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

用瀏覽器開啟 <http://127.0.0.1:8000/>。頁面會透過 HTTP 讀取食譜，請避免直接雙擊 HTML 檔。按 Ctrl+C 可停止預覽。

使用 Node.js 20 以上版本即可執行測試，不需安裝套件或啟動伺服器。

```sh
node --test tests/catalog.test.mjs
```

測試會檢查食譜欄位、識別碼唯一性、相對路徑、資產檔案與首頁署名。修改後也請用瀏覽器搜尋菜名、打開食譜，確認圖片、食材和步驟正確。

## 增修食譜

1. 編輯 `docs/menu.json`。新增時可在陣列中複製一筆食譜，換上唯一的 `id`，例如 `ginger-rice`。只用小寫英文字母、數字和分隔單字的連字號。修改既有食譜時保留原本的 `id`，以免影響收藏。
2. 填寫菜名 `title`、簡介 `intro`、總時間 `time`、實作時間 `active`、份量 `portion` 和訣竅 `tip`。別名 `aliases`、標籤 `tags`、廚具 `tools` 與補充說明 `notes` 都用字串陣列，沒有內容時填 `[]`。本站原創食譜的 `source.name` 填「日日有味」。
3. 在 `groups` 依用途分組，每組包含組名 `name` 和食材清單 `items`。每列依序填食材、分量與短註，例如 `["白米", "1 杯", ""]`。在 `steps` 依序寫下小標題 `title`、做法 `instruction` 和判斷火候或完成度的提示 `cue`。
4. 以 SVG 封面為例，將圖片放在 `docs/media/<id>/cover.svg`，將 `cover` 填為 `media/<id>/cover.svg`，並用 `imageAlt` 描述成品。也可使用 WebP、JPEG、PNG、GIF 或 AVIF 圖片。選填的影片 `video`、影片封面 `finish`、食譜卡 `card` 和步驟圖片 `steps[].image` 只填同一資料夾內的檔名，例如 `demo.mp4`。檔名使用英數字、底線、連字號和句點。

GitHub Pages 從 `main` 分支的 `docs/` 發布。只加入可公開分享的文字、圖片和影片。使用他人作品前，請確認有權公開重製與散布，並依要求在 `source.name` 標示作者或來源。`source.url` 可填公開的 HTTPS 原作連結。

## 收藏與儲存

收藏和食材勾選進度透過瀏覽器的 `localStorage` 保存在目前裝置，不會跨裝置同步。本機預覽與線上網站各自儲存。清除網站資料或結束私密瀏覽後，這些紀錄可能消失。若瀏覽器停用儲存功能，重新整理後可能無法保留變更。
