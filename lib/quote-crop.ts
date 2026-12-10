export function squareCrop(width: number, height: number, zoom: number, horizontal: number, vertical: number) {
  const size = Math.min(width, height) / zoom;
  return {
    size,
    left: (width - size) * horizontal / 100,
    top: (height - size) * vertical / 100,
  };
}
