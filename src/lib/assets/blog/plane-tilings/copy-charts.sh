#!/bin/bash
declare -a imgs=("combined-results" "size-results" "snowflake-results")
for img in "${imgs[@]}"
do
  cp "./python/notebooks/$img.png" "./src/lib/assets/blog/plane-tilings/$img.png"
done
