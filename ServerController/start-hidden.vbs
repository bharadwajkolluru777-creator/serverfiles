Set WshShell = CreateObject("WScript.Shell") 
WshShell.Run "cmd.exe /c cd ""c:\Users\Bharadwaj\Downloads\Server Files\ServerController"" && node server.js", 0, false
