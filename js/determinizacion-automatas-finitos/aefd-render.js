/**
 * aefd-render.js
 * -----------------------------------------------------------------------
 * Render de la pantalla AEFND → AEFD.
 *
 * No conoce el algoritmo: recibe el resultado de fa-subset.js y dibuja:
 *
 *   - el árbol de conjuntos accesibles de izquierda a derecha, con las
 *     hojas repetidas tachadas y rotuladas "ya analizado"
 *   - la tabla del AEFD
 *   - el diagrama de solo lectura (SVGAutomaton, reutilizado tal cual)
 *   - las notas dinámicas de finales y del estado trampa ∅
 *
 * El árbol y la tabla aceptan { visibleSteps } para revelarse paso a paso.
 * Toda la presentación va por clases CSS.
 *
 * Se expone como módulo UMD: window.AEFDRender / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("../automatas-finitos/fa-model.js"),
      require("../compartido/svg-automaton.js")
    );
  } else {
    root.AEFDRender = factory(root.FA, root.SVGAutomaton);
  }
})(typeof self !== "undefined" ? self : this, function (FA, SVGAutomaton) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const NODE_HEIGHT = 34;
  const ROW_GAP = 86;
  const LEVEL_GAP = 190;
  const MARGIN_X = 44;
  const MARGIN_Y = 38;

  function createElement(doc, tag, className, text) {
    const node = doc.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== undefined && text !== null) {
      node.textContent = text;
    }
    return node;
  }

  function clear(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function svgElement(doc, tag, attrs, text) {
    const node = doc.createElementNS(SVG_NS, tag);
    Object.keys(attrs || {}).forEach(function (attribute) {
      node.setAttribute(attribute, attrs[attribute]);
    });
    if (text !== undefined && text !== null) {
      node.textContent = text;
    }
    return node;
  }

  function visibleCount(options) {
    if (!options || options.visibleSteps == null) {
      return Infinity;
    }
    return Math.max(0, options.visibleSteps);
  }

  function nodeWidth(label) {
    return Math.max(54, String(label || "").length * 8.6 + 24);
  }

  function renderTree(container, result, options) {
    const doc = container.ownerDocument;
    clear(container);

    const count = visibleCount(options);
    const rootId = result.tree.rootId;
    if (!rootId) {
      return null;
    }

    const nodeById = new Map();
    result.tree.nodes.forEach(function (node) {
      nodeById.set(node.id, node);
    });

    const visibleNodes = new Set([rootId]);
    const visibleEdges = [];

    result.tree.edges.forEach(function (edge) {
      if (edge.stepIndex < count) {
        visibleEdges.push(edge);
        visibleNodes.add(edge.to);
      }
    });

    const childrenMap = new Map();
    visibleEdges.forEach(function (edge) {
      if (!childrenMap.has(edge.from)) {
        childrenMap.set(edge.from, []);
      }
      childrenMap.get(edge.from).push(edge);
    });

    const positions = new Map();
    let leafRow = 0;

    function layoutNode(nodeId, depth) {
      const children = childrenMap.get(nodeId) || [];
      let row;

      if (children.length === 0) {
        row = leafRow;
        leafRow++;
      } else {
        const childRows = children.map(function (edge) {
          return layoutNode(edge.to, depth + 1);
        });
        row =
          childRows.reduce(function (sum, value) {
            return sum + value;
          }, 0) / childRows.length;
      }

      positions.set(nodeId, {
        x: MARGIN_X + depth * LEVEL_GAP,
        y: MARGIN_Y + row * ROW_GAP,
        depth: depth,
        width: nodeWidth(nodeById.get(nodeId).label),
      });
      return row;
    }

    layoutNode(rootId, 0);

    let maxX = 0;
    let maxY = 0;
    positions.forEach(function (position) {
      maxX = Math.max(maxX, position.x + position.width / 2);
      maxY = Math.max(maxY, position.y + NODE_HEIGHT / 2);
    });

    const width = Math.max(320, Math.ceil(maxX + MARGIN_X));
    const height = Math.max(140, Math.ceil(maxY + MARGIN_Y + 34));

    const svg = svgElement(doc, "svg", {
      viewBox: "0 0 " + width + " " + height,
      width: width,
      height: height,
      class: "aefd-tree-svg",
      role: "img",
      "aria-label": "Árbol de conjuntos accesibles",
    });

    const edgesGroup = svgElement(doc, "g", { class: "aefd-tree-edges" });
    const nodesGroup = svgElement(doc, "g", { class: "aefd-tree-nodes" });

    visibleEdges.forEach(function (edge) {
      const from = positions.get(edge.from);
      const to = positions.get(edge.to);
      if (!from || !to) {
        return;
      }

      const startX = from.x + from.width / 2;
      const endX = to.x - to.width / 2;
      const middleX = (startX + endX) / 2;
      const path =
        "M " +
        startX +
        " " +
        from.y +
        " C " +
        middleX +
        " " +
        from.y +
        ", " +
        middleX +
        " " +
        to.y +
        ", " +
        endX +
        " " +
        to.y;

      edgesGroup.appendChild(
        svgElement(doc, "path", {
          d: path,
          class:
            "aefd-tree-edge" +
            (edge.isNew ? "" : " aefd-tree-edge-repeat"),
        })
      );

      edgesGroup.appendChild(
        svgElement(
          doc,
          "text",
          {
            x: middleX,
            y: (from.y + to.y) / 2 - 7,
            class: "aefd-tree-edge-label",
            "text-anchor": "middle",
          },
          edge.symbol
        )
      );
    });

    Array.from(visibleNodes).forEach(function (nodeId) {
      const node = nodeById.get(nodeId);
      const position = positions.get(nodeId);
      if (!node || !position) {
        return;
      }

      const classes = ["aefd-tree-node"];
      if (node.final) {
        classes.push("aefd-tree-node-final");
      }
      if (node.trap) {
        classes.push("aefd-tree-node-trap");
      }
      if (node.repeat) {
        classes.push("aefd-tree-node-repeat");
      }

      const group = svgElement(doc, "g", {
        class: classes.join(" "),
        transform:
          "translate(" + position.x + "," + position.y + ")",
      });

      group.appendChild(
        svgElement(doc, "rect", {
          x: -position.width / 2,
          y: -NODE_HEIGHT / 2,
          width: position.width,
          height: NODE_HEIGHT,
          rx: 12,
          ry: 12,
          class: "aefd-tree-node-box",
        })
      );

      group.appendChild(
        svgElement(
          doc,
          "text",
          {
            x: 0,
            y: 4,
            class: "aefd-tree-label",
            "text-anchor": "middle",
          },
          node.label
        )
      );

      if (node.repeat) {
        group.appendChild(
          svgElement(
            doc,
            "text",
            {
              x: 0,
              y: NODE_HEIGHT / 2 + 15,
              class: "aefd-tree-analyzed",
              "text-anchor": "middle",
            },
            "ya analizado"
          )
        );
      }

      const titleParts = [node.label];
      if (node.final) {
        titleParts.push("final");
      }
      if (node.trap) {
        titleParts.push("estado trampa");
      }
      if (node.repeat) {
        titleParts.push("ya analizado");
      }
      group.appendChild(
        svgElement(doc, "title", {}, titleParts.join(" · "))
      );

      nodesGroup.appendChild(group);
    });

    svg.appendChild(edgesGroup);
    svg.appendChild(nodesGroup);
    container.appendChild(svg);
    return svg;
  }

  function renderTable(container, result, options) {
    const doc = container.ownerDocument;
    clear(container);

    const count = visibleCount(options);
    const wrapper = createElement(doc, "div", "aefd-table-wrap");
    const table = createElement(doc, "table", "aefd-table");
    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");

    headRow.appendChild(createElement(doc, "th", "aefd-corner", "q"));
    result.table.symbols.forEach(function (symbol) {
      headRow.appendChild(createElement(doc, "th", null, symbol));
    });
    headRow.appendChild(createElement(doc, "th", null, "F"));
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");
    result.table.rows.forEach(function (row) {
      const isVisible =
        row.start ||
        row.discoveredAtStep == null ||
        row.discoveredAtStep < count;
      if (!isVisible) {
        return;
      }

      const tr = doc.createElement("tr");
      if (row.start) {
        tr.className = "aefd-row-initial";
      }

      const labelCell = createElement(doc, "td", "aefd-row-label", row.label);
      labelCell.title =
        row.states.length === 0
          ? "Conjunto vacío"
          : "Conjunto {" + row.states.join(",") + "}";
      tr.appendChild(labelCell);

      result.table.symbols.forEach(function (symbol) {
        const cell = row.cells[symbol];
        const td = createElement(
          doc,
          "td",
          cell.states.length === 0 ? "aefd-cell-empty-set" : null,
          cell.label
        );
        tr.appendChild(td);
      });

      tr.appendChild(
        createElement(
          doc,
          "td",
          row.final ? "aefd-final-cell" : null,
          row.final ? "1" : ""
        )
      );
      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    wrapper.appendChild(table);
    container.appendChild(wrapper);
    return table;
  }

  function buildEdges(dfa) {
    const edges = [];
    dfa.Q.forEach(function (state) {
      dfa.Sigma.forEach(function (symbol) {
        FA.destinations(dfa, state, symbol).forEach(function (destination) {
          edges.push({
            from: state,
            to: destination,
            label: symbol,
            title: state + ", " + symbol + " → " + destination,
          });
        });
      });
    });
    return edges;
  }

  function formatSet(items) {
    return "{" + (items || []).join(", ") + "}";
  }

  function renderDiagram(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    SVGAutomaton.render(container, {
      classPrefix: "aefd",
      markerId: "aefd-dfa-arrow",
      svgClass: "aefd-automaton-svg",
      ariaLabel: "AEFD resultante",
      states: result.dfa.Q,
      initial: result.dfa.I,
      final: result.dfa.F,
      edges: buildEdges(result.dfa),
      nodeRadius: 30,
    });

    const caption = createElement(doc, "p", "aefd-diagram-caption");
    caption.appendChild(
      createElement(doc, "span", "aefd-caption-label", "Inicial: ")
    );
    caption.appendChild(
      createElement(doc, "code", "aefd-caption-value", formatSet(result.dfa.I))
    );
    caption.appendChild(
      createElement(doc, "span", "aefd-caption-label", " · Finales: ")
    );
    caption.appendChild(
      createElement(doc, "code", "aefd-caption-value", formatSet(result.dfa.F))
    );
    container.appendChild(caption);
  }

  function renderNotes(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    result.finalReasons.forEach(function (reason) {
      container.appendChild(
        createElement(doc, "p", "aefd-note aefd-note-final", reason.text)
      );
    });

    if (result.trapNote) {
      container.appendChild(
        createElement(doc, "p", "aefd-note aefd-note-trap", result.trapNote)
      );
    }
  }

  function renderAll(blocks, result, options) {
    renderTree(blocks.tree, result, options);
    renderTable(blocks.table, result, options);
    renderDiagram(blocks.diagram, result);
    renderNotes(blocks.notes, result);
  }

  return {
    renderTree: renderTree,
    renderTable: renderTable,
    renderDiagram: renderDiagram,
    renderNotes: renderNotes,
    renderAll: renderAll,
    formatSet: formatSet,
  };
});
