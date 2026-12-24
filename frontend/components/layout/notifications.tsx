"use client";

import { Bell } from "lucide-react";
import { useState } from "react";
import { IconButton } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/states";
import { markNotificationsRead } from "@/lib/demo/actions";
import { useDemo } from "@/lib/demo/store";
import { formatDateTime } from "@/lib/format";

export function Notifications() {
  const notifications = useDemo((state) => state.notifications);
  const [open, setOpen] = useState(false);
  const unread = notifications.filter((item) => !item.read).length;

  function close() {
    setOpen(false);
    markNotificationsRead();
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
        {notifications.length === 0 ? <EmptyState icon={Bell} title="Xabar yo'q" /> : (
          <ul className="-my-3 divide-y divide-line">
            {notifications.map((item) => (
              <li key={item.id} className="py-3">
                <p className="flex items-center gap-2 font-semibold">
                  {!item.read && <span className="size-2 rounded-full bg-gold" aria-label="Yangi" />}
                  {item.title}
                </p>
                <p className="text-muted">{item.text}</p>
                <p className="num mt-1 text-small text-muted">{formatDateTime(item.createdAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </>
  );
}
