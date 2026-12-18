#requires -Version 7.0
<#
.SYNOPSIS
Build the portable Windows x64 executable in dist.
.DESCRIPTION
The first build downloads nine SHA-256-pinned files into .build/cache.
Copy that directory to another checkout to build without network access.
.EXAMPLE
pwsh -NoProfile -File ./build.ps1 -Offline
.EXAMPLE
pwsh -NoProfile -File ./build.ps1 -HuggingFaceBaseUrl https://hf-mirror.com
#>
[CmdletBinding()]
param(
    [switch] $Offline,
    [uri] $HuggingFaceBaseUrl = 'https://huggingface.co'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
if (-not $IsWindows) { throw 'Run this build on Windows with PowerShell 7.' }
if (-not $HuggingFaceBaseUrl.IsAbsoluteUri -or $HuggingFaceBaseUrl.Scheme -ne 'https' -or
    $HuggingFaceBaseUrl.UserInfo -or $HuggingFaceBaseUrl.Query -or $HuggingFaceBaseUrl.Fragment) {
    throw 'Supply an HTTPS Hugging Face base URL without credentials, query or fragment.'
}

$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path -LiteralPath $compiler -PathType Leaf)) {
    throw 'The x64 .NET Framework C# compiler is required.'
}
$node = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
$tar = (Get-Command tar.exe -CommandType Application | Select-Object -First 1).Source
$nodeVersion = & $node -p 'process.versions.node'
if ($LASTEXITCODE -ne 0 -or [version]$nodeVersion -lt [version]'22.15.0') {
    throw 'Use Node.js 22.15.0 or newer.'
}

$cache = Join-Path $PSScriptRoot '.build\cache'
$hf = $HuggingFaceBaseUrl.AbsoluteUri.TrimEnd('/')
function Get-PinnedFile([string]$Name, [string]$Url, [string]$Sha256) {
    $path = Join-Path $cache $Name
    if (Test-Path -LiteralPath $path -PathType Leaf) {
        if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -eq $Sha256) { return }
        if ($Offline) { throw "Invalid cached SHA-256 for $Name. Expected $Sha256." }
    } elseif ($Offline) {
        throw "Missing $Name in .build/cache. Populate the cache before using -Offline."
    }

    # Never extract downloaded bytes or replace the cache before verification.
    $part = Join-Path $cache ([guid]::NewGuid().ToString('N') + '.part')
    try {
        Write-Host "Downloading $Name"
        Invoke-WebRequest -Uri $Url -OutFile $part -MaximumRetryCount 2 -RetryIntervalSec 3
        if ((Get-FileHash -LiteralPath $part -Algorithm SHA256).Hash -ne $Sha256) {
            throw "SHA-256 mismatch for $Name. Expected $Sha256."
        }
        [System.IO.File]::Move($part, $path, $true)
    } finally {
        if (Test-Path -LiteralPath $part -PathType Leaf) { Remove-Item -LiteralPath $part }
    }
}

function Expand-PinnedFiles([string]$Name, [string]$Into, [string[]]$Members) {
    $target = Join-Path '.build' $Into
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    & $tar -xf ".build\cache\$Name" -C $target @Members
    if ($LASTEXITCODE -ne 0) { throw "Failed to extract $Name." }
}

$oldTemp = $env:TEMP
$oldTmp = $env:TMP
Push-Location -LiteralPath $PSScriptRoot
try {
    New-Item -ItemType Directory -Force -Path '.build/cache','.build/tmp','.build/generated','dist' | Out-Null
    $env:TEMP = $env:TMP = Join-Path $PSScriptRoot '.build\tmp'

    Get-PinnedFile 'webview2-1.0.3405.78.nupkg' 'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3405.78/microsoft.web.webview2.1.0.3405.78.nupkg' 'd035807b2aaba871e8c014759626f566e96934e6ce6f0587056ee81d5228c373'
    Get-PinnedFile 'mathjax-3.2.2.tgz' 'https://registry.npmjs.org/mathjax/-/mathjax-3.2.2.tgz' '1b9c0a1c44df864e915690558e72adb9cc5203360daefd385084ced3b6c64c09'
    Get-PinnedFile 'fflate-0.8.2.tgz' 'https://registry.npmjs.org/fflate/-/fflate-0.8.2.tgz' '61fd5061e2fc8e5e3e3129f7f2fec7bd78a313e1bf4becbf1cc1cc9998d141dc'
    Get-PinnedFile 'onnxruntime-web-1.22.0.tgz' 'https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-1.22.0.tgz' 'e293551f9d36d003e293d0f2937fee7b3dfdcef76d71d1449b55e2d4157c7aea'
    Get-PinnedFile 'tex2typst-0.6.2.tgz' 'https://registry.npmjs.org/tex2typst/-/tex2typst-0.6.2.tgz' 'db37413fc27a0d2ecafd13f11800a6230f90800aad4bc6ecc198e23b735937e1'

    # BreezeDeus trained Pix2Text MFR 1.5. Strange Lab exported its cached decoder.
    $base = "$hf/breezedeus/pix2text-mfr-1.5/resolve/main"
    $cached = "$hf/strangelab/pix2text-mfr-1.5-onnx-cache/resolve/main"
    Get-PinnedFile 'encoder_model.onnx' "$base/encoder_model.onnx" '080a3f660f08bc9ebcacdd96e34be6b6400f8c7e62d7cd0dd8251badc37f610b'
    Get-PinnedFile 'tokenizer.json' "$base/tokenizer.json" '4ffbeb2143e6a38324bb6111b7a8109530d38a076a8439aa5777535f0a32758a'
    Get-PinnedFile 'decoder_model_merged.onnx' "$cached/decoder_model_merged.onnx" 'bdaca28c930e12a3d1149cac5327047fc3e63f32ea62c3cd88f578b74199662f'

    # PaddleOCR PP-OCRv4, converted to ONNX by RapidOCR. Use the exact
    # character order bundled with the recognition weights for CTC decoding.
    Get-PinnedFile 'ch_rec.onnx' "$hf/SWHL/RapidOCR/resolve/main/PP-OCRv4/ch_PP-OCRv4_rec_infer.onnx" '48fc40f24f6d2a207a2b1091d3437eb3cc3eb6b676dc3ef9c37384005483683b'
    & $node './scripts/make-ch-keys.cjs' '.build/cache/ch_rec.onnx' '.build/cache/ch_keys.txt'
    if ($LASTEXITCODE -ne 0) { throw 'Chinese OCR dictionary extraction failed.' }

    Expand-PinnedFiles 'webview2-1.0.3405.78.nupkg' 'webview' @(
        'lib/net462/Microsoft.Web.WebView2.Core.dll'
        'lib/net462/Microsoft.Web.WebView2.WinForms.dll'
        'runtimes/win-x64/native/WebView2Loader.dll'
    )
    Expand-PinnedFiles 'mathjax-3.2.2.tgz' 'mathjax' @(
        'package/es5/tex-svg.js'
        'package/es5/input/asciimath.js'
        'package/es5/input/tex/extensions/boldsymbol.js'
    )
    Expand-PinnedFiles 'fflate-0.8.2.tgz' 'fflate' 'package/umd/index.js'
    Expand-PinnedFiles 'tex2typst-0.6.2.tgz' 'typst' 'package/dist/tex2typst.min.js'
    Expand-PinnedFiles 'onnxruntime-web-1.22.0.tgz' 'ort' @(
        'package/dist/ort.wasm.min.js'
        'package/dist/ort-wasm-simd-threaded.mjs'
        'package/dist/ort-wasm-simd-threaded.wasm'
    )

    & $node './make-assets.cjs' '.build/generated'
    if ($LASTEXITCODE -ne 0) { throw 'Icon and license generation failed.' }
    & $node './scripts/make-vocab.cjs' '.build/cache/tokenizer.json' '.build/generated/vocab.json'
    if ($LASTEXITCODE -ne 0) { throw 'Vocabulary generation failed.' }

    $build = @(
        '/nologo','/target:winexe','/optimize+','/platform:x64','/codepage:65001','/utf8output'
        '/out:dist\Shishi.exe','/win32icon:.build\generated\app.ico'
        '/r:System.Windows.Forms.dll','/r:System.Drawing.dll','/r:System.Core.dll'
        '/resource:.build\webview\runtimes\win-x64\native\WebView2Loader.dll,WebView2Loader.dll'
    )
    foreach ($name in 'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll') {
        $path = ".build\webview\lib\net462\$name"
        $build += "/r:$path","/resource:$path,$name"
    }

    # Embed an explicit set of resources. No temporary files or test data.
    $resources = @{
        'mathjax.js' = '.build\mathjax\package\es5\tex-svg.js'
        'asciimath.js' = '.build\mathjax\package\es5\input\asciimath.js'
        'boldsymbol.js' = '.build\mathjax\package\es5\input\tex\extensions\boldsymbol.js'
        'fflate.js' = '.build\fflate\package\umd\index.js'
        'typst.js' = '.build\typst\package\dist\tex2typst.min.js'
        'ort.wasm.min.js' = '.build\ort\package\dist\ort.wasm.min.js'
        'ort-wasm-simd-threaded.mjs' = '.build\ort\package\dist\ort-wasm-simd-threaded.mjs'
        'ort-wasm-simd-threaded.wasm' = '.build\ort\package\dist\ort-wasm-simd-threaded.wasm'
        'vocab.json' = '.build\generated\vocab.json'
        'licenses.txt' = '.build\generated\licenses.txt'
        'encoder_model.onnx' = '.build\cache\encoder_model.onnx'
        'decoder_model_merged.onnx' = '.build\cache\decoder_model_merged.onnx'
        'ch_rec.onnx' = '.build\cache\ch_rec.onnx'
        'ch_keys.txt' = '.build\cache\ch_keys.txt'
    }
    foreach ($name in 'app.css','app.js','chinese.js','config.js','import.js','index.html','linear.js','mixed.js','table-export.js','table-ui.js','more.js','ocr.js','photo.js','word.js') {
        $resources[$name] = "assets\$name"
    }
    foreach ($name in ($resources.Keys | Sort-Object)) {
        $build += "/resource:$($resources[$name]),site.$name"
    }
    & $compiler @build 'Shell.cs'
    if ($LASTEXITCODE -ne 0) { throw 'Compiling Shishi.exe failed.' }

    $hash = (Get-FileHash -LiteralPath 'dist/Shishi.exe' -Algorithm SHA256).Hash.ToLowerInvariant()
    Set-Content -LiteralPath 'dist/Shishi.exe.sha256' -Value "$hash  Shishi.exe" -Encoding ascii
    Write-Host "Built dist/Shishi.exe (SHA-256 $hash)"
} finally {
    $env:TEMP = $oldTemp
    $env:TMP = $oldTmp
    Pop-Location
}
