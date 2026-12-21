# ScreenPhrase｜字幕生词本

看剧遇到 **call it a day**，点一下 **call**，再点 **day**。整段表达和中文释义就能存进这一集，复习时可以遮住答案。

**[下载 ZIP](https://github.com/yuhahaha233/ScreenPhrase/archive/refs/heads/main.zip)** · [安装指南](#install) · [English](#english) · [反馈问题](https://github.com/yuhahaha233/ScreenPhrase/issues)

适用于 **macOS + Chrome**，需要手动安装。字幕识别依赖本机 Swift 助手，使用时需保持终端运行。

![从视频画面识别英文字幕，选择短语并查看本集生词本](demo.gif)

*插件界面演示，使用模拟的字幕识别和翻译结果。*

## 看完一集，怎么复习？

打开「完整生词本」，按剧名和集数找到刚才的表达。隐藏中文，试着回忆意思。再隐藏英文，看自己能不能说出来。两列都能修改，也可以导出 CSV 备份。

**目前支持：**macOS + Chrome；Bilibili、YouTube、腾讯视频、爱奇艺、芒果 TV、优酷的普通视频播放页。需要画面上显示英文字幕。插件目前尚未上架 Chrome 应用商店。

<a id="install"></a>

## 安装（首次）

1. 下载上方的 ZIP，解压到一个以后不会随意移动的位置。
2. 打开 Mac 的「终端」，输入 `zsh `（末尾有一个空格），把解压文件夹中的 `start-helper.command` 拖入终端，按回车。首次运行会从 `ocr-helper.swift` 编译本机识别助手，需要 Mac 上可用的 Swift 编译器；如果提示找不到 `swiftc`，先运行 `xcode-select --install`。看到「本机字幕识别已启动」后，保持终端窗口打开。
3. 在 Chrome 地址栏打开 `chrome://extensions`，开启右上角**开发者模式**，点击**加载未打包的扩展程序**，选择解压后的 `ScreenPhrase` 文件夹（里面应能看到 `manifest.json`）。
4. 打开支持的视频页面并刷新，暂停在有英文字幕的画面，点击右上角的悬浮图标试用。首次使用 Chrome 可能会询问扩展权限。

以后使用前，重新运行 `start-helper.command` 并保持终端窗口打开；不识别字幕时，手动输入和已保存的词条仍可使用。

**更新已有安装：**不要先在 Chrome 中移除扩展，以免丢失当前用户资料中的词条。将新文件覆盖到原来的扩展文件夹，再到 `chrome://extensions` 找到 ScreenPhrase，点击卡片上的刷新按钮，并刷新视频页面。如果更换了文件夹路径，先导出 CSV 备份词条。

## 使用

- 点击「字幕框＋放大镜」悬浮图标即开始识别。点一个词即可保存；选择「短语/句子」后，点首词和末词。面板中的「识别当前字幕」可再次识别。面板顶部也能直接输入，按回车或点击「加入本集」。
- 点击本集列表或完整生词本里的英文、中文释义即可修改：回车或点击别处保存，Escape 取消。自动翻译会在英文修改后重新尝试；手动修改的中文不会被覆盖。
- 拖动面板标题可移动；拖动左下角「↙」可调大小。收起后可以拖动悬浮图标，全屏时也可使用。
- 完整生词本以「剧名 → 剧集 → 词条」展开。英文和中文标题旁各有「隐藏」按钮，方便遮住其中一列复习；「导出 CSV」可备份英文和中文释义。

## 数据与隐私

- 字幕截图只发送到本机 `127.0.0.1:8765`，由 macOS Vision 识别。**选中的英文和对应台词会发送给 MyMemory 公共翻译接口**；不需要账号或 API Key，也不使用 ChatGPT/Codex Token。
- 词条存放在当前 Chrome 用户资料的扩展本地存储中，不会同步到 GitHub。导出 CSV 后请自行保管。修改、卸载扩展或更换浏览器资料前，建议先导出备份。
- MyMemory 免费服务有额度和可用性限制；额度用完或暂时不可用时，英文词条仍可保存，之后打开完整生词本可重试。口语和俚语的译法可能不准确，请按上下文修改。
- 插件每次只识别当前一帧，不会连续监控视频。YouTube Shorts、直播、嵌入播放器及 Windows 尚未适配；部分平台的特殊播放器或全屏方式可能无法识别。

遇到识别、翻译或平台适配问题，欢迎在仓库的 [Issues](../../issues) 留下平台、视频页面类型、操作步骤和报错截图；请勿附上私人词条或 API Key。

## 开发

Chrome Manifest V3 扩展位于仓库根目录。`background.js` 负责截图裁剪及翻译，`content.js` 负责视频页浮窗，`book.js` 负责完整生词本，`ocr-helper.swift` 是仅监听本机回环地址的识别助手。无需 npm 或第三方构建工具。

代码以 [MIT License](LICENSE) 发布。

<a id="english"></a>

## English

**Save English phrases from visible subtitles and review them by episode.** ScreenPhrase is a Chrome extension for macOS with a Chinese interface and Chinese translations. The demo uses sample OCR and translation results.

### Setup

1. [Download the ZIP](https://github.com/yuhahaha233/ScreenPhrase/archive/refs/heads/main.zip) and extract it to a permanent folder.
2. In Terminal, type `zsh ` followed by a space, drag in `start-helper.command` and press Return. If Swift is missing, run `xcode-select --install` first. Keep the helper running during OCR sessions. Restart it for each new session.
3. Enable Developer mode at `chrome://extensions`, choose **Load unpacked** and select the folder containing `manifest.json`. Refresh the video page.
4. Pause on an English subtitle and click the floating icon. Click one word or choose **短语/句子** and click the first and last words. Open **完整生词本** to edit entries, hide either column or export CSV.

Standard video pages on YouTube, Bilibili, Tencent Video, iQIYI, Mango TV and Youku are supported. Windows, Shorts, live streams and embedded players are unsupported. Manual entry works without OCR.

### Privacy and backup

The helper processes a single frame locally using macOS Vision. The selected text and its surrounding subtitle are sent to MyMemory for translation. Translations may be inaccurate or unavailable. Vocabulary stays in the current Chrome profile. Export a CSV before moving or removing the extension. To update, replace files in place and reload the extension.

[MIT License](LICENSE) · [Report a problem](https://github.com/yuhahaha233/ScreenPhrase/issues)
