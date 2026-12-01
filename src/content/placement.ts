interface TooltipPlacement {
  height: number
  tipY: number
  topY: number
  scrollY: number
  viewportHeight: number
}

export function getTooltipTop({
  height,
  tipY,
  topY,
  scrollY,
  viewportHeight
}: TooltipPlacement): number {
  const viewportTop = scrollY + 12
  const viewportBottom = scrollY + viewportHeight - 12
  const spaceBelow = viewportBottom - tipY
  const spaceAbove = topY - 8 - viewportTop
  const preferredTop = spaceBelow >= height || spaceBelow >= spaceAbove
    ? tipY
    : topY - height - 8
  const maxTop = Math.max(viewportTop, viewportBottom - height)
  return Math.min(Math.max(preferredTop, viewportTop), maxTop)
}
