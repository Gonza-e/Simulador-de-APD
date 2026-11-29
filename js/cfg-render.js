/**
 * Render de las transformaciones de GLC.
 *
 * No conoce los algoritmos: recibe el resultado de cfg-useless / cfg-lambda
 * y dibuja tablas, conjuntos y gramáticas. Toda la presentación (tachado,
 * resaltado, colores) va por clases CSS; acá no se escribe style inline.
 *
 * Se expone como módulo UMD: window.CFGRender / require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./cfg-grammar.js"));
  } else {
    root.CFGRender = factory(root.CFG);
  }
})(typeof self !== "undefined" ? self : this, function (CFG) {
  "use strict";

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

  function formatSet(items) {
    if (!items || items.length === 0) {
      return "∅";
    }
    return "{ " + items.join(", ") + " }";
  }

  function formatProductionSet(ids, productions) {
    if (!ids || ids.length === 0) {
      return "∅";
    }
    return (
      "{ " +
      ids
        .map(function (id) {
          return CFG.formatProduction(productions[id]);
        })
        .join(", ") +
      " }"
    );
  }

  function formatProductions(productions) {
    if (!productions || productions.length === 0) {
      return "∅";
    }
    return (
      "{ " +
      productions
        .map(function (production) {
          return CFG.formatProduction(production);
        })
        .join(", ") +
      " }"
    );
  }

  function appendText(parent, text) {
    parent.appendChild(parent.ownerDocument.createTextNode(text));
    return parent;
  }

  function paragraphWithCode(doc, label, value) {
    const paragraph = createElement(doc, "p", "glc-set-line");
    paragraph.appendChild(createElement(doc, "span", "glc-set-label", label));
    paragraph.appendChild(createElement(doc, "code", "glc-set", value));
    return paragraph;
  }

  function productionList(doc, title, productions) {
    const block = createElement(doc, "div", "glc-result-list");
    block.appendChild(
      createElement(
        doc,
        "h4",
        "glc-mini-title",
        title + " (" + productions.length + ")"
      )
    );

    if (productions.length === 0) {
      block.appendChild(createElement(doc, "p", "glc-note", "Ninguna."));
      return block;
    }

    const list = createElement(doc, "ul", "glc-production-list");
    productions.forEach(function (production) {
      const item = doc.createElement("li");
      item.appendChild(
        createElement(doc, "code", "glc-production", CFG.formatProduction(production))
      );
      list.appendChild(item);
    });
    block.appendChild(list);
    return block;
  }

  /* =====================================================================
     Pestaña 1: producciones inútiles
     ===================================================================== */

  function renderUselessTable(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    const table = createElement(doc, "table", "glc-table glc-useless-table");
    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");
    headRow.appendChild(createElement(doc, "th", null, "Producción"));
    headRow.appendChild(createElement(doc, "th", "glc-col-mark", "T"));
    headRow.appendChild(createElement(doc, "th", "glc-col-mark", "Σ"));
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");
    const useful = new Set(result.usefulIds);

    result.productions.forEach(function (production) {
      const row = doc.createElement("tr");
      row.className = useful.has(production.id)
        ? "glc-row-useful"
        : "glc-row-useless";

      const productionCell = doc.createElement("td");
      productionCell.appendChild(
        createElement(doc, "code", "glc-production", CFG.formatProduction(production))
      );
      row.appendChild(productionCell);

      row.appendChild(markCell(doc, production.tLabel, "t"));
      row.appendChild(markCell(doc, production.sigmaLabel, "s"));
      tbody.appendChild(row);
    });

    table.appendChild(tbody);
    container.appendChild(table);
    container.appendChild(
      createElement(
        doc,
        "p",
        "glc-table-note",
        "Gris = producción inútil. — = no se marcó en ninguna iteración."
      )
    );
  }

  function markCell(doc, label, kind) {
    const cell = doc.createElement("td");
    cell.className = "glc-mark-cell";
    cell.appendChild(
      createElement(
        doc,
        "span",
        "glc-mark glc-mark-" +
          kind +
          (label ? "" : " glc-mark-none"),
        label || "—"
      )
    );
    return cell;
  }

  function renderMarking(container, iterations, productions, setPrefix, ntPrefix) {
    const doc = container.ownerDocument;
    clear(container);

    const list = createElement(doc, "div", "glc-iterations");

    iterations.forEach(function (iteration) {
      const block = createElement(
        doc,
        "div",
        "glc-iteration" + (iteration.stable ? " glc-iteration-stable" : "")
      );

      const productionLine = createElement(doc, "p", "glc-iteration-line");
      productionLine.appendChild(
        createElement(
          doc,
          "span",
          "glc-iteration-label",
          setPrefix + iteration.index + " = "
        )
      );
      productionLine.appendChild(
        createElement(
          doc,
          "code",
          "glc-set",
          formatProductionSet(iteration.productionIds, productions)
        )
      );
      if (iteration.stable) {
        productionLine.appendChild(
          createElement(doc, "span", "glc-iteration-note", " (sin cambios)")
        );
      }
      block.appendChild(productionLine);

      const nonterminalLine = createElement(
        doc,
        "p",
        "glc-iteration-line glc-iteration-sub"
      );
      nonterminalLine.appendChild(
        createElement(
          doc,
          "span",
          "glc-iteration-label",
          ntPrefix + iteration.index + " = "
        )
      );
      nonterminalLine.appendChild(
        createElement(doc, "code", "glc-set", formatSet(iteration.nonterminals))
      );
      block.appendChild(nonterminalLine);

      list.appendChild(block);
    });

    container.appendChild(list);
  }

  function renderUselessMarkT(container, result) {
    renderMarking(container, result.tIterations, result.productions, "T", "N");
  }

  function renderUselessMarkSigma(container, result) {
    renderMarking(
      container,
      result.sigmaIterations,
      result.productions,
      "Σ",
      "M"
    );
  }

  function renderUselessFinal(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    if (result.emptyLanguage) {
      const banner = createElement(doc, "div", "glc-banner glc-banner-danger");
      banner.appendChild(createElement(doc, "strong", null, "Σ ∉ N_T."));
      banner.appendChild(
        doc.createTextNode(
          " El lenguaje generado es vacío (L(G) = ∅): la gramática resultante no tiene producciones."
        )
      );
      container.appendChild(banner);
    }

    container.appendChild(
      paragraphWithCode(
        doc,
        "P_Σ = ",
        formatProductionSet(result.Q, result.productions)
      )
    );

    const columns = createElement(doc, "div", "glc-result-columns");
    columns.appendChild(
      productionList(doc, "Producciones útiles", result.useful)
    );
    columns.appendChild(
      productionList(doc, "Producciones inútiles", result.useless)
    );
    container.appendChild(columns);

    container.appendChild(
      createElement(doc, "h4", "glc-mini-title", "Gramática resultante G′")
    );

    if (result.resultText) {
      container.appendChild(
        createElement(doc, "pre", "glc-grammar-output", result.resultText)
      );
    } else {
      container.appendChild(
        createElement(
          doc,
          "p",
          "glc-note",
          "Sin producciones: el lenguaje generado es vacío."
        )
      );
    }
  }

  /* =====================================================================
     Pestaña 2: producciones λ
     ===================================================================== */

  function renderLambdaAnul(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    container.appendChild(
      paragraphWithCode(doc, "ANUL = ", formatSet(result.ANUL))
    );

    const table = createElement(doc, "table", "glc-table glc-anul-table");
    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");
    headRow.appendChild(createElement(doc, "th", null, "Iteración"));
    headRow.appendChild(createElement(doc, "th", null, "ANUL_i"));
    headRow.appendChild(createElement(doc, "th", null, "Nuevos (justificación)"));
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");

    result.anulIterations.forEach(function (iteration) {
      const row = doc.createElement("tr");
      if (iteration.stable) {
        row.className = "glc-row-stable";
      }

      row.appendChild(
        createElement(doc, "td", "glc-anul-index", "ANUL" + iteration.index)
      );
      row.appendChild(
        createElement(doc, "td", "glc-anul-set", formatSet(iteration.symbols))
      );

      const newCell = doc.createElement("td");
      if (iteration.newSymbols.length === 0) {
        newCell.appendChild(
          createElement(
            doc,
            "span",
            "glc-note",
            iteration.stable ? "sin cambios" : "—"
          )
        );
      } else {
        const chips = createElement(doc, "div", "glc-chips");
        iteration.newSymbols.forEach(function (entry) {
          const chip = createElement(doc, "span", "glc-chip glc-chip-anul");
          chip.appendChild(
            createElement(doc, "strong", "glc-chip-symbol", entry.symbol)
          );
          appendText(chip, " por ");
          chip.appendChild(
            createElement(
              doc,
              "code",
              "glc-chip-production",
              CFG.formatProduction(entry.production)
            )
          );
          chips.appendChild(chip);
        });
        newCell.appendChild(chips);
      }
      row.appendChild(newCell);
      tbody.appendChild(row);
    });

    table.appendChild(tbody);
    container.appendChild(table);
  }

  function renderLambdaTable(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    const table = createElement(doc, "table", "glc-table glc-expansion-table");
    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");
    headRow.appendChild(createElement(doc, "th", null, "Producción original"));
    headRow.appendChild(createElement(doc, "th", null, "Producciones generadas"));
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");

    result.expansions.forEach(function (expansion) {
      const row = doc.createElement("tr");

      const originalCell = doc.createElement("td");
      originalCell.appendChild(
        createElement(
          doc,
          "code",
          "glc-production",
          CFG.formatProduction(expansion.original)
        )
      );
      row.appendChild(originalCell);

      const generatedCell = doc.createElement("td");
      if (expansion.tooMany) {
        generatedCell.appendChild(
          createElement(
            doc,
            "span",
            "glc-note",
            "Demasiados símbolos anulables para expandir."
          )
        );
      } else {
        const chips = createElement(doc, "div", "glc-chips");
        expansion.variants.forEach(function (variant) {
          const classes = ["glc-chip"];
          if (variant.removed) {
            classes.push("glc-chip-removed");
          }
          if (variant.duplicate) {
            classes.push("glc-chip-dup");
          }
          const chip = createElement(
            doc,
            "span",
            classes.join(" "),
            variant.removed ? "λ (eliminada)" : CFG.formatRhs(variant.rhs)
          );
          if (variant.duplicate) {
            chip.title = "Ya generada por otra producción";
          }
          chips.appendChild(chip);
        });
        generatedCell.appendChild(chips);
      }
      row.appendChild(generatedCell);
      tbody.appendChild(row);
    });

    table.appendChild(tbody);
    container.appendChild(table);
    container.appendChild(
      createElement(
        doc,
        "p",
        "glc-table-note",
        "λ tachada = producción eliminada. Las variantes marcadas como duplicadas no se repiten en G′."
      )
    );
  }

  function renderLambdaFinal(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    if (result.hasUnit) {
      const banner = createElement(doc, "div", "glc-banner glc-banner-warning");
      banner.appendChild(createElement(doc, "strong", null, "Aviso."));
      appendText(
        banner,
        " El resultado puede contener producciones no generativas (por ejemplo S → S); aplicá el paso 3."
      );
      container.appendChild(banner);
    }

    if (result.ANUL.indexOf("Σ") !== -1) {
      container.appendChild(
        createElement(
          doc,
          "p",
          "glc-note",
          "Como Σ ∈ ANUL, se agregó la producción Σ → λ."
        )
      );
    }

    container.appendChild(
      createElement(doc, "h4", "glc-mini-title", "Gramática resultante G′")
    );
    container.appendChild(
      createElement(doc, "pre", "glc-grammar-output", result.resultText)
    );
  }

  /* =====================================================================
     Pestaña 3: producciones no generativas
     ===================================================================== */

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

  function renderNongenAutomaton(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    if (!result.Q || result.Q.length === 0) {
      container.appendChild(
        createElement(
          doc,
          "p",
          "glc-note",
          "Q = ∅: la gramática no tiene no terminales."
        )
      );
      return;
    }

    const count = result.Q.length;
    const width = Math.max(520, count * 72);
    const height = Math.max(340, count * 60);
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(width, height) / 2 - 64;
    const nodeRadius = 22;

    const positions = new Map();
    result.Q.forEach(function (state, index) {
      const angle =
        count === 1 ? 0 : -Math.PI / 2 + (2 * Math.PI * index) / count;
      positions.set(state, {
        x: count === 1 ? cx : cx + radius * Math.cos(angle),
        y: count === 1 ? cy : cy + radius * Math.sin(angle),
      });
    });

    const initial = new Set(result.I);
    const final = new Set(result.F);

    const svg = svgElement(doc, "svg", {
      viewBox: "0 0 " + width + " " + height,
      class: "glc-automaton-svg",
      role: "img",
      "aria-label": "Autómata M(G) de producciones no generativas",
    });

    const defs = svgElement(doc, "defs");
    const marker = svgElement(doc, "marker", {
      id: "glc-nongen-arrow",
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
        class: "glc-arrow-head",
      })
    );
    defs.appendChild(marker);
    svg.appendChild(defs);

    const edgesGroup = svgElement(doc, "g", { class: "glc-automaton-edges" });
    const nodesGroup = svgElement(doc, "g", { class: "glc-automaton-nodes" });

    const edgeSet = new Set();
    (result.unitProductions || []).forEach(function (production) {
      edgeSet.add(production.lhs + "\u0000" + production.rhs[0]);
    });

    function boundary(position, target, distance) {
      const angle = Math.atan2(target.y - position.y, target.x - position.x);
      return {
        x: position.x + distance * Math.cos(angle),
        y: position.y + distance * Math.sin(angle),
      };
    }

    (result.unitProductions || []).forEach(function (production) {
      const from = production.lhs;
      const to = production.rhs[0];
      const p1 = positions.get(from);
      const p2 = positions.get(to);
      if (!p1 || !p2) {
        return;
      }

      const group = svgElement(doc, "g", { class: "glc-automaton-edge" });
      group.appendChild(
        svgElement(doc, "title", {}, CFG.formatProduction(production))
      );

      if (from === to) {
        const d =
          "M " +
          (p1.x - 10) +
          " " +
          (p1.y - nodeRadius) +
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
          (p1.y - nodeRadius);
        group.appendChild(
          svgElement(doc, "path", {
            d: d,
            class: "glc-edge glc-edge-self",
            "marker-end": "url(#glc-nongen-arrow)",
          })
        );
      } else if (edgeSet.has(to + "\u0000" + from)) {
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
            class: "glc-edge glc-edge-bidirectional",
            "marker-end": "url(#glc-nongen-arrow)",
          })
        );
      } else {
        const start = boundary(p1, p2, nodeRadius);
        const end = boundary(p2, p1, nodeRadius);
        group.appendChild(
          svgElement(doc, "line", {
            x1: start.x,
            y1: start.y,
            x2: end.x,
            y2: end.y,
            class: "glc-edge",
            "marker-end": "url(#glc-nongen-arrow)",
          })
        );
      }

      edgesGroup.appendChild(group);
    });

    result.Q.forEach(function (state) {
      const position = positions.get(state);
      const classes = ["glc-state"];
      if (initial.has(state)) {
        classes.push("glc-state-initial");
      }
      if (final.has(state)) {
        classes.push("glc-state-final");
      }

      if (initial.has(state)) {
        nodesGroup.appendChild(
          svgElement(doc, "line", {
            x1: position.x - nodeRadius - 34,
            y1: position.y,
            x2: position.x - nodeRadius - 3,
            y2: position.y,
            class: "glc-initial-arrow",
            "marker-end": "url(#glc-nongen-arrow)",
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
          class: "glc-state-circle",
        })
      );
      if (final.has(state)) {
        group.appendChild(
          svgElement(doc, "circle", {
            r: nodeRadius - 4,
            class: "glc-state-final-inner",
          })
        );
      }
      group.appendChild(
        svgElement(
          doc,
          "text",
          { class: "glc-state-label", "text-anchor": "middle", dy: "4" },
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

    const legend = createElement(doc, "div", "glc-automaton-legend");
    const initialItem = createElement(doc, "span", "glc-legend-item");
    initialItem.appendChild(
      createElement(doc, "span", "glc-legend-mark glc-legend-initial", "I")
    );
    appendText(initialItem, " inicial");
    const finalItem = createElement(doc, "span", "glc-legend-item");
    finalItem.appendChild(
      createElement(doc, "span", "glc-legend-mark glc-legend-final", "F")
    );
    appendText(finalItem, " final");
    const edgeItem = createElement(doc, "span", "glc-legend-item");
    appendText(edgeItem, "flecha = producción no generativa A → B");
    legend.appendChild(initialItem);
    legend.appendChild(finalItem);
    legend.appendChild(edgeItem);
    container.appendChild(legend);
  }

  function renderNongenSets(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    container.appendChild(
      paragraphWithCode(doc, "Q = ", formatSet(result.Q))
    );
    container.appendChild(
      paragraphWithCode(doc, "I = ", formatSet(result.I))
    );
    container.appendChild(
      paragraphWithCode(doc, "F = ", formatSet(result.F))
    );
    container.appendChild(
      paragraphWithCode(
        doc,
        "Producciones no generativas = ",
        formatProductions(result.unitProductions)
      )
    );
    container.appendChild(
      createElement(
        doc,
        "p",
        "glc-note",
        "I = destinos de Σ → A. F = no terminales con al menos una producción que no es no generativa."
      )
    );
  }

  function renderNongenPaths(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    if (!result.paths || result.paths.length === 0) {
      container.appendChild(
        createElement(
          doc,
          "p",
          "glc-note",
          "No hay caminos simples desde I hasta F."
        )
      );
      return;
    }

    const table = createElement(doc, "table", "glc-table glc-paths-table");
    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");
    ["Camino", "Símbolo", "Inicio", "Fin", "Longitud"].forEach(function (
      title
    ) {
      headRow.appendChild(createElement(doc, "th", null, title));
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");
    result.paths.forEach(function (path) {
      const row = doc.createElement("tr");

      const pathCell = doc.createElement("td");
      pathCell.appendChild(
        createElement(
          doc,
          "span",
          "glc-path",
          path.states.length === 1
            ? path.states[0] + " (vacío)"
            : path.states.join(" → ")
        )
      );
      row.appendChild(pathCell);

      const symbolCell = doc.createElement("td");
      symbolCell.appendChild(
        createElement(doc, "code", "glc-production", path.symbol)
      );
      row.appendChild(symbolCell);

      row.appendChild(createElement(doc, "td", "glc-path-state", path.start));
      row.appendChild(createElement(doc, "td", "glc-path-state", path.end));
      row.appendChild(
        createElement(
          doc,
          "td",
          "glc-path-length",
          String(path.states.length - 1)
        )
      );

      tbody.appendChild(row);
    });

    table.appendChild(tbody);
    container.appendChild(table);
    container.appendChild(
      createElement(
        doc,
        "p",
        "glc-table-note",
        "Los caminos de longitud 0 se escriben [XX]."
      )
    );
  }

  function renderNongenRule1(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    container.appendChild(
      createElement(
        doc,
        "p",
        "glc-note",
        "Regla 1: por cada camino simple desde I hasta F se agrega Σ → [camino]."
      )
    );
    container.appendChild(
      productionList(doc, "Producciones de Σ", result.rule1)
    );
  }

  function renderNongenRule2(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    if (!result.rule2Groups || result.rule2Groups.length === 0) {
      container.appendChild(
        createElement(
          doc,
          "p",
          "glc-note",
          "No hay estados finales alcanzables: no se generan reemplazos."
        )
      );
      return;
    }

    const table = createElement(doc, "table", "glc-table glc-rule2-table");
    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");
    ["Símbolo", "Producción original", "Producciones generadas"].forEach(
      function (title) {
        headRow.appendChild(createElement(doc, "th", null, title));
      }
    );
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");

    result.rule2Groups.forEach(function (group) {
      if (group.groups.length === 0) {
        const row = doc.createElement("tr");
        const symbolCell = doc.createElement("td");
        symbolCell.appendChild(
          createElement(doc, "code", "glc-production", group.symbol)
        );
        row.appendChild(symbolCell);
        row.appendChild(
          createElement(
            doc,
            "td",
            "glc-note",
            "Sin producciones no generativas."
          )
        );
        row.appendChild(createElement(doc, "td", "glc-note", "—"));
        tbody.appendChild(row);
        return;
      }

      group.groups.forEach(function (entry) {
        const row = doc.createElement("tr");

        const symbolCell = doc.createElement("td");
        symbolCell.appendChild(
          createElement(doc, "code", "glc-production", group.symbol)
        );
        row.appendChild(symbolCell);

        const originalCell = doc.createElement("td");
        originalCell.appendChild(
          createElement(
            doc,
            "code",
            "glc-production",
            CFG.formatProduction(entry.original)
          )
        );
        row.appendChild(originalCell);

        const generatedCell = doc.createElement("td");
        if (entry.generated.length === 0) {
          generatedCell.appendChild(
            createElement(
              doc,
              "span",
              "glc-note",
              entry.status === "dropped"
                ? "Sin variantes: algún no terminal no tiene camino hasta F."
                : "Sin variantes nuevas (ya generadas)."
            )
          );
        } else {
          const chips = createElement(doc, "div", "glc-chips");
          entry.generated.forEach(function (production) {
            chips.appendChild(
              createElement(
                doc,
                "span",
                "glc-chip",
                CFG.formatRhs(production.rhs)
              )
            );
          });
          generatedCell.appendChild(chips);
        }
        row.appendChild(generatedCell);

        tbody.appendChild(row);
      });
    });

    table.appendChild(tbody);
    container.appendChild(table);
    container.appendChild(
      createElement(
        doc,
        "p",
        "glc-table-note",
        "Cada no terminal del lado derecho se reemplaza por todos los caminos simples desde ese no terminal hasta F (producto cartesiano)."
      )
    );
  }

  function renderNongenFinal(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    if (result.unitProductions.length === 0) {
      const banner = createElement(doc, "div", "glc-banner glc-banner-warning");
      banner.appendChild(
        createElement(doc, "strong", null, "Sin producciones no generativas.")
      );
      appendText(
        banner,
        " La gramática no tenía producciones A → B con A, B ∈ N; igual se reemplazaron los no terminales por caminos de longitud 0."
      );
      container.appendChild(banner);
    }

    if (result.result.P.length === 0) {
      const banner = createElement(doc, "div", "glc-banner glc-banner-danger");
      banner.appendChild(
        createElement(doc, "strong", null, "Gramática vacía.")
      );
      appendText(
        banner,
        " No se generaron producciones: el lenguaje podría ser vacío."
      );
      container.appendChild(banner);
    }

    container.appendChild(
      createElement(doc, "h4", "glc-mini-title", "Gramática resultante G′")
    );

    if (result.resultText) {
      container.appendChild(
        createElement(doc, "pre", "glc-grammar-output", result.resultText)
      );
    } else {
      container.appendChild(
        createElement(doc, "p", "glc-note", "Sin producciones.")
      );
    }

    container.appendChild(
      createElement(
        doc,
        "p",
        "glc-table-note",
        "Producciones no generativas eliminadas: " +
          result.unitProductions.length +
          ". Símbolos nuevos: " +
          result.paths.length +
          "."
      )
    );
  }

  return {
    formatSet: formatSet,
    formatProductionSet: formatProductionSet,
    formatProductions: formatProductions,
    renderUselessTable: renderUselessTable,
    renderUselessMarkT: renderUselessMarkT,
    renderUselessMarkSigma: renderUselessMarkSigma,
    renderUselessFinal: renderUselessFinal,
    renderLambdaAnul: renderLambdaAnul,
    renderLambdaTable: renderLambdaTable,
    renderLambdaFinal: renderLambdaFinal,
    renderNongenAutomaton: renderNongenAutomaton,
    renderNongenSets: renderNongenSets,
    renderNongenPaths: renderNongenPaths,
    renderNongenRule1: renderNongenRule1,
    renderNongenRule2: renderNongenRule2,
    renderNongenFinal: renderNongenFinal,
  };
});
