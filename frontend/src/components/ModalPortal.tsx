import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** Renders modal content into <body> so it escapes any transformed/overflow
 *  ancestor (which would otherwise break `position: fixed` centering), and
 *  locks background scroll while open. */
export default function ModalPortal({ children }: { children: ReactNode }) {
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])
  return createPortal(children, document.body)
}
