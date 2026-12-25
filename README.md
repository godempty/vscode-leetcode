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

![C++ editor beside a problem statement and sample test results](docs/imgs/workspace.png)

## Quick start

You’ll need VS Code 1.93 or later on a Linux desktop, Zen or Firefox, and Python 3. To build from source, install Git, Node.js and pnpm.

1. Build and install the extension, then set up Browser Sync.

   ```bash
   git clone https://github.com/shironek0o/vscode-leetcode.git
   cd vscode-leetcode
   pnpm install --frozen-lockfile
   pnpm run build
   code --install-extension ./vscode-leetcode-$(node -p "require('./package.json').version").vsix --force
   python3 scripts/install-browser-sync.py --install
   ```

   Keep the cloned folder in place for Browser Sync, and rerun the Python command if you move it.

2. Open `about:debugging#/runtime/this-firefox` in Zen or Firefox, choose **Load Temporary Add-on** and select `browser-sync/manifest.json`. Repeat this step whenever you restart the browser.
3. Run `Leetcode: Sign In` from the Command Palette, switch to a `leetcode.com` tab where you’re signed in, then click **同步到 Leetcode** in Browser Sync. VS Code stores the session in SecretStorage.

## Solve a problem

1. **Open a problem.** Run `Leetcode: Search Problem` or pick a problem under **Problems** and click **Code Now**. To reopen the statement from a solution file, click the book icon in the editor toolbar.
2. **Run test cases.** Edit individual parameters in **Testcase**, paste raw input in **Source** or **Import** a text file. Click **Run** or press `Ctrl+Enter` in the panel. If a case fails, compare **Output** with **Expected**.
3. **Submit and review.** Click **Submit** to send your code to LeetCode. Open **Submissions** to compare runtime, memory and source code across attempts.
4. **Read solutions.** Open **Editorial** for the official explanation or filter community **Solutions** by language. Article access depends on your LeetCode account.

<details>
<summary>Example submission with sample judge data</summary>

![Submission details showing runtime, memory and code](docs/imgs/submission.png)

</details>

New C++ files include `#include <bits/stdc++.h>` and `using namespace std;`. The extension recognizes names like `1.two-sum.cpp` without `@lc` comments. To clean an older file, run `Leetcode: Remove LeetCode Markers from Current File`. You can undo the edit.

## Settings

| Setting                      | Example              | Purpose                   |
| ---------------------------- | -------------------- | ------------------------- |
| `leetnotion.workspaceFolder` | `/home/you/leetcode` | Folder for problem files  |
| `leetnotion.defaultLanguage` | `cpp`                | Language for new files    |
| `leetnotion.enableSideMode`  | `true`               | Open problems beside code |

The `leetnotion` prefix stays for compatibility.

## Help

If sync stops responding, check that the temporary add-on is loaded and the cloned folder has not moved. If the problem persists, [open an issue](https://github.com/shironek0o/vscode-leetcode/issues) with your VS Code version, browser and reproduction steps, excluding cookies and session data.

To check your changes, run the tests, linter and TypeScript compiler.

```bash
pnpm test
pnpm run lint
pnpm exec tsc --noEmit
```

## Credits

Maintained by [shironek0o](https://github.com/shironek0o). This independent fork of [LeetNotion](https://github.com/leetnotion/vscode-leetnotion) uses the [MIT License](LICENSE). The guide’s layout takes inspiration from [LeetCode for VS Code](https://github.com/LeetCode-OpenSource/vscode-leetcode).

The [LeetCode logo](https://leetcode.com/static/images/LeetCode_logo_rvs.png) belongs to LeetCode. This extension is unaffiliated with LeetCode.
