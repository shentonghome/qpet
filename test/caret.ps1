# Windows integration. Run the packaged probe if -Probe points to a distribution.
param([string]$Probe)
$ErrorActionPreference = 'Stop'
if (!$Probe) {
  & node "$PSScriptRoot\..\scripts\build-caret.cjs" --required
  if ($LASTEXITCODE -ne 0) { throw 'Cannot build QPetCaret' }
  $Probe = "$PSScriptRoot\..\build\native\QPetCaret.exe"
}
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

# Some build environments refuse foreground activation. In that case query
# only our own UI thread, never the unrelated foreground application.
$source = Get-Content -Raw "$PSScriptRoot\..\native\QPetCaret.cs"
$playback = Get-Content -Raw "$PSScriptRoot\..\native\Playback.cs"
$source += "`n" + ($playback -replace '(?m)^using [^;]+;', '')
$source = "using System.Collections.Generic;`n" + $source
$source += @'
public static class CaretTest {
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    public static string Sample() { return QPetCaret.Position(GetCurrentThreadId()); }
}
'@
$wpf = Join-Path ([Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory()) 'WPF'
Add-Type -TypeDefinition $source -ReferencedAssemblies @("System.Core.dll","Accessibility.dll","System.Windows.Forms.dll","System.Device.dll","$wpf\UIAutomationTypes.dll","$wpf\UIAutomationClient.dll","$wpf\WindowsBase.dll")

$window = New-Object Windows.Forms.Form
$edit = New-Object Windows.Forms.TextBox
$window.Text = 'QPet caret test'
$window.Size = New-Object Drawing.Size(530,190)
$window.StartPosition = 'CenterScreen'
$edit.Multiline = $true
$edit.Dock = 'Fill'
$edit.Font = New-Object Drawing.Font('Consolas',16)
$window.Controls.Add($edit)
$process = New-Object System.Diagnostics.Process
$info = $process.StartInfo
$info.FileName = (Resolve-Path -LiteralPath $Probe).Path
$info.UseShellExecute = $false
$info.RedirectStandardInput = $true
$info.RedirectStandardOutput = $true
$info.CreateNoWindow = $true
$started = $false
try {
  $started = $process.Start()
  if (!$started) { throw 'Cannot start QPetCaret' }
  $window.Show()
  $window.Activate()
  [void]$edit.Focus()
  [Windows.Forms.Application]::DoEvents()
  $foreground = [CaretTest]::GetForegroundWindow() -eq $window.Handle
  function Measure-Caret($text) {
    $edit.Text = $text
    $edit.Select($edit.TextLength,0)
    $edit.ScrollToCaret()
    [Windows.Forms.Application]::DoEvents()
    if (!$edit.Focused) { throw 'The test edit lost focus' }
    if ($foreground) {
      if ([CaretTest]::GetForegroundWindow() -ne $window.Handle) { throw 'Test window left foreground' }
      $process.StandardInput.WriteLine()
      $read = $process.StandardOutput.ReadLineAsync()
      if (!$read.Wait(1800)) { throw 'Caret probe timed out' }
      $xy = $read.Result
    } else {
      $xy = [CaretTest]::Sample()
    }
    if ($xy -notmatch '^(-?\d+) (-?\d+)$') { throw 'No caret in focused test edit' }
    return @{x=[int]$Matches[1]; y=[int]$Matches[2]}
  }
  $a = Measure-Caret 'Q'
  $b = Measure-Caret 'QPet desktop'
  $c = Measure-Caret "QPet desktop`r`nQ"
  Write-Output "Caret: horizontal delta $($b.x-$a.x), line delta $($c.y-$b.y), return delta $($c.x-$a.x)"
  if ($b.x-$a.x -lt 25 -or $c.y-$b.y -lt 8 -or [math]::Abs($c.x-$a.x) -gt 4) { throw 'Caret did not follow the text' }
  $process.StandardInput.WriteLine('w')
  $sample = $process.StandardOutput.ReadLineAsync()
  if (!$sample.Wait(1800) -or $sample.Result -notmatch '^(?:-|-?\d+ -?\d+) \d+ -?[01]$') { throw 'Invalid scroll summary' }
  $process.StandardInput.Close()
  if (!$process.WaitForExit(2500) -or $process.ExitCode -ne 0) { throw 'Probe did not exit cleanly' }
  if ($foreground) { Write-Output 'Foreground: passed via external helper' }
  else { Write-Output 'Foreground unavailable: tested native UI thread and helper startup/exit separately' }
} finally {
  if ($started -and !$process.HasExited) { $process.Kill() }
  $process.Dispose()
  $window.Dispose()
}
