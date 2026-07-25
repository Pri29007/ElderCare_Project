import { clsx } from "clsx"

export function Badge({ className, variant = "default", ...props }) {
  return (
    <div
      className={clsx(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
        variant === "default" && "bg-blue-600 text-white",
        variant === "destructive" && "bg-red-600 text-white",
        className
      )}
      {...props}
    />
  )
}