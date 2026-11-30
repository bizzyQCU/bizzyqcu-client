export default function TrafficChannels({ traffic }) {
  const total = traffic?.total || 0;
  const channels = traffic?.channels || [];

  return (
    <div className="bg-white dark:bg-slate-900 p-5 rounded-lg border border-slate-200 dark:border-slate-800">
      <div className="mb-4">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">Primary traffic channels</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">Attribution for {total.toLocaleString()} unique visits</p>
      </div>

      <div className="space-y-4">
        {channels.map((channel) => {
          const visits = channel.visits || 0;
          const percentage = total > 0 ? Math.round((visits / total) * 100) : 0;
          return (
            <div key={channel.id}>
              <div className="flex items-center justify-between text-sm mb-1.5">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${channel.dot}`} />
                  <span className="font-medium text-slate-700 dark:text-slate-300">{channel.label}</span>
                </div>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {percentage}% <span className="text-slate-500 dark:text-slate-400 font-normal">({visits})</span>
                </span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                <div 
                  className={`h-full ${channel.color} transition-all duration-500`} 
                  style={{ width: `${percentage}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 pt-4 bg-sky-50 dark:bg-sky-950/40 -mx-5 -mb-5 px-5 py-3 rounded-b-lg">
        <div className="flex items-start gap-2">
          <svg className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-xs text-sky-900 dark:text-sky-200">
            <strong className="font-semibold">Insight:</strong> {traffic?.insight || "Campus visitor channels tracked dynamically."}
          </p>
        </div>
      </div>
    </div>
  );
}
