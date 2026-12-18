# 真实历史样式夹具

本模块登记 `variant/static/visited` 的正向运行时合同。`fixture-defined` 只代表夹具存在，实际成功取决于各轮、各引擎的真实原始证据；单测合成 PNG 只验证错误证据会被拒绝。

每个引擎使用两份全新、独占的临时 persistent profile，后台运行。第一份在本轮唯一的同源 HTTP 路径打开夹具，记录初始绘制，真实点击链接进入目标文档，再返回夹具记录 visited 绘制。关闭该 profile 并移除自有目录后，第二份全新 profile 打开相同 URL，验证无历史恢复。普通 Web 分组仍复用统一 Browser；历史隔离所需的额外资源单独记录，不借用或清除用户历史。

候选是 `visited:border-[#123456]`。未访问链接为独立对照；相同 href 的另一条链接使用手写 `#reference:visited` 作为独立参考。三条链接均为 opaque 边框，四边分别采样。只改顶部、无条件生效、对照污染、参考不变或恢复后残留都不能通过。computed style 和 matches 的隐私掩蔽原值仅归档，不参与激活判断。

点击监听器同步保存本轮 sessionStorage 事件回执，保留浏览器默认导航；到达同源目标后立即读取并移除这一独占键。不通过 pushState、history 数据库、forcePseudoState 或替代 class 制造访问状态。

初始与全新 profile 恢复仍各截图一次。visited 在同页固定两秒总预算内观察，采样间隔至少 100ms，预算包含绘制、截图、receipt 与 PNG 解码；不重新导航、不重启或清除历史。每次原图独立保存，仅同一张 PNG 的 probe 与手写 reference 四边同时达成且 control 保持原色才完成。身份、几何、control 污染或浏览器文档时钟变化立即失败。截图及文件错误保留原异常，不能冒充颜色未达成。

外层报告继续 v2，私有 sidecar 升级 v3，绑定 run、engine、实际 BrowserType、浏览器版本、生成 CSS、两份不同 profile 身份、导航与 HTTP 请求次序和全部 PNG。PNG 可见标记绑定阶段、连续样本序号、profile、引擎和 CSS hash。统一报告与 coverage 门禁从磁盘重读全部样本并重算像素、连续次序、固定预算和首个成功帧停止；旧三帧协议不能直接充当新证据，即使重算 receipt 也不能保留旧 passed。观察超时后先结算存活的截图与 receipt，再清理 profile 和持久化报告，防止迟到写入。

关闭失败会记录原始异常并保留无法确认关闭的自有 profile 目录；不升级为全局浏览器关闭。HTTP 启动失败由服务自身负责取消监听和收尾。所有资源归属只限于本次创建的对象与目录。

2026-10-21 的实现回归包含五份历史夹具单测及六份接线/清单回归，`CI=1 pnpm exec vitest run --config e2e/vitest.e2e.config.ts <对应文件> --maxWorkers=1 --update=none` 为 11 文件、192 项通过。`pnpm e2e:tailwind:static:update` 只新增 `history.css` 和对应索引，原 47 份 CSS 不变；随后以真实 ESM 入口调用 `fixtureBaseline` 的只读校验通过，ESLint 通过。严格 TypeScript 独立检查仍被共享 E2E 与脚本的既有类型错误阻断，不能登记为完整类型检查成功。

这些结果验证合同及错误证据拒绝，不证明三引擎真实 visited 绘制通过。实际执行须在新的扩展预检、当前会话 computer use 和 verify 后，使用 `pnpm e2e:tailwind --target web-chromium,web-firefox,web-webkit --case history-visited-border --preflight-report <本轮报告>`；真实失败保留为失败，不自动改变支持预期。

## macOS 上的 WebKit 宿主对照

Playwright 1.66.0 的 macOS WebKit 2405 在本机使用独占持久化目录时，点击和返回均成功，候选和手写参考的四边却始终保持初始色。对照构建记录到 `WKWebsiteDataStore.persistent` 为真，`WKWebView._addsVisitedLinks` 为假。延长截图等待时间无法让宿主记录这次访问。

在隔离目录复现时，使用 [Playwright 对应版本的宿主源码](https://github.com/microsoft/playwright/tree/3c14ce782706e0a5c474a7034e5eafbd4fe0b7a4/browser_patches/webkit/embedder/Playwright)。在 `mac/AppDelegate.m` 的 `createHeadlessPage:withURL:` 创建视图成功后、加载首个 URL 前，仅对指定了独占目录的持久化视图启用真实访问记录。

```objc
if (_userDataDir.length && configuration.websiteDataStore.persistent)
    webView._addsVisitedLinks = YES;
```

用 Xcode 的 Playwright Release 目标编译宿主，框架搜索路径指向该版 WebKit 目录。将应用放在任务专用浏览器目录的 `webkit-2405` 下，保留相同版本的框架和其他引擎。任务启动脚本仅在参数中包含历史夹具的独占目录（`--user-data-dir=…weapp-tailwind-visited-webkit-…`）时调用该宿主，其余请求使用原装启动脚本。这样可以避免独立构建缺少普通页面所需的 `createNewPage:background:` 接口。两条路径应分别验证新建页面和真实历史导航。不要覆盖默认浏览器缓存。仅在本任务中设置 `PLAYWRIGHT_BROWSERS_PATH`，从 extended 预检开始绑定该目录。保存宿主差异、可执行文件和框架摘要，运行上面的三引擎命令或完整矩阵。

这项设置只允许 WebKit 记录真实导航。初始、访问、全新配置恢复三阶段、两秒预算、对照和四边断言保持不变。报告分别列出默认宿主失败和独立宿主结果。升级后先用默认宿主重测，能独立通过后移除本地对照构建。此操作仅适用于本地测试，不分发使用私有接口的应用。
