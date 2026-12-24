param([Parameter(Mandatory=$true)][string]$InFile, [Parameter(Mandatory=$true)][string]$OutFile)
$ErrorActionPreference = 'Stop'
$word = $null; $doc = $null; $code = 0
try {
  $word = New-Object -ComObject Word.Application
  $word.Visible = $false
  $word.DisplayAlerts = 0
  $word.AutomationSecurity = 3   # macros never run
  # A dummy password makes a locked file fail at once instead of waiting on a hidden prompt
  $doc = $word.Documents.Open($InFile, $false, $true, $false, 'x')
  $doc.ExportAsFixedFormat($OutFile, 17)
} catch {
  [Console]::Error.WriteLine($_.Exception.Message); $code = 1
} finally {
  if ($doc) { try { $doc.Close(0) } catch {} }
  if ($word) { try { $word.Quit() } catch {}; [void][Runtime.InteropServices.Marshal]::ReleaseComObject($word) }
}
exit $code
