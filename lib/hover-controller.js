'use strict';

const { buildHoverPreview } = require('./hover-previews');

const HOVER_DELAY_MS = 250;
const HIDE_GRACE_MS = 150;

function isEmailEditor(editor) {
  if (!editor || typeof editor.getGrammar !== 'function') {
    return false;
  }
  const grammar = editor.getGrammar();
  const scopeName = grammar && typeof grammar.scopeName === 'string' ? grammar.scopeName : '';
  return scopeName === 'text.eml' || scopeName.startsWith('text.eml.');
}

function isHoverEnabled() {
  if (typeof atom === 'undefined' || !atom.config) {
    return true;
  }
  const value = atom.config.get('language-eml.hoverPreviewsEnabled');
  return value !== false;
}

class HoverController {
  constructor() {
    this.editorCleanupMap = new Map();
    this.workspaceSubscription = null;
    this.configSubscription = null;
    this.activeOverlay = null;
    this.disposed = false;
  }

  start() {
    if (typeof atom === 'undefined' || !atom.workspace) {
      return;
    }

    if (atom.config && typeof atom.config.onDidChange === 'function') {
      this.configSubscription = atom.config.onDidChange(
        'language-eml.hoverPreviewsEnabled',
        ({ newValue }) => {
          if (newValue === false) {
            this.hideOverlay();
          }
        }
      );
    }

    this.workspaceSubscription = atom.workspace.observeTextEditors((editor) => {
      this.attachToEditor(editor);
    });
  }

  attachToEditor(editor) {
    if (this.disposed || !editor || this.editorCleanupMap.has(editor)) {
      return;
    }

    const editorElement =
      typeof atom !== 'undefined' && atom.views && typeof atom.views.getView === 'function'
        ? atom.views.getView(editor)
        : null;
    if (!editorElement) {
      return;
    }

    let hoverTimer = null;
    let hideTimer = null;
    let isPointerOverTooltip = false;

    const clearHoverTimer = () => {
      if (hoverTimer !== null) {
        clearTimeout(hoverTimer);
        hoverTimer = null;
      }
    };

    const clearHideTimer = () => {
      if (hideTimer !== null) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }
    };

    const scheduleHide = () => {
      clearHoverTimer();
      clearHideTimer();
      hideTimer = setTimeout(() => {
        hideTimer = null;
        if (!isPointerOverTooltip) {
          this.hideOverlay(editor);
        }
      }, HIDE_GRACE_MS);
    };

    const showForEvent = (event) => {
      if (this.disposed || !isHoverEnabled() || !isEmailEditor(editor)) {
        this.hideOverlay(editor);
        return;
      }

      const component = editorElement.component;
      if (!component || typeof component.screenPositionForMouseEvent !== 'function') {
        return;
      }

      let bufferPos;
      try {
        const screenPos = component.screenPositionForMouseEvent(event);
        if (!screenPos) {
          return;
        }
        bufferPos = editor.bufferPositionForScreenPosition(screenPos);
      } catch {
        return;
      }

      if (!bufferPos || typeof bufferPos.row !== 'number' || typeof bufferPos.column !== 'number') {
        return;
      }

      // Skip re-rendering if pointer is still inside the active preview range
      if (
        this.activeOverlay &&
        this.activeOverlay.editor === editor &&
        this.activeOverlay.range &&
        bufferPos.row >= this.activeOverlay.range.start.row &&
        bufferPos.row <= this.activeOverlay.range.end.row &&
        bufferPos.column >= this.activeOverlay.range.start.column &&
        bufferPos.column <= this.activeOverlay.range.end.column
      ) {
        return;
      }

      const preview = buildHoverPreview(editor.getText(), bufferPos.row, bufferPos.column);
      if (!preview) {
        this.hideOverlay(editor);
        return;
      }

      this.showOverlay(editor, preview, {
        onMouseEnter: () => {
          isPointerOverTooltip = true;
          clearHideTimer();
        },
        onMouseLeave: () => {
          isPointerOverTooltip = false;
          scheduleHide();
        },
      });
    };

    const onMouseMove = (event) => {
      if (!isHoverEnabled() || !isEmailEditor(editor)) {
        return;
      }
      clearHoverTimer();
      clearHideTimer();
      hoverTimer = setTimeout(() => {
        hoverTimer = null;
        showForEvent(event);
      }, HOVER_DELAY_MS);
    };

    const onMouseLeave = () => {
      scheduleHide();
    };

    const onImmediateHide = () => {
      clearHoverTimer();
      clearHideTimer();
      isPointerOverTooltip = false;
      this.hideOverlay(editor);
    };

    const onKeyDown = (event) => {
      if (event && event.key === 'Escape') {
        onImmediateHide();
      }
    };

    editorElement.addEventListener('mousemove', onMouseMove);
    editorElement.addEventListener('mouseleave', onMouseLeave);
    editorElement.addEventListener('wheel', onImmediateHide, { passive: true });
    editorElement.addEventListener('keydown', onKeyDown);

    const disposables = [];
    if (typeof editor.onDidChange === 'function') {
      disposables.push(editor.onDidChange(onImmediateHide));
    }
    if (typeof editor.onDidChangeGrammar === 'function') {
      disposables.push(editor.onDidChangeGrammar(onImmediateHide));
    }
    if (typeof editorElement.onDidChangeScrollTop === 'function') {
      disposables.push(editorElement.onDidChangeScrollTop(onImmediateHide));
    }

    const cleanup = () => {
      clearHoverTimer();
      clearHideTimer();
      isPointerOverTooltip = false;
      this.hideOverlay(editor);

      editorElement.removeEventListener('mousemove', onMouseMove);
      editorElement.removeEventListener('mouseleave', onMouseLeave);
      editorElement.removeEventListener('wheel', onImmediateHide);
      editorElement.removeEventListener('keydown', onKeyDown);

      for (const d of disposables) {
        if (d && typeof d.dispose === 'function') {
          d.dispose();
        }
      }
      this.editorCleanupMap.delete(editor);
    };

    if (typeof editor.onDidDestroy === 'function') {
      disposables.push(editor.onDidDestroy(cleanup));
    }

    this.editorCleanupMap.set(editor, cleanup);
  }

  showOverlay(editor, preview, handlers = {}) {
    this.hideOverlay();

    if (typeof document === 'undefined' || typeof editor.markBufferRange !== 'function') {
      return;
    }

    const container = document.createElement('div');
    container.className = 'language-eml-hover-overlay native-key-bindings';
    container.setAttribute('tabindex', '-1');
    container.innerHTML = preview.html;

    if (handlers.onMouseEnter) {
      container.addEventListener('mouseenter', handlers.onMouseEnter);
    }
    if (handlers.onMouseLeave) {
      container.addEventListener('mouseleave', handlers.onMouseLeave);
    }

    const bufferRange = [
      [preview.range.start.row, preview.range.start.column],
      [preview.range.end.row, preview.range.end.column],
    ];
    const marker = editor.markBufferRange(bufferRange, { invalidate: 'touch' });
    const decoration = editor.decorateMarker(marker, {
      type: 'overlay',
      item: container,
      position: 'tail',
      avoidOverflow: true,
    });

    this.activeOverlay = {
      editor,
      marker,
      decoration,
      container,
      range: preview.range,
      handlers,
    };
  }

  hideOverlay(targetEditor = null) {
    if (!this.activeOverlay) {
      return;
    }
    if (targetEditor && this.activeOverlay.editor !== targetEditor) {
      return;
    }

    const { marker, decoration, container, handlers } = this.activeOverlay;
    if (container && handlers) {
      if (handlers.onMouseEnter) {
        container.removeEventListener('mouseenter', handlers.onMouseEnter);
      }
      if (handlers.onMouseLeave) {
        container.removeEventListener('mouseleave', handlers.onMouseLeave);
      }
    }
    if (decoration && typeof decoration.destroy === 'function') {
      decoration.destroy();
    }
    if (marker && typeof marker.destroy === 'function') {
      marker.destroy();
    }
    this.activeOverlay = null;
  }

  dispose() {
    this.disposed = true;
    this.hideOverlay();

    for (const cleanup of [...this.editorCleanupMap.values()]) {
      cleanup();
    }
    this.editorCleanupMap.clear();

    if (this.workspaceSubscription && typeof this.workspaceSubscription.dispose === 'function') {
      this.workspaceSubscription.dispose();
    }
    this.workspaceSubscription = null;

    if (this.configSubscription && typeof this.configSubscription.dispose === 'function') {
      this.configSubscription.dispose();
    }
    this.configSubscription = null;
  }
}

module.exports = {
  HoverController,
  isEmailEditor,
};
