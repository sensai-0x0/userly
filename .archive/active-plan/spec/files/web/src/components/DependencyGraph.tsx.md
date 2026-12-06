# GRAPH_VIEW

Render Cytoscape graph with accessible labels, dashed planned edges and source-linked inspection.

Dependencies: UI_PACKAGES, GRAPH_API | Acceptance: Users can traverse graph without relying on colour alone. | Scope: poc.

Userly target `src/components/DependencyGraph.tsx`. Selectable HTML controls expose the same nodes and textual states as the canvas. Keyboard actions zoom and fit the visualization. The browser draft graph displays proposed links and pinned metadata. The workflow API projects persisted artifact dependencies separately.
