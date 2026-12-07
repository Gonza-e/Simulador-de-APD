/**
 * Dibujo SVG compartido de autómatas finitos.
 *
 * Layout circular: los estados se reparten en un círculo, el estado inicial
 * lleva una flecha de entrada y los finales doble círculo. Las aristas se
 * agrupan por par (from, to): si existe la arista inversa se dibujan dos
 * curvas separadas; los auto-bucles salen por arriba del estado.
 *
 * Es genérico para que lo usen tanto la pestaña "No generativas" de GLC
 * (classPrefix "glc") como el simulador AEF-λ → AEFND (classPrefix "fa").
 * Toda la presentación va por clases CSS; acá no se escribe style inline.
 *
 * Se expone como módulo UMD: window.SVGAutomaton / require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SVGAutomaton = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  function svgElement(doc, tag, attrs, text) {
    const node = doc.createElementNS(SVG_NS, tag);
    Object.keys(attrs || {}).forEach(function (key) {
      node.setAttribute(key, attrs[key]);
    });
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

  function boundary(position, target, distance) {
    const angle = Math.atan2(target.y - position.y, target.x - position.x);
    return {
      x: position.x + distance * Math.cos(angle),
      y: position.y + distance * Math.sin(angle),
    };
  }

  function groupEdges(edges) {
    const order = [];
    const groups = new Map();

    (edges || []).forEach(function (edge) {
      const edgeKey = edge.from + "\u0000" + edge.to;
      let group = groups.get(edgeKey);

      if (!group) {
        group = {
          from: edge.from,
          to: edge.to,
          labels: [],
          titles: [],
          kinds: [],
        };
        groups.set(edgeKey, group);
        order.push(group);
      }

      if (edge.label && group.labels.indexOf(edge.label) === -1) {
        group.labels.push(edge.label);
      }
      if (edge.title && group.titles.indexOf(edge.title) === -1) {
        group.titles.push(edge.title);
      }
      if (edge.kind && group.kinds.indexOf(edge.kind) === -1) {
        group.kinds.push(edge.kind);
      }
    });

    return order.map(function (group) {
      return {
        from: group.from,
        to: group.to,
        label: group.labels.join(", "),
        title: group.titles.join(" · "),
        lambda:
          group.kinds.length === 1 && group.kinds[0] === "lambda",
      };
    });
  }

  function labelPosition(start, end, control) {
    if (control) {
      const point = {
        x: (start.x + 2 * control.x + end.x) / 4,
        y: (start.y + 2 * control.y + end.y) / 4,
      };
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const length = Math.hypot(dx, dy) || 1;
      return {
        x: point.x + (-dy / length) * 11,
        y: point.y + (dx / length) * 11,
      };
    }

    const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy) || 1;
    return {
      x: mid.x + (-dy / length) * 12,
      y: mid.y + (dx / length) * 12,
    };
  }

  function render(container, options) {
    const doc = container.ownerDocument;
    const config = options || {};
    const prefix = config.classPrefix || "fa";
    const states = (config.states || []).slice();
    const initial = new Set(config.initial || []);
    const final = new Set(config.final || []);
    const edges = groupEdges(config.edges || []);
    const markerId = config.markerId || prefix + "-arrow";
    const padding = config.padding === undefined ? 64 : config.padding;
    const nodeRadius = config.nodeRadius === undefined ? 22 : config.nodeRadius;

    clear(container);

    if (states.length === 0) {
      return null;
    }

    const count = states.length;
    const width = Math.max(520, count * 72);
    const height = Math.max(340, count * 60);
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(width, height) / 2 - padding;

    const positions = new Map();
    states.forEach(function (state, index) {
      const angle =
        count === 1 ? 0 : -Math.PI / 2 + (2 * Math.PI * index) / count;
      positions.set(state, {
        x: count === 1 ? cx : cx + radius * Math.cos(angle),
        y: count === 1 ? cy : cy + radius * Math.sin(angle),
      });
    });

    const svg = svgElement(doc, "svg", {
      viewBox: "0 0 " + width + " " + height,
      class: config.svgClass || prefix + "-automaton-svg",
      role: "img",
      "aria-label": config.ariaLabel || "Autómata finito",
    });

    const defs = svgElement(doc, "defs");
    const marker = svgElement(doc, "marker", {
      id: markerId,
      viewBox: "0 0 10 10",
      refX: "9",
      refY: "5",
      markerWidth: "7",
      markerHeight: "7",
      orient: "auto-start-reverse",
    });
    marker.appendChild(
      svgElement(doc, "path", {
        d: "M 0 0 L 10 5 L 0 10 z",
        class: prefix + "-arrow-head",
      })
    );
    defs.appendChild(marker);
    svg.appendChild(defs);

    const edgesGroup = svgElement(doc, "g", {
      class: prefix + "-automaton-edges",
    });
    const nodesGroup = svgElement(doc, "g", {
      class: prefix + "-automaton-nodes",
    });

    const pairKeys = new Set();
    edges.forEach(function (edge) {
      pairKeys.add(edge.from + "\u0000" + edge.to);
    });

    edges.forEach(function (edge) {
      const p1 = positions.get(edge.from);
      const p2 = positions.get(edge.to);
      if (!p1 || !p2) {
        return;
      }

      const bidirectional = pairKeys.has(edge.to + "\u0000" + edge.from);
      const classes = [prefix + "-automaton-edge"];
      let labelPoint;

      const group = svgElement(doc, "g", {
        class: classes.join(" "),
      });

      if (edge.title) {
        group.appendChild(svgElement(doc, "title", {}, edge.title));
      }

      if (edge.from === edge.to) {
        const top = p1.y - nodeRadius;
        const d =
          "M " +
          (p1.x - 10) +
          " " +
          top +
          " C " +
          (p1.x - 42) +
          " " +
          (p1.y - 72) +
          ", " +
          (p1.x + 42) +
          " " +
          (p1.y - 72) +
          ", " +
          (p1.x + 10) +
          " " +
          top;
        group.appendChild(
          svgElement(doc, "path", {
            d: d,
            class:
              prefix +
              "-edge " +
              prefix +
              "-edge-self" +
              (edge.lambda ? " " + prefix + "-edge-lambda" : ""),
            "marker-end": "url(#" + markerId + ")",
          })
        );
        labelPoint = { x: p1.x, y: p1.y - nodeRadius - 40 };
      } else if (bidirectional) {
        const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const length = Math.hypot(dx, dy) || 1;
        const control = {
          x: mid.x + (-dy / length) * 20,
          y: mid.y + (dx / length) * 20,
        };
        const start = boundary(p1, control, nodeRadius);
        const end = boundary(p2, control, nodeRadius);
        const d =
          "M " +
          start.x +
          " " +
          start.y +
          " Q " +
          control.x +
          " " +
          control.y +
          " " +
          end.x +
          " " +
          end.y;
        group.appendChild(
          svgElement(doc, "path", {
            d: d,
            class:
              prefix +
              "-edge " +
              prefix +
              "-edge-bidirectional" +
              (edge.lambda ? " " + prefix + "-edge-lambda" : ""),
            "marker-end": "url(#" + markerId + ")",
          })
        );
        labelPoint = labelPosition(start, end, control);
      } else {
        const start = boundary(p1, p2, nodeRadius);
        const end = boundary(p2, p1, nodeRadius);
        group.appendChild(
          svgElement(doc, "line", {
            x1: start.x,
            y1: start.y,
            x2: end.x,
            y2: end.y,
            class:
              prefix +
              "-edge" +
              (edge.lambda ? " " + prefix + "-edge-lambda" : ""),
            "marker-end": "url(#" + markerId + ")",
          })
        );
        labelPoint = labelPosition(start, end, null);
      }

      if (edge.label) {
        group.appendChild(
          svgElement(
            doc,
            "text",
            {
              x: labelPoint.x,
              y: labelPoint.y,
              class:
                prefix +
                "-edge-label" +
                (edge.lambda ? " " + prefix + "-edge-label-lambda" : ""),
              "text-anchor": "middle",
            },
            edge.label
          )
        );
      }

      edgesGroup.appendChild(group);
    });

    states.forEach(function (state) {
      const position = positions.get(state);
      const classes = [prefix + "-state"];
      if (initial.has(state)) {
        classes.push(prefix + "-state-initial");
      }
      if (final.has(state)) {
        classes.push(prefix + "-state-final");
      }

      if (initial.has(state)) {
        nodesGroup.appendChild(
          svgElement(doc, "line", {
            x1: position.x - nodeRadius - 34,
            y1: position.y,
            x2: position.x - nodeRadius - 3,
            y2: position.y,
            class: prefix + "-initial-arrow",
            "marker-end": "url(#" + markerId + ")",
          })
        );
      }

      const group = svgElement(doc, "g", {
        class: classes.join(" "),
        transform: "translate(" + position.x + "," + position.y + ")",
      });
      group.appendChild(
        svgElement(doc, "circle", {
          r: nodeRadius,
          class: prefix + "-state-circle",
        })
      );
      if (final.has(state)) {
        group.appendChild(
          svgElement(doc, "circle", {
            r: nodeRadius - 4,
            class: prefix + "-state-final-inner",
          })
        );
      }
      group.appendChild(
        svgElement(
          doc,
          "text",
          { class: prefix + "-state-label", "text-anchor": "middle", dy: "4" },
          state
        )
      );

      const titleParts = [state];
      if (initial.has(state)) {
        titleParts.push("inicial");
      }
      if (final.has(state)) {
        titleParts.push("final");
      }
      group.appendChild(svgElement(doc, "title", {}, titleParts.join(" · ")));

      nodesGroup.appendChild(group);
    });

    svg.appendChild(edgesGroup);
    svg.appendChild(nodesGroup);
    container.appendChild(svg);

    return svg;
  }

  return {
    render: render,
  };
});
