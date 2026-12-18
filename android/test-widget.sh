#!/bin/bash
# Run on the build machine with an emulator attached: draws the widget into pictures
# and opens the app from widget taps. Used by .github/workflows/widget-check.yml.
API=$1
P=az.ruqya.zapis
adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = "1" ]; do sleep 2; done
sleep 20   # newer emulators keep setting themselves up for a while after "boot completed"
# 18.12 (c8): the phone's whole log of this run is kept (logcat-API.txt); a «FATAL EXCEPTION» of the app in any step
# fails the check (fatal-API.txt, see the end). Read in the background so nothing is lost when the log buffer wraps.
adb logcat -G 8M >/dev/null 2>&1 || true
adb logcat -c 2>/dev/null || true
adb logcat -v threadtime > "logcat-$API.txt" 2>/dev/null < /dev/null &
LOGPID=$!
trap 'kill $LOGPID 2>/dev/null || true' EXIT
for i in 1 2 3; do
  adb install -r android/app/build/outputs/apk/debug/app-debug.apk
  sleep 5
  adb shell pm path $P | grep -q package: && break
done
adb shell am start -W -n $P/.MainActivity
sleep 8
adb shell pm path $P || echo "PACKAGE MISSING"
J=$(base64 -w0 android/test-widget.json)
shot() { # name width height density data
  adb shell rm -f /data/data/$P/files/widget_test.png 2>/dev/null
  adb shell "am broadcast -f 32 -n $P/.WidgetTest -a $P.WIDGET_TEST --es b64 '$5' --ei w $2 --ei h $3 --ef density $4"
  sleep 3
  adb exec-out run-as $P cat files/widget_test.png > "$1-$API.png"
}
shot widget 360 380 3.0 "$J"
shot widget-small 250 250 2.0 "$J"
shot widget-big 420 520 2.75 "$J"
shot widget-out 320 340 2.5 "$(printf '{"out":1}' | base64 -w0)"
# owner 23.11: the day and week widgets, sample week of 23–29.11.2026 drawn as if today were 25.11
A=$(base64 -w0 android/test-agenda.json)
shotk() { # name width height density kind off
  adb shell rm -f /data/data/$P/files/widget_test.png 2>/dev/null
  adb shell "am broadcast -f 32 -n $P/.WidgetTest -a $P.WIDGET_TEST --es b64 '$A' --ei w $2 --ei h $3 --ef density $4 --es kind $5 --ei off $6 --es at 2026-11-25"
  sleep 3
  adb exec-out run-as $P cat files/widget_test.png > "$1-$API.png"
}
shotk widget-day 320 250 2.75 day 0
shotk widget-day-small 250 140 2.0 day -2
shotk widget-week 360 420 2.75 week 0
shotk widget-week-small 250 250 2.0 week 0
A=$(sed 's/"t": *"dark"/"t":"sand"/' android/test-agenda.json | base64 -w0); shotk widget-week-sand 360 420 2.75 week 0
shotk widget-day-tomorrow 320 250 2.75 day 1
A=$(printf '{"out":1}' | base64 -w0); shotk widget-week-out 360 420 2.75 week 0
adb shell appwidget grantbind --package $P --user 0 || true
for k in day week; do
  adb shell "am broadcast -f 32 -n $P/.WidgetTest -a $P.WIDGET_BIND_TEST --es kind $k"
  sleep 12
  adb exec-out run-as $P cat files/widget_bind_$k.txt > "bind-$k-$API.txt" 2>/dev/null || true
done
{ echo "day / week widgets (API $API)"
  ok=1
  for f in widget-day widget-day-small widget-week widget-week-small widget-week-sand widget-week-out; do
    s=$(stat -c%s "$f-$API.png" 2>/dev/null || echo 0); echo "$f $s bytes"
    head -c 4 "$f-$API.png" 2>/dev/null | od -An -tx1 | grep -q "89 50 4e 47" || ok=0
    [ "$s" -gt 3000 ] || ok=0
  done
  # 24.11 (evening): two looks — night (default) and sand draw different pictures
  cmp -s widget-week-$API.png widget-week-sand-$API.png && { echo "sand == night (must differ)"; ok=0; }
  for k in day week; do cat "bind-$k-$API.txt"; grep -q "^bound=true" "bind-$k-$API.txt" || ok=0; grep -q "FAIL" "bind-$k-$API.txt" && ok=0; [ "$(grep -c ': ok' "bind-$k-$API.txt")" = "9" ] || ok=0; done
  # the drawing error file, if any (a missing file must not count: «cat: No such file» comes on the same output)
  DE=$(adb shell "run-as $P sh -c 'cat files/widget_test.txt 2>/dev/null'" | tr -d '\r')
  if [ -n "$DE" ]; then echo "drawing error:"; echo "$DE"; ok=0; fi
  [ $ok = 1 ] && echo "PASS: day and week widgets drawn (6 pictures), placed on a real home-screen slot at 6 sizes, ‹ › 300 times, signed out / broken / no data" || echo "FAIL"
} > "agenda-$API.txt"
cat "agenda-$API.txt"
# B-06: the widget applies the app's 7-day sign-out itself. Same data, drawn 1 hour and 8 days after the
# app handed it over: the first shows the month, the second must be the signed-out picture.
U=$(grep -o '"u":[0-9]*' android/test-widget.json | cut -d: -f2)
shotat() { # name now [b64 data]
  adb shell rm -f /data/data/$P/files/widget_test.png 2>/dev/null
  adb shell "am broadcast -f 32 -n $P/.WidgetTest -a $P.WIDGET_TEST --es b64 '${3:-$J}' --ei w 320 --ei h 340 --ef density 2.5 --el now $2"
  sleep 3
  adb exec-out run-as $P cat files/widget_test.png > "$1-$API.png"
}
shotat widget-1h $((U + 3600000))
shotat widget-13h $((U + 691200000))   # 8 days (file name kept)
# R2-7: data handed over just now, but the app was last used 8 days ago ("s") — must be the signed-out picture
JS=$(sed "s/\"u\":$U/\"u\":$U,\"s\":$((U - 691200000))/" android/test-widget.json | base64 -w0)
shotat widget-seen13h $((U + 3600000)) "$JS"
{ echo "B-06 widget sign-out rule, 7 days (API $API)"
  echo "out      $(md5sum < widget-out-$API.png | cut -c1-32)"
  echo "after1h  $(md5sum < widget-1h-$API.png | cut -c1-32)"
  echo "after13h $(md5sum < widget-13h-$API.png | cut -c1-32)"
  echo "seen13h  $(md5sum < widget-seen13h-$API.png | cut -c1-32)"
  if cmp -s widget-13h-$API.png widget-out-$API.png && cmp -s widget-seen13h-$API.png widget-out-$API.png && ! cmp -s widget-1h-$API.png widget-out-$API.png; then echo "PASS: 8 days after the hand-over or after the last use the signed-out picture, 1 h old data the month"; else echo "FAIL"; fi
} > "idle-$API.txt"
cat "idle-$API.txt"
adb exec-out run-as $P cat files/widget_test.txt > "error-$API.txt" 2>/dev/null || true
# Owner 18.11: patients into the phone's contacts. The app's own import (permissions granted like a «Allow» tap),
# twice: the first adds 2 (one without a number, one number already given), the second adds nothing.
adb shell pm grant $P android.permission.READ_CONTACTS || true
adb shell pm grant $P android.permission.WRITE_CONTACTS || true
CJ=$(printf '%s' '[["Test Pasiyent Bir","+994 55 111 22 33"],["Test Iki","0501112244"],["Nomresiz",""],["Bir tekrar","0551112233"]]' | base64 -w0)
cimport() {
  adb shell rm -f /data/data/$P/files/contacts_test.txt 2>/dev/null
  adb shell "am broadcast -f 32 -n $P/.WidgetTest -a $P.CONTACTS_TEST --es b64 '$CJ'" > /dev/null
  sleep 4
  adb exec-out run-as $P cat files/contacts_test.txt 2>/dev/null | tr -d '\r'
}
C1=$(cimport); C2=$(cimport)
CQ=$(adb shell content query --uri content://com.android.contacts/data/phones --projection display_name:data1 2>/dev/null | tr -d '\r')
{ echo "contacts import (API $API)"
  echo "first:  $C1"
  echo "second: $C2"
  echo "$CQ" | grep -E "Test Pasiyent Bir|Test Iki|Bir tekrar|Nomresiz" || true
  if [ "$C1" = "added=2 skipped=2" ] && [ "$C2" = "added=0 skipped=4" ] && echo "$CQ" | grep -q "display_name=Test Pasiyent Bir, data1=+994 55 111 22 33" && echo "$CQ" | grep -q "display_name=Test Iki, data1=0501112244" && ! echo "$CQ" | grep -q "Bir tekrar"; then echo "PASS: names and numbers in the phone's contacts, a number already there is not added twice"; else echo "FAIL"; fi
} > "contacts-$API.txt"
cat "contacts-$API.txt"
# 08.12 (owner): notifications removed. A phone as an older version left it (settings with a token and a patient's
# name, a reminder's alarm, the three channels) is cleaned by the update's cleaning: nothing of it left, done once.
adb shell "am broadcast -f 32 -n $P/.WidgetTest -a $P.CLEANUP_TEST" > /dev/null
sleep 4
CU=$(adb shell "run-as $P sh -c 'cat files/cleanup_test.txt 2>/dev/null'" | tr -d '\r')
CF=$(adb shell "run-as $P sh -c 'ls shared_prefs 2>/dev/null'" | tr -d '\r' | tr '\n' ' ')
CJ=$(adb shell dumpsys jobscheduler 2>/dev/null | tr -d '\r' | grep -ci "notifyjob" || true)
CP=$(adb shell dumpsys package $P 2>/dev/null | tr -d '\r' | grep -cE "POST_NOTIFICATIONS|FOREGROUND_SERVICE|RECEIVE_BOOT_COMPLETED|USE_EXACT_ALARM|WAKE_LOCK" || true)
{ echo "notifications removed (API $API)"
  echo "cleaning: $CU"
  echo "settings files: $CF; old check jobs: $CJ; notification permissions asked: $CP"
  CHOK=1; if [ "$API" -ge 26 ]; then echo "$CU" | grep -q "channels_after=0" || CHOK=0; fi
  if echo "$CU" | grep -q "prefs_left=0 alarm_left=false done=true" && [ "$CHOK" = 1 ] && ! echo "$CF" | grep -q "ruqya.notify.xml" && [ "$CJ" = "0" ] && [ "$CP" = "0" ]; then
    echo "PASS: the old settings (token, names), the alarm and the channels are gone; no notification permission is asked"
  else echo "FAIL"; fi
} > "cleanup-$API.txt"
cat "cleanup-$API.txt"
# 24.11 (owner, evening): two looks — night (#303147, default) and sand (#CEBBA0), chosen in the app (Ayarlar →
# Görünüş → Vidcetin rəngi) and sent as "t". "sand" draws sand; "night", an old "dark", or nothing draws night.
JL=$(sed 's/"u":/"t":"sand","u":/' android/test-widget.json | base64 -w0)
JD=$(sed 's/"u":/"t":"night","u":/' android/test-widget.json | base64 -w0)
JO=$(sed 's/"u":/"t":"dark","u":/' android/test-widget.json | base64 -w0)
shot widget-sand 360 380 3.0 "$JL"
shot widget-night 360 380 3.0 "$JD"
shot widget-olddark 360 380 3.0 "$JO"
shot widget-auto 360 380 3.0 "$J"
shot widget-out-sand 320 340 2.5 "$(printf '{"out":1,"t":"sand"}' | base64 -w0)"
shot widget-out-night 320 340 2.5 "$(printf '{"out":1,"t":"night"}' | base64 -w0)"
{ echo "F-02 widget colour (API $API)"
  for f in sand night olddark auto out-sand out-night; do echo "$f $(md5sum < widget-$f-$API.png | cut -c1-32) $(stat -c%s widget-$f-$API.png) bytes"; done
  if [ -s widget-sand-$API.png ] && [ -s widget-night-$API.png ] && ! cmp -s widget-sand-$API.png widget-night-$API.png && cmp -s widget-auto-$API.png widget-night-$API.png && cmp -s widget-olddark-$API.png widget-night-$API.png && ! cmp -s widget-out-sand-$API.png widget-out-night-$API.png; then echo "PASS: two looks — sand and night differ; no choice or an old one is night"; else echo "FAIL"; fi
} > "theme-$API.txt"
cat "theme-$API.txt"
# A real widget instance, as a home screen would hold it.
adb shell appwidget grantbind --package $P --user 0 || true
adb shell "am broadcast -f 32 -n $P/.WidgetTest -a $P.WIDGET_BIND_TEST --es b64 '$J'"
sleep 15
adb exec-out run-as $P cat files/widget_bind.txt > "bind-$API.txt" 2>/dev/null || true
cat "bind-$API.txt"
# An old month the app no longer keeps on the phone.
shot widget-old 360 380 3.0 "$J" 
adb shell "am broadcast -f 32 -n $P/.WidgetTest -a $P.WIDGET_TEST --es b64 '$J' --ei off -3 --ei w 360 --ei h 380 --ef density 3.0"
sleep 3
adb exec-out run-as $P cat files/widget_test.png > "widget-old-$API.png"
adb shell pm path $P || echo "PACKAGE MISSING"
adb logcat -c
adb shell am start -W -a $P.OPEN -d ruqya://day/2026-11-14 --es what day --es date 2026-11-14 -n $P/.MainActivity
sleep 6
adb shell am start -W -a $P.OPEN -d ruqya://new/ --es what new -n $P/.MainActivity
sleep 4
adb logcat -d | grep -E "FATAL EXCEPTION|E AndroidRuntime" > "crash-$API.txt" || true

# 18.12 (c8): the app's own screen, on old phones (Android 5–7) as on new ones: it starts and shows the app's page,
# turns to landscape and back, is closed by Back (Android 5–11 destroy the screen: onDestroy) and opened again in the
# same process, is stopped and started; the contacts import with the permission taken away gives an error, no crash.
apid() { # the app's process number, or nothing (pidof is missing before Android 7; ps lists all only with -A from 8)
  local p
  p=$(adb shell pidof $P 2>/dev/null | tr -d '\r')
  case "$p" in ''|*[!0-9]*) p=$(adb shell "ps -A 2>/dev/null; ps 2>/dev/null" | tr -d '\r' | awk -v n="$P" '$NF==n{print $2; exit}') ;; esac
  echo "$p"
}
resumed() { adb shell dumpsys activity activities 2>/dev/null | tr -d '\r' | grep "ResumedActivity" | grep -q "$P/.MainActivity"; }
page() { # the WebView's page as Chrome's remote debugging lists it (a debug build is debuggable): url and title
  local p j=""
  p=$(apid)
  [ -n "$p" ] || return 0
  adb forward tcp:9333 "localabstract:webview_devtools_remote_$p" >/dev/null 2>&1 && j=$(curl -s -m 10 http://127.0.0.1:9333/json 2>/dev/null)
  adb forward --remove tcp:9333 >/dev/null 2>&1 || true
  echo "$j" | tr -d '\r' | grep -E '"(title|url)"' | head -4
}
apppage() { echo "$1" | grep -qE '"title": *"[^"]*M(ə|\\u0259)rk(ə|\\u0259)z'; }
{ echo "the app's screen (API $API)"
  ok=1
  WVV=$(adb shell dumpsys package com.google.android.webview 2>/dev/null | tr -d '\r' | grep -m1 versionName)
  [ -n "$WVV" ] || WVV=$(adb shell dumpsys package com.android.webview 2>/dev/null | tr -d '\r' | grep -m1 versionName)
  echo "WebView:$WVV"
  adb shell am force-stop $P
  adb shell am start -W -n $P/.MainActivity > /dev/null
  PG=""
  for i in 1 2 3 4 5 6 7 8 9 10 11 12; do sleep 5; PG=$(page); apppage "$PG" && break; done
  echo "page after start: $PG"
  if apppage "$PG"; then echo "start: the app's page is shown"
  elif [ -z "$PG" ]; then echo "start: page not readable (no WebView debugging socket) — not judged"
  else echo "start: NOT the app's page (offline page? certificate of the site not trusted by this Android?)"; ok=0; fi
  adb exec-out screencap -p > "app-$API.png" 2>/dev/null || true
  resumed && echo "start: on screen" || { echo "start: NOT on screen"; ok=0; }
  # rotation: configChanges keeps the same screen and page (no restart)
  P1=$(apid)
  adb shell settings put system accelerometer_rotation 0
  adb shell settings put system user_rotation 1
  sleep 5
  adb exec-out screencap -p > "app-land-$API.png" 2>/dev/null || true
  adb shell settings put system user_rotation 0
  sleep 4
  P2=$(apid)
  if [ -n "$P1" ] && [ "$P1" = "$P2" ] && resumed; then echo "rotation: same process, still on screen"; else echo "rotation: FAILED ($P1 -> $P2)"; ok=0; fi
  # Back: the page's own history first; Android 5–11 then destroy the screen (onDestroy), 12+ move it to the back
  for i in 1 2 3 4 5 6; do resumed || break; adb shell input keyevent 4; sleep 2; done
  sleep 3
  if resumed; then echo "back: still on screen after 6 × Back"; ok=0; else echo "back: closed"; fi
  P3=$(apid)
  echo "back: process after closing: ${P3:-none}"
  adb shell am start -W -n $P/.MainActivity > /dev/null
  PG=""
  for i in 1 2 3 4 5 6 7 8 9 10 11 12; do sleep 5; PG=$(page); apppage "$PG" && break; done
  if resumed && { apppage "$PG" || [ -z "$PG" ]; }; then echo "reopened after Back: the app's page"; else echo "reopened after Back: FAILED $PG"; ok=0; fi
  adb shell am force-stop $P
  adb shell am start -W -n $P/.MainActivity > /dev/null
  sleep 10
  resumed && echo "stopped and started: on screen" || { echo "stopped and started: NOT on screen"; ok=0; }
  # contacts with the permission taken away (Android 6+; Android 5 gives it at install): an error, not a crash
  if [ "$API" -ge 23 ]; then
    adb shell pm revoke $P android.permission.WRITE_CONTACTS 2>/dev/null || true
    adb shell pm revoke $P android.permission.READ_CONTACTS 2>/dev/null || true
    sleep 2
    # (CJ was reused above for the job count: the list again; a number already in the contacts, so nothing is added)
    CJ=$(printf '%s' '[["Test Iki","0501112244"]]' | base64 -w0)
    CD=$(cimport)
    echo "contacts without permission: $CD"
    echo "$CD" | grep -q "^error java.lang.SecurityException" || ok=0
    adb shell pm grant $P android.permission.READ_CONTACTS 2>/dev/null || true
    adb shell pm grant $P android.permission.WRITE_CONTACTS 2>/dev/null || true
  fi
  [ $ok = 1 ] && echo "PASS: started, the page shown, turned, closed by Back and reopened, stopped and started" || echo "FAIL"
} > "app-$API.txt"
cat "app-$API.txt"

# 18.12 (c8): no crash of the app in any step of this run (Java «FATAL EXCEPTION» or a native crash of its process)
sleep 2
kill $LOGPID 2>/dev/null || true
adb logcat -d -v threadtime >> "logcat-$API.txt" 2>/dev/null || true
{ echo "crashes of $P during the whole check (API $API)"
  FE=$(grep -A3 "FATAL EXCEPTION" "logcat-$API.txt" | grep -c "Process: $P" || true)
  NC=$(grep -c ">>> $P <<<" "logcat-$API.txt" || true)
  AN=$(grep -c "ANR in $P" "logcat-$API.txt" || true)
  echo "java crashes: $FE; native crashes: $NC; not responding (reported only): $AN"
  grep -B2 -A25 "FATAL EXCEPTION" "logcat-$API.txt" | head -150
  if [ "$FE" = "0" ] && [ "$NC" = "0" ] && [ -s "logcat-$API.txt" ]; then echo "PASS: no crash of the app in any step"; else echo "FAIL"; fi
} > "fatal-$API.txt"
cat "fatal-$API.txt"
ls -la *.png *.txt
