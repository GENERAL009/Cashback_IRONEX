import { useDemo } from "@/lib/demo/store";
import { ME_ID } from "@/lib/demo/data";
import { orderCoins } from "@/lib/domain/rules";

/** Kirgan ustaning mijozlari, zakazi va shu zakazdan coini bilan */
export function useMyClients() {
  const clients = useDemo((state) => state.clients);
  const orders = useDemo((state) => state.orders);
  return clients
    .filter((client) => client.ustaId === ME_ID)
    .map((client) => {
      const order = orders.find((item) => item.clientId === client.id) ?? null;
      return { client, order, coins: order ? orderCoins(order) : 0 };
    });
}

export type MyClient = ReturnType<typeof useMyClients>[number];
