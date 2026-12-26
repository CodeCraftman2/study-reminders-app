// Pairs each answer with the request that asked for it. A late answer or an old timer cannot touch a newer request.
export function createRequests(timeoutMs, timeoutText) {
  const open = new Map(); let last = 0;
  const finish = (id, act) => { const r = open.get(id); if (!r) return false; clearTimeout(r.timer); open.delete(id); act(r); return true; };
  return {
    start(send) {
      const id = ++last;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => finish(id, r => r.reject(new Error(timeoutText))), timeoutMs);
        open.set(id, { resolve, reject, timer });
        try { send(id); } catch (e) { finish(id, r => r.reject(e)); }
      });
    },
    // msg: { id, ok, pages } or { id, ok: false, error }. False when nobody is waiting for it any more.
    settle: msg => finish(msg?.id, r => (msg.ok ? r.resolve(msg.pages) : r.reject(new Error(msg.error)))),
    cancelAll: text => [...open.keys()].forEach(id => finish(id, r => r.reject(new Error(text)))),
  };
}
