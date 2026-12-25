<p align="center">
  <img src="resources/LeetCode.png" alt="Leetcode 圖示" width="78">
</p>

<h1 align="center">Leetcode</h1>

<p align="center">
  在 VS Code 裡讀題、寫程式、跑測資，回頭看每次提交的結果。
</p>

<p align="center">
  <a href="https://github.com/shironek0o/vscode-leetcode#readme">English</a> | 繁體中文
</p>

![左側編輯 C++，右側讀題並查看三組範例的測試結果](docs/imgs/workspace.png)

截圖使用 [shironek0o 的第 347 題 C++ 解答](https://github.com/shironek0o/leetcode/blob/904f49e5de643b27cadb4aa16048f742086b85b0/347.top-k-frequent-elements.cpp)。三組範例輸出來自本機實測，提交結果和效能數字使用示範資料。

## 開始解題

1. 執行 **Leetcode: Search Problem**，或在側邊欄選題後按 **Code Now**。
2. 在 **Testcase** 逐一修改參數、切到 **Source** 編輯原始輸入，或用 **Import** 匯入測資檔。按 **Run** 或在測資面板按 `Ctrl+Enter` 執行。若有測資沒過，可以直接比對 **Output** 和 **Expected**。
3. 按 **Submit** 提交到 LeetCode。在 **Submissions** 查看歷次提交的執行時間、記憶體用量和程式碼。想看解法時，點 **Editorial** 讀官方文字題解，或在 **Solutions** 依程式語言篩選社群題解。可閱讀的內容取決於你的 LeetCode 帳號權限。

<details>
<summary>展開提交結果範例，畫面使用模擬評測資料</summary>

![提交結果顯示執行時間、記憶體用量和程式碼](docs/imgs/submission.png)

</details>

### 程式碼檔案

新的 C++ 檔案會保留 `#include <bits/stdc++.h>` 和 `using namespace std;`。擴充功能可以從 `1.two-sum.cpp` 這類檔名辨識題目，不需要 `@lc` 註解。想清理舊檔案時，執行 **Leetcode: Remove LeetCode Markers from Current File**，也可以用復原指令還原修改。

## 快速開始

請先準備好以下環境。

- 在 Linux 桌面環境本機執行的 VS Code 1.93 以上版本
- Zen 或 Firefox
- Python 3
- 建置時會用到的 Git、Node.js 和 pnpm

1. 建置並安裝擴充功能，接著設定瀏覽器同步。

   ```bash
   git clone https://github.com/shironek0o/vscode-leetcode.git
   cd vscode-leetcode
   pnpm install --frozen-lockfile
   pnpm run build
   code --install-extension ./vscode-leetcode-$(node -p "require('./package.json').version").vsix --force
   python3 scripts/install-browser-sync.py --install
   ```

   瀏覽器同步會用到專案資料夾裡的檔案，安裝後請不要搬移或刪除。

2. 在瀏覽器開啟 `about:debugging#/runtime/this-firefox`，點選 **Load Temporary Add-on**，再選擇專案裡的 `browser-sync/manifest.json`。瀏覽器關閉後會移除暫時載入的附加元件，所以每次重新啟動都要再做一次。
3. 在 VS Code 的命令選擇區執行 `Leetcode: Sign In`。
4. 切換到已登入的 leetcode.com 分頁，按下 Browser Sync 的 **同步到 Leetcode** 按鈕。
5. 執行 `Leetcode: Search Problem`，選好題目和程式語言就能開始作答。

Browser Sync 會將登入資訊存到 VS Code 的 SecretStorage。如果移動了專案資料夾，請在新位置再跑一次 Python 安裝指令。

## 設定

| 設定                         | 範例                 | 用途                     |
| ---------------------------- | -------------------- | ------------------------ |
| `leetnotion.workspaceFolder` | `/home/you/leetcode` | 存放題目檔案的資料夾     |
| `leetnotion.defaultLanguage` | `cpp`                | 新檔案使用的程式語言     |
| `leetnotion.enableSideMode`  | `true`               | 在程式碼旁邊開啟題目頁面 |

`leetnotion` 是沿用下來的舊前綴，為了相容性而保留。

## 需要協助

同步沒有反應時，請先確認暫時載入的附加元件還在，專案資料夾也沒有搬動過。

其他問題請[開 issue](https://github.com/shironek0o/vscode-leetcode/issues)，附上 VS Code 版本、使用的瀏覽器和重現步驟。請不要貼出 cookie 或其他登入資料。

如果你要修改程式碼，請先跑過這些檢查。

```bash
pnpm test
pnpm run lint
pnpm exec tsc --noEmit
```

## 致謝與授權

本專案由 [shironek0o](https://github.com/shironek0o) 維護，從 [LeetNotion](https://github.com/leetnotion/vscode-leetnotion) 分支開發，沿用 [MIT 授權](LICENSE)。本頁編排參考 [LeetCode for VS Code](https://github.com/LeetCode-OpenSource/vscode-leetcode)。[LeetCode 圖示](https://leetcode.com/static/images/LeetCode_logo_rvs.png) 屬於 LeetCode，本專案為獨立開發的擴充功能。
