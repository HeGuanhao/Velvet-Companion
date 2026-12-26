$ErrorActionPreference='Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    node tools/icon.js
    if ($LASTEXITCODE) {throw 'Could not generate the icon'}
} finally {Pop-Location}
