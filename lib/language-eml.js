'use strict';

// Atom / Pulsar & Internal
const { CompositeDisposable } = require('atom');
const EMLView = require('./language-eml-view');
const decoders = require('./decoders');
const attachments = require('./attachments');
const deliveryReport = require('./delivery-report');
const anonymizer = require('./anonymizer');
const commentToggle = require('./comment-toggle');
const { HoverController } = require('./hover-controller');

// Node & External
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const utf8 = require('utf8');
const quotedPrintable = require('quoted-printable');

let atomPanelView = null;

function log(message) {
  if (typeof atom !== 'undefined' && typeof atom.inDevMode === 'function' && atom.inDevMode()) {
    console.log(`EML: ${message}`);
  }
}

module.exports = {
  config: {
    hoverPreviewsEnabled: {
      type: 'boolean',
      default: true,
      title: 'Enable Hover Previews',
      description:
        'Show hover tooltips for Base64 images/text, RFC 2047 encoded-words, and email timestamps.',
    },
  },

  deactivate() {
    log('Deactivated');
    if (this.hoverController) {
      this.hoverController.dispose();
      this.hoverController = null;
    }
    if (this.subscriptions) {
      this.subscriptions.dispose();
    }
  },

  desactivate() {
    this.deactivate();
  },

  activate() {
    this.subscriptions = new CompositeDisposable();
    this.hoverController = new HoverController();
    this.hoverController.start();

    this.subscriptions.add(
      atom.commands.add('atom-workspace', {
        'language-eml:base64-decode': {
          displayName: 'Email: Base64 Decode',
          didDispatch: () => {
            this.convert((text, editor) => this.base64Decode(text, editor));
          },
        },

        'language-eml:base64-encode': {
          displayName: 'Email: Base64 Encode',
          didDispatch: () => {
            this.convert((text) => this.base64Encode(text));
          },
        },

        'language-eml:quoted-printable-decode': {
          displayName: 'Email: Quoted-Printable Decode',
          didDispatch: () => {
            this.convert((text, editor) => this.quotedPrintableDecode(text, editor));
          },
        },

        'language-eml:quoted-printable-encode': {
          displayName: 'Email: Quoted-Printable Encode',
          didDispatch: () => {
            this.convert((text) => this.quotedPrintableEncode(text));
          },
        },

        // Headers with encoded-words (https://www.ietf.org/rfc/rfc2047.txt)
        'language-eml:encoded-words-decode': {
          displayName: 'Email: Encoded-Words Decode',
          didDispatch: () => {
            this.convert((text) => this.decodeEncodedWords(text));
          },
        },

        'language-eml:export-attachment': {
          displayName: 'Email: Export Attachment to File',
          didDispatch: () => {
            this.exportAttachment();
          },
        },

        'language-eml:generate-delivery-report': {
          displayName: 'Email: Generate Delivery Report',
          didDispatch: () => {
            this.generateDeliveryReport();
          },
        },

        'language-eml:anonymize': {
          displayName: 'Email: Anonymize Emails and Names',
          didDispatch: () => {
            this.anonymizeEmail();
          },
        },

        'language-eml:toggle-comment': {
          displayName: 'Email: Toggle Reply Quote / Header Comment',
          didDispatch: () => {
            this.toggleComment();
          },
        },
      })
    );

    log('Commands activated');

    this.subscriptions.add(atom.workspace.addOpener((uri) => this.emlOpener(uri)));
    this.subscriptions.add(
      atom.commands.add('atom-workspace', {
        'language-eml:email-preview': {
          displayName: 'Email: Preview HTML',
          didDispatch: () => {
            this.openPane();
          },
        },
      })
    );

    log('Email Preview activated');
  },

  emlOpener(uri) {
    try {
      const parsed = new URL(uri);
      if (parsed.protocol !== 'eml-preview:') {
        log('This can be used only for EML preview content!');
        return undefined;
      }

      atomPanelView = new EMLView(decodeURI(parsed.pathname || ''));
      return atomPanelView;
    } catch (error) {
      atom.notifications.addWarning(error.reason || error.message);
      return undefined;
    }
  },

  openPane(currentEditor) {
    const editor = currentEditor || atom.workspace.getActiveTextEditor();
    if (!editor) {
      return;
    }

    const grammar = editor.getGrammar();
    const uri = 'eml-preview://file';
    const pane = atom.workspace.paneForURI(uri);

    if (!grammar || grammar.scopeName !== 'text.eml.basic') {
      log('This can be used only with EML files!');
      return;
    }

    if (pane) {
      pane.destroyItem(pane.itemForURI(uri));
    }

    atom.workspace
      .open(uri, { split: 'right', searchAllPanes: true })
      .then(() => {
        if (atomPanelView) {
          atomPanelView.render(editor);
        }
      });
  },

  convert(converter) {
    const editor = atom.workspace.getActiveTextEditor();
    if (!editor) {
      return;
    }

    let selectedText = editor.getSelectedText();
    if (selectedText.length === 0) {
      log('No selected text, taking full editor line');
      editor.moveToFirstCharacterOfLine();
      editor.selectToEndOfLine();
      selectedText = editor.getSelectedText();
    }

    log(`Selected text:\n${selectedText}`);
    const newText = converter(selectedText, editor);

    log('Finished');
    if (typeof newText === 'string') {
      editor.insertText(newText, { select: true });
    }
  },

  quotedPrintableDecode(text, editor) {
    return decoders.quotedPrintableDecode(text, editor);
  },

  quotedPrintableEncode(text) {
    return quotedPrintable.encode(utf8.encode(text));
  },

  base64Decode(text, editor) {
    return decoders.base64Decode(text, editor);
  },

  base64Encode(text) {
    return Buffer.from(text, 'utf8').toString('base64');
  },

  decodeEncodedWords(text) {
    return decoders.decodeEncodedWords(text);
  },

  exportAttachment() {
    const editor = atom.workspace.getActiveTextEditor();
    if (!editor) {
      return;
    }

    const documentText = editor.getText();
    const cursorRow = editor.getCursorBufferPosition().row;
    const selectedText = editor.getSelectedText();
    const extracted = attachments.extractAttachmentFromDocument(
      documentText,
      cursorRow,
      selectedText
    );

    if (!extracted) {
      atom.notifications.addWarning('No valid attachment payload found at cursor or selection.');
      return;
    }

    const editorPath = editor.getPath();
    let defaultDir;
    if (editorPath) {
      defaultDir = path.dirname(editorPath);
    } else {
      const downloadsDir = path.join(os.homedir(), 'Downloads');
      defaultDir = fs.existsSync(downloadsDir) ? downloadsDir : os.tmpdir();
    }

    const defaultPath = attachments.resolveUniqueFilePath(defaultDir, extracted.filename);

    const saveToPath = (destPath) => {
      if (!destPath) {
        return;
      }
      try {
        const savedPath = attachments.saveAttachmentToFile(destPath, extracted.bytes);
        atom.notifications.addSuccess(
          `Saved ${path.basename(savedPath)} (${extracted.bytes.length} bytes)`,
          { detail: savedPath }
        );
      } catch (error) {
        atom.notifications.addError('Failed to save attachment', { detail: error.message });
      }
    };

    if (
      atom.applicationDelegate &&
      typeof atom.applicationDelegate.showSaveDialog === 'function'
    ) {
      let handled = false;
      const onSelected = (dest) => {
        if (handled) {
          return;
        }
        handled = true;
        const chosen = typeof dest === 'string' ? dest : dest && dest.filePath;
        if (chosen) {
          saveToPath(chosen);
        }
      };

      const result = atom.applicationDelegate.showSaveDialog({ defaultPath }, onSelected);
      if (typeof result === 'string') {
        onSelected(result);
      } else if (result && typeof result.then === 'function') {
        result.then(onSelected).catch((error) => {
          atom.notifications.addError('Failed to open save dialog', { detail: error.message });
        });
      }
    } else {
      saveToPath(defaultPath);
    }
  },

  generateDeliveryReport() {
    const editor = atom.workspace.getActiveTextEditor();
    if (!editor) {
      return;
    }

    const markdown = deliveryReport.generateDeliveryReportMarkdown(editor.getText());
    if (!markdown) {
      atom.notifications.addWarning('No Received headers found in this email.');
      return;
    }

    atom.workspace.open('', { split: 'right' }).then((reportEditor) => {
      if (!reportEditor) {
        return;
      }
      reportEditor.setText(markdown);
      if (atom.grammars) {
        const mdGrammar =
          atom.grammars.grammarForScopeName('source.gfm') ||
          atom.grammars.grammarForScopeName('text.md');
        if (mdGrammar) {
          reportEditor.setGrammar(mdGrammar);
        }
      }
    });
  },

  anonymizeEmail() {
    const editor = atom.workspace.getActiveTextEditor();
    if (!editor) {
      return;
    }

    const selectedText = editor.getSelectedText();
    let result;
    if (selectedText.length > 0) {
      result = anonymizer.anonymizeEmailDocument(selectedText);
      if (result.stats.addresses === 0 && result.stats.names === 0) {
        atom.notifications.addInfo('No email addresses or display names found to anonymize.');
        return;
      }
      editor.insertText(result.text, { select: true });
    } else {
      result = anonymizer.anonymizeEmailDocument(editor.getText());
      if (result.stats.addresses === 0 && result.stats.names === 0) {
        atom.notifications.addInfo('No email addresses or display names found to anonymize.');
        return;
      }
      editor.transact(() => {
        editor.setText(result.text);
      });
    }

    atom.notifications.addSuccess(
      `Anonymized ${result.stats.addresses} address(es) and ${result.stats.names} display name(s).`
    );
  },

  toggleComment() {
    const editor = atom.workspace.getActiveTextEditor();
    if (!editor) {
      return;
    }

    const documentText = editor.getText();
    const selection = editor.getLastSelection();
    const range = selection.getBufferRange();
    const selectedText = selection.getText();

    let endRow = range.end.row;
    if (!range.isEmpty() && range.end.column === 0 && endRow > range.start.row) {
      endRow -= 1;
    }

    const result = commentToggle.toggleEmailComment(
      documentText,
      range.start.row,
      endRow,
      selectedText
    );
    editor.transact(() => {
      if (result.mode === 'header-selection') {
        selection.insertText(result.text, { select: true });
      } else {
        const lineEndCol = editor.lineTextForBufferRow(endRow).length;
        editor.setTextInBufferRange(
          [
            [range.start.row, 0],
            [endRow, lineEndCol],
          ],
          result.text
        );
      }
    });
  },
};
