'use strict';

const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

class EMLView {
  static deserialize({ filePath }) {
    return new EMLView(filePath);
  }

  constructor(filePath) {
    this.filePath = filePath;
    this.element = document.createElement('div');
    this.element.className = 'language-eml-preview native-key-bindings';
    this.element.setAttribute('tabindex', '-1');
    this.createWebView();
  }

  serialize() {
    return {
      deserializer: 'AtomHtmlPreviewView',
      filePath: this.filePath,
    };
  }

  getElement() {
    return this.element;
  }

  destroy() {
    if (this.element && typeof this.element.remove === 'function') {
      this.element.remove();
    }
  }

  createWebView() {
    this.webview = document.createElement('webview');

    // Not including Sandbox's `allow-scripts` to avoid malicious code from EML files.
    // allow-same-origin: Allows the content to be treated as being from its normal origin.
    this.webview.setAttribute('sandbox', 'allow-same-origin');
    this.webview.setAttribute('style', 'height: 100%; width: 100%;');

    this.element.appendChild(this.webview);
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
