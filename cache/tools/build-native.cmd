@echo off
call "C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat"
if errorlevel 1 exit /b %errorlevel%
cd /d "C:\Users\leogr\Downloads\Helix Desktop"
set "PYTHON=C:\Users\leogr\AppData\Local\Programs\Python\Python312\python.exe"
set "NODE_GYP_FORCE_PYTHON=C:\Users\leogr\AppData\Local\Programs\Python\Python312\python.exe"
set "npm_config_python=C:\Users\leogr\AppData\Local\Programs\Python\Python312\python.exe"
node "C:\Users\leogr\Downloads\Helix Desktop\node_modules\node-gyp\bin\node-gyp.js" rebuild --directory native --python="C:\Users\leogr\AppData\Local\Programs\Python\Python312\python.exe"