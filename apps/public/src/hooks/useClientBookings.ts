import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Booking {
  id: string;
  order_number: string | null;
  booking_date: string;
  start_time: string;
  end_time: string;
  status: string;
  total_price: number;
  address: string | null;
  service_id: string;
  provider_id: string;
  completed_at: string | null;
  cancelled_at: string | null;
  services?: { name: string; category: string } | null;
  providers?: { business_name: string | null; user_id: string } | null;
  invoices?: { id: string; invoice_number: string; status: string }[];
}

export const BOOKINGS_KEY = ["client-prestations"] as const;

async function fetchBookings(userId: string): Promise<Booking[]> {
  const { data, error } = await supabase
    .from('bookings')
    .select(`
      id, order_number, booking_date, start_time, end_time, status, total_price, address,
      service_id, provider_id, completed_at, cancelled_at,
      services:service_id ( name, category, urssaf_eligible ),
      providers:provider_id ( business_name, user_id ),
      invoices ( id, invoice_number, status )
    `)
    .eq('client_id', userId)
    .filter("is_verification_archive", "eq", false)
    .order('booking_date', { ascending: false })
    .limit(500);
  if (error) throw error;
  return (data || []) as any;
}

export function useClientBookings(userId:string) {
  return useQuery<Booking[]>({
    queryKey:[...BOOKINGS_KEY,userId],
    queryFn:()=>fetchBookings(userId),
    enabled:!!userId,
  });
}
