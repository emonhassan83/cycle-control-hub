"use client";

import { Modal, type ModalProps } from "antd";
import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * Ant Design Modal that only mounts after hydration.
 * Needed for `forceRender` modals (kept mounted so a Form instance stays connected):
 * their portal renders on the client but not on the server, which breaks hydration.
 */
export function ClientModal(props: ModalProps) {
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  return mounted ? <Modal {...props} /> : null;
}
