param(
    [switch]$InstallDeps,
    [switch]$EnableAutostart,
    [switch]$DisableAutostart,
    [switch]$Public,
    [switch]$Startup
)
$ErrorActionPreference = 'Stop'
$dist = 'FreeTrack'
$task = 'FreeTrack'
$state = Join-Path $env:ProgramData 'FreeTrack'
if ($Public -and -not $EnableAutostart) { throw '-Public требует -EnableAutostart.' }
if ($env:PROCESSOR_ARCHITECTURE -ne 'AMD64') { throw 'Нужна Windows x86-64 с поддержкой WSL 2 и виртуализации.' }
function Invoke-Wsl { & wsl.exe @args; if ($LASTEXITCODE -ne 0) { throw "Ошибка WSL: $($args -join ' ')" } }
function Require-Admin {
    if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'Запустите PowerShell от имени администратора.' }
}
function Remove-Network {
    if (Test-Path "$state\public") {
        foreach ($port in 80,443) {
            & netsh.exe interface portproxy delete v4tov4 listenaddress=0.0.0.0 listenport=$port | Out-Null
            # Отсутствующий проброс допустим после частичной настройки.
        }
        Get-NetFirewallRule -Name 'FreeTrack-HTTP','FreeTrack-HTTPS' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
        Remove-Item "$state\public"
    }
}
if ($DisableAutostart) {
    Require-Admin
    Unregister-ScheduledTask -TaskName $task -Confirm:$false -ErrorAction SilentlyContinue
    Remove-Network
    Write-Host 'Автозапуск и управляемый проброс отключены; данные и контейнеры сохранены.'
    exit
}
if ($Startup) {
    Require-Admin
    $keeper = Start-Process -FilePath wsl.exe -ArgumentList '-d', $dist, '-u', 'root', '--', 'sleep', 'infinity' -PassThru -WindowStyle Hidden
    while ($true) {
        if ($keeper.HasExited) { throw 'Процесс WSL завершился.' }
        Invoke-Wsl -d $dist -u root -- systemctl start freetrack.service
        if (Test-Path "$state\public") {
            $address = (& wsl.exe -d $dist -u root -- hostname -I).Trim().Split(' ', [StringSplitOptions]::RemoveEmptyEntries)[0]
            if ($LASTEXITCODE -ne 0 -or $address -notmatch '^\d{1,3}(\.\d{1,3}){3}$') { throw 'Не удалось определить IPv4-адрес WSL.' }
            foreach ($port in 80,443) {
                & netsh.exe interface portproxy set v4tov4 listenaddress=0.0.0.0 listenport=$port connectaddress=$address connectport=$port | Out-Null
                if ($LASTEXITCODE -ne 0) { throw "Не удалось обновить проброс порта $port." }
            }
        }
        Start-Sleep -Seconds 30
    }
}
if (-not (Get-Command wsl.exe -ErrorAction SilentlyContinue)) { throw 'Для установки WSL нужна поддерживаемая Windows с wsl.exe.' }
$distros = @((& wsl.exe --list --quiet) -replace "`0", '' | ForEach-Object { $_.Trim() })
if ($distros -notcontains $dist) {
    Require-Admin
    Write-Host 'Установка выделенной Ubuntu в WSL 2. При запросе перезагрузите Windows, завершите первичную настройку Linux и повторите эту команду.'
    & wsl.exe --install -d Ubuntu --name $dist
    if ($LASTEXITCODE -ne 0) { throw 'Не удалось установить Ubuntu WSL. Проверьте поддержку WSL и повторите после перезагрузки.' }
    exit
}
$version = (& wsl.exe --list --verbose) -replace "`0", ''
if (-not ($version | Where-Object { $_ -match '^\s*\*?\s*FreeTrack\s+\S+\s+2\s*$' })) { throw 'Дистрибутив FreeTrack должен работать в WSL 2: wsl --set-version FreeTrack 2.' }
Invoke-Wsl -d $dist --exec bash -lc 'test "$(id -u)" != 0 && test -d "$HOME"' 
Invoke-Wsl -d $dist --cd "$PSScriptRoot" --exec bash -lc 'set -eu; target="$HOME/.local/share/freetrack"; mkdir -p "$target"; tar --exclude=.git --exclude=.secrets --exclude=.env --exclude=node_modules --exclude=.venv -cf - . | tar -xf - -C "$target"; cd "$target"; if [ "$1" = deps ]; then ./install.sh --install-deps; else ./install.sh; fi' bash $(if ($InstallDeps) { 'deps' } else { 'existing' })
if ($EnableAutostart) {
    Require-Admin
    if ($Public) { Invoke-Wsl -d $dist --exec bash -lc 'cd "$HOME/.local/share/freetrack"; sh ./ops/validate-network.sh --public' }
    Invoke-Wsl -d $dist --exec bash -lc 'test "$(ps -p 1 -o comm=)" = systemd || { echo "Включите systemd в /etc/wsl.conf и перезапустите WSL." >&2; exit 1; }; cd "$HOME/.local/share/freetrack"; ./ops/autostart.sh enable'
    $credential = Get-Credential -UserName ([Security.Principal.WindowsIdentity]::GetCurrent().Name) -Message 'Учётная запись владельца WSL для запуска задачи без входа'
    if (-not $credential -or $credential.UserName -ne [Security.Principal.WindowsIdentity]::GetCurrent().Name) { throw 'Укажите текущую учётную запись владельца WSL.' }
    New-Item -ItemType Directory -Force -Path $state | Out-Null
    & icacls.exe $state /inheritance:r /grant:r '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Не удалось защитить каталог задачи.' }
    Copy-Item $PSCommandPath "$state\install.ps1" -Force
    if ($Public) {
        if (-not (Test-Path "$state\public")) {
        foreach ($port in 80,443) {
            $existing = & netsh.exe interface portproxy show v4tov4
            if (($existing | Out-String) -match "(?m)^\s*0\.0\.0\.0\s+$port\s+") { throw "Порт $port уже занят пробросом; удалите конфликт вручную." }
        }
        Set-Content "$state\public" 'managed' -Encoding ASCII
        foreach ($port in 80,443) {
            & netsh.exe interface portproxy add v4tov4 listenaddress=0.0.0.0 listenport=$port connectaddress=127.0.0.1 connectport=$port | Out-Null
            if ($LASTEXITCODE -ne 0) { throw "Не удалось создать проброс порта $port; выполните -DisableAutostart для очистки." }
            $name = if ($port -eq 80) { 'FreeTrack-HTTP' } else { 'FreeTrack-HTTPS' }
            New-NetFirewallRule -Name $name -DisplayName $name -Direction Inbound -Action Allow -Protocol TCP -LocalPort $port | Out-Null
        }
        }
    } else { Remove-Network }
    $action = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -Argument "-NoProfile -File `"$state\install.ps1`" -Startup"
    $trigger = New-ScheduledTaskTrigger -AtStartup
    $settings = New-ScheduledTaskSettingsSet -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero)
    Register-ScheduledTask -TaskName $task -Action $action -Trigger $trigger -Settings $settings -User $credential.UserName -Password $credential.GetNetworkCredential().Password -RunLevel Highest -Force | Out-Null
    Start-ScheduledTask -TaskName $task
    Write-Host 'Задача FreeTrack зарегистрирована. После изменения конфигурации повторите -EnableAutostart.'
}
Write-Host 'Данные и конфигурация находятся в ~/.local/share/freetrack внутри FreeTrack WSL.'
if (-not $EnableAutostart) {
    Write-Host 'Стек запущен. При первом запуске задайте пароль в WSL: cd ~/.local/share/freetrack && docker compose exec app python -m freetrack.cli set-password'
}
