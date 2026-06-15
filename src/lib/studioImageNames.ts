export function nextImageName(
  existingNames: Iterable<string>,
  preferred?: string,
  fallbackIndex = 1
): string {
  const used = new Set(existingNames);
  const base = preferred?.trim() || `Image ${fallbackIndex}`;
  if (!used.has(base)) return base;

  let index = 2;
  let name = `${base} ${index}`;
  while (used.has(name)) {
    index += 1;
    name = `${base} ${index}`;
  }
  return name;
}

export function nextProjectName(existingNames: Iterable<string>, index: number): string {
  return nextImageName(existingNames, `Project ${index}`, index);
}

export function nameFromPrompt(prompt: string, maxLen = 40): string {
  const trimmed = prompt.trim().replace(/\s+/g, " ");
  if (!trimmed) return "AI Image";
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen - 1)}…`;
}
