# 官网与 Android 同步发布

朋友共用 [下载页](https://hlgdw.pages.dev/download)，按钮指向 [当前正式版](https://hlgdw.pages.dev/downloads/hlgdw-x.apk)。菜单、页脚、二维码和复制链接保持稳定。微信内引导用浏览器，iOS 继续使用网页版。Android 需要用户手动同签名覆盖安装。1.0.0 仍为下载功能上线前已签发的原件，后续用本流程生成的应用会在菜单和页脚打开系统浏览器查看更新。

## 更新网站时

1. 在签名电脑完成网站改动、静态登记、内容与交互回归。保留上一次 Git SHA、Pages 部署、原签名 APK 与生产数据恢复点。签名工程和签名材料仅在本机保管，禁止上传到 Git、Pages 和 Actions。
2. 用 PowerShell 7、JDK 17、SDK Build Tools 37.0.0 和 Python 3.12+，从仓库根执行下方命令。设置 `JAVA_HOME`，指定 Android 工程根和仓库外新目录。可带 `-PlanOnly` 单独做预检，正式运行换新目录。默认递增补丁版本和 versionCode，可传 `-VersionName` 和 `-VersionCode`，两者必须高于上一版。

```powershell
./scripts/prepare-android.ps1 -AndroidProject $android -Output $newFolder -Python $python
```

3. 脚本按公开白名单生成快照，调用本机 Android 工程的 build.ps1 签名，再从 APK 核对包名、证书、版本与内置网页摘要。成功后自动刷新 `downloads/android.json`，在输出目录的 `pages` 下组装待验证站点。只有此目录可用于预览。若签名成功后中断，可用 `python -B scripts/android_release.py register <新签名包> --tools <SDK构建工具目录>` 接续尚未登记的同版文件。登记成功后重打 Pages 包即可。网站快照若变化则另升版本。勿手改摘要或覆盖历史包。
4. 检查模拟器覆盖安装、离线启动、五频道与分享。提交新清单和已验证的网页改动，按 README 从该提交重打发布包。先传 Pages 预览分支。运行下方只读验证，预览通过后再合并、部署 Render 和同一份 Pages 产物，正式站重复验证，记录 SHA 与部署版本。生产与预览均不得写入访客数据。

```powershell
python -B scripts/build-pages.py $emptyDir --apk $signedApk
python -B scripts/smoke/android.py --url $previewOrigin --out $previewReport
python -B scripts/smoke/android.py --out $productionReport
```

## 发布约束

- 网站快照与安装包摘要匹配是发版条件。内部快照只用于生成应用，`work/release` 不可直接上线。除日历外的下载不嵌入应用，防止循环包含安装包。签名包、测试报告、签名材料和分段都不进仓库。版本 1.0.0 以原包 SHA-256 固定，首个分发页面单独建立配对记录。
- 固定短链由 Pages 的 `_redirects` 定向至 `/#/download`。构建脚本将当前签名文件按 16 MiB 分段，每段用完整包摘要命名，写入后再拼接核验。Pages 只对精确的 APK 路径和原有 API 运行 Worker。静态文件处理读取同一次部署中的资产，支持 HEAD、GET、单区间 Range、If-Range。APK 不缓存，不经 Render 或第三方下载站。直连 Render 时下载按钮指向 Pages。
- 发布脚本不会自行推送、改动线上数据库或开通收费服务。正式站整体回退时还原上一份 Pages 和匹配的 Git、Render 版本。已经安装高版本的手机保留本机数据，修复后以更高 versionCode 发布，避免要求用户卸载。
