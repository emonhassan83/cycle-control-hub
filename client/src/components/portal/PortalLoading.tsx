"use client";

import { Skeleton } from "antd";

export function PortalLoading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <Skeleton.Input active style={{ width: 280, height: 36 }} />
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton.Node key={i} active style={{ width: "100%", height: 120 }} />
        ))}
      </div>
      <div className="mt-6">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    </div>
  );
}
