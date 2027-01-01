#Requires -Version 7
# Run from a verified site checkout on the signing computer. Does not deploy.
param(
  [Parameter(Mandatory)][string]$AndroidProject,
  [Parameter(Mandatory)][string]$Output,
  [string]$VersionName,
  [int]$VersionCode,
  [string]$Python = "python",
  [string]$Sdk = "$env:LOCALAPPDATA\Android\Sdk",
  [switch]$PlanOnly
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath "$PSScriptRoot/..").Path
$app = (Resolve-Path -LiteralPath $AndroidProject).Path
$folder = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Output)
if ((Test-Path -LiteralPath $folder) -or $folder.StartsWith($root + [IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)) {
  throw 'Use a new output folder outside this repository.'
}
$previous = Get-Content -LiteralPath "$root/downloads/android.json" -Raw | ConvertFrom-Json
$v = [version]$previous.version
if (!$PSBoundParameters.ContainsKey('VersionName')) { $VersionName = "$($v.Major).$($v.Minor).$($v.Build + 1)" }
if (!$PSBoundParameters.ContainsKey('VersionCode')) { $VersionCode = $previous.versionCode + 1 }
if ([version]$VersionName -le $v -or $VersionCode -le $previous.versionCode) { throw 'Increase both Android versions.' }
function Invoke-ReleasePython {
  & $Python -B @args
  if ($LASTEXITCODE) { throw 'Android release verification failed.' }
}
Invoke-ReleasePython "$PSScriptRoot/v2/sync-static.py" --check
Invoke-ReleasePython "$PSScriptRoot/android_release.py" snapshot $folder
& "$app/build.ps1" -Snapshot $folder -VersionName $VersionName -VersionCode $VersionCode -Python $Python -Sdk $Sdk -PlanOnly:$PlanOnly
if ($PlanOnly) { return }
$apk = Join-Path $app "交付/HLGDW-X-$VersionName.apk"
Invoke-ReleasePython "$PSScriptRoot/android_release.py" register $apk --tools "$Sdk/build-tools/37.0.0"
Invoke-ReleasePython "$PSScriptRoot/build-pages.py" "$folder/pages" --apk $apk
Invoke-ReleasePython "$PSScriptRoot/v2/daily/check.py" --dist "$folder/pages"
Write-Output "Prepared $apk and $folder/pages. Verify the preview before production."
