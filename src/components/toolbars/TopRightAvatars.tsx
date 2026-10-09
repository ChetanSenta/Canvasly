"use client";

import { Share2 } from "lucide-react";

export function TopRightAvatars() {
  return (
    <div className="absolute top-4 right-4 z-50 flex items-center gap-3">
      <div className="flex -space-x-2">
        <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold text-white bg-blue-500 border-2 border-surface shadow-sm relative z-[3]">
          JB
        </div>
        <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold text-white bg-purple-500 border-2 border-surface shadow-sm relative z-[2]">
          SK
        </div>
        <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold text-white bg-orange-500 border-2 border-surface shadow-sm relative z-[1]">
          YOU
        </div>
      </div>
    </div>
  );
}
