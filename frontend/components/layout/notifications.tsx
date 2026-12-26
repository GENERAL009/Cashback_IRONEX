"use client";

import { Bell } from "lucide-react";
import { useState } from "react";
import { IconButton } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { QueryView } from "@/components/ui/query-view";
import { EmptyState, ListSkeleton } from "@/components/ui/states";
import { $api } from "@/lib/api/query";
import { formatDateTime } from "@/lib/format";

const CHECK_EVERY_MS = 60_000;

export function Notifications() {
  const query = $api.useQuery("get", "/api/v1/usta/notifications", { params: { query: { limit: 20 } } }, { refetchInterval: CHECK_EVERY_MS });
  const read = $api.useMutation("post", "/api/v1/usta/notifications/read", { onSuccess: () => query.refetch() });
  const [open, setOpen] = useState(false);
  const unread = query.data?.unread_count ?? 0;

  function close() {
    setOpen(false);
    if (unread > 0) read.mutate({});
  }

  return (
    <>
      <IconButton label={unread ? `Xabarlar, ${unread} ta yangi` : "Xabarlar"} onClick={() => setOpen(true)}>
        <Bell className="size-5.5" />
        {unread > 0 && (
          <span className="num absolute right-1 top-1 grid min-w-4.5 place-items-center rounded-full bg-gold px-1 text-[0.6875rem] font-bold leading-4.5 text-on-gold">{unread}</span>
        )}
      </IconButton>
      <Modal open={open} onClose={close} title="Xabarlar">
        <QueryView query={query} skeleton={<ListSkeleton rows={3} />}>
          {({ items }) => items.length === 0 ? <EmptyState icon={Bell} title="Xabar yo'q" /> : (
            <ul className="-my-3 divide-y divide-line">
              {items.map((item) => (
                <li key={item.id} className="py-3">
                  <p className="flex items-center gap-2 font-semibold">
                    {!item.is_read && <span className="size-2 shrink-0 rounded-full bg-gold" role="img" aria-label="Yangi" />}
                    {item.title}
                  </p>
                  {item.text && <p className="text-muted">{item.text}</p>}
                  <p className="num mt-1 text-small text-muted">{formatDateTime(item.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </QueryView>
      </Modal>
    </>
  );
}
