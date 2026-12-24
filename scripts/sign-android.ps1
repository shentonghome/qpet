# First build only: .\scripts\sign-android.ps1 -Initialize
# Later releases:   .\scripts\sign-android.ps1
# The secret is encrypted by DPAPI for the current Windows account.
[CmdletBinding()]
param([switch] $Initialize)
$ErrorActionPreference = 'Stop'
$directory = Join-Path $env:LOCALAPPDATA 'QPet\signing'
$key = Join-Path $directory 'qpet-android.p12'
$vault = Join-Path $directory 'qpet-android.dpapi'
$tool = Join-Path $env:JAVA_HOME 'bin\keytool.exe'
if (!(Test-Path -LiteralPath $tool)) { throw 'Set JAVA_HOME to JDK 17.' }
if (!(Test-Path -LiteralPath $env:ANDROID_HOME)) { throw 'Set ANDROID_HOME to the Android SDK.' }
$oldKey = $env:QPET_ANDROID_KEYSTORE
$oldAlias = $env:QPET_ANDROID_ALIAS
$oldSecret = $env:QPET_ANDROID_PASSWORD
try {
    $env:QPET_ANDROID_ALIAS = 'qpet'
    $env:QPET_ANDROID_KEYSTORE = $key
    if ($Initialize) {
        if ((Test-Path -LiteralPath $key) -or (Test-Path -LiteralPath $vault)) {
            throw 'Signing files already exist. Keep them and run again without -Initialize.'
        }
        [System.IO.Directory]::CreateDirectory($directory) | Out-Null
        $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        $bytes = New-Object byte[] 36
        try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
        $env:QPET_ANDROID_PASSWORD = [Convert]::ToBase64String($bytes)
        [Array]::Clear($bytes, 0, $bytes.Length)
        $secure = ConvertTo-SecureString -String $env:QPET_ANDROID_PASSWORD -AsPlainText -Force
        try {
            $protected = ConvertFrom-SecureString -SecureString $secure
            [System.IO.File]::WriteAllText($vault, $protected, [System.Text.Encoding]::ASCII)
        } finally { $secure.Dispose() }
        & $tool -genkeypair -keystore $key -storetype PKCS12 -alias qpet -keyalg RSA -keysize 3072 -validity 12000 -storepass:env QPET_ANDROID_PASSWORD -dname 'CN=QPet, OU=Android, O=QPet'
        if ($LASTEXITCODE -ne 0) { throw 'Key generation failed.' }
        Write-Output "Signing files created in $directory. Make a secure backup."
    } else {
        if (!(Test-Path -LiteralPath $key) -or !(Test-Path -LiteralPath $vault)) {
            throw 'Restore the original signing files. Only use -Initialize before the first release.'
        }
        $secure = ConvertTo-SecureString -String ([System.IO.File]::ReadAllText($vault))
        try {
            $env:QPET_ANDROID_PASSWORD = [System.Net.NetworkCredential]::new('', $secure).Password
        } finally { $secure.Dispose() }
    }
    & node (Join-Path $PSScriptRoot 'android.cjs') --release
    if ($LASTEXITCODE -ne 0) { throw 'Android release build or verification failed.' }
} finally {
    $env:QPET_ANDROID_PASSWORD = $oldSecret
    $env:QPET_ANDROID_KEYSTORE = $oldKey
    $env:QPET_ANDROID_ALIAS = $oldAlias
}
