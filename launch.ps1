# Local launcher. No elevation, services, package installs, or persistent power changes.
param([switch]$Windowed, [switch]$Install, [switch]$ShortcutOnly)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
try {
    $py = $null
    foreach ($name in @('python.exe','py.exe','python3.exe')) {
        $exe = Get-Command $name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        if (-not $exe) { continue }
        $candidate = & $exe.Source -c "import sys, pathlib; print(pathlib.Path(sys.executable).with_name('pythonw.exe')) if sys.version_info >= (3,11) else None" 2>$null
        if ($candidate -and (Test-Path -LiteralPath $candidate)) { $py = $candidate; break }
    }
    if (-not $py) { throw 'Foundry needs Python 3.11 or newer with pythonw.exe on this PC.' }
    $arguments = '-B "' + (Join-Path $PSScriptRoot 'foundry.py') + '"'
    if ($Install -or $ShortcutOnly) {
        $path = Join-Path ([Environment]::GetFolderPath('Desktop')) 'foundry.lnk'
        $shell = New-Object -ComObject WScript.Shell
        $link = $shell.CreateShortcut($path)
        if ((Test-Path -LiteralPath $path) -and $link.Arguments -ne $arguments) {
            throw "A different shortcut already uses $path"
        }
        $link.TargetPath = $py
        $link.WorkingDirectory = $PSScriptRoot
        $link.Arguments = $arguments
        $link.Description = 'Live T3 Code project and agent display'
        $link.IconLocation = (Join-Path $PSScriptRoot 'assets\foundry.ico') + ',0'
        $link.Save()
    }
    if (-not $ShortcutOnly) {
        if ($Windowed) { $arguments += ' --windowed' }
        Start-Process -FilePath $py -WorkingDirectory $PSScriptRoot -ArgumentList $arguments -WindowStyle Hidden
    }
} catch {
    Add-Type -AssemblyName System.Windows.Forms
    [void][System.Windows.Forms.MessageBox]::Show($_.Exception.Message,'foundry')
    exit 1
}
