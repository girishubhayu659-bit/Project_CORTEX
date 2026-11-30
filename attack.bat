@echo off
title CORTEX RED-TEAM EXPLOIT CONSOLE
chcp 65001 >nul
cd /d "D:\demo 1\Project_CORTEX"
python attack.py %*
if "%~1"=="" pause
