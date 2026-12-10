/**
 * Render de la pantalla AEF-λ → AEFND.
 *
 * No conoce el algoritmo: recibe la traza de fa-lambda.js y dibuja las líneas
 * de λ-clausura, las tres tablas, el detalle celda a celda, las notas
 * dinámicas y los dos diagramas SVG. Toda la presentación va por clases CSS.
 *
 * Se expone como módulo UMD: window.FARender / require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./fa-model.js"), require("../compartido/svg-automaton.js"));
  } else {
    root.FARender = factory(root.FA, root.SVGAutomaton);
  }
})(typeof self !== "undefined" ? self : this, function (FA, SVGAutomaton) {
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

  function formatBraces(states) {
    return "{" + (states || []).join(",") + "}";
  }

  function formatList(states) {
    return (states || []).join(",");
  }

  function appendCell(row, doc, text, className) {
    const cell = doc.createElement("td");
    if (className) {
      cell.className = className;
    }
    if (text === "" || text === undefined || text === null) {
      cell.className = (cell.className + " fa-cell-empty").trim();
    } else {
      cell.textContent = text;
    }
    row.appendChild(cell);
    return cell;
  }

  function appendHeader(row, doc, text, className) {
    const cell = doc.createElement("th");
    if (className) {
      cell.className = className;
    }
    if (text) {
      cell.textContent = text;
    }
    row.appendChild(cell);
    return cell;
  }

  function renderClosures(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    const list = createElement(doc, "ul", "fa-closure-list");

    result.closures.forEach(function (entry) {
      const item = createElement(doc, "li", "fa-closure-item");
      item.appendChild(createElement(doc, "code", "fa-closure-line", entry.text));

      if (entry.kind === "cycle" && entry.cyclePath) {
        item.appendChild(
          createElement(
            doc,
            "span",
            "fa-cycle-note",
            "ciclo λ: " + entry.cyclePath.join(" → ")
          )
        );
      }

      list.appendChild(item);
    });

    container.appendChild(list);
  }

  function renderTable1(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    const table = createElement(doc, "table", "fa-table fa-table1");
    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");

    appendHeader(headRow, doc, "q", "fa-corner");
    result.Sigma.forEach(function (symbol) {
      appendHeader(headRow, doc, symbol);
    });
    appendHeader(headRow, doc, "λ");
    appendHeader(headRow, doc, "λ[]");
    appendHeader(headRow, doc, "F");
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");
    result.table1.rows.forEach(function (row) {
      const tr = doc.createElement("tr");
      appendCell(tr, doc, row.state, "fa-row-label");

      result.Sigma.forEach(function (symbol) {
        appendCell(tr, doc, formatList(row.cells[symbol]));
      });

      appendCell(tr, doc, formatList(row.lambda));
      appendCell(tr, doc, formatBraces(row.closure));
      appendCell(tr, doc, row.final ? "1" : "", "fa-final-cell");

      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    container.appendChild(table);
  }

  function renderTable2(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    const table = createElement(doc, "table", "fa-table fa-table2");
    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");

    appendHeader(headRow, doc, "", "fa-corner");
    headRow.lastChild.setAttribute("aria-label", "λ[q]");
    result.Sigma.forEach(function (symbol) {
      appendHeader(headRow, doc, symbol);
    });
    appendHeader(headRow, doc, "F");
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");
    result.table2.rows.forEach(function (row) {
      const tr = doc.createElement("tr");
      appendCell(tr, doc, "λ[" + row.state + "]", "fa-row-label");

      result.Sigma.forEach(function (symbol) {
        const cell = row.cells[symbol];
        const td = appendCell(
          tr,
          doc,
          cell.set.length > 0 ? formatBraces(cell.set) : ""
        );
        if (cell.origins.length > 0) {
          td.title = cell.origins
            .map(function (origin) {
              return (
                "P(" +
                origin.state +
                ", " +
                symbol +
                ") = {" +
                origin.destinations.join(",") +
                "}"
              );
            })
            .join("; ");
        }
      });

      appendCell(tr, doc, row.final ? "1" : "", "fa-final-cell");
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    container.appendChild(table);
  }

  function renderTable3(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    const table = createElement(doc, "table", "fa-table fa-table3");
    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");

    appendHeader(headRow, doc, "", "fa-corner");
    headRow.lastChild.setAttribute("aria-label", "q");
    result.Sigma.forEach(function (symbol) {
      appendHeader(headRow, doc, symbol);
    });
    appendHeader(headRow, doc, "F");
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");
    result.table3.rows.forEach(function (row) {
      const tr = doc.createElement("tr");
      appendCell(tr, doc, row.state, "fa-row-label");

      result.Sigma.forEach(function (symbol) {
        appendCell(tr, doc, formatList(row.cells[symbol].set));
      });

      appendCell(tr, doc, row.final ? "1" : "", "fa-final-cell");
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    container.appendChild(table);
  }

  function renderDetail(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    const details = createElement(doc, "details", "fa-details");
    details.appendChild(
      createElement(doc, "summary", "fa-details-summary", "Detalle celda a celda")
    );

    if (result.details.length === 0) {
      details.appendChild(
        createElement(doc, "p", "fa-note", "El alfabeto está vacío: no hay celdas para detallar.")
      );
      container.appendChild(details);
      return;
    }

    const list = createElement(doc, "ul", "fa-detail-list");
    result.details.forEach(function (detail) {
      const item = doc.createElement("li");
      item.appendChild(createElement(doc, "code", "fa-detail-line", detail.text));
      list.appendChild(item);
    });

    details.appendChild(list);
    container.appendChild(details);
  }

  function renderNoteFinals(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    if (!result.notes.finals) {
      return;
    }

    container.appendChild(
      createElement(doc, "p", "fa-note fa-note-final", result.notes.finals.text)
    );
  }

  function renderNoteNoLambda(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    if (!result.notes.noLambda) {
      return;
    }

    container.appendChild(
      createElement(doc, "p", "fa-note fa-note-no-lambda", result.notes.noLambda.text)
    );
  }

  function buildEdges(model) {
    const edges = [];

    model.Q.forEach(function (state) {
      model.Sigma.forEach(function (symbol) {
        FA.destinations(model, state, symbol).forEach(function (destination) {
          edges.push({
            from: state,
            to: destination,
            label: symbol,
            kind: "symbol",
            title: state + ", " + symbol + " → " + destination,
          });
        });
      });

      FA.destinations(model, state, FA.LAMBDA).forEach(function (destination) {
        edges.push({
          from: state,
          to: destination,
          label: FA.LAMBDA,
          kind: "lambda",
          title: state + ", λ → " + destination,
        });
      });
    });

    return edges;
  }

  function renderOriginalDiagram(container, result) {
    clear(container);

    SVGAutomaton.render(container, {
      classPrefix: "fa",
      markerId: "fa-original-arrow",
      svgClass: "fa-automaton-svg fa-automaton-original",
      ariaLabel: "AEF-λ original",
      states: result.Q,
      initial: result.I,
      final: result.F,
      edges: buildEdges(result.model),
    });
  }

  function renderNfaDiagram(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    SVGAutomaton.render(container, {
      classPrefix: "fa",
      markerId: "fa-nfa-arrow",
      svgClass: "fa-automaton-svg fa-automaton-nfa",
      ariaLabel: "AEF no determinístico resultante",
      states: result.nfa.Q,
      initial: result.nfa.I,
      final: result.nfa.F,
      edges: buildEdges(result.nfa),
    });

    const caption = createElement(doc, "p", "fa-diagram-caption");
    caption.appendChild(createElement(doc, "span", "fa-caption-label", "I' = I = "));
    caption.appendChild(
      createElement(doc, "code", "fa-caption-value", formatBraces(result.nfa.I))
    );
    caption.appendChild(
      createElement(doc, "span", "fa-caption-label", " · F' = ")
    );
    caption.appendChild(
      createElement(doc, "code", "fa-caption-value", formatBraces(result.nfa.F))
    );
    container.appendChild(caption);
  }

  return {
    formatBraces: formatBraces,
    renderClosures: renderClosures,
    renderTable1: renderTable1,
    renderTable2: renderTable2,
    renderTable3: renderTable3,
    renderDetail: renderDetail,
    renderNoteFinals: renderNoteFinals,
    renderNoteNoLambda: renderNoteNoLambda,
    renderOriginalDiagram: renderOriginalDiagram,
    renderNfaDiagram: renderNfaDiagram,
  };
});
