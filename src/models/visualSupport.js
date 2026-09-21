 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }
 
export function resolveVisualMode(preferences) {
  const explicit = _optionalChain([preferences, 'optionalAccess', _ => _.visualSupport]);
  if (explicit === "pictograms" || explicit === "photos" || explicit === "text") return explicit;
  return _optionalChain([preferences, 'optionalAccess', _2 => _2.functionalDiversity]) ? "pictograms" : "photos";
}
