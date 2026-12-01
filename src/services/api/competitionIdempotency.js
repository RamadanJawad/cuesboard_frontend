const pendingOperations = new Map();

function createUuid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((value) => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function stableValue(value) {
  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    return { type: value.type, size: value.size, name: value.name || '', lastModified: value.lastModified || 0 };
  }
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableValue(value[key])]));
  }
  return value;
}

export function competitionPayloadFingerprint(payload) {
  if (typeof FormData !== 'undefined' && payload instanceof FormData) {
    return JSON.stringify([...payload.entries()].map(([key, value]) => [key, stableValue(value)]));
  }
  return JSON.stringify(stableValue(payload));
}

export function getCompetitionIdempotencyKey(scope, payload) {
  const fingerprint = competitionPayloadFingerprint(payload);
  const current = pendingOperations.get(scope);
  if (current?.fingerprint === fingerprint) return current.key;
  const key = createUuid();
  pendingOperations.set(scope, { key, fingerprint });
  return key;
}

export function completeCompetitionIdempotencyKey(scope, key) {
  if (pendingOperations.get(scope)?.key === key) pendingOperations.delete(scope);
}

