export const SET_IDS = ["set0", "set1", "set2", "set3"];
export const BODY_COUNT = 12;
export const STORAGE_KEY = "bulletRigidSets";

export const PALETTE = [
  0xff0000, 0xff8800, 0xffff00, 0x00cc00,
  0x00cccc, 0x0000ff, 0x8800ff, 0xff00ff,
];

export const NEUTRAL_COLOR = 0x888888;
export const USED_BY = "initialState";

export function createSets() {
  return SET_IDS.map((id, index) => ({
    id,
    name: `Set ${index + 1}`,
    overrideDefaultComponentColor: false,
    componentColor: 0,
    dagSetMembers: [],
    usedBy: USED_BY,
  }));
}

function isBodyIndex(value) {
  return Number.isInteger(value) && value >= 0 && value < BODY_COUNT;
}

function sanitizeColor(value) {
  return Number.isInteger(value) && value >= 0 && value < PALETTE.length ? value : 0;
}

function normalizeSets(input) {
  if (!Array.isArray(input)) return null;
  const sets = createSets();
  const assigned = new Set();

  for (const raw of input) {
    if (!raw || typeof raw !== "object") continue;
    const set = sets.find((candidate) => candidate.id === raw.id);
    if (!set) continue;

    if (typeof raw.name === "string") set.name = raw.name.slice(0, 40);
    set.overrideDefaultComponentColor = raw.overrideDefaultComponentColor === true;
    set.componentColor = sanitizeColor(raw.componentColor);

    if (Array.isArray(raw.dagSetMembers)) {
      for (const body of raw.dagSetMembers) {
        if (isBodyIndex(body) && !assigned.has(body)) {
          assigned.add(body);
          set.dagSetMembers.push(body);
        }
      }
    }
  }

  return sets;
}

export function serializableSets(sets) {
  return sets.map(({ id, name, overrideDefaultComponentColor, componentColor, dagSetMembers }) => ({
    id,
    name,
    overrideDefaultComponentColor,
    componentColor,
    dagSetMembers: [...dagSetMembers],
  }));
}

export function readStorage(storage = localStorage) {
  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
  if (raw === null) return null;

  try {
    const parsed = JSON.parse(raw);
    // Accept either the documented array or { sets: [...] } for interoperability.
    return normalizeSets(Array.isArray(parsed) ? parsed : parsed?.sets);
  } catch {
    return null;
  }
}

export function colorForBody(sets, bodyIndex) {
  const owner = sets.find((set) => set.dagSetMembers.includes(bodyIndex));
  if (!owner || !owner.overrideDefaultComponentColor) return NEUTRAL_COLOR;
  return PALETTE[owner.componentColor];
}

export function hex6(color) {
  return color.toString(16).padStart(6, "0");
}
