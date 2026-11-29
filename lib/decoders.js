'use strict';

const quotedPrintable = require('quoted-printable');
const utf8 = require('utf8');

let windows1251 = null;
try {
  windows1251 = require('windows-1251');
} catch {
  windows1251 = null;
}

const ENCODING_ALIASES = {
  'utf8': 'utf-8',
  'utf-8': 'utf-8',
  'windows1250': 'windows-1250',
  'windows-1250': 'windows-1250',
  'windows1251': 'windows-1251',
  'windows-1251': 'windows-1251',
  'windows1252': 'windows-1252',
  'windows-1252': 'windows-1252',
  'windows1253': 'windows-1253',
  'windows-1253': 'windows-1253',
  'windows1254': 'windows-1254',
  'windows-1254': 'windows-1254',
  'windows1255': 'windows-1255',
  'windows-1255': 'windows-1255',
  'windows1256': 'windows-1256',
  'windows-1256': 'windows-1256',
  'windows1257': 'windows-1257',
  'windows-1257': 'windows-1257',
  'windows1258': 'windows-1258',
  'windows-1258': 'windows-1258',
  'cp1251': 'windows-1251',
  'cp1252': 'windows-1252',
  'iso88591': 'iso-8859-1',
  'iso-8859-1': 'iso-8859-1',
  'iso88592': 'iso-8859-2',
  'iso-8859-2': 'iso-8859-2',
  'iso88595': 'iso-8859-5',
  'iso-8859-5': 'iso-8859-5',
  'iso88597': 'iso-8859-7',
  'iso-8859-7': 'iso-8859-7',
  'iso88598': 'iso-8859-8',
  'iso-8859-8': 'iso-8859-8',
  'iso88599': 'iso-8859-9',
  'iso-8859-9': 'iso-8859-9',
  'iso885915': 'iso-8859-15',
  'iso-8859-15': 'iso-8859-15',
  'latin1': 'iso-8859-1',
  'koi8r': 'koi8-r',
  'koi8-r': 'koi8-r',
  'koi8u': 'koi8-u',
  'koi8-u': 'koi8-u',
  'shiftjis': 'shift_jis',
  'shift_jis': 'shift_jis',
  'sjis': 'shift_jis',
  'eucjp': 'euc-jp',
  'euc-jp': 'euc-jp',
  'euckr': 'euc-kr',
  'euc-kr': 'euc-kr',
  'gb2312': 'gbk',
  'gbk': 'gbk',
  'gb18030': 'gb18030',
  'big5': 'big5'
};

function normalizeEncoding(charset) {
  if (!charset) return 'utf-8';
  const clean = charset.toLowerCase().trim().replace(/['"]/g, '');
  return ENCODING_ALIASES[clean] || clean;
}

function decodeBytes(bytes, charset) {
  const norm = normalizeEncoding(charset);
  if (typeof TextDecoder !== 'undefined') {
    try {
      const decoder = new TextDecoder(norm);
      return decoder.decode(bytes);
    } catch {
      // Continue to fallbacks if TextDecoder does not recognize charset
    }
  }

  // Windows-1251 fallback
  if ((norm === 'windows-1251' || norm === 'cp1251') && windows1251 && typeof windows1251.decode === 'function') {
    try {
      const binaryStr = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
      return windows1251.decode(binaryStr);
    } catch {}
  }

  // UTF-8 fallback
  try {
    const binaryStr = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
    return utf8.decode(binaryStr);
  } catch {}

  // Safe fallback to latin1 string
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('latin1');
  }
  return Array.from(bytes, (b) => String.fromCharCode(b)).join('');
}

function decodeQ(str) {
  const bytes = [];
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '_') {
      bytes.push(0x20); // RFC 2047: _ represents space
    } else if (ch === '=' && i + 2 < str.length && /^[0-9A-Fa-f]{2}$/.test(str.slice(i + 1, i + 3))) {
      bytes.push(parseInt(str.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(ch.charCodeAt(0) & 0xff);
    }
  }
  return new Uint8Array(bytes);
}

// RFC 2047 encoded-word regex: =?<charset>?<encoding>?<encoded-text>?=
const ENCODED_WORD_REGEX = /=\?([^?\s]+)\?([bBqQ])\?([^?\s]*)\?=/g;

// RFC 2047 §6.2: linear white space separating adjacent encoded-words is not displayed
const ADJACENT_ENCODED_WORDS_WS = /(=\?[^?\s]+\?[bBqQ]\?[^?\s]*\?=)\s+(?==\?[^?\s]+\?[bBqQ]\?[^?\s]*\?=)/g;

function decodeEncodedWords(text) {
  if (typeof text !== 'string' || !text.includes('=?')) {
    return text;
  }

  // Collapse linear white space between adjacent encoded words per RFC 2047
  const collapsed = text.replace(ADJACENT_ENCODED_WORDS_WS, '$1');

  // Replace each encoded-word with its decoded string
  return collapsed.replace(ENCODED_WORD_REGEX, (match, charset, encoding, payload) => {
    try {
      const enc = encoding.toUpperCase();
      if (enc === 'B') {
        let bytes;
        if (typeof Buffer !== 'undefined') {
          bytes = Buffer.from(payload, 'base64');
        } else if (typeof atob !== 'undefined') {
          const binary = atob(payload);
          bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
        } else {
          return match;
        }
        return decodeBytes(bytes, charset);
      } else if (enc === 'Q') {
        const bytes = decodeQ(payload);
        return decodeBytes(bytes, charset);
      }
    } catch {
      return match;
    }
    return match;
  });
}

function detectCharset(editor) {
  if (!editor) return null;

  // 1. Check if buffer preceding selection contains a Content-Type charset declaration
  try {
    if (typeof editor.getSelectedBufferRange === 'function' && typeof editor.getTextInBufferRange === 'function') {
      const range = editor.getSelectedBufferRange();
      const precedingText = editor.getTextInBufferRange([[0, 0], range.start]);
      const charsetMatches = [...precedingText.matchAll(/charset\s*=\s*["']?([^"';\s\r\n]+)/gi)];
      if (charsetMatches.length > 0) {
        return charsetMatches[charsetMatches.length - 1][1];
      }
    }
  } catch {}

  // 2. Check editor buffer encoding
  try {
    if (typeof editor.getEncoding === 'function') {
      const enc = editor.getEncoding();
      if (enc && enc.toLowerCase() !== 'utf8' && enc.toLowerCase() !== 'utf-8') {
        return enc;
      }
    }
  } catch {}

  return null;
}

function quotedPrintableDecode(text, charsetOrEditor) {
  if (typeof text !== 'string') return text;

  const rawBytesStr = quotedPrintable.decode(text);
  const bytes = new Uint8Array(rawBytesStr.length);
  for (let i = 0; i < rawBytesStr.length; i++) {
    bytes[i] = rawBytesStr.charCodeAt(i) & 0xff;
  }

  let targetCharset = null;
  if (typeof charsetOrEditor === 'string') {
    targetCharset = charsetOrEditor;
  } else if (charsetOrEditor && typeof charsetOrEditor === 'object') {
    targetCharset = detectCharset(charsetOrEditor);
  }

  if (targetCharset) {
    try {
      return decodeBytes(bytes, targetCharset);
    } catch {}
  }

  // Standard path: try UTF-8 first
  try {
    if (typeof TextDecoder !== 'undefined') {
      const utf8Decoder = new TextDecoder('utf-8', { fatal: true });
      return utf8Decoder.decode(bytes);
    }
    return utf8.decode(rawBytesStr);
  } catch {
    // If UTF-8 fails, try windows-1251 fallback
    try {
      return decodeBytes(bytes, 'windows-1251');
    } catch {}
  }

  return rawBytesStr;
}

function base64Decode(text, charsetOrEditor) {
  if (typeof text !== 'string') return text;

  const clean = text.trim();
  let bytes;
  if (typeof Buffer !== 'undefined') {
    bytes = Buffer.from(clean, 'base64');
  } else if (typeof atob !== 'undefined') {
    const binary = atob(clean);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
  } else {
    return text;
  }

  let targetCharset = null;
  if (typeof charsetOrEditor === 'string') {
    targetCharset = charsetOrEditor;
  } else if (charsetOrEditor && typeof charsetOrEditor === 'object') {
    targetCharset = detectCharset(charsetOrEditor);
  }

  if (targetCharset) {
    try {
      return decodeBytes(bytes, targetCharset);
    } catch {}
  }

  // Standard path: try UTF-8 first
  if (typeof TextDecoder !== 'undefined') {
    try {
      const utf8Decoder = new TextDecoder('utf-8', { fatal: true });
      return utf8Decoder.decode(bytes);
    } catch {
      // If UTF-8 fails, try windows-1251 fallback
      try {
        return decodeBytes(bytes, 'windows-1251');
      } catch {}
    }
  } else {
    try {
      const binaryStr = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
      return utf8.decode(binaryStr);
    } catch {
      try {
        return decodeBytes(bytes, 'windows-1251');
      } catch {}
    }
  }

  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('utf8');
  }
  return text;
}

module.exports = {
  normalizeEncoding,
  decodeBytes,
  decodeQ,
  decodeEncodedWords,
  detectCharset,
  quotedPrintableDecode,
  base64Decode
};
