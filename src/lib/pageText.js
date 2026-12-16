/**
 * Lecture de la provenance et de la matière dans le texte descriptif d'une page produit,
 * quand la boutique ne les fournit pas dans ses données structurées.
 * Ex. : « Confectionné en Europe », « Made in Italy », « 100 % coton ».
 */

const ORIGIN_PATTERNS = [
  // « Pays d'origine : Italie », « Origine : Portugal », « Provenance : France », « Country of origin: Italy »
  /(?:[Pp]ays\s+d['’]origine|[Oo]rigine|[Pp]rovenance|[Cc]ountry\s+of\s+origin)\s*:\s*([\p{Lu}][\p{L}'’ -]{1,40}?)(?=\s*(?:[.,;•\n(]|$))/u,
  // « Fabriqué en France », « Confectionné au Portugal », « Made in Italy », « Assemblé aux États-Unis »
  /(?:[Ff]abriqu[ée]e?s?|[Cc]onfectionn[ée]e?s?|[Tt]iss[ée]e?s?|[Aa]ssembl[ée]e?s?|[Pp]roduite?s?|[Mm]anufactur(?:ed|[ée]e?s?)|[Mm]ade|[Cc]rafted|[Pp]roduced)\s+(?:en|au|aux|à|in)\s+(?:l['’]|la\s+|le\s+)?([\p{Lu}][\p{L}'’-]+(?:[^\S\n](?:et[^\S\n])?[\p{Lu}][\p{L}'’-]+)?)/u,
]

// Matières textiles et autres courantes (français et anglais).
const MATERIALS = [
  'coton', 'laine', 'lin', 'soie', 'cachemire', 'alpaga', 'mohair', 'angora', 'mérinos', 'chanvre', 'jute',
  'polyester', 'polyamide', 'nylon', 'élasthanne', 'elasthanne', 'lycra', 'viscose', 'modal', 'lyocell', 'tencel',
  'acrylique', 'acétate', 'cupro', 'cuir', 'daim', 'caoutchouc', 'bambou', 'polyuréthane', 'polyurethane',
  'cotton', 'wool', 'linen', 'silk', 'cashmere', 'leather', 'elastane', 'spandex', 'acrylic', 'hemp',
].join('|')

// « 100 % coton », « 80% laine vierge, 20 % cachemire »
const MATERIAL_PATTERN = new RegExp(
  `\\b\\d{1,3}(?:[.,]\\d+)?\\s?%\\s?(?:de\\s+|d['’])?(?:${MATERIALS})(?:\\s(?:bio|biologique|recyclée?s?|vierge|organique|organic|recycled|mérinos|merino|peigné|pima))?(?![\\p{L}])`,
  'giu',
)

export function readOrigin(text) {
  if (!text) return ''
  for (const pattern of ORIGIN_PATTERNS) {
    const match = text.match(pattern)
    if (match) return match[1].trim()
  }
  return ''
}

export function readMaterial(text) {
  if (!text) return ''
  const found = [...text.matchAll(MATERIAL_PATTERN)].map((m) => m[0].replace(/\s+/g, ' ').trim())
  return [...new Set(found)].slice(0, 3).join(', ')
}
