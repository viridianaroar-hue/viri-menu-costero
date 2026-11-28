"use client";

import { useSyncExternalStore } from "react";
import { localNow } from "@/lib/menu/seasons";

const subscribe = (cb: () => void) => {
  const id = window.setInterval(cb, 60_000);
  return () => window.clearInterval(id);
};

/**
 * Segunda verificación con el reloj del teléfono: oculta la sección si la temporada
 * terminó entre dos actualizaciones del servidor (o en la copia estática).
 */
export function SeasonGate({
  startsAt,
  endsAt,
  timeZone,
  children,
}: {
  startsAt?: string;
  endsAt?: string;
  timeZone: string;
  children: React.ReactNode;
}) {
  const active = useSyncExternalStore(
    subscribe,
    () => {
      if (!startsAt || !endsAt) return false;
      const now = localNow(timeZone);
      return now >= startsAt && now < endsAt;
    },
    () => true, // en el servidor ya se filtró por fecha
  );
  return active ? <>{children}</> : null;
}
