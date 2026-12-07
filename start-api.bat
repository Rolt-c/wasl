@echo off
rem Runs the ASP.NET Core API at http://localhost:5080 (needs the .NET 8 SDK and SQL Server LocalDB).
cd /d "%~dp0"
where dotnet >nul 2>nul || (echo .NET SDK not found. Install the .NET 8 SDK from https://dotnet.microsoft.com/download & pause & exit /b 1)
start "" cmd /c "timeout /t 8 >nul & start http://localhost:5080/swagger"
dotnet run --project src\Wasl.Api
pause
