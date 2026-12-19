# Atom & Internal
{CompositeDisposable} = require 'atom'
EMLView = require './language-eml-view'
decoders = require './decoders'
attachments = require './attachments'
deliveryReport = require './delivery-report'
anonymizer = require './anonymizer'
commentToggle = require './comment-toggle'
{HoverController} = require './hover-controller'

# Node & External
fs = require 'fs'
os = require 'os'
path = require 'path'
url = require 'url'
utf8 = require 'utf8'
quotedPrintable = require 'quoted-printable'

windows1251 = null
try
  windows1251 = require 'windows-1251'
catch
  windows1251 = null

AtomPanelView = null

module.exports =
  config:
    hoverPreviewsEnabled:
      type: 'boolean'
      default: true
      title: 'Enable Hover Previews'
      description: 'Show hover tooltips for Base64 images/text, RFC 2047 encoded-words, and email timestamps.'

  deactivate: ->
    log "Deactivated"
    @hoverController?.dispose()
    @hoverController = null
    @subscriptions?.dispose()

  desactivate: ->
    @deactivate()

  activate: ->
    @subscriptions = new CompositeDisposable()
    @hoverController = new HoverController()
    @hoverController.start()

    @subscriptions.add atom.commands.add 'atom-workspace',
      'language-eml:base64-decode': =>
        @convert @base64Decode

      'language-eml:base64-encode': =>
        @convert @base64Encode

      'language-eml:quoted-printable-decode': =>
        @convert @quotedPrintableDecode

      'language-eml:quoted-printable-encode': =>
        @convert @quotedPrintableEncode

      # Headers with encoded-words (https://www.ietf.org/rfc/rfc2047.txt)
      'language-eml:encoded-words-decode': =>
        @convert @decodeEncodedWords

      'language-eml:export-attachment': =>
        @exportAttachment()

      'language-eml:generate-delivery-report': =>
        @generateDeliveryReport()

      'language-eml:anonymize': =>
        @anonymizeEmail()

      'language-eml:toggle-comment': =>
        @toggleComment()

      # WIP
      # 'language-eml:saveAsHtml': =>
      #   @saveAsHtml()
      #
      # 'language-eml:copyAsHtml': =>
      #   @copyAsHtml()

    log "Commands activated"

    @subscriptions.add atom.workspace.addOpener(@emlOpener)
    @subscriptions.add atom.commands.add 'atom-workspace',
      'language-eml:email-preview': =>
        @openPane()

    log "Email Preview activated"

  ###############################################################
  emlOpener: (uri) ->
    try
      {protocol, pathName} = url.parse(uri)
      if protocol != 'eml-preview:'
        log 'This can be used only for EML preview content!'
        return

      AtomPanelView = new EMLView(decodeURI(pathName))
      return AtomPanelView

    catch error
      atom.notifications.addWarning error.reason
      return

  openPane: (currentEditor) ->
    if editor = currentEditor || atom.workspace.getActiveTextEditor()
      grammar = editor.getGrammar()
      uri = 'eml-preview://file'
      pane = atom.workspace.paneForURI(uri)

      if grammar.scopeName != 'text.eml.basic'
        log 'This can be used only with EML files!'
        return

      pane.destroyItem(pane.itemForURI(uri)) if pane
      atom.workspace.open(uri, { split: 'right', searchAllPanes: true }).then(() => AtomPanelView.render(editor))

  # WIP
  # copyAsHtml: () ->
  #   uri = 'eml-preview://file'
  #   if pane = atom.workspace.paneForURI(uri)
  #     atom.clipboard.write(pane.getText())
  #
  # saveAsHtml: () ->
  #   uri = 'eml-preview://file'
  #   if pane = atom.workspace.paneForURI(uri)
  #     pane.saveAs()

  ###############################################################
  convert: (converter) ->
    if editor = atom.workspace.getActiveTextEditor()
      selectedText = editor.getSelectedText()

      if selectedText.length == 0
        log "No selected text, taking full editor line"
        editor.moveToFirstCharacterOfLine()
        editor.selectToEndOfLine()
        selectedText = editor.getSelectedText()

      log "Selected text:\n#{selectedText}"
      newText = converter(selectedText, editor)

      log "Finished"
      if typeof newText is 'string'
        editor.insertText(newText, {'select': true})

  quotedPrintableDecode: (text, editor) ->
    decoders.quotedPrintableDecode(text, editor)

  quotedPrintableEncode: (text) ->
    quotedPrintable.encode(utf8.encode(text))

  base64Decode: (text, editor) ->
    decoders.base64Decode(text, editor)

  base64Encode: (text) ->
    new Buffer(text).toString('base64')

  decodeEncodedWords: (text) ->
    decoders.decodeEncodedWords(text)

  exportAttachment: ->
    editor = atom.workspace.getActiveTextEditor()
    return unless editor

    documentText = editor.getText()
    cursorRow = editor.getCursorBufferPosition().row
    selectedText = editor.getSelectedText()
    extracted = attachments.extractAttachmentFromDocument(documentText, cursorRow, selectedText)

    unless extracted
      atom.notifications.addWarning('No valid attachment payload found at cursor or selection.')
      return

    editorPath = editor.getPath()
    if editorPath
      defaultDir = path.dirname(editorPath)
    else
      downloadsDir = path.join(os.homedir(), 'Downloads')
      defaultDir = if fs.existsSync(downloadsDir) then downloadsDir else os.tmpdir()

    defaultPath = attachments.resolveUniqueFilePath(defaultDir, extracted.filename)

    saveToPath = (destPath) ->
      return unless destPath
      try
        savedPath = attachments.saveAttachmentToFile(destPath, extracted.bytes)
        atom.notifications.addSuccess(
          "Saved #{path.basename(savedPath)} (#{extracted.bytes.length} bytes)",
          detail: savedPath
        )
      catch error
        atom.notifications.addError('Failed to save attachment', detail: error.message)

    if typeof atom.applicationDelegate?.showSaveDialog is 'function'
      handled = false
      onSelected = (dest) ->
        return if handled
        handled = true
        chosen = if typeof dest is 'string' then dest else dest?.filePath
        saveToPath(chosen) if chosen

      result = atom.applicationDelegate.showSaveDialog({ defaultPath }, onSelected)
      if typeof result is 'string'
        onSelected(result)
      else if result? and typeof result.then is 'function'
        result.then(onSelected).catch (error) ->
          atom.notifications.addError('Failed to open save dialog', detail: error.message)
    else
      saveToPath(defaultPath)

  generateDeliveryReport: ->
    editor = atom.workspace.getActiveTextEditor()
    return unless editor

    markdown = deliveryReport.generateDeliveryReportMarkdown(editor.getText())
    unless markdown
      atom.notifications.addWarning('No Received headers found in this email.')
      return

    atom.workspace.open('', { split: 'right' }).then (reportEditor) ->
      return unless reportEditor
      reportEditor.setText(markdown)
      if atom.grammars?
        mdGrammar =
          atom.grammars.grammarForScopeName('source.gfm') or
          atom.grammars.grammarForScopeName('text.md')
        reportEditor.setGrammar(mdGrammar) if mdGrammar

  anonymizeEmail: ->
    editor = atom.workspace.getActiveTextEditor()
    return unless editor

    selectedText = editor.getSelectedText()
    if selectedText.length > 0
      result = anonymizer.anonymizeEmailDocument(selectedText)
      if result.stats.addresses == 0 and result.stats.names == 0
        atom.notifications.addInfo('No email addresses or display names found to anonymize.')
        return
      editor.insertText(result.text, { select: true })
    else
      result = anonymizer.anonymizeEmailDocument(editor.getText())
      if result.stats.addresses == 0 and result.stats.names == 0
        atom.notifications.addInfo('No email addresses or display names found to anonymize.')
        return
      editor.transact ->
        editor.setText(result.text)

    atom.notifications.addSuccess(
      "Anonymized #{result.stats.addresses} address(es) and #{result.stats.names} display name(s)."
    )

  toggleComment: ->
    editor = atom.workspace.getActiveTextEditor()
    return unless editor

    documentText = editor.getText()
    selection = editor.getLastSelection()
    range = selection.getBufferRange()
    selectedText = selection.getText()

    endRow = range.end.row
    if not range.isEmpty() and range.end.column == 0 and endRow > range.start.row
      endRow -= 1

    result = commentToggle.toggleEmailComment(documentText, range.start.row, endRow, selectedText)
    editor.transact ->
      if result.mode == 'header-selection'
        selection.insertText(result.text, { select: true })
      else
        lineEndCol = editor.lineTextForBufferRow(endRow).length
        editor.setTextInBufferRange([[range.start.row, 0], [endRow, lineEndCol]], result.text)

#################################################################
# Helper functions

isBase64Encoded = (text) ->
  # FIXME: the current regex doesn't allow multiline base64 strings
  if /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(text)
    true
  else
    false

log = (message) ->
  if atom.inDevMode() || true
    console.log "EML: #{message}"
