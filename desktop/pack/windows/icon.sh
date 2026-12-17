#!/bin/sh
set -eu
cd "$(dirname "$0")/../../mac/app"
magick ui/assets/extra/msn-people.png -channel A -evaluate multiply 9.81 +channel -background none -gravity center -resize 236x236 -extent 256x256 -strip -define icon:auto-resize=256,128,64,48,32,24,16 Messenger.ico
