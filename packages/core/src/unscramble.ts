export function normalizeSentence(sentence: string) {
  return sentence.trim().replace(/\s+/g, " ");
}

export function tokenizeSentence(sentence: string) {
  return normalizeSentence(sentence).split(" ").filter(Boolean);
}

export function normalizeButtonToken(token: string) {
  return token.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

export function toButtonTokens(sentence: string) {
  return tokenizeSentence(sentence).map(normalizeButtonToken).filter(Boolean);
}

export function sentenceCase(text: string) {
  const normalized = normalizeSentence(text);
  if (!normalized) return "";
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

export function shuffleWords(words: string[], random = Math.random) {
  const next = [...words];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const randomIndex = Math.floor(random() * (i + 1));
    [next[i], next[randomIndex]] = [next[randomIndex], next[i]];
  }
  return next;
}
