# 日日有味｜Everyday Table

**[English README](README.en.md) · [Open in English](https://jasper-tsai.github.io/everyday-table/?lang=en)**

[打開食譜庫](https://jasper-tsai.github.io/everyday-table/?lang=zh)，用菜名、食材或鍋具找一道家常菜。每道食譜都列出分量、備料方式和步驟，並提示你該觀察的色澤或口感。

本站由 GPT-6.3 Astra 完成

| [![番茄炒蛋](docs/media/tomato-eggs/cover.svg)](https://jasper-tsai.github.io/everyday-table/?lang=zh#/r/tomato-eggs) | [![蔥油拌麵](docs/media/scallion-noodles/cover.svg)](https://jasper-tsai.github.io/everyday-table/?lang=zh#/r/scallion-noodles) | [![香煎豆腐](docs/media/pan-tofu/cover.svg)](https://jasper-tsai.github.io/everyday-table/?lang=zh#/r/pan-tofu) | [![南瓜濃湯](docs/media/pumpkin-soup/cover.svg)](https://jasper-tsai.github.io/everyday-table/?lang=zh#/r/pumpkin-soup) |
| :---: | :---: | :---: | :---: |
| [番茄炒蛋](https://jasper-tsai.github.io/everyday-table/?lang=zh#/r/tomato-eggs) | [蔥油拌麵](https://jasper-tsai.github.io/everyday-table/?lang=zh#/r/scallion-noodles) | [香煎豆腐](https://jasper-tsai.github.io/everyday-table/?lang=zh#/r/pan-tofu) | [南瓜濃湯](https://jasper-tsai.github.io/everyday-table/?lang=zh#/r/pumpkin-soup) |

網址中的 `?lang=zh` 或 `?lang=en` 優先決定顯示語言。若網址未指定語言，網站會沿用你在目前瀏覽器手動選擇的語言，首次使用預設為繁體中文。兩種語言共用個人食譜、照片、收藏與食材勾選進度。切換到英文會提供英文版 ChatGPT 提示詞，個人食譜則保留原文。

## 新增自己的食譜

在「食譜庫」或「我的收藏」按「新增食譜」，選一種方式開始。

- **存網址**　貼上食譜連結，可加標題與筆記。留白的標題會用網站主機名稱代替。這個選項只存連結，不會擷取網頁內容。
- **手動輸入**　填寫菜名，食材與做法各至少一筆，每行一筆。時間、份量和筆記可留空。
- **ChatGPT**　按「複製提示詞」和「開啟 ChatGPT」，在新分頁貼上提示詞，再附上食譜文字或公開網址。若 ChatGPT 讀不到網頁，請改貼原文。將回覆的 JSON 貼回本站，按「檢查並帶入」，對照原文校正食材分量、時間與步驟。

網址限 HTTP 或 HTTPS，不能包含帳號或密碼。可選一張瀏覽器能開啟的 JPEG、PNG 或 WebP 照片，大小上限為 5 MiB。確認後按「儲存食譜」，新食譜會自動加入收藏。取消收藏仍能在食譜庫找到它，打開詳情即可編輯或刪除。

### 可直接貼到「ChatGPT」欄位的範例

一次貼一份 JSON 物件，也接受包在 Markdown 程式碼區塊內的 JSON。必填欄位為 `title`、`ingredients` 和 `steps`。食材和步驟各用一個陣列，每一項都是單行文字。

```json
{
  "title": "芝麻拌小黃瓜",
  "url": "",
  "notes": "喜歡酸一點，可以多加半小匙米醋。",
  "time": "10 分鐘",
  "portion": "2 人份",
  "ingredients": ["小黃瓜 2 條", "鹽 1/4 小匙", "米醋 2 小匙", "香油 1 小匙", "熟白芝麻 1 小匙"],
  "steps": [
    "小黃瓜洗淨，切成薄片。",
    "加鹽拌勻，靜置 5 分鐘後倒掉滲出的水。",
    "加入米醋、香油和熟白芝麻，拌勻即可。"
  ]
}
```

## 資料存在哪裡？

- 個人食譜與照片存放在目前瀏覽器的 `IndexedDB`，收藏和食材勾選進度則保存在 `localStorage`。本站不會將這些資料上傳或公開，也不提供跨裝置同步。本機預覽與線上網站的資料各自獨立。
- 「開啟 ChatGPT」只會另開分頁。你自行貼上並送出的內容會交給 ChatGPT 處理，請先移除個人資訊和非公開連結。
- 清除網站資料或結束私密瀏覽後，紀錄可能消失，重要食譜請另存副本。若瀏覽器停用儲存功能或空間不足，新增或修改可能無法儲存，仍可閱讀站內公開食譜。

## 本機預覽與測試

從專案根目錄執行下列指令，用 Python 3 啟動靜態伺服器。

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

用瀏覽器開啟 <http://127.0.0.1:8000/>。頁面會透過 HTTP 讀取食譜，請避免直接雙擊 HTML 檔。按 Ctrl+C 可停止預覽。

使用 Node.js 20 以上版本與 npm 即可執行測試，不需安裝套件或啟動伺服器。

```sh
npm test
```

測試涵蓋匯入格式、食譜欄位、識別碼唯一性、相對路徑、資產檔案與首頁署名。修改後也請用瀏覽器搜尋菜名、打開食譜，確認圖片、食材和步驟正確。

## 維護公開食譜

1. 同步編輯繁中版 `docs/menu.json` 與英文版 `docs/menu.en.json`。兩版的 `id`、食譜順序、媒體路徑、分組結構與各組內的食材順序必須一致，切換語言時才能對應到同一道菜與勾選進度。新增時可在陣列中複製一筆食譜，換上唯一的 `id`，例如 `ginger-rice`。只用小寫英文字母、數字和分隔單字的連字號。修改既有食譜時保留原本的 `id`，以免影響收藏。
2. 填寫菜名 `title`、簡介 `intro`、總時間 `time`、實作時間 `active`、份量 `portion` 和訣竅 `tip`。別名 `aliases`、標籤 `tags`、廚具 `tools` 與補充說明 `notes` 都用字串陣列，沒有內容時填 `[]`。本站原創食譜的 `source.name` 請沿用各語言版本的站名。
3. 在 `groups` 依用途分組，每組包含組名 `name` 和食材清單 `items`。每列依序填食材、分量與短註，例如 `["白米", "1 杯", ""]`。在 `steps` 依序寫下小標題 `title`、做法 `instruction` 和判斷火候或完成度的提示 `cue`。
4. 以 SVG 封面為例，將圖片放在 `docs/media/<id>/cover.svg`，將 `cover` 填為 `media/<id>/cover.svg`，並用 `imageAlt` 描述成品。也可使用 WebP、JPEG、PNG、GIF 或 AVIF 圖片。選填的影片 `video`、影片封面 `finish`、食譜卡 `card` 和步驟圖片 `steps[].image` 只填同一資料夾內的檔名，例如 `demo.mp4`。檔名使用英數字、底線、連字號和句點。

GitHub Pages 從 `main` 分支的 `docs/` 發布。只加入可公開分享的文字、圖片和影片。使用他人作品前，請確認有權公開重製與散布，並依要求在 `source.name` 標示作者或來源。`source.url` 可填公開的 HTTPS 原作連結。
