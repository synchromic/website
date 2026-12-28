#!/bin/bash
declare -a imgs=("combined-results" "size-results" "snowflake-results")
for img in "${imgs[@]}"
do
  cp "./python/notebooks/$img.png" "./src/lib/assets/blog/plane-tilings/$img.png"
  ./src/lib/assets/convert.sh "./src/lib/assets/blog/plane-tilings/$img.png"
  rm "./src/lib/assets/blog/plane-tilings/$img.png"
done
