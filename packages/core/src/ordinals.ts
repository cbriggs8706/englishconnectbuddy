export const ORDINAL_SUFFIXES = ["st", "nd", "rd", "th"] as const;
export const REQUIRED_ORDINAL_NUMBERS = [11, 12, 13] as const;
export const ORDINAL_ROUND_SIZE = 20;

export type OrdinalSuffix = (typeof ORDINAL_SUFFIXES)[number];

export type OrdinalRoundResult = {
  number: number;
  guess: OrdinalSuffix;
  answer: OrdinalSuffix;
};

export function shuffle<T>(items: T[], random = Math.random) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

export function ordinalSuffixFor(number: number): OrdinalSuffix {
  const lastTwoDigits = number % 100;
  if (lastTwoDigits >= 11 && lastTwoDigits <= 13) return "th";

  const lastDigit = number % 10;
  if (lastDigit === 1) return "st";
  if (lastDigit === 2) return "nd";
  if (lastDigit === 3) return "rd";
  return "th";
}

export function buildOrdinalRoundNumbers({
  maxNumber = 200,
  roundSize = ORDINAL_ROUND_SIZE,
  requiredNumbers = REQUIRED_ORDINAL_NUMBERS,
  random = Math.random,
}: {
  maxNumber?: number;
  roundSize?: number;
  requiredNumbers?: readonly number[];
  random?: () => number;
} = {}) {
  const requiredSet = new Set(requiredNumbers);
  const pool = Array.from({ length: maxNumber }, (_, index) => index + 1).filter(
    (number) => !requiredSet.has(number)
  );
  const extras = shuffle(pool, random).slice(0, Math.max(0, roundSize - requiredNumbers.length));
  return shuffle([...requiredNumbers, ...extras], random);
}

export function isPerfectOrdinalRound(results: OrdinalRoundResult[], roundSize: number) {
  return results.length === roundSize && results.every((item) => item.guess === item.answer);
}
