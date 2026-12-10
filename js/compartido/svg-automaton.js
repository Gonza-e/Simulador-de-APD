/**
 * Dibujo SVG compartido de autómatas finitos.
 *
 * Layout circular: los estados se reparten en un círculo, el estado inicial
 * lleva una flecha de entrada y los finales doble círculo. Las aristas se
 * agrupan por par (from, to): si existe la arista inversa se dibujan dos
 * curvas separadas; los auto-bucles salen por arriba del estado.
 *
 * El viewBox se calcula con los límites reales del contenido (círculos,
 * flecha inicial, auto-bucles y etiquetas) y se centra con margen, así nunca
 * queda cortado. Además el SVG se envuelve en un contenedor con botones de
 * zoom, rueda del mouse y arrastre para moverse por el diagrama.
 *
 * Es genérico para que lo usen tanto la pestaña "No generativas" de GLC
 * (classPrefix "glc") como el simulador AEF-λ → AEFND (classPrefix "fa")
 * y el AEFND → AEFD (classPrefix "aefd").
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

  const SELF_LOOP_HALF_WIDTH = 42;
  const SELF_LOOP_HEIGHT = 72;
  const SELF_LOOP_LABEL_OFFSET = 40;
  const INITIAL_ARROW_LENGTH = 34;
  const MIN_ZOOM = 0.5;
  const MAX_ZOOM = 6;
  const ZOOM_STEP = 1.25;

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

  function round(value) {
    return Math.round(value * 100) / 100;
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

  /**
   * Acumula los límites del dibujo sin depender de getBBox(), que no está
   * disponible de forma confiable fuera del navegador. Las etiquetas se
   * estiman a partir de su longitud y del tamaño de fuente usado por CSS.
   */
  function createBounds() {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    function add(x, y) {
      if (!isFinite(x) || !isFinite(y)) {
        return;
      }
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }

    function addBox(x, y, width, height) {
      add(x, y);
      add(x + width, y + height);
    }

    function addLabel(point, text) {
      if (!text) {
        return;
      }
      const halfWidth = Math.max(10, String(text).length * 3.6);
      const halfHeight = 9;
      addBox(
        point.x - halfWidth,
        point.y - halfHeight,
        halfWidth * 2,
        halfHeight * 2
      );
    }

    return {
      add: add,
      addBox: addBox,
      addLabel: addLabel,
      result: function () {
        if (!isFinite(minX)) {
          return null;
        }
        return { minX: minX, minY: minY, maxX: maxX, maxY: maxY };
      },
    };
  }

  function contentViewBox(bounds, config) {
    const margin = config.margin === undefined ? 34 : config.margin;
    const minWidth = config.minWidth === undefined ? 520 : config.minWidth;
    const minHeight = config.minHeight === undefined ? 360 : config.minHeight;
    const aspect = 4 / 3;

    const contentWidth = Math.max(bounds.maxX - bounds.minX, 1);
    const contentHeight = Math.max(bounds.maxY - bounds.minY, 1);

    let width = Math.max(contentWidth + margin * 2, minWidth);
    let height = Math.max(contentHeight + margin * 2, minHeight);

    if (width / height < aspect) {
      width = height * aspect;
    } else {
      height = width / aspect;
    }

    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerY = (bounds.minY + bounds.maxY) / 2;

    return {
      x: centerX - width / 2,
      y: centerY - height / 2,
      w: width,
      h: height,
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
    const layoutWidth = Math.max(520, count * 72);
    const layoutHeight = Math.max(340, count * 60);
    const cx = layoutWidth / 2;
    const cy = layoutHeight / 2;
    const radius = Math.min(layoutWidth, layoutHeight) / 2 - padding;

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

    const bounds = createBounds();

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
          (p1.x - SELF_LOOP_HALF_WIDTH) +
          " " +
          (p1.y - SELF_LOOP_HEIGHT) +
          ", " +
          (p1.x + SELF_LOOP_HALF_WIDTH) +
          " " +
          (p1.y - SELF_LOOP_HEIGHT) +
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
        labelPoint = {
          x: p1.x,
          y: p1.y - nodeRadius - SELF_LOOP_LABEL_OFFSET,
        };

        // Los puntos de control acotan la curva del auto-bucle por arriba.
        bounds.addBox(
          p1.x - SELF_LOOP_HALF_WIDTH,
          p1.y - SELF_LOOP_HEIGHT,
          SELF_LOOP_HALF_WIDTH * 2,
          nodeRadius + SELF_LOOP_HEIGHT
        );
        bounds.add(p1.x - 10, top);
        bounds.add(p1.x + 10, top);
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

        bounds.add(start.x, start.y);
        bounds.add(end.x, end.y);
        bounds.add(control.x, control.y);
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

        bounds.add(start.x, start.y);
        bounds.add(end.x, end.y);
      }

      if (edge.label) {
        bounds.addLabel(labelPoint, edge.label);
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
            x1: position.x - nodeRadius - INITIAL_ARROW_LENGTH,
            y1: position.y,
            x2: position.x - nodeRadius - 3,
            y2: position.y,
            class: prefix + "-initial-arrow",
            "marker-end": "url(#" + markerId + ")",
          })
        );
        bounds.add(position.x - nodeRadius - INITIAL_ARROW_LENGTH, position.y);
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

      bounds.addBox(
        position.x - nodeRadius,
        position.y - nodeRadius,
        nodeRadius * 2,
        nodeRadius * 2
      );
      bounds.addLabel({ x: position.x, y: position.y }, state);
    });

    const baseView = contentViewBox(bounds.result(), config);
    const view = { x: baseView.x, y: baseView.y, w: baseView.w, h: baseView.h };
    let zoom = 1;

    function applyView() {
      svg.setAttribute(
        "viewBox",
        [round(view.x), round(view.y), round(view.w), round(view.h)].join(" ")
      );
    }

    function clampZoom(value) {
      return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value));
    }

    function zoomTo(nextZoom, clientX, clientY) {
      const targetZoom = clampZoom(nextZoom);
      if (targetZoom === zoom) {
        return;
      }

      const nextWidth = baseView.w / targetZoom;
      const nextHeight = baseView.h / targetZoom;
      const ratio = nextWidth / view.w;

      let anchorX = view.x + view.w / 2;
      let anchorY = view.y + view.h / 2;

      const rect = svg.getBoundingClientRect
        ? svg.getBoundingClientRect()
        : null;
      if (
        rect &&
        rect.width > 0 &&
        rect.height > 0 &&
        isFinite(clientX) &&
        isFinite(clientY)
      ) {
        anchorX = view.x + ((clientX - rect.left) / rect.width) * view.w;
        anchorY = view.y + ((clientY - rect.top) / rect.height) * view.h;
      }

      view.x = anchorX - (anchorX - view.x) * ratio;
      view.y = anchorY - (anchorY - view.y) * ratio;
      view.w = nextWidth;
      view.h = nextHeight;
      zoom = targetZoom;
      applyView();
    }

    function resetView() {
      zoom = 1;
      view.x = baseView.x;
      view.y = baseView.y;
      view.w = baseView.w;
      view.h = baseView.h;
      applyView();
    }

    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragStartView = null;

    function onPointerDown(event) {
      if (event.button !== undefined && event.button !== 0) {
        return;
      }
      dragging = true;
      dragStartX = event.clientX;
      dragStartY = event.clientY;
      dragStartView = { x: view.x, y: view.y };
      svg.classList.add(prefix + "-automaton-panning");
      if (svg.setPointerCapture && event.pointerId !== undefined) {
        try {
          svg.setPointerCapture(event.pointerId);
        } catch (error) {
          // Sin captura el arrastre igual funciona mientras el puntero siga
          // sobre el documento.
        }
      }
      if (event.preventDefault) {
        event.preventDefault();
      }
    }

    function onPointerMove(event) {
      if (!dragging || !dragStartView) {
        return;
      }
      const rect = svg.getBoundingClientRect
        ? svg.getBoundingClientRect()
        : null;
      const scaleX = rect && rect.width > 0 ? view.w / rect.width : 1;
      const scaleY = rect && rect.height > 0 ? view.h / rect.height : 1;

      view.x = dragStartView.x - (event.clientX - dragStartX) * scaleX;
      view.y = dragStartView.y - (event.clientY - dragStartY) * scaleY;
      applyView();

      if (event.preventDefault) {
        event.preventDefault();
      }
    }

    function stopDragging() {
      dragging = false;
      dragStartView = null;
      svg.classList.remove(prefix + "-automaton-panning");
    }

    function onWheel(event) {
      if (event.preventDefault) {
        event.preventDefault();
      }
      const factor = event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
      zoomTo(zoom * factor, event.clientX, event.clientY);
    }

    applyView();

    svg.appendChild(edgesGroup);
    svg.appendChild(nodesGroup);

    const viewport = doc.createElement("div");
    viewport.className = "automaton-viewport " + prefix + "-automaton-viewport";

    const controls = doc.createElement("div");
    controls.className = "automaton-controls";

    function zoomButton(action, text, label) {
      const button = doc.createElement("button");
      button.type = "button";
      button.className = "automaton-zoom-btn";
      button.setAttribute("data-automaton-action", action);
      button.setAttribute("aria-label", label);
      button.setAttribute("title", label);
      button.textContent = text;
      controls.appendChild(button);
      return button;
    }

    zoomButton("in", "+", "Acercar").addEventListener("click", function () {
      zoomTo(zoom * ZOOM_STEP);
    });
    zoomButton("out", "−", "Alejar").addEventListener("click", function () {
      zoomTo(zoom / ZOOM_STEP);
    });
    zoomButton("reset", "Centrar", "Centrar y restablecer el zoom").addEventListener(
      "click",
      resetView
    );

    viewport.appendChild(controls);
    viewport.appendChild(svg);
    container.appendChild(viewport);

    svg.classList.add(prefix + "-automaton-zoomable");
    svg.addEventListener("wheel", onWheel, { passive: false });
    svg.addEventListener("pointerdown", onPointerDown);
    doc.addEventListener("pointermove", onPointerMove);
    doc.addEventListener("pointerup", stopDragging);
    doc.addEventListener("pointercancel", stopDragging);

    return svg;
  }

  return {
    render: render,
  };
});
