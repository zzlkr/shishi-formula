#Requires -Version 7.0
# Run after build.ps1. Only test a trusted build: Node executes its embedded scripts.
param([string]$Exe = (Join-Path $PSScriptRoot '../dist/Shishi.exe'))

$ErrorActionPreference = 'Stop'
$assembly = [Reflection.Assembly]::LoadFile((Resolve-Path -LiteralPath $Exe).Path)
$native = 'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll'
$site = @(
    'app.css', 'app.js', 'config.js', 'import.js', 'index.html', 'linear.js', 'more.js', 'ocr.js', 'photo.js', 'word.js'
    'mathjax.js', 'asciimath.js', 'boldsymbol.js', 'fflate.js', 'typst.js', 'licenses.txt'
    'ort.wasm.min.js', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'
    'encoder_model.onnx', 'decoder_model_merged.onnx', 'vocab.json'
)
$expected = $native + ($site | ForEach-Object { "site.$_" })
$diff = Compare-Object -CaseSensitive $expected $assembly.GetManifestResourceNames()
if ($diff) { throw "Unexpected or missing embedded resources: $($diff.InputObject -join ', ')" }

# Extract only known filenames, never arbitrary paths supplied by a manifest.
$dir = New-Item -ItemType Directory -Path (Join-Path $PSScriptRoot ".smoke-$([guid]::NewGuid())")
try {
    foreach ($name in $expected) {
        $stream = $assembly.GetManifestResourceStream($name)
        try {
            if (!$stream.Length) { throw "Empty resource: $name" }
            if ($name.StartsWith('site.')) {
                $output = [IO.File]::Create((Join-Path $dir.FullName $name.Substring(5)))
                try { $stream.CopyTo($output) } finally { $output.Dispose() }
            }
        } finally { $stream.Dispose() }
    }
    Write-Host "OK - $($expected.Count) embedded resources"
    & node (Join-Path $PSScriptRoot 'smoke.cjs') $dir.FullName
    if ($LASTEXITCODE -ne 0) { throw 'Smoke test failed.' }
} finally {
    foreach ($file in $site) { [IO.File]::Delete((Join-Path $dir.FullName $file)) }
    [IO.Directory]::Delete($dir.FullName)
}
