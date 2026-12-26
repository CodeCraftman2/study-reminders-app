// Extracts positioned text from a PDF with pdf.js, running inside a hidden WebView on the phone
// (and directly in the page when testing on web). Returns [[{x, y, w, s}]] per page.
import React, { useRef, useCallback } from 'react';
import { Platform, View } from 'react-native';

const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

async function extract(pdfjsLib, bytes) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = WORKER;
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const pages = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const tc = await (await pdf.getPage(p)).getTextContent();
    pages.push(tc.items.filter(i => i.str && i.str.trim()).map(i => ({ x: i.transform[4], y: i.transform[5], w: i.width, s: i.str })));
  }
  return pages;
}

const toBase64 = bytes => {
  let s = ''; const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return global.btoa(s);
};

// Same as extract() above, kept as source text so the bundler can't rewrite it before it runs in the WebView.
const EXTRACT_SRC = `async function extract(pdfjsLib, bytes) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = WORKER;
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const pages = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const tc = await (await pdf.getPage(p)).getTextContent();
    pages.push(tc.items.filter(i => i.str && i.str.trim()).map(i => ({ x: i.transform[4], y: i.transform[5], w: i.width, s: i.str })));
  }
  return pages;
}`;

const HTML = `<!doctype html><html><head><script src="${PDFJS}"></script></head><body><script>
const WORKER = ${JSON.stringify(WORKER)};
${EXTRACT_SRC}
async function run(b64) {
  try {
    const bin = atob(b64); const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const pages = await extract(window.pdfjsLib, bytes);
    window.ReactNativeWebView.postMessage(JSON.stringify({ ok: true, pages }));
  } catch (e) { window.ReactNativeWebView.postMessage(JSON.stringify({ ok: false, error: String(e && e.message || e) })); }
}
</script></body></html>`;

export function usePdfReader() {
  const web = useRef(null);
  const pending = useRef(null);

  const read = useCallback(async bytes => {
    if (Platform.OS === 'web') {
      if (!window.pdfjsLib) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = PDFJS; s.onload = res; s.onerror = () => rej(new Error('Could not load the PDF reader (are you online?)')); document.head.appendChild(s); });
      return extract(window.pdfjsLib, bytes);
    }
    return new Promise((resolve, reject) => {
      pending.current = { resolve, reject };
      web.current?.injectJavaScript(`run(${JSON.stringify(toBase64(bytes))}); true;`);
      setTimeout(() => { if (pending.current) { pending.current.reject(new Error('Reading the PDF timed out.')); pending.current = null; } }, 60000);
    });
  }, []);

  let element = null;
  if (Platform.OS !== 'web') {
    const { WebView } = require('react-native-webview');
    element = (
      <View style={{ width: 0, height: 0, overflow: 'hidden' }}>
        <WebView ref={web} originWhitelist={['*']} source={{ html: HTML, baseUrl: 'https://localhost/' }} javaScriptEnabled
          onMessage={e => {
            const msg = JSON.parse(e.nativeEvent.data); const p = pending.current; pending.current = null;
            if (!p) return; msg.ok ? p.resolve(msg.pages) : p.reject(new Error(msg.error));
          }} />
      </View>
    );
  }
  return { read, element };
}
