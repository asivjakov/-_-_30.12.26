#!/bin/bash
# Установить приложение на эмулятор, пройтись по экранам и снять скриншоты
APP=com.mygames.neoglyadyvaysya
mkdir -p shots
shot() { adb exec-out screencap -p > "shots/$1.png"; }
# Нажать на элемент с таким текстом
tap() {
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
  adb pull /sdcard/ui.xml shots/ui.xml > /dev/null 2>&1
  xy=$(python3 - "$1" <<'P'
import re,sys
t=open('shots/ui.xml',encoding='utf-8').read()
for n in re.findall(r'<node[^>]*>',t):
    s=' '.join(re.findall(r'(?:text|content-desc)="([^"]*)"',n))
    if sys.argv[1].lower() in s.lower():
        a=list(map(int,re.findall(r'\d+',re.search(r'bounds="([^"]*)"',n)[1])))
        if a[2]>a[0] and a[3]>a[1]: print((a[0]+a[2])//2,(a[1]+a[3])//2);break
P
)
  echo "tap '$1' -> ${xy:-НЕТ}"
  [ -n "$xy" ] && adb shell input tap $xy
}
adb install ne-oglyadyvaysya.apk
adb logcat -c
adb shell settings put secure immersive_mode_confirmations confirmed
adb shell am start -W -n $APP/.MainActivity
sleep 40; shot 1-start
tap 'Открыть сундук'; sleep 6; shot 2-chest
tap 'Дальше'; sleep 3; shot 3-menu
tap 'Магазин'; sleep 3; tap 'Сундуки'; sleep 3; shot 4-shop
tap 'Смотреть рекламу'; sleep 9; shot 5-ad; sleep 28; shot 6-after-ad
adb shell input keyevent BACK; sleep 3; shot 7-back
tap 'Бежать'; sleep 2; shot 8-run
adb shell input swipe 540 1300 200 1300 80; sleep 1; shot 9-run
adb shell input keyevent BACK; sleep 2; shot 10-pause
adb shell am force-stop $APP; sleep 2; adb shell am start -W -n $APP/.MainActivity; sleep 40; shot 11-restart
adb shell dumpsys package com.google.android.webview | grep versionName | head -1
adb logcat -d > shots/log.txt
grep -E "Game *:|FATAL|AndroidRuntime" shots/log.txt | head -60
