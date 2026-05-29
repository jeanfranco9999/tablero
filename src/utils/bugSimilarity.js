import { SIMILARITY_THRESHOLD } from '../config';

function tokenize(str) {
  return new Set(
    str
      .toLowerCase()
      .replace(/[^a-záéíóúüñ0-9\s]/gi, '')
      .split(/\s+/)
      .filter(w => w.length > 2)
  );
}

function jaccardSimilarity(setA, setB) {
  const intersection = new Set([...setA].filter(x => setB.has(x)));
  const union = new Set([...setA, ...setB]);
  if (union.size === 0) return 0;
  return intersection.size / union.size;
}

// Extrae el prefijo usando el ÚLTIMO " - " como separador.
// "HORUS CCW - El modal no cierra"             → "HORUS CCW"
// "chatbot - productos y stock - No coincide"  → "chatbot - productos y stock"
function extractPrefix(title) {
  const idx = title.lastIndexOf(' - ');
  if (idx > 2) return title.slice(0, idx).trim();
  return null;
}

// Agrupa bugs por prefijo exacto (si siguen la convención) o por Jaccard (fallback)
export function groupSimilarBugs(bugs) {
  const groups = [];

  for (const bug of bugs) {
    const title = bug.fields['System.Title'] || '';
    const prefix = extractPrefix(title);
    let placed = false;

    if (prefix) {
      const prefixLower = prefix.toLowerCase();
      for (const group of groups) {
        if (group.prefix?.toLowerCase() === prefixLower) {
          group.bugs.push(bug);
          placed = true;
          break;
        }
      }
      if (!placed) {
        groups.push({ prefix, representative: title, bugs: [bug] });
        placed = true;
      }
    }

    if (!placed) {
      const tokens = tokenize(title);
      for (const group of groups) {
        if (!group.prefix) {
          if (jaccardSimilarity(tokens, tokenize(group.representative)) >= SIMILARITY_THRESHOLD) {
            group.bugs.push(bug);
            placed = true;
            break;
          }
        }
      }
      if (!placed) {
        groups.push({ prefix: null, representative: title, bugs: [bug] });
      }
    }
  }

  return groups;
}

// Analiza progresión de bugs a través de múltiples waves
// Retorna: [{ label, waveCounts: { waveName: count }, total }]
export function analyzeRecurrence(bugsByWave) {
  const allBugs = Object.values(bugsByWave).flat();
  if (allBugs.length === 0) return [];

  const groups = groupSimilarBugs(allBugs);

  return groups
    .map(g => {
      const waveCounts = {};
      const waveIds = {};
      for (const bug of g.bugs) {
        const w = bug._wave || 'Desconocido';
        waveCounts[w] = (waveCounts[w] || 0) + 1;
        if (!waveIds[w]) waveIds[w] = [];
        waveIds[w].push({ id: bug.id, title: bug.fields['System.Title'] || '' });
      }
      const rawLabel = g.prefix ?? g.representative;
      const shortLabel = rawLabel.length > 60 ? rawLabel.slice(0, 57) + '...' : rawLabel;
      return {
        label: shortLabel,
        fullLabel: g.representative,
        waveCounts,
        waveIds,
        total: g.bugs.length,
      };
    })
    .sort((a, b) => b.total - a.total)
    .slice(0, 30);
}

export function extractBugType(bug) {
  const classification = bug.fields['Custom.Bugclassification'];
  if (classification && classification.trim()) return classification.trim();
  return 'Sin clasificar';
}
