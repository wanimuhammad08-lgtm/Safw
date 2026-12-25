# Start the per-user MongoDB instance after a reboot.
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:LOCALAPPDATA 'DeenGuide\MongoDB'
$binary = Join-Path $root 'bin\mongod.exe'
if (!(Test-Path -LiteralPath $binary)) {
    throw "Install the MongoDB Community Windows archive in $root first."
}
if (Get-Process -Name mongod -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $binary }) {
    Write-Output 'DeenGuide MongoDB is already running.'
    return
}
$data = Join-Path $root 'data'
New-Item -ItemType Directory -Force -Path $data | Out-Null
$arguments = "--dbpath ""$data"" --logpath ""$root\mongod.log"" --logappend --bind_ip 127.0.0.1 --port 27017 --auth"
$server = Start-Process -FilePath $binary -ArgumentList $arguments -WindowStyle Hidden -PassThru
for ($attempt = 0; $attempt -lt 60; $attempt++) {
    if ($server.HasExited) { throw "MongoDB failed to start. See $root\mongod.log" }
    $probe = [System.Net.Sockets.TcpClient]::new()
    try {
        $probe.Connect('127.0.0.1', 27017)
        Write-Output "MongoDB is listening on 127.0.0.1 (PID $($server.Id))"
        return
    } catch [System.Net.Sockets.SocketException] {
        Start-Sleep -Milliseconds 500
    } finally {
        $probe.Dispose()
    }
}
throw "MongoDB did not respond. See $root\mongod.log"
