// What this app holds about one Kin, for src/gone.js to move out of the main files when she is cleared.
export const SPEC = {
  files: (id, names = []) => [`circle/${id}.json`, `diary/${id}.json`, `state/${id}.json`, `shared/kin-people/${id}.json`, ...names.filter((n) => n.startsWith(`diary/${id}-archive-`))],
  slices: [],
  ids: (mem, names) => names.map((n) => /^circle\/([^/]+)\.json$/.exec(n)?.[1]).filter(Boolean),
};
