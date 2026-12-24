"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, DetailList } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { FilterSelect } from "@/components/ui/filter-select";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { PhoneLink } from "@/components/ui/phone-link";
import { SearchBar } from "@/components/ui/search-bar";
import { StatusBadge } from "@/components/ui/status-badge";
import { Toolbar } from "@/components/ui/toolbar";
import { setClientStatus } from "@/lib/demo/actions";
import { useDemo } from "@/lib/demo/store";
import { CLIENT_SOURCE, CLIENT_STATUS, PRODUCTS } from "@/lib/domain/labels";
import type { Client, ClientStatus } from "@/lib/domain/types";
import { formatDate } from "@/lib/format";
import { matches, toOptions } from "@/lib/search";
import { useAction } from "@/lib/use-action";

/** Zakaz ochilguncha operator belgilaydigan holatlar. Qolganini zakaz holati o'zgartiradi. */
const MANUAL: ClientStatus[] = ["contacted", "lost"];

function ClientStatusButtons({ client }: { client: Client }) {
  const { run, pending } = useAction();
  if (client.status === "ordered" || client.status === "completed") return null;
  return MANUAL.filter((status) => status !== client.status).map((status) => (
    <Button
      key={status}
      variant={status === "lost" ? "danger" : "primary"}
      disabled={pending}
      onClick={() => run(() => setClientStatus(client.id, status), `Holat: ${CLIENT_STATUS[status].text}`)}
    >
      {CLIENT_STATUS[status].text}
    </Button>
  ));
}

export function Clients() {
  const clients = useDemo((state) => state.clients);
  const ustas = useDemo((state) => state.ustas);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [product, setProduct] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const ustaName = (client: Client) => ustas.find((usta) => usta.id === client.ustaId)?.name ?? "Biriktirilmagan";
  const opened = clients.find((client) => client.id === openId);
  const visible = clients.filter((client) =>
    (!status || client.status === status) &&
    (!product || client.product === product) &&
    matches(query, [client.name, ustaName(client)], client.phone));

  const columns: Column<Client>[] = [
    { key: "name", header: "Mijoz", sort: (client) => client.name, cell: (client) => <span className="font-medium">{client.name}</span> },
    { key: "phone", header: "Telefon", from: "md", cell: (client) => <PhoneLink phone={client.phone} /> },
    { key: "product", header: "Mahsulot", from: "sm", cell: (client) => PRODUCTS[client.product] },
    { key: "usta", header: "Usta", from: "lg", sort: ustaName, cell: (client) => <span className={client.ustaId ? undefined : "text-muted"}>{ustaName(client)}</span> },
    { key: "source", header: "Manba", from: "xl", cell: (client) => <span className="text-muted">{CLIENT_SOURCE[client.source]}</span> },
    { key: "status", header: "Holat", cell: (client) => <StatusBadge tone={CLIENT_STATUS[client.status].tone}>{CLIENT_STATUS[client.status].text}</StatusBadge> },
    { key: "date", header: "Sana", align: "right", from: "md", sort: (client) => client.createdAt, cell: (client) => <span className="num text-muted">{formatDate(client.createdAt)}</span> },
  ];

  return (
    <>
      <PageHeader title="Mijozlar" subtitle="Ustalar yozdirgan va saytdan kelgan mijozlar" />
      <Card flush>
        <Toolbar>
          <SearchBar label="Mijoz, usta yoki telefon" value={query} onChange={setQuery} />
          <FilterSelect label="Holat" allLabel="Barcha holatlar" options={toOptions(CLIENT_STATUS)} value={status} onChange={setStatus} />
          <FilterSelect label="Mahsulot" allLabel="Barcha mahsulotlar" options={toOptions(PRODUCTS)} value={product} onChange={setProduct} />
        </Toolbar>
        <DataTable caption="Mijozlar" columns={columns} rows={visible} rowKey={(client) => client.id} onSelect={(client) => setOpenId(client.id)} />
      </Card>
      <Modal open={opened !== undefined} onClose={() => setOpenId(null)} title={opened?.name ?? ""} footer={opened && opened.status !== "ordered" && opened.status !== "completed" && <ClientStatusButtons client={opened} />}>
        {opened && (
          <DetailList
            items={[
              ["Holat", <StatusBadge key="status" tone={CLIENT_STATUS[opened.status].tone}>{CLIENT_STATUS[opened.status].text}</StatusBadge>],
              ["Telefon", <PhoneLink key="phone" phone={opened.phone} />],
              ["Mahsulot", PRODUCTS[opened.product]],
              ["Usta", ustaName(opened)],
              ["Manba", CLIENT_SOURCE[opened.source]],
              ["Yozdirilgan", <span key="date" className="num">{formatDate(opened.createdAt)}</span>],
              ["Izoh", opened.note || "Yo'q"],
            ]}
          />
        )}
      </Modal>
    </>
  );
}
