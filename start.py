import webbrowser
import subprocess
import time
import os

os.chdir(os.path.dirname(os.path.abspath(__file__)))
subprocess.Popen(['python', 'app.py'])
time.sleep(2)
webbrowser.open('http://localhost:5000')
