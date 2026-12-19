Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "c:\Users\Bharadwaj\Downloads\Server Files\ServerController"
WshShell.Run "node server.js", 0, False
