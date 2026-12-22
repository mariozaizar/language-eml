'use strict';

// Atom / Pulsar & Internal
const { CompositeDisposable, Point } = require('atom');
const EMLView = require('./language-eml-view');
const decoders = require('./decoders');
const attachments = require('./attachments');
const deliveryReport = require('./delivery-report');
const anonymizer = require('./anonymizer');
const commentToggle = require('./comment-toggle');
const { EmailSymbolProvider } = require('./outline');
const messageIdLookup = require('./message-id-lookup');
const folding = require('./folding');
const templates = require('./templates');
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

        'language-eml:save-attachment': {
          displayName: 'Email: Save Attachment',
          didDispatch: () => {
            this.exportAttachment();
          },
        },

        'language-eml:see-delivery-report': {
          displayName: 'Email: See Delivery Report',
          didDispatch: () => {
            this.generateDeliveryReport();
          },
        },

        'language-eml:anonymize': {
          displayName: 'Email: Anonymize Email Addresses',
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

        'language-eml:message-outline': {
          displayName: 'Email: Show Message Outline',
          didDispatch: () => {
            this.showMessageOutline();
          },
        },

        'language-eml:goto-message-id': {
          displayName: 'Email: Go to Referenced Message-ID',
          didDispatch: () => {
            this.goToReferencedMessageId();
          },
        },

        'language-eml:fold-headers': {
          displayName: 'Email: Fold Header Blocks',
          didDispatch: () => {
            this.foldEmailRegions('header');
          },
        },

        'language-eml:fold-mime-parts': {
          displayName: 'Email: Fold MIME Parts',
          didDispatch: () => {
            this.foldEmailRegions('mime-part');
          },
        },

        'language-eml:fold-base64': {
          displayName: 'Email: Fold Base64 Blocks',
          didDispatch: () => {
            this.foldEmailRegions('base64');
          },
        },

        'language-eml:unfold-all': {
          displayName: 'Email: Unfold All Email Regions',
          didDispatch: () => {
            this.unfoldAllEmailRegions();
          },
        },

        'language-eml:new-plain-text-email': {
          displayName: 'Email: New Plain-Text Email',
          didDispatch: () => {
            this.createNewEmail('plain');
          },
        },

        'language-eml:new-html-email': {
          displayName: 'Email: New HTML Email',
          didDispatch: () => {
            this.createNewEmail('html');
          },
        },

        'language-eml:new-multipart-email': {
          displayName: 'Email: New Multipart Email',
          didDispatch: () => {
            this.createNewEmail('multipart');
          },
        },
      })
    );

    log('Commands activated');

    this.subscriptions.add(atom.workspace.addOpener((uri) => this.emlOpener(uri)));
    this.subscriptions.add(
      atom.commands.add('atom-workspace', {
        'language-eml:email-preview': {
          displayName: 'Email: Preview Contents',
          didDispatch: () => {
            this.openPane();
          },
        },
      })
    );

    log('Email Preview activated');
  },

  emlOpener(uri) {
    if (typeof uri !== 'string' || !uri.startsWith('eml-preview:')) {
      return undefined;
    }

    try {
      const parsed = new URL(uri);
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

  provideSymbolProvider() {
    return new EmailSymbolProvider({ PointCtor: Point });
  },

  showMessageOutline() {
    const editor = atom.workspace.getActiveTextEditor();
    if (!editor) {
      return;
    }

    const view = atom.views.getView(editor);
    if (view) {
      atom.commands.dispatch(view, 'symbols-view:toggle-file-symbols');
    }
  },

  goToReferencedMessageId() {
    const editor = atom.workspace.getActiveTextEditor();
    if (!editor) {
      return;
    }

    const pos = editor.getCursorBufferPosition();
    const lineText = editor.lineTextForBufferRow(pos.row);
    const extracted = messageIdLookup.extractMessageIdAtPosition(lineText, pos.column);

    if (!extracted) {
      atom.notifications.addWarning(
        'No Message-ID token (<id@domain>) found at cursor or on this line.'
      );
      return;
    }

    const rootDirs =
      atom.project && typeof atom.project.getPaths === 'function' ? atom.project.getPaths() : [];
    const currentFilePath = editor.getPath() || null;

    const matches = messageIdLookup.findMessageIdMatches(extracted.messageId, {
      currentText: editor.getText(),
      currentFilePath,
      rootDirs,
    });

    // Prefer a match on a different line/file than the cursor itself
    const target =
      matches.find((m) => !(m.isCurrentFile && m.line === pos.row)) || matches[0] || null;

    if (!target) {
      atom.notifications.addInfo(
        `No matching message found in workspace for <${extracted.messageId}>.`
      );
      return;
    }

    if (target.isCurrentFile) {
      editor.setCursorBufferPosition([target.line, target.column]);
      editor.scrollToCursorPosition({ center: true });
    } else if (target.filePath) {
      atom.workspace.open(target.filePath, {
        initialLine: target.line,
        initialColumn: target.column,
        searchAllPanes: true,
      });
    }
  },

  foldEmailRegions(kind) {
    const editor = atom.workspace.getActiveTextEditor();
    if (!editor) {
      return;
    }

    const ranges = folding.getFoldingRangesByKind(editor.getText(), kind);
    if (ranges.length === 0) {
      atom.notifications.addInfo(`No foldable ${kind} regions found in this email.`);
      return;
    }

    // Fold innermost / bottom-most ranges first so outer folds stay consistent
    const ordered = [...ranges].sort((a, b) => b.startLine - a.startLine);
    for (const r of ordered) {
      const endLineText = editor.lineTextForBufferRow(r.endLine);
      const endCol = typeof endLineText === 'string' ? endLineText.length : 0;
      editor.foldBufferRange([
        [r.startLine, 0],
        [r.endLine, endCol],
      ]);
    }
  },

  unfoldAllEmailRegions() {
    const editor = atom.workspace.getActiveTextEditor();
    if (!editor || typeof editor.unfoldAll !== 'function') {
      return;
    }
    editor.unfoldAll();
  },

  createNewEmail(templateKey) {
    const content = templates.buildEmailTemplate(templateKey);
    if (!content) {
      return;
    }

    atom.workspace.open('').then((newEditor) => {
      if (!newEditor) {
        return;
      }
      newEditor.setText(content);
      if (atom.grammars) {
        const emlGrammar = atom.grammars.grammarForScopeName('text.eml.basic');
        if (emlGrammar) {
          newEditor.setGrammar(emlGrammar);
        }
      }
      newEditor.setCursorBufferPosition([0, 0]);
    });
  },
};
