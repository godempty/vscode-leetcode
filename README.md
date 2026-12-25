<p align="center">
  <img src="resources/LeetCode.png" alt="Leetcode icon" width="78">
</p>

<h1 align="center">Leetcode</h1>

<p align="center">
  Solve LeetCode problems, run test cases and review submissions in VS Code.
</p>

<p align="center">
  English | <a href="https://github.com/shironek0o/vscode-leetcode/blob/main/README.zh-TW.md">繁體中文</a>
</p>

![C++ editor next to the problem and three example runs](docs/imgs/workspace.png)

The screenshots use [shironek0o’s C++ solution for Top K Frequent Elements](https://github.com/shironek0o/leetcode/blob/904f49e5de643b27cadb4aa16048f742086b85b0/347.top-k-frequent-elements.cpp). The three outputs come from a local run. The submission and performance figures are illustrative.

## Solve a problem

1. Use **Leetcode: Search Problem** or choose a problem in the sidebar and press **Code Now**.
2. Edit a case by parameter, switch to **Source** for raw input or **Import** a text file. Select **Run** or press `Ctrl+Enter` in the test panel. For a failing case, compare **Output** with **Expected**.
3. Select **Submit** to send the solution to LeetCode. **Submissions** shows your attempts, runtime, memory and submitted code. Open **Editorial** for the written explanation or filter **Solutions** by language. Your LeetCode account determines which articles you can read.

<details>
<summary>View an example submission with sample judge data</summary>

![Submission details with runtime, memory and code](docs/imgs/submission.png)

</details>

### Clean source files

New C++ files include `#include <bits/stdc++.h>` and `using namespace std;`. The extension recognizes names such as `1.two-sum.cpp` without `@lc` comments. To clean an older file, run **Leetcode: Remove LeetCode Markers from Current File**. You can undo the edit.

## Quick Start

- VS Code 1.93 or later, running locally on a Linux desktop
- Zen or Firefox
- Python 3
- Git, Node.js and pnpm for the build

1. Build and install the extension, then set up browser sync.

   ```bash
   git clone https://github.com/shironek0o/vscode-leetcode.git
   cd vscode-leetcode
   pnpm install --frozen-lockfile
   pnpm run build
   code --install-extension ./vscode-leetcode-$(node -p "require('./package.json').version").vsix --force
   python3 scripts/install-browser-sync.py --install
   ```

   Keep the cloned folder in place, because browser sync uses files inside it.

2. Open `about:debugging#/runtime/this-firefox` in Zen or Firefox, choose **Load Temporary Add-on** and select `browser-sync/manifest.json` from the clone. The browser removes temporary add-ons when it closes, so repeat this step after each restart.
3. Run `Leetcode: Sign In` from the VS Code Command Palette.
4. Switch to a leetcode.com tab where you are logged in and click the Browser Sync button **同步到 Leetcode**.
5. Run `Leetcode: Search Problem`, pick a problem and choose a language to start coding.

Browser Sync stores your LeetCode session in VS Code SecretStorage. If you move the clone, run the Python install command again.

## Settings

| Setting                      | Example              | Purpose                              |
| ---------------------------- | -------------------- | ------------------------------------ |
| `leetnotion.workspaceFolder` | `/home/you/leetcode` | Folder where problem files are saved |
| `leetnotion.defaultLanguage` | `cpp`                | Language used for new files          |
| `leetnotion.enableSideMode`  | `true`               | Opens problem pages beside the code  |

The `leetnotion` prefix is historical and stays for compatibility.

## Help

If sync does not respond, check that the temporary add-on is still loaded and that the cloned folder has not moved.

For anything else, [open an issue](https://github.com/shironek0o/vscode-leetcode/issues) with your VS Code version, browser and the steps to reproduce the problem. Leave out cookies and other session data.

If you are changing the code, run these checks first.

```bash
pnpm test
pnpm run lint
pnpm exec tsc --noEmit
```

## Credits

Maintained by [shironek0o](https://github.com/shironek0o). This independent fork of [LeetNotion](https://github.com/leetnotion/vscode-leetnotion) is distributed under the [MIT License](LICENSE). The layout of this guide takes inspiration from [LeetCode for VS Code](https://github.com/LeetCode-OpenSource/vscode-leetcode). The [LeetCode logo](https://leetcode.com/static/images/LeetCode_logo_rvs.png) belongs to LeetCode. This extension is unaffiliated with LeetCode.
