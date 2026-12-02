import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useFinancialRates() {
  return useQuery({
    queryKey: ["financial-rules-active"],
    queryFn: async () => {
      const { data, error } = await supabase.from("financial_rules")
        .select("service_category, provider_payment")
        .eq("is_active", true);
      if (error) throw error;

      const rates: Record<string, number> = {};
      const seen = new Set<string>();
      const duplicates = new Set<string>();
      for (const rule of data ?? []) {
        const category = rule.service_category;
        if (seen.has(category)) duplicates.add(category);
        seen.add(category);
        const rate = Number(rule.provider_payment);
        if (Number.isFinite(rate) && rate > 0) rates[category] = rate;
      }
      for (const category of duplicates) delete rates[category];
      return rates;
    },
  });
}
