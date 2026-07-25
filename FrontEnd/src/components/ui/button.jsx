import { clsx } from "clsx"

export function Button({ className, variant = "default", disabled, ...props }) {
  return (
    <button
      disabled={disabled}
      className={clsx(
        "inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none",
        variant === "default" && "bg-blue-600 text-white hover:bg-blue-700",
        variant === "destructive" && "bg-red-600 text-white hover:bg-red-700",
        variant === "outline" && "border border-gray-600 text-white hover:bg-gray-800",
        className
      )}
      {...props}
    />
  )
}