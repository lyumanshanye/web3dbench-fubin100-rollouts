export const INITIAL_STATE = Object.freeze({
  layers: [
    { id: 'L1', type: 'radial', opacity: 0.8, blend: 'normal', visible: true, params: { u: 0.5, v: 0.5, radius: 0.35 } },
    { id: 'L2', type: 'band', opacity: 0.5, blend: 'add', visible: true, params: { vMin: 0.2, vMax: 0.4 } },
    {
      id: 'L3', type: 'noise', opacity: 0.6, blend: 'multiply', visible: true, params: { frequency: 8 },
      layerMask: { type: 'radial', params: { u: 0.5, v: 0.5, radius: 0.5 } }
    }
  ]
});

export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

export function rawMask(mask, u, v) {
  if (mask.type === 'radial') {
    const { u: cu, v: cv, radius } = mask.params;
    const d = Math.hypot(u - cu, v - cv);
    return 1 - smoothstep(radius, radius + 0.05, d);
  }
  if (mask.type === 'band') {
    const { vMin, vMax } = mask.params;
    return v >= vMin && v <= vMax ? 1 : 0;
  }
  const frequency = mask.params.frequency;
  return hash2(Math.floor(u * frequency), Math.floor(v * frequency));
}

export function layerMaskValue(layer, u, v) {
  let m = rawMask(layer, u, v);
  if (layer.layerMask) m *= rawMask(layer.layerMask, u, v);
  return Math.min(1, Math.max(0, m));
}

export function composite(layers, u, v) {
  let acc = 0;
  for (const layer of layers) {
    if (layer.type === 'merged') return composite(layer.composite, u, v);
    if (layer.visible === false) continue;
    const m = layerMaskValue(layer, u, v);
    const o = layer.opacity;
    if (layer.blend === 'normal') acc = acc + (m - acc) * o;
    else if (layer.blend === 'add') acc = Math.min(1, acc + m * o);
    else acc = acc * (1 - o + o * m);
  }
  return acc;
}

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function hash2(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function glslNumber(n) {
  return Number(n).toFixed(8);
}

function glslMask(mask, u, v) {
  if (mask.type === 'radial') {
    const { u: cu, v: cv, radius } = mask.params;
    return `smoothRadial(uv, vec2(${glslNumber(cu)}, ${glslNumber(cv)}), ${glslNumber(radius)})`;
  }
  if (mask.type === 'band') {
    return `bandMask(uv.y, ${glslNumber(mask.params.vMin)}, ${glslNumber(mask.params.vMax)})`;
  }
  return `noiseMask(uv, ${glslNumber(mask.params.frequency)})`;
}

export function glslComposite(layers, inlineMerged = false) {
  const lines = ['float acc = 0.0;'];
  layers.forEach((layer, index) => {
    if (layer.type === 'merged') {
      lines.push(`{ ${glslComposite(layer.composite, true)} acc = mix(acc, acc, ${glslNumber(layer.opacity)}); }`);
      return;
    }
    if (layer.visible === false) return;
    const mask = layer.layerMask
      ? `(${glslMask(layer, 'uv', 'v')} * ${glslMask(layer.layerMask, 'uv', 'v')})`
      : glslMask(layer, 'uv', 'v');
    lines.push(`float m${index} = ${mask};`);
    const o = glslNumber(layer.opacity);
    if (layer.blend === 'normal') lines.push(`acc = mix(acc, m${index}, ${o});`);
    else if (layer.blend === 'add') lines.push(`acc = clamp(acc + m${index} * ${o}, 0.0, 1.0);`);
    else lines.push(`acc = acc * (1.0 - ${o} + ${o} * m${index});`);
  });
  return lines.join('\n');
}
