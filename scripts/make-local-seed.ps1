# Build (or rebuild) the local Docker database from the seed dumps.
# Safe to re-run: it drops and recreates only the LOCAL database in the
# spotix-db-local container. It never connects to Supabase.
#
# Needs: docker\seed\public-schema-and-data.sql and docker\seed\auth-data.sql
# (gitignored; copy them from your Supabase backup).
#
# Usage (from the repo root):   .\scripts\make-local-seed.ps1
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

$envFile   = "docker/.env.local"
$container = "spotix-db-local"

foreach ($f in "public-schema-and-data.sql", "auth-data.sql") {
    if (-not (Test-Path "docker/seed/$f")) {
        throw "Missing docker/seed/$f (copy it from your backup first)."
    }
}

if (-not (Test-Path $envFile)) {
    $bytes = New-Object byte[] 16
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $pw = ($bytes | ForEach-Object { $_.ToString("x2") }) -join ""
    $lines = "LOCAL_DB_NAME=spotix", "LOCAL_DB_USER=spotix", "LOCAL_DB_PASSWORD=$pw", "LOCAL_DB_PORT=5433"
    [System.IO.File]::WriteAllText((Join-Path (Get-Location) $envFile), (($lines -join "`n") + "`n"))
    Write-Host "Created $envFile with a generated password."
}

function Invoke-Docker {
    & docker @args
    if ($LASTEXITCODE -ne 0) { throw "docker $($args -join ' ') failed (exit $LASTEXITCODE)" }
}

Write-Host "Starting $container ..."
Invoke-Docker compose --env-file $envFile -f docker-compose.local.yml up -d --wait

try {
    Invoke-Docker exec $container mkdir -p /tmp/seed
    Invoke-Docker cp "docker/seed/." "${container}:/tmp/seed/"
    Invoke-Docker cp "docker/local-auth-stub.sql" "${container}:/tmp/seed/local-auth-stub.sql"
    Invoke-Docker cp "docker/restore-in-container.sh" "${container}:/tmp/seed/restore-in-container.sh"
    Invoke-Docker exec $container sh /tmp/seed/restore-in-container.sh
}
finally {
    & docker exec $container rm -rf /tmp/seed 2>$null | Out-Null
}
