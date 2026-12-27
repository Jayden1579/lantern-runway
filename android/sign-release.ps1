param(
  [Parameter(Mandatory = $true)][string]$Version
)

$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\build-tools\35.0.1;$env:ANDROID_HOME\platform-tools;$env:Path"

$expectedFp = 'b01c51d12948d2f7f7a0a1a3e566b7758b7c2c8d48c1827bd1d5044b4964d0b3'
$signDir = Join-Path $env:LOCALAPPDATA 'LanternRunway\signing'
$ks = Join-Path $signDir 'lantern-signing.p12'
$dpapi = Join-Path $signDir 'signing.dpapi'

if (!(Test-Path $ks) -or !(Test-Path $dpapi)) {
  throw "Existing signing key not found in $signDir. Refusing to generate a replacement key."
}

$root = Split-Path -Parent $PSScriptRoot
$unsigned = Join-Path $PSScriptRoot 'app\build\outputs\apk\release\app-release-unsigned.apk'
if (!(Test-Path $unsigned)) { throw "Unsigned APK not found: $unsigned" }

$outDir = Join-Path $root 'release'
New-Item -ItemType Directory -Force $outDir | Out-Null
$aligned = Join-Path $outDir "LanternRunway-$Version-aligned.apk"
$signed = Join-Path $outDir "LanternRunway-$Version.apk"

Add-Type -AssemblyName System.Security
$dec = [System.Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($dpapi), $null, [System.Security.Cryptography.DataProtectionScope]::CurrentUser)
$pass = [Text.Encoding]::UTF8.GetString($dec)

& zipalign -f 4 $unsigned $aligned
if ($LASTEXITCODE -ne 0) { throw 'zipalign failed' }

$env:LANTERN_KS_PASS = $pass
& apksigner.bat sign --ks $ks --ks-type PKCS12 --ks-key-alias lantern --ks-pass env:LANTERN_KS_PASS --key-pass env:LANTERN_KS_PASS --v4-signing-enabled false --out $signed $aligned
$rc = $LASTEXITCODE
Remove-Item Env:LANTERN_KS_PASS -ErrorAction SilentlyContinue
$pass = $null
Remove-Item $aligned -Force -ErrorAction SilentlyContinue
if ($rc -ne 0) { throw "apksigner failed ($rc)" }

$cert = & apksigner.bat verify --verbose --print-certs $signed
if ($LASTEXITCODE -ne 0 -or !($cert -match "certificate SHA-256 digest: $expectedFp")) {
  throw 'Signer verification mismatch'
}
& zipalign -c 4 $signed
if ($LASTEXITCODE -ne 0) { throw 'zipalign verification failed' }

$sha256 = (Get-FileHash -LiteralPath $signed -Algorithm SHA256).Hash.ToLowerInvariant()
Write-Output "Signed: $signed"
Write-Output "SHA-256 $sha256"
