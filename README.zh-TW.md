<p align="center">
  <img src="resources/LeetCode.png" alt="Leetcode 圖示" width="78">
</p>

<h1 align="center">Leetcode</h1>

<p align="center">
  在 VS Code 裡解 LeetCode 題目、跑測資，並檢視提交紀錄。
</p>

<p align="center">
  <a href="https://github.com/shironek0o/vscode-leetcode#readme">English</a> | 繁體中文
</p>

![左側編輯 C++，右側顯示題目說明與範例測試結果](docs/imgs/workspace.png)

## 快速開始

請在 Linux 桌面環境安裝 VS Code 1.93 以上版本、Zen 或 Firefox，以及 Python 3。從原始碼建置還需要 Git、Node.js 和 pnpm。

1. 建置並安裝擴充功能，接著設定 Browser Sync。

   ```bash
   git clone https://github.com/shironek0o/vscode-leetcode.git
   cd vscode-leetcode
   pnpm install --frozen-lockfile
   pnpm run build
   code --install-extension ./vscode-leetcode-$(node -p "require('./package.json').version").vsix --force
   python3 scripts/install-browser-sync.py --install
   ```

   Browser Sync 會用到專案資料夾裡的檔案。如果移動資料夾，請重新執行上面的 Python 指令。

2. 在 Zen 或 Firefox 開啟 `about:debugging#/runtime/this-firefox`，點選 **Load Temporary Add-on** 並選擇 `browser-sync/manifest.json`。瀏覽器重啟後需重新載入。
3. 在 VS Code 的命令選擇區執行 `Leetcode: Sign In`，切到已登入的 `leetcode.com` 分頁後，點擊 Browser Sync 的 **同步到 Leetcode**。登入資訊會儲存在 VS Code SecretStorage。

## 解題流程

1. **開題**　執行 `Leetcode: Search Problem`，或在側邊欄的 **Problems** 選題後按 **Code Now**。已有解答檔時，按編輯器右上角的書本圖示就能重開題目。
2. **跑測資**　在 **Testcase** 修改各個參數，切到 **Source** 貼上原始輸入，或用 **Import** 匯入文字檔。按 **Run** 或在面板裡按 `Ctrl+Enter`，就能逐筆比對 **Output** 和 **Expected**。
3. **提交解答**　按 **Submit** 送交 LeetCode 評測。到 **Submissions** 查看每次提交的程式碼、執行時間和記憶體用量。
4. **閱讀題解**　在 **Editorial** 看官方解法。**Solutions** 預設顯示力扣中國站的公開題解，可從上方選單切回 LeetCode.com。你可以用關鍵字搜尋、依程式語言篩選，並直接閱讀排版好的數學公式。程式碼上方的工具列可調整字級、切換自動換行或複製原始碼。

<details>
<summary>展開提交結果範例（使用模擬評測資料）</summary>

![提交結果顯示執行時間、記憶體用量與程式碼](docs/imgs/submission.png)

</details>

新建的 C++ 檔案會包含 `#include <bits/stdc++.h>` 和 `using namespace std;`。只要檔名像 `1.two-sum.cpp`，就能辨識題目，不需要 `@lc` 註解。要清理舊檔，執行 `Leetcode: Remove LeetCode Markers from Current File` 即可，這項編輯可以復原。

## 比賽模式

按 **Problems** 右上角的獎盃，或執行 `Leetcode: Open Contest`。場次會依狀態分成三組。

| 狀態         | 可以做什麼                                                                                         |
| ------------ | -------------------------------------------------------------------------------------------------- |
| **Live**     | 開啟已在 LeetCode 報名的比賽，查看倒數計時，用 **Q1** 到 **Q4** 切換題目。每次提交前都會請你確認。 |
| **Upcoming** | 查看當地開賽時間或前往報名。開賽後就能選題。                                                       |
| **Practice** | 重新開啟已結束的比賽，用一般評測系統練習。                                                         |

C++ 解答會存到 `contests/<contest-slug>/Q1.<problem-slug>.cpp`。切回同一題時會直接開啟原檔，不會覆寫程式碼。

比賽進行中，擴充功能會隱藏提示、官方題解、社群解法和內建的 AI 工具，保留 IntelliSense 和其他擴充功能的設定。[LeetCode 比賽規則](https://leetcode.com/discuss/post/951105/)禁止使用程式碼生成工具或尋求外援。

> [!WARNING]
> **Live** 的 **Run** 和 **Submit** 仍在實驗階段，尚未驗證正式比賽的計分結果。比賽提交失敗時，不會自動改送一般評測。需要回到加入比賽功能前的版本，可以使用 [v2.2.1](https://github.com/shironek0o/vscode-leetcode/tree/v2.2.1)。

## 設定

| 設定                         | 範例                 | 用途                     |
| ---------------------------- | -------------------- | ------------------------ |
| `leetnotion.workspaceFolder` | `/home/you/leetcode` | 存放題目檔案的資料夾     |
| `leetnotion.defaultLanguage` | `cpp`                | 新檔案使用的程式語言     |
| `leetnotion.enableSideMode`  | `true`               | 在程式碼旁邊開啟題目頁面 |

為了沿用既有設定，設定名稱仍以 `leetnotion` 開頭。

## 疑難排解

如果同步沒有反應，請先確認瀏覽器仍有載入暫時附加元件，且專案資料夾沒有搬動。若仍無法同步，請到 [GitHub 回報問題](https://github.com/shironek0o/vscode-leetcode/issues)，附上 VS Code 版本、瀏覽器與重現步驟，勿貼出 cookie 或登入資訊。

修改程式碼後，可以用以下指令跑測試、檢查程式碼風格和型別。

```bash
pnpm test
pnpm run lint
pnpm exec tsc --noEmit
```

## 致謝與授權

本專案從 [LeetNotion](https://github.com/leetnotion/vscode-leetnotion) 分支而來，由 [shironek0o](https://github.com/shironek0o) 維護，採用 [MIT 授權](LICENSE)。說明文件的編排參考 [LeetCode for VS Code](https://github.com/LeetCode-OpenSource/vscode-leetcode)。

[LeetCode 圖示](https://leetcode.com/static/images/LeetCode_logo_rvs.png) 屬於 LeetCode。本擴充功能由社群獨立開發，與 LeetCode 官方無關。
