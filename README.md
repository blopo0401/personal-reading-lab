# 個人英文閱讀實驗室

[開啟文章圖書館](https://blopo0401.github.io/personal-reading-lab/)

18 篇雙語文章。手機點句尾圖示看翻譯，桌面停留在英文句子上看翻譯。輕觸單字或選取片語可查詞及標記。

## 閱讀資料

學習紀錄保存在瀏覽器的 IndexedDB。圖書館最下方有「備份與還原」。換裝置前先匯出，再到新裝置選檔、確認還原。還原會取代該瀏覽器內本網站的學習紀錄。備份含個人資料，請勿上傳到 GitHub。

## 建置及發布

原始碼在 app，正式網站是根目錄的 index.html。使用 Node.js 24 從儲存庫根目錄執行下列命令。

```sh
cd app
npm ci
npm run pages
cd ..
git add app index.html
git commit -m "更新閱讀網站"
git push origin main
```

pages 指令先檢查 TypeScript，再由 Vite 將教材與插圖內嵌至單一網頁並複製到根目錄。GitHub Pages 從 main 的根目錄發布，推送後可在 Actions 檢查 Pages 部署結果。保留 .nojekyll。程式執行不需要伺服器密鑰或 AI API。
