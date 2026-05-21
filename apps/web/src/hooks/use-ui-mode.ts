"use client";

import { trpc } from "@/lib/trpc";

export type UiMode = "learn" | "expert";

export function useUiMode(): {
  mode: UiMode;
  isLoading: boolean;
  setMode: (m: UiMode) => void;
} {
  const utils = trpc.useUtils();
  const profile = trpc.user.getProfile.useQuery(undefined, {
    staleTime: 30_000,
  });
  const setUiMode = trpc.user.setUiMode.useMutation({
    onSuccess: () => utils.user.getProfile.invalidate(),
  });
  const mode = (profile.data?.uiMode as UiMode | undefined) ?? "learn";
  return {
    mode,
    isLoading: profile.isLoading,
    setMode: (m: UiMode) => {
      setUiMode.mutate({ uiMode: m });
    },
  };
}
