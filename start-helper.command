#!/bin/zsh
set -e
cd "${0:A:h}"
mkdir -p .build
if [[ ! -x .build/ocr-helper ]]; then
  export CLANG_MODULE_CACHE_PATH="$PWD/.build/module-cache"
  mkdir -p "$CLANG_MODULE_CACHE_PATH"
  swiftc -module-cache-path "$CLANG_MODULE_CACHE_PATH" -O ocr-helper.swift -o .build/ocr-helper
fi
.build/ocr-helper
