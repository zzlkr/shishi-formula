# Shishi · Offline equation converter

[简体中文](README.md) · English

Select an equation on your screen and turn it into editable LaTeX on your computer. Check the preview against the original, then save a **native Word equation** or copy the result as Markdown, MathML, Typst and more. You can also paste existing formula source to convert it directly.

**[Download portable Shishi 1.0.3 for Windows x64](https://github.com/zzlkr/shishi-formula/releases/download/v1.0.3/Shishi-1.0.3-win-x64.exe)** · [Release notes](https://github.com/zzlkr/shishi-formula/releases/tag/v1.0.3) · [SHA-256 checksum](https://github.com/zzlkr/shishi-formula/releases/download/v1.0.3/SHA256SUMS.txt)

![Shishi recognizes the quadratic formula and shows the original image, rendered preview, editable LaTeX and Markdown output](docs/preview.png)

## Quick start

1. Save `Shishi-1.0.3-win-x64.exe` in a writable folder and double-click it. Windows 10 or 11 (x64) is recommended. The app requires .NET Framework 4.8 and the [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). The executable includes the recognition model. You do not need Python or a separate model download.
2. Press **Ctrl + Alt + F** and drag a box around one equation. The shortcut also works when Shishi is minimized. Press **Esc** to cancel, **Ctrl + V** to paste an image or text, or **Ctrl + O** to open a file.
3. Compare the preview with the original image and edit the LaTeX on the left. Choose the output format on the right. Press **Ctrl + Shift + C** to copy or **Ctrl + S** to save.
4. To keep editing in Word, choose **Word → 保存 .docx** (Save .docx). You can also press **Alt + =** in Word to insert an equation, select UnicodeMath input and paste the linear expression.

The interface is in Simplified Chinese. If you see “快捷键占用” (shortcut in use), click “截取公式” (Capture). If an older copy is running, close it and switch back to Shishi to retry the shortcut.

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

Screen capture, equation recognition and conversion run locally. Shishi creates a `拾式数据` folder next to the executable for WebView2 components and cache files. The current window keeps up to 20 recent entries and clears them when it closes. After exiting, you can remove the app and its data folder together.

## Offline model acknowledgments

- Thank you to **[BreezeDeus and the Pix2Text project](https://github.com/breezedeus/Pix2Text)** for training and releasing [Pix2Text MFR 1.5](https://huggingface.co/breezedeus/pix2text-mfr-1.5). Shishi uses the original ONNX encoder and a vocabulary extracted from its tokenizer. [MIT license](licenses/Pix2Text.txt)
- Thank you to **[Strange Lab](https://huggingface.co/strangelab)** for exporting the [ONNX decoder with a key-value cache](https://huggingface.co/strangelab/pix2text-mfr-1.5-onnx-cache) for the same model. The decoder reuses previous computations as it generates LaTeX. [MIT license](licenses/Pix2Text-Cache.txt)

[ONNX Runtime Web](https://github.com/microsoft/onnxruntime) runs inference locally. See [third-party acknowledgments and licenses](THIRD_PARTY_NOTICES.md) or open “帮助 → 查看开源组件与许可” (Help → Open-source components and licenses) in the app.

## Build from source

Use Windows x64 with PowerShell 7, Node.js 22.15 or newer, `tar.exe` and the 64-bit C# compiler bundled with .NET Framework. Run these commands from the repository root.

```powershell
pwsh -NoProfile -File ./build.ps1
pwsh -NoProfile -File ./tests/smoke.ps1
```

The first build downloads dependencies from npm, NuGet and Hugging Face and verifies each SHA-256 checksum before caching the files in `.build/cache`. To use a mirror, pass `-HuggingFaceBaseUrl https://hf-mirror.com` to the build script. With a populated cache, run `pwsh -NoProfile -File ./build.ps1 -Offline` to build without network access.

The executable is written to `dist/Shishi.exe`. The smoke test checks embedded resources, bold symbol configuration, linear math and trailing delimiters. It also runs offline inference on a generated image of `1 + 1`.
