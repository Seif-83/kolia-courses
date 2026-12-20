@echo off
set "LOCAL_PYTHON=%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
if exist "%LOCAL_PYTHON%" (
  "%LOCAL_PYTHON%" update.py
) else (
  py update.py || python update.py
)
pause
