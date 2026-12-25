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
4. **閱讀題解**　在 **Editorial** 看官方解法，或到 **Solutions** 依程式語言篩選社群題解。可閱讀的文章依 LeetCode 帳號權限而定。

<details>
<summary>展開提交結果範例（使用模擬評測資料）</summary>

![提交結果顯示執行時間、記憶體用量與程式碼](docs/imgs/submission.png)

</details>

新建的 C++ 檔案會包含 `#include <bits/stdc++.h>` 和 `using namespace std;`。只要檔名像 `1.two-sum.cpp`，就能辨識題目，不需要 `@lc` 註解。要清理舊檔，執行 `Leetcode: Remove LeetCode Markers from Current File` 即可，這項編輯可以復原。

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
