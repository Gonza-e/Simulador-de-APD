/**
 * tree-render.js
 * -----------------------------------------------------------------------
 * Dibuja en SVG el árbol de configuraciones que produce runSingleTest()
 * (vía test-runner.js), y renderiza la tabla de resultados de un batch
 * de strings.
 *
 * Recibe `document` inyectado (igual que graph-editor.js recibe la
 * librería cytoscape) para poder testear la construcción del DOM/SVG
 * con jsdom, sin depender de un navegador real. En el navegador real
 * simplemente se le pasa el `document` global.
 *
 * Colores de estado de nodo (coherentes con status de simulator.js):
 *   active     -> gris (rama que se cortó por otra razón, no debería
 *                 quedar ninguno "activo" al terminar la simulación,
 *                 salvo que se haya truncado por el tope de seguridad)
 *   accepted   -> verde
 *   rejected   -> rojo tenue
 *   loop-cut   -> naranja (ciclo detectado y cortado)
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./tree-layout.js"));
  } else {
    root.PDATreeRender = factory(root.PDATreeLayout);
  }
})(typeof self !== "undefined" ? self : this, function (PDATreeLayout) {
  "use strict";

  const NODE_RADIUS = 22;
  const STATUS_COLORS = {
    active: "#9ca3af",
    accepted: "#16a34a",
    rejected: "#f3a0a0",
    "loop-cut": "#f59e0b",
  };
  const STATUS_LABELS = {
    active: "activo",
    accepted: "aceptado",
    rejected: "rechazado",
    "loop-cut": "ciclo cortado",
  };

  const SVG_NS = "http://www.w3.org/2000/svg";

  function el(document, tag, attrs, text) {
    const e = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs || {}).forEach((k) => e.setAttribute(k, attrs[k]));
    if (text != null) e.textContent = text;
    return e;
  }

  /**
   * Dibuja el árbol de configuraciones dentro de `container` (un
   * elemento del DOM real, p.ej. un <div>). `testResult` es lo que
   * devuelve test-runner.runSingleTest().
   *
   * Devuelve un objeto con referencias útiles: { svg, onNodeClick } por
   * si el consumidor quiere engancharle handlers adicionales.
   */
  function renderTree(document, container, testResult, options) {
    const opts = Object.assign({ onNodeClick: null }, options);
    container.innerHTML = "";

    const positions = PDATreeLayout.layoutForest(testResult.forest);
    const bounds = PDATreeLayout.computeBounds(positions);
    const margin = 40;
    const width = bounds.width + margin * 2;
    const height = bounds.maxY + margin * 2;

    const svg = el(document, "svg", {
      viewBox: `${bounds.minX === Infinity ? 0 : bounds.minX - margin} ${-margin} ${width} ${height}`,
      width: Math.max(width, 200),
      height: Math.max(height, 120),
      class: "pda-tree-svg",
    });

    const acceptingSet = new Set(testResult.acceptingNodeIds);
    // Para resaltar el/los caminos de aceptación con una línea más gruesa.
    const acceptedEdgeKeys = new Set();
    testResult.acceptingPaths.forEach((path) => {
      for (let i = 0; i < path.length - 1; i++) {
        acceptedEdgeKeys.add(`${path[i].id}->${path[i + 1].id}`);
      }
    });

    const edgesGroup = el(document, "g", { class: "pda-tree-edges" });
    const nodesGroup = el(document, "g", { class: "pda-tree-nodes" });

    function walk(node, parent) {
      if (parent) {
        const p1 = positions.get(parent.id);
        const p2 = positions.get(node.id);
        const isAccepted = acceptedEdgeKeys.has(`${parent.id}->${node.id}`);
        const line = el(document, "line", {
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          class: isAccepted ? "pda-edge pda-edge-accepted" : "pda-edge",
          stroke: isAccepted ? "#16a34a" : "#9ca3af",
          "stroke-width": isAccepted ? 3 : 1.5,
        });
        edgesGroup.appendChild(line);

        // Etiqueta de la acción (scan:a / write:b / read:a) a mitad de camino.
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;
        const label = el(
          document,
          "text",
          { x: midX, y: midY, class: "pda-edge-label", "font-size": 9, "text-anchor": "middle" },
          testResult.formatAction(node)
        );
        edgesGroup.appendChild(label);
      }

      const pos = positions.get(node.id);
      const g = el(document, "g", {
        class: "pda-tree-node",
        "data-node-id": node.id,
        transform: `translate(${pos.x},${pos.y})`,
      });
      const circle = el(document, "circle", {
        r: NODE_RADIUS,
        fill: STATUS_COLORS[node.status] || STATUS_COLORS.active,
        stroke: "#1f2937",
        "stroke-width": acceptingSet.has(node.id) ? 3 : 1,
      });
      const label = el(document, "text", { "text-anchor": "middle", dy: 4, "font-size": 11 }, node.state);
      g.appendChild(circle);
      g.appendChild(label);

      if (opts.onNodeClick) {
        g.addEventListener("click", () => opts.onNodeClick(node, testResult.formatConfiguration(node)));
      }
      // title (tooltip nativo) con la configuración completa (q, φ, σ).
      const title = el(document, "title", {}, testResult.formatConfiguration(node));
      g.appendChild(title);

      nodesGroup.appendChild(g);
      (node.children || []).forEach((c) => walk(c, node));
    }

    testResult.forest.forEach((root) => walk(root, null));

    svg.appendChild(edgesGroup);
    svg.appendChild(nodesGroup);
    container.appendChild(svg);

    return { svg };
  }

  /**
   * Renderiza la tabla de resumen de un batch de strings dentro de
   * `container`. `batchResult` es lo que devuelve test-runner.runBatchTest().
   * `onRowClick(result)` se dispara al hacer click en una fila (para
   * mostrar el árbol de ese string en particular).
   */
  function renderBatchTable(document, container, batchResult, options) {
    const opts = Object.assign({ onRowClick: null }, options);
    container.innerHTML = "";

    const summaryDiv = document.createElement("div");
    summaryDiv.className = "pda-batch-summary";
    summaryDiv.textContent =
      `${batchResult.summary.total} strings — ` +
      `${batchResult.summary.accepted} aceptados, ` +
      `${batchResult.summary.rejected} rechazados` +
      (batchResult.summary.truncated > 0 ? ` (${batchResult.summary.truncated} truncados por límite de pasos)` : "");
    container.appendChild(summaryDiv);

    const table = document.createElement("table");
    table.className = "pda-batch-table";

    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    ["String", "Resultado", "Nodos explorados", "Profundidad"].forEach((h) => {
      const th = document.createElement("th");
      th.textContent = h;
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    batchResult.results.forEach((r) => {
      const tr = document.createElement("tr");
      tr.className = r.accepted ? "pda-row-accepted" : "pda-row-rejected";
      tr.dataset.input = r.input;

      const tdInput = document.createElement("td");
      tdInput.textContent = r.input === "" ? "λ (cadena vacía)" : r.input;
      tr.appendChild(tdInput);

      const tdResult = document.createElement("td");
      tdResult.textContent = r.accepted ? "Aceptado" : "Rechazado";
      tr.appendChild(tdResult);

      const tdNodes = document.createElement("td");
      tdNodes.textContent = String(r.totalNodes);
      tr.appendChild(tdNodes);

      const tdDepth = document.createElement("td");
      tdDepth.textContent = String(r.maxDepth);
      tr.appendChild(tdDepth);

      if (opts.onRowClick) {
        tr.addEventListener("click", () => opts.onRowClick(r));
        tr.style.cursor = "pointer";
      }

      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    container.appendChild(table);

    return { table, summaryDiv };
  }

  return { renderTree, renderBatchTable, STATUS_COLORS, STATUS_LABELS };
});
