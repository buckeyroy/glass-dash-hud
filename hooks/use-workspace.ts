"use client";

import { useMemo, useState } from "react";
import { INITIAL_WIDGETS, WIDGET_CATALOG } from "@/lib/widgets";
import type { BoardId, WidgetInstance, WidgetType } from "@/lib/types";

export function useWorkspace() {
  const [board, setBoard] = useState<BoardId>("overview");
  const [widgets, setWidgets] = useState<WidgetInstance[]>(INITIAL_WIDGETS);
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return widgets.filter((widget) => {
      if (widget.removed || widget.board !== board) return false;
      if (!q) return true;
      const title = WIDGET_CATALOG[widget.type].title.toLowerCase();
      return title.includes(q) || widget.type.includes(q);
    });
  }, [board, query, widgets]);

  const docked = visible.filter((widget) => widget.pinned);
  const floating = visible.filter((widget) => !widget.pinned);

  const removedOnBoard = widgets.filter(
    (widget) => widget.removed && widget.board === board
  );

  function togglePin(id: string) {
    setWidgets((prev) =>
      prev.map((widget) =>
        widget.id === id ? { ...widget, pinned: !widget.pinned } : widget
      )
    );
  }

  function toggleCollapse(id: string) {
    setWidgets((prev) =>
      prev.map((widget) =>
        widget.id === id ? { ...widget, collapsed: !widget.collapsed } : widget
      )
    );
  }

  function removeWidget(id: string) {
    setWidgets((prev) =>
      prev.map((widget) =>
        widget.id === id ? { ...widget, removed: true } : widget
      )
    );
  }

  function restoreWidget(id: string) {
    setWidgets((prev) =>
      prev.map((widget) =>
        widget.id === id
          ? { ...widget, removed: false, pinned: true, collapsed: false }
          : widget
      )
    );
  }

  function addWidget(type: WidgetType) {
    setWidgets((prev) => {
      const existing = prev.find(
        (widget) => widget.type === type && widget.board === board
      );
      if (existing) {
        return prev.map((widget) =>
          widget.id === existing.id
            ? { ...widget, removed: false, pinned: true }
            : widget
        );
      }
      return [
        ...prev,
        {
          id: `w-${type}-${Date.now()}`,
          type,
          board,
          pinned: true,
          collapsed: false,
          removed: false,
        },
      ];
    });
  }

  return {
    board,
    setBoard,
    query,
    setQuery,
    widgets,
    docked,
    floating,
    removedOnBoard,
    togglePin,
    toggleCollapse,
    removeWidget,
    restoreWidget,
    addWidget,
  };
}
