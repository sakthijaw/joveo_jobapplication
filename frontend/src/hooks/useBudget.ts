import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function useBudget() {
  return useQuery({
    queryKey: ["system", "budget"],
    queryFn: () => api.getBudget(),
    staleTime: 30_000,
  });
}
