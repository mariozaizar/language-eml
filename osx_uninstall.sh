#!/bin/sh

# Remove package link from Pulsar or Atom packages directory
for DIR in "$HOME/.pulsar/packages" "$HOME/.atom/packages"; do
  PACKAGE_PATH="$DIR/language-eml"
  if [ -L "$PACKAGE_PATH" ] || [ -e "$PACKAGE_PATH" ]; then
    rm "$PACKAGE_PATH" && echo "Removed $PACKAGE_PATH" || echo "Failed to remove $PACKAGE_PATH"
  fi
done
