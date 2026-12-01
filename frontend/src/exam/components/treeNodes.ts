// ── 파일 트리 (경로 기반) ─────────────────
export type TreeNode = { name: string; path: string; children?: TreeNode[] }
export function buildTree(paths: string[]): TreeNode[] {
  const root: TreeNode = { name: '', path: '', children: [] }
  for (const p of paths) {
    const parts = p.split('/')
    let cur = root
    parts.forEach((part, i) => {
      const path = parts.slice(0, i + 1).join('/')
      const leaf = i === parts.length - 1
      let next = cur.children!.find((c) => c.name === part)
      if (!next) {
        next = { name: part, path, children: leaf ? undefined : [] }
        cur.children!.push(next)
      }
      cur = next
    })
  }
  const sort = (n: TreeNode[]): TreeNode[] =>
    n
      .sort((a, b) => (a.children ? 0 : 1) - (b.children ? 0 : 1) || a.name.localeCompare(b.name))
      .map((c) => ({ ...c, children: c.children && sort(c.children) }))
  return sort(root.children!)
}

