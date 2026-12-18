# 拾式 · 离线公式转换器

简体中文 · [English](README.en.md)

框选屏幕上的公式和中文说明，在本机识别为可编辑的 LaTeX。核对预览后，可以保存为 **Word 原生公式**，也可以复制 Markdown、MathML、Typst 等格式。已有公式源码时，直接粘贴即可转换。

**[下载 Windows x64 免安装版及查看版本说明](https://github.com/zzlkr/shishi-formula/releases)** · [从源码构建](#从源码构建)

本页介绍 **1.0.9 源码版**。下载时请核对版本号。

![拾式识别“圆的面积”和公式，显示原图、预览、LaTeX 和 Markdown 输出](docs/preview.png)

## 第一次使用

1. 双击下载的 `.exe` 即可运行，无需安装。推荐 Windows 10 或 11（x64），需 .NET Framework 4.8 和 [Microsoft Edge WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/)。识别模型已内置，无需另装 Python 或下载模型。
2. 按 **Ctrl + Alt + F**，拖动框选一条公式。窗口最小化时也能截图，按 **Esc** 取消。也可按 **Ctrl + V** 粘贴图片或公式文本，按 **Ctrl + O** 打开文件。
3. 对照原图，在左侧修正识别结果。右侧选择目标格式，按 **Ctrl + Shift + C** 复制或 **Ctrl + S** 保存。
4. 要在 Word 中继续编辑，选择 **Word → 保存 .docx**。也可在 Word 中按 **Alt + =** 新建公式，选择 UnicodeMath 输入后粘贴线性公式。

若提示「快捷键占用」，可直接点击「截取公式」。已打开旧版时，退出旧版再切回当前窗口即可重试。

## 中文与公式混排

截图后，原图左侧的下拉框可以直接切换识别模式，同一张图片会重新识别。

| 模式 | 适用场景 |
| --- | --- |
| 智能识别（默认） | 自动定位中文说明，单独识别公式片段，再合并为 LaTeX，例如 `v_r = \text{径向速度}`。 |
| 表格识别 | 按行列切分截图，逐格识别文字、代号和公式。适合智能识别漏列或表内没有中文时使用。 |
| 纯公式 | 只运行公式模型，适合分式、矩阵、希腊字母等。 |
| 公式+中文 | 放宽中文检测条件，适合漏掉短标签的混排截图。 |
| 纯文字 | 只运行文字模型，自动切换到纯文本输出，适合中英文说明。 |

图文混排时，建议一次截取一行，文字与公式之间留出空白。竖排、手写、段落和重叠字符容易误识别。

## 多行等式与中文注释

- 识别有公共左大括号的方程组时，截全括号和外框，保留行间空白。拾式会尝试逐行识别 2 至 8 行等式，保留左对齐或按等号对齐。宽窗口下，较高的方程组会和原图并排显示。请核对易混的下标，如小写 `i`、大写 `I` 和 `t`。边框断裂、行间重叠或图片太小时，可放大原文后重新截图。
- 在「智能识别」或「纯公式」下，截取行距明显的多行等式时，拾式会尝试逐行识别并按等号对齐。可点「整图识别」重试。遇到旧版生成的异常空行，若能安全移除，预览区会显示「移除异常空行」。
- 下大括号有中文注释时，请选「智能识别」或「公式+中文」，截全式子、括号和下方文字。程序会尝试将每段中文放回对应的下括号。建议每段至少两个汉字，注释之间留出空白。中英混排、换行或位置交错的注释仍需手动核对。
- 带中文下括号注释的框格公式可以连同右侧编号一起截图。请保留完整外框以及框与编号之间的空白。识别出的编号会作为普通文字排在框外，例如 `\qquad (4)`，不会自动重新编号。

## 识别表格并粘贴到飞书

1. 放大原文，截取至少两行、两列的表格，保留列间空白。先用「智能识别」，若有漏列，再切换到「表格识别」。结果会显示为 LaTeX `array`。
2. 点击 **校对表格**，对照原图逐格修改中文或 LaTeX。优先检查标黄的待核单元格，留意正负号、上下标和易混淆的 `I`、`1`、`O`、`0`。
3. 应用修改后点击 **复制表格**，在飞书文档或电子表格中粘贴。剪贴板同时包含 HTML 表格和制表符分隔的文本，目标应用决定使用哪一种。拾式将公式复制为可编辑的线性文字，如 `x_{A2}`，不生成飞书原生公式对象。

每张截图最多 24 行（含表头）、8 列、128 个单元格和 64 个公式片段。超过任一限制时请分批截图。合并单元格、格内换行或缩略图可能造成行列错位。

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

截图、公式识别和格式转换都在本机完成。「本次记录」最多保留 20 条，关闭窗口后清空。

从 1.0.9 起，拾式将 WebView2 组件和缓存保存在当前用户的 `%LOCALAPPDATA%\拾式` 中，无需向 `.exe` 所在文件夹写入数据。将该路径粘贴到文件资源管理器的地址栏即可打开。若要完全移除拾式，请先退出程序，再删除 `.exe` 和上述数据文件夹。

新版会保留旧版在 `.exe` 旁创建的 `拾式数据` 文件夹。退出旧版并确认其中没有自己存入的文件后，可手动删除该文件夹。

## 离线模型致谢

- 感谢 **[BreezeDeus 和 Pix2Text 项目](https://github.com/breezedeus/Pix2Text)** 训练并发布 [Pix2Text MFR 1.5](https://huggingface.co/breezedeus/pix2text-mfr-1.5)。拾式使用其原始 ONNX 编码器和从分词器中提取的词表。[MIT 许可](licenses/Pix2Text.txt)
- 感谢 **[Strange Lab](https://huggingface.co/strangelab)** 为同一模型提供[带键值缓存的 ONNX 解码器](https://huggingface.co/strangelab/pix2text-mfr-1.5-onnx-cache)，生成 LaTeX 时可复用先前的计算结果。[MIT 许可](licenses/Pix2Text-Cache.txt)
- 感谢 [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) 提供中文 PP-OCRv4 识别模型，感谢 [RapidOCR](https://github.com/RapidAI/RapidOCR) 发布[带字符表的 ONNX 模型](https://huggingface.co/SWHL/RapidOCR/blob/main/PP-OCRv4/ch_PP-OCRv4_rec_infer.onnx)。[Apache 2.0 许可](licenses/PaddleOCR.txt)

本地推理由 [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 执行。完整来源和许可见[第三方致谢与许可](THIRD_PARTY_NOTICES.md)，也可在程序内打开「帮助 → 查看开源组件与许可」。

## 从源码构建

在 Windows x64 上准备 PowerShell 7、Node.js 22.15 或更高版本、`tar.exe` 和 .NET Framework 自带的 64 位 C# 编译器。在仓库根目录运行以下命令。

```powershell
pwsh -NoProfile -File ./build.ps1
pwsh -NoProfile -File ./tests/smoke.ps1
```

首次构建从 npm、NuGet 和 Hugging Face 获取依赖，逐一校验 SHA-256 后缓存到 `.build/cache`。如需使用镜像，构建时可传入 `-HuggingFaceBaseUrl https://hf-mirror.com`。缓存齐全后，使用 `pwsh -NoProfile -File ./build.ps1 -Offline` 即可离线构建。

产物为 `dist/Shishi.exe`。测试会检查内嵌资源、粗体命令、线性公式、混排切分、尾部竖线、表格行列与空格定位、下标以及 HTML 和纯文本复制格式，并用程序生成的汉字与 `1 + 1` 图像分别运行两套离线模型。
