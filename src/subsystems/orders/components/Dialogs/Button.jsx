const variants = {
  primary: "bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 hover:bg-[#0369A1] dark:hover:bg-amber-300",
  secondary: "bg-white dark:bg-slate-900 text-[#0369A1] dark:text-sky-300 border-[1.5px] border-[#8ACFF8] dark:border-sky-700 hover:bg-sky-50 dark:hover:bg-slate-800",
  ghost: "bg-transparent text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800",
};

export default function Button({ variant = "primary", className = "", ...props }) {
  return (
    <button
      className={`rounded-full px-5 py-2.5 text-sm font-semibold transition focus:outline-none focus:ring-[3px] focus:ring-[#8ACFF8]/40 dark:focus:ring-amber-400/35 disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
