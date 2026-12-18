# 第三方致谢与许可 / Third-party acknowledgments and licenses

## 离线公式识别模型 / Offline formula recognition model

感谢 [BreezeDeus 和 Pix2Text 项目](https://github.com/breezedeus/Pix2Text)训练并发布 [Pix2Text MFR 1.5](https://huggingface.co/breezedeus/pix2text-mfr-1.5)。拾式用这个模型在本机将公式图片转换为 LaTeX，使用了原版的 `encoder_model.onnx` 和从 `tokenizer.json` 提取的词表。

特别感谢 [Strange Lab](https://huggingface.co/strangelab) 为同一模型提供[支持缓存的 ONNX 解码器](https://huggingface.co/strangelab/pix2text-mfr-1.5-onnx-cache)。拾式使用其中的 `decoder_model_merged.onnx`，生成 LaTeX 时通过键值缓存（KV cache）复用前面步骤的计算结果。

We thank [BreezeDeus and the Pix2Text project](https://github.com/breezedeus/Pix2Text) for training and releasing [Pix2Text MFR 1.5](https://huggingface.co/breezedeus/pix2text-mfr-1.5). Shishi converts formula images to LaTeX locally using the original `encoder_model.onnx` and a vocabulary extracted from `tokenizer.json`.

Special thanks to [Strange Lab](https://huggingface.co/strangelab) for exporting the [cached ONNX decoder](https://huggingface.co/strangelab/pix2text-mfr-1.5-onnx-cache) for the same model. Shishi uses `decoder_model_merged.onnx`, which reuses attention keys and values from earlier steps as it generates LaTeX.

| 模型来源 / Model distribution | 许可 / License |
| --- | --- |
| BreezeDeus · Pix2Text MFR 1.5 | [MIT](licenses/Pix2Text.txt) |
| Strange Lab · Pix2Text MFR 1.5 ONNX Cache | [MIT](licenses/Pix2Text-Cache.txt) |

## 离线文字识别 / Offline text recognition

感谢 [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) 提供中文 PP-OCRv4 文字识别模型，感谢 [RapidOCR](https://github.com/RapidAI/RapidOCR) 提供 [ONNX 模型和内嵌字符表](https://huggingface.co/SWHL/RapidOCR/blob/main/PP-OCRv4/ch_PP-OCRv4_rec_infer.onnx)。模型权重的版权归百度及相关 PaddleOCR 权利人所有。拾式原样内嵌该模型，将模型元数据里的字符表单独提取一份用于解码。

Thanks to [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) for the Chinese PP-OCRv4 recognizer and to the [RapidOCR authors](https://github.com/RapidAI/RapidOCR) for the ONNX conversion and character metadata. Copyright in the upstream model weights belongs to Baidu and the applicable PaddleOCR rights holders. Shishi bundles the unmodified ONNX model and extracts a copy of the embedded character list for decoding.

[Apache License 2.0](licenses/PaddleOCR.txt) · [模型来源与许可 / Model provenance and license](https://github.com/RapidAI/RapidOCR/blob/main/python/MODEL_LICENSES.md)

## 软件组件 / Software components

| 组件 / Component | 用途 / Purpose | 许可与声明 / License and notices |
| --- | --- | --- |
| [ONNX Runtime Web 1.22.0](https://github.com/microsoft/onnxruntime/tree/v1.22.0) | 使用 WebAssembly 在本机运行识别模型。<br>Runs the recognition model locally with WebAssembly. | [MIT](licenses/ONNXRuntime.txt) · [Third-party notices](licenses/ONNXRuntime-ThirdPartyNotices.txt) |
| [MathJax 3.2.2](https://github.com/mathjax/MathJax/tree/3.2.2) | 解析公式、渲染 SVG 预览并生成 MathML。<br>Parses expressions, renders SVG previews and generates MathML. | [Apache-2.0](licenses/MathJax.txt) |
| [tex2typst 0.6.2](https://github.com/qwinsi/tex2typst) | 在 TeX 与 Typst 之间双向转换。<br>Converts between TeX and Typst. | [Apache-2.0](licenses/tex2typst.txt) |
| [fflate 0.8.2](https://github.com/101arrowz/fflate) | 解压和打包 Word 文档（DOCX）。<br>Unpacks and creates Word documents (DOCX). | [MIT](licenses/fflate.txt) |
| [Microsoft WebView2 SDK 1.0.3405.78](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3405.78) | 通过系统中的 WebView2 运行时显示桌面界面。<br>Hosts the desktop interface using the system’s WebView2 Runtime. | [BSD-3-Clause](licenses/WebView2.txt) · [NOTICE](licenses/WebView2-NOTICE.txt) |

拾式是独立开发的项目。以上许可仅适用于各自的第三方组件。可在[许可目录](licenses/)或应用的「帮助 → 查看开源组件与许可」中查阅原文。

Shishi is an independent project. Each license applies to its respective third-party component. The full texts are available in the [licenses directory](licenses/) and in the app under Help (帮助) → 查看开源组件与许可.
