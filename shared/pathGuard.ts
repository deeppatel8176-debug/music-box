import path from 'node:path'

export function isPathInside(child: string, parent: string): boolean {
  const resolvedChild = path.resolve(child)
  const resolvedParent = path.resolve(parent)
  const rel = path.relative(resolvedParent, resolvedChild)
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

export function isAllowedFilePath(filePath: string, allowedRoots: string[]): boolean {
  if (!filePath) return false
  const resolved = path.resolve(filePath)
  return allowedRoots.some((root) => isPathInside(resolved, root))
}
