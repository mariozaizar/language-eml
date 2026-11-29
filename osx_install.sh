#!/bin/sh

# Determine editor package directory: check for Pulsar or Atom
if [ -d "$HOME/.pulsar" ] || command -v ppm >/dev/null 2>&1; then
  INSTALL_PATH="$HOME/.pulsar/packages"
  PKG_MGR="ppm"
elif [ -d "$HOME/.atom" ] || command -v apm >/dev/null 2>&1; then
  INSTALL_PATH="$HOME/.atom/packages"
  PKG_MGR="apm"
else
  INSTALL_PATH="$HOME/.pulsar/packages"
  PKG_MGR="ppm"
fi

PACKAGE_PATH="$INSTALL_PATH/language-eml"

mkdir -p "$INSTALL_PATH"
if [ -L "$PACKAGE_PATH" ] || [ -e "$PACKAGE_PATH" ]; then
  echo "Target already exists at $PACKAGE_PATH"
else
  ln -siv "$PWD" "$PACKAGE_PATH" && echo "Successfully linked $PWD to $PACKAGE_PATH"
fi

if command -v npm >/dev/null 2>&1; then
  npm install
fi

if command -v "$PKG_MGR" >/dev/null 2>&1; then
  "$PKG_MGR" rebuild
fi
