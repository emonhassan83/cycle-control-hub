"use client";

import { App as AntApp, ConfigProvider } from "antd";
import enUS from "antd/locale/en_US";
import { useEffect, useRef, useState } from "react";
import { Provider } from "react-redux";
import { hydrateState, makeStore, type AppStore, type RootState } from "@/store";
import { antdTheme } from "@/theme/antd";

const STORAGE_KEY = "cyclehub:v1";
const PERSISTED: (keyof RootState)[] = ["cart", "compare", "wishlist", "vehicle"];

function readPersisted(): Partial<RootState> | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<RootState>) : null;
  } catch {
    return null;
  }
}

function writePersisted(state: RootState) {
  try {
    const subset = Object.fromEntries(PERSISTED.map((k) => [k, state[k]]));
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(subset));
  } catch {
    /* storage unavailable (private mode / blocked) — state stays in memory */
  }
}

function StoreProvider({ children }: { children: React.ReactNode }) {
  const [store] = useState<AppStore>(() => makeStore());
  const hydrated = useRef(false);

  useEffect(() => {
    if (!hydrated.current) {
      hydrated.current = true;
      // Always dispatch so `app.hydrated` flips even when nothing was saved.
      store.dispatch(hydrateState(readPersisted() ?? {}));
    }
    return store.subscribe(() => writePersisted(store.getState()));
  }, [store]);

  return <Provider store={store}>{children}</Provider>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <ConfigProvider theme={antdTheme} locale={enUS}>
        <AntApp>{children}</AntApp>
      </ConfigProvider>
    </StoreProvider>
  );
}
