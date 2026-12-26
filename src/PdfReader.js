// Extracts positioned text from a PDF with pdf.js, running inside a hidden WebView on the phone
// (and directly in the page when testing on web). Returns [[{x, y, w, s}]] per page.
import React, { useRef, useCallback, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { createRequests } from './requests';

const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

const webPdf = () => /** @type {any} */ (window).pdfjsLib;   // set by the pdf.js script on web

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
  return globalThis.btoa(s);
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
async function run(id, b64) {
  try {
    const bin = atob(b64); const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const pages = await extract(window.pdfjsLib, bytes);
    window.ReactNativeWebView.postMessage(JSON.stringify({ id, ok: true, pages }));
  } catch (e) { window.ReactNativeWebView.postMessage(JSON.stringify({ id, ok: false, error: String(e && e.message || e) })); }
}
</script></body></html>`;

export function usePdfReader() {
  const web = useRef(null);
  const [requests] = useState(() => createRequests(60000, 'Reading the PDF timed out.'));
  useEffect(() => () => requests.cancelAll('Reading the PDF was stopped.'), [requests]);

  const read = useCallback(async bytes => {
    if (Platform.OS === 'web') {
      if (!webPdf()) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = PDFJS; s.onload = res; s.onerror = () => rej(new Error('Could not load the PDF reader (are you online?)')); document.head.appendChild(s); });
      return extract(webPdf(), bytes);
    }
    return requests.start(id => {
      if (!web.current) throw new Error('The PDF reader is not ready yet. Try again in a moment.');
      web.current.injectJavaScript(`run(${id}, ${JSON.stringify(toBase64(bytes))}); true;`);
    });
  }, [requests]);

  let element = null;
  if (Platform.OS !== 'web') {
    const { WebView } = require('react-native-webview');
    element = (
      <View style={{ width: 0, height: 0, overflow: 'hidden' }}>
        <WebView ref={web} originWhitelist={['*']} source={{ html: HTML, baseUrl: 'https://localhost/' }} javaScriptEnabled
          onMessage={e => requests.settle(JSON.parse(e.nativeEvent.data))} />
      </View>
    );
  }
  return { read, element };
}
