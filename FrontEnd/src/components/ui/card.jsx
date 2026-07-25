import { clsx } from "clsx"

export function Card({ className, ...props }) {
  return <div className={clsx("rounded-xl border border-gray-800 bg-gray-900", className)} {...props} />
}

export function CardContent({ className, ...props }) {
  return <div className={clsx("p-4", className)} {...props} />
}