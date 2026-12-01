export function userChanged(previousId: number | null, currentId: number | null): boolean {
  return previousId !== null && previousId !== currentId
}
