@echo off
cd /d "%~dp0"
start "" http://localhost:5179
python serve.py 5179
