# Shishi · Offline equation converter

[简体中文](README.md) · English

Select an equation and its Chinese labels on your screen and turn them into editable LaTeX on your computer. Check the preview against the original, then save a **native Word equation** or copy the result as Markdown, MathML, Typst and more. You can also paste existing formula source to convert it directly.

**[Windows x64 portable downloads and release notes](https://github.com/zzlkr/shishi-formula/releases)** · [Build from source](#build-from-source)

This guide covers **version 1.0.9 of the source code**. Check the version before downloading.

![Shishi recognizes the area of a circle with a Chinese label, showing the original, preview, LaTeX and Markdown output](docs/preview.png)

## Quick start

1. Double-click the downloaded `.exe` to run Shishi without installing it. Windows 10 or 11 (x64) is recommended. The app requires .NET Framework 4.8 and the [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). The executable includes both recognition models. You do not need Python or separate model downloads.
2. Press **Ctrl + Alt + F** and drag a box around one equation. The shortcut also works when Shishi is minimized. Press **Esc** to cancel, **Ctrl + V** to paste an image or text, or **Ctrl + O** to open a file.
3. Compare the preview with the original image and edit the LaTeX on the left. Choose the output format on the right. Press **Ctrl + Shift + C** to copy or **Ctrl + S** to save.
4. To keep editing in Word, choose **Word → 保存 .docx** (Save .docx). You can also press **Alt + =** in Word to insert an equation, select UnicodeMath input and paste the linear expression.

The interface is in Simplified Chinese. If you see “快捷键占用” (shortcut in use), click “截取公式” (Capture). If an older copy is running, close it and switch back to Shishi to retry the shortcut.

## Chinese text and equations

After capturing an image, choose a recognition mode beside the original image to rerun OCR on the same selection.

| Mode | When to use it |
| --- | --- |
| 智能识别 (Smart, default) | Locate Chinese labels and process the math separately. Shishi combines both into LaTeX such as `v_r = \text{径向速度}`. |
| 表格识别 (Table) | Detect rows and columns, then recognize text, labels and math in each cell. Try this when Smart mode misses columns or the table contains no Chinese text. |
| 纯公式 (Math only) | Use just the formula model for fractions, matrices or Greek letters. |
| 公式+中文 (Math and Chinese) | Try a lower detection threshold for short Chinese labels. |
| 纯文字 (Text only) | Extract Chinese and English text and switch to plain text output. |

For mixed text and math, select a single line and leave space between text and math. Vertical text, handwriting, paragraphs and overlapping symbols can be difficult to recognize.

## Multiple equations and Chinese captions

- For a system of 2 to 8 equations, include the entire left brace and any surrounding frame. Leave some space between rows. Shishi tries to read each equation separately and preserve left or equals-sign alignment. On wide windows, tall systems appear beside the original image so you can check subscripts such as lowercase `i`, uppercase `I` and `t`. If the frame is faint or the rows touch, zoom in before capturing again.
- In Smart or Math only mode, leave a clear gap between equations. Shishi tries to recognize each line and align the equals signs. Click “整图识别” to retry the entire image. If an older version inserted a malformed spacer row, the preview offers “移除异常空行” when the corrected expression can be rendered.
- For Chinese captions under braces, select Smart or Math and Chinese mode. Include the whole formula, braces and captions. Leave gaps between captions and aim for at least two Chinese characters per caption. Check mixed-language, wrapped or overlapping captions manually.
- When a boxed formula with Chinese underbrace captions has a number to the right, include the frame and the gap before the number. Shishi places the recognized number outside the box as a fixed label such as `\qquad (4)`.

## Capture a table and paste it into Feishu

1. Zoom in on the source document. Capture at least two rows and two columns, including the space between columns. Start with Smart mode and switch to Table mode if any columns are missing. Shishi returns a LaTeX `array`.
2. Click **校对表格** (Review table) to compare individual cells with the original and edit the text or LaTeX. Check the cells highlighted in yellow first. Pay attention to signs, subscripts, superscripts and similar characters such as `I`, `1`, `O` and `0`.
3. Apply your changes and click **复制表格** (Copy table). Paste into a Feishu document or a spreadsheet. The clipboard holds both an HTML table and tab-separated text. The receiving app chooses the format. Shishi copies formulas as editable linear text such as `x_{A2}`. It does not create native Feishu equation objects.

Each capture can contain up to 24 rows including the header, 8 columns, 128 cells and 64 math fragments. Split the table if it exceeds any of these limits. Merged cells, line breaks within cells and low-resolution thumbnails can cause misalignment.

## Supported formats

| Action | Formats |
| --- | --- |
| Recognize | Screen selections, clipboard images, PNG, JPEG, BMP, WebP |
| Import | LaTeX, Markdown with math delimiters, Presentation MathML, Word OMML, common UnicodeMath expressions, Typst, AsciiMath and native equations in `.docx` files |
| Copy or export | LaTeX, Markdown, MathML, Word (editable `.docx`, UnicodeMath or OMML source), Typst, AsciiMath and plain text |
| Export images | PNG, SVG |

Automatic input detection works best with LaTeX, `$`-delimited Markdown and math XML. Select Typst, AsciiMath or Word linear input manually. To try a conversion, paste this example and switch between the output tabs.

```tex
x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
```

**Accuracy and limits**

Capture one clear, typeset equation at a time. Leave out page numbers, borders and surrounding text. For long expressions separated by wide gaps, try “分段识别” (Recognize in sections). Check subscripts, superscripts, absolute value bars and the distinction between `o` and `0`. Complex layouts, custom LaTeX macros and round trips between formats can lose detail.

## Local data

Screen capture, equation recognition and conversion run locally. The current window keeps up to 20 recent entries and clears them when it closes.

Starting with version 1.0.9, Shishi stores WebView2 components and cache files in `%LOCALAPPDATA%\拾式` for the current user. The app no longer needs write access to the folder containing the `.exe`. Paste the data path into the File Explorer address bar to open it. To remove Shishi completely, exit the app, then delete the `.exe` and this data folder.

Shishi leaves any `拾式数据` folder created beside the executable by an earlier version in place. You can delete that folder after closing the older version and checking that you haven't saved any files there yourself.

## Offline model acknowledgments

- Thank you to **[BreezeDeus and the Pix2Text project](https://github.com/breezedeus/Pix2Text)** for training and releasing [Pix2Text MFR 1.5](https://huggingface.co/breezedeus/pix2text-mfr-1.5). Shishi uses the original ONNX encoder and a vocabulary extracted from its tokenizer. [MIT license](licenses/Pix2Text.txt)
- Thank you to **[Strange Lab](https://huggingface.co/strangelab)** for exporting the [ONNX decoder with a key-value cache](https://huggingface.co/strangelab/pix2text-mfr-1.5-onnx-cache) for the same model. The decoder reuses previous computations as it generates LaTeX. [MIT license](licenses/Pix2Text-Cache.txt)
- Thanks to [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) for the Chinese PP-OCRv4 recognizer and to [RapidOCR](https://github.com/RapidAI/RapidOCR) for the [ONNX model with character metadata](https://huggingface.co/SWHL/RapidOCR/blob/main/PP-OCRv4/ch_PP-OCRv4_rec_infer.onnx). [Apache 2.0 license](licenses/PaddleOCR.txt)

[ONNX Runtime Web](https://github.com/microsoft/onnxruntime) runs inference locally. See [third-party acknowledgments and licenses](THIRD_PARTY_NOTICES.md) or open “帮助 → 查看开源组件与许可” (Help → Open-source components and licenses) in the app.

## Build from source

Use Windows x64 with PowerShell 7, Node.js 22.15 or newer, `tar.exe` and the 64-bit C# compiler bundled with .NET Framework. Run these commands from the repository root.

```powershell
pwsh -NoProfile -File ./build.ps1
pwsh -NoProfile -File ./tests/smoke.ps1
```

The first build downloads dependencies from npm, NuGet and Hugging Face and verifies each SHA-256 checksum before caching the files in `.build/cache`. To use a mirror, pass `-HuggingFaceBaseUrl https://hf-mirror.com` to the build script. With a populated cache, run `pwsh -NoProfile -File ./build.ps1 -Offline` to build without network access.

The executable is written to `dist/Shishi.exe`. The smoke test checks embedded resources, bold symbol configuration, linear math, mixed text segmentation, trailing delimiters, table layout, empty cells, subscripts and both HTML and plain text clipboard formats. It runs both OCR models on generated images of Chinese characters and `1 + 1`.
