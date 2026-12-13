# 拾式 · 离线公式转换器

简体中文 · [English](README.en.md)

框选屏幕上的公式，在本机识别为可编辑的 LaTeX。核对预览后，可以保存为 **Word 原生公式**，也可以复制 Markdown、MathML、Typst 等格式。已有公式源码时，直接粘贴即可转换。

**[下载 Windows x64 免安装版 · 1.0.3](https://github.com/zzlkr/shishi-formula/releases/download/v1.0.3/Shishi-1.0.3-win-x64.exe)** · [版本说明](https://github.com/zzlkr/shishi-formula/releases/tag/v1.0.3) · [SHA-256 校验值](https://github.com/zzlkr/shishi-formula/releases/download/v1.0.3/SHA256SUMS.txt)

![拾式将一元二次方程求根公式的图片识别为 LaTeX，显示原图、预览和 Markdown 输出](docs/preview.png)

## 第一次使用

1. 将 `Shishi-1.0.3-win-x64.exe` 放在可写文件夹中，双击运行。推荐 Windows 10 或 11（x64），需 .NET Framework 4.8 和 [Microsoft Edge WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/)。识别模型已内置，无需另装 Python 或下载模型。
2. 按 **Ctrl + Alt + F**，拖动框选一条公式。窗口最小化时也能截图，按 **Esc** 取消。也可按 **Ctrl + V** 粘贴图片或公式文本，按 **Ctrl + O** 打开文件。
3. 对照原图，在左侧修正识别结果。右侧选择目标格式，按 **Ctrl + Shift + C** 复制或 **Ctrl + S** 保存。
4. 要在 Word 中继续编辑，选择 **Word → 保存 .docx**。也可在 Word 中按 **Alt + =** 新建公式，选择 UnicodeMath 输入后粘贴线性公式。

若提示「快捷键占用」，可直接点击「截取公式」。已打开旧版时，退出旧版再切回当前窗口即可重试。

## 支持的格式

| 操作 | 可用格式 |
| --- | --- |
| 图片识别 | 屏幕截图、剪贴板图片、PNG、JPEG、BMP、WebP |
| 公式导入 | LaTeX、带数学定界符的 Markdown、展示型 MathML、Word OMML、常用 UnicodeMath、Typst、AsciiMath，以及 `.docx` 中的原生公式 |
| 复制或导出 | LaTeX、Markdown、MathML、Word（可编辑 `.docx`、UnicodeMath、OMML 源码）、Typst、AsciiMath、纯文本 |
| 导出图片 | PNG、SVG |

自动识别适合 LaTeX、带 `$` 的 Markdown 和数学 XML。使用 Typst、AsciiMath 或 Word 线性公式时，请手动选择输入格式。想试一下转换，可以粘贴下式，再切换右侧标签。

```tex
x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
```

**识别与转换的边界**　建议每次截取一条清晰的印刷公式，避开正文、页码和边框。长公式中若有大段留白，可尝试「分段识别」。请重点核对上下标、绝对值竖线、字母 `o` 和数字 `0`。复杂布局、自定义 LaTeX 宏及不同格式间的往返转换可能丢失细节。

## 本地数据

截图、公式识别和格式转换都在本机完成。程序在同级目录生成 `拾式数据`，用于 WebView2 组件和缓存。「本次记录」最多保留 20 条，关闭窗口后清空。退出程序后可以一并移除程序和数据文件夹。

## 离线模型致谢

- 感谢 **[BreezeDeus 和 Pix2Text 项目](https://github.com/breezedeus/Pix2Text)** 训练并发布 [Pix2Text MFR 1.5](https://huggingface.co/breezedeus/pix2text-mfr-1.5)。拾式使用其原始 ONNX 编码器和从分词器中提取的词表。[MIT 许可](licenses/Pix2Text.txt)
- 感谢 **[Strange Lab](https://huggingface.co/strangelab)** 为同一模型提供[带键值缓存的 ONNX 解码器](https://huggingface.co/strangelab/pix2text-mfr-1.5-onnx-cache)，生成 LaTeX 时可复用先前的计算结果。[MIT 许可](licenses/Pix2Text-Cache.txt)

本地推理由 [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 执行。完整来源和许可见[第三方致谢与许可](THIRD_PARTY_NOTICES.md)，也可在程序内打开「帮助 → 查看开源组件与许可」。

## 从源码构建

在 Windows x64 上准备 PowerShell 7、Node.js 22.15 或更高版本、`tar.exe` 和 .NET Framework 自带的 64 位 C# 编译器。在仓库根目录运行以下命令。

```powershell
pwsh -NoProfile -File ./build.ps1
pwsh -NoProfile -File ./tests/smoke.ps1
```

首次构建从 npm、NuGet 和 Hugging Face 获取依赖，逐一校验 SHA-256 后缓存到 `.build/cache`。如需使用镜像，构建时可传入 `-HuggingFaceBaseUrl https://hf-mirror.com`。缓存齐全后，使用 `pwsh -NoProfile -File ./build.ps1 -Offline` 即可离线构建。

产物为 `dist/Shishi.exe`。测试会检查内嵌资源、粗体命令配置、线性公式和尾部竖线处理，并用程序生成的 `1 + 1` 图片实际运行一次离线识别。
