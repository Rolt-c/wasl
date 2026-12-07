@echo off
rem Runs the C# tests and, if Node is installed, the JavaScript tests.
cd /d "%~dp0"
dotnet test Wasl.sln
where node >nul 2>nul && node --test tests\js\routing.test.mjs
pause
