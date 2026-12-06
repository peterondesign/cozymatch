import type { ImgHTMLAttributes } from 'react'

export function UiImage({ className = '', ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  return <img {...props} className={`cozy-ui-image ${className}`.trim()} draggable={false} />
}
