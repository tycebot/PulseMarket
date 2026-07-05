interface ErrorStateProps {
  message?: string;
}

export function ErrorState({ message = "Failed to load market data. Please try again." }: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-24 space-y-4">
      <div className="w-12 h-12 rounded-full border border-[#ff4d4d30] bg-[#ff4d4d10] flex items-center justify-center">
        <span className="text-[#ff4d4d] text-xl">!</span>
      </div>
      <p className="text-[#a1a1aa] text-sm">{message}</p>
      <button
        onClick={() => window.location.reload()}
        className="text-xs px-4 py-2 rounded-lg bg-[rgba(255,255,255,0.05)] text-[#a1a1aa] hover:text-[#f8f8f8] transition-colors"
      >
        Reload
      </button>
    </div>
  );
}