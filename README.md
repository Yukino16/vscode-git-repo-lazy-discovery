# Git Repo Lazy Discovery

打开文件时，扩展从文件所在目录运行 `git rev-parse --show-toplevel`。如果找到的仓库尚未在源代码管理中打开，扩展会调用 VS Code 内置的 Git 命令打开它。扩展按文件查找仓库，无需预先扫描整个工作区。

## 正则黑名单

在 VS Code 设置中搜索 `gitRepoLazyDiscovery.blacklist`，也可以直接编辑 `settings.json`。

```json
{
  "gitRepoLazyDiscovery.blacklist": [
    "(^|/)vendor(/|$)",
    "(^|/)archive-repo$",
    "\\.generated\\.js$"
  ]
}
```

这三项分别匹配 `vendor` 路径段、以 `archive-repo` 结尾的路径和以 `.generated.js` 结尾的路径。任意一项匹配文件的绝对路径或 Git 仓库的根目录，扩展就会跳过本次仓库加入操作。启动时检查当前文件、打开文件、切换编辑器和手动执行扫描命令都使用同一份黑名单。

每项填写 JavaScript 正则表达式本身，省略两端的 `/`。路径分隔符统一为 `/`，匹配区分大小写。在 `settings.json` 中，正则里的反斜杠要写成 `\\`。无效的正则会被跳过，错误会记录到 **Git Repo Lazy Discovery** 输出频道。默认黑名单为空。
