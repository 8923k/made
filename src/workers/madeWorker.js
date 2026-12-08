import { computeBestResult } from '../utils/madeCore.js';
self.onmessage = (e) => {
  const msg = e.data;
  if (!msg || msg.type !== 'compute') return;
  const { runId, key, flatInput, consts } = msg;
  const env = { consts, compareCache: {} };
  const result = computeBestResult(env, key, flatInput);
  self.postMessage({ type: 'result', runId, key, result });
};
