'use strict';

const { $, ScrollView } = require('atom-space-pen-views');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

class EMLView extends ScrollView {
  static serialize() {
    return {
      deserializer: 'AtomHtmlPreviewView',
      filePath: this.filePath,
    };
  }

  static deserialize({ filePath }) {
    return new EMLView(filePath);
  }

  static content() {
    return EMLView.div({ class: 'language-eml-preview native-key-bindings', tabindex: -1 });
  }

  constructor(filePath) {
    super();
    this.filePath = filePath;
    atom.deserializers.add(this);
    this.createWebView();
  }

  createWebView() {
    this.webview = document.createElement('webview');

    // Not including Sandbox's `allow-scripts` to avoid malicious code from EML files.
    // allow-same-origin: Allows the content to be treated as being from its normal origin.
    this.webview.setAttribute('sandbox', 'allow-same-origin');
    this.webview.setAttribute('style', 'height: 100%;');

    this.append($(this.webview));
  }

  renderHTML(TextEditor, done) {
    const file = path.resolve(path.join(os.tmpdir(), `${TextEditor.getTitle()}.html`));

    let selectedText = TextEditor.getSelectedText();
    if (selectedText.length === 0) {
      const html = TextEditor.getText().match(/<html[\s\S]*<\/html>/);

      if (html) {
        selectedText = html[0];
      } else {
        atom.notifications.addWarning('No HTML found in this Email', {
          detail: 'Try selecting the HTML body first.',
        });
        selectedText =
          '<b>No HTML found in this Email.</b><br><i>Try selecting the HTML body first.</i>';
      }
    }

    fs.writeFile(file, selectedText, (error) => {
      if (error) {
        atom.notifications.addWarning(error.reason || error.message);
        throw error;
      }

      done(file);
    });
  }

  render(TextEditor) {
    this.renderHTML(TextEditor, (file) => {
      try {
        this.webview.src = file;
      } catch (error) {
        atom.notifications.addWarning(error.reason || error.message);
      }
    });
  }

  getTitle() {
    return 'Email Preview';
  }

  getURI() {
    return 'eml-preview://file';
  }
}

module.exports = EMLView;
