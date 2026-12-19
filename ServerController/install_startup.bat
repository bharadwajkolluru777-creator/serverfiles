@echo off
color 0b
echo Requesting Administrator privileges to add Server Controller to Startup...
:: Request admin elevation
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo Set UAC = CreateObject^("Shell.Application"^) > "%temp%\getadmin.vbs"
    echo UAC.ShellExecute "%~s0", "", "", "runas", 1 >> "%temp%\getadmin.vbs"
    "%temp%\getadmin.vbs"
    exit /B
)

echo Adding Server Controller to Windows Task Scheduler...
schtasks /create /tn "ServerControllerOnBoot" /tr "wscript.exe \"c:\Users\Bharadwaj\Downloads\Server Files\ServerController\start_hidden.vbs\"" /sc onlogon /rl highest /f

echo.
echo =======================================================
echo DONE!
echo Server Controller will now start automatically in the 
echo background when you log in, completely hidden!
echo.
echo Because it runs with Highest Privileges, the Core Temp 
echo sensor is now unlocked and will display on the dashboard!
echo =======================================================
echo.
pause
