/**
 * Render del simulador CYK: tabla triangular, veredicto y detalle de celda.
 * No conoce la lógica del algoritmo; sólo recibe el resultado de CYK.run().
 *
 * Se expone como módulo UMD: window.CYKRender en el navegador y
 * require() en Node (para tests).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CYKRender = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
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

  function formatSet(symbols) {
    if (!symbols || symbols.length === 0) {
      return "∅";
    }
    return "{" + symbols.join(", ") + "}";
  }

  function clear(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  /**
   * Dibuja la semi-matriz triangular:
   *   filas = i (inicio), columnas = j (longitud).
   * Las celdas con j > n - i + 1 no se dibujan como celdas activas.
   */
  function renderTable(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    if (result.n === 0) {
      container.appendChild(
        createElement(
          doc,
          "p",
          "cyk-empty-note",
          "ω = λ (cadena vacía): la tabla CYK no tiene celdas."
        )
      );
      return null;
    }

    const table = createElement(doc, "table", "cyk-table");
    const caption = createElement(
      doc,
      "caption",
      "cyk-caption",
      "t[i][j] — i = posición inicial, j = longitud del substring"
    );
    table.appendChild(caption);

    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");
    headRow.appendChild(createElement(doc, "th", "cyk-corner", "i"));
    headRow.appendChild(createElement(doc, "th", "cyk-corner", "ωᵢ"));
    for (let j = 1; j <= result.n; j++) {
      headRow.appendChild(createElement(doc, "th", "cyk-col-header", "j = " + j));
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");

    for (let i = 1; i <= result.n; i++) {
      const row = doc.createElement("tr");
      row.appendChild(createElement(doc, "th", "cyk-row-index", String(i)));
      row.appendChild(createElement(doc, "td", "cyk-row-symbol", result.symbols[i - 1]));

      for (let j = 1; j <= result.n; j++) {
        if (j > result.n - i + 1) {
          const voidCell = createElement(doc, "td", "cyk-cell cyk-cell-void", "");
          voidCell.setAttribute("aria-hidden", "true");
          row.appendChild(voidCell);
          continue;
        }

        const symbols = result.table[i][j] || [];
        const cell = createElement(
          doc,
          "td",
          "cyk-cell" + (symbols.length === 0 ? " cyk-cell-empty" : ""),
          formatSet(symbols)
        );
        cell.setAttribute("data-i", String(i));
        cell.setAttribute("data-j", String(j));
        cell.setAttribute("tabindex", "0");
        cell.setAttribute("role", "button");
        cell.setAttribute(
          "aria-label",
          "t[" + i + "][" + j + "] = " + formatSet(symbols) + ". Ver justificación."
        );

        if (i === 1 && j === result.n) {
          cell.className +=
            " cyk-target " +
            (result.accepted ? "cyk-target-accepted" : "cyk-target-rejected");
          cell.setAttribute(
            "aria-label",
            "Celda decisiva t[1][" +
              result.n +
              "] = " +
              formatSet(symbols) +
              ". Ver justificación."
          );
        }

        row.appendChild(cell);
      }

      tbody.appendChild(row);
    }

    table.appendChild(tbody);
    container.appendChild(table);
    return table;
  }

  function renderVerdict(container, result) {
    const doc = container.ownerDocument;
    clear(container);
    container.className = "cyk-verdict " + (result.accepted ? "cyk-verdict-accepted" : "cyk-verdict-rejected");

    container.appendChild(
      createElement(
        doc,
        "p",
        "cyk-verdict-title",
        result.accepted ? "ω ∈ L(G)" : "ω ∉ L(G)"
      )
    );

    let reason;
    if (result.n === 0) {
      reason = result.accepted
        ? "La cadena vacía se acepta porque existe la producción Σ → λ."
        : "La cadena vacía no se acepta porque la gramática no tiene la producción Σ → λ.";
    } else if (result.accepted) {
      const productions = result.acceptingSymbols
        .map(function (symbol) {
          return "Σ → " + symbol;
        })
        .join(", ");
      reason =
        "Se decidió por la celda t[1][" +
        result.n +
        "] = " +
        formatSet(result.table[1][result.n]) +
        ": contiene " +
        result.acceptingSymbols.join(", ") +
        " y " +
        (result.acceptingSymbols.length === 1 ? "existe la producción " : "existen las producciones ") +
        productions +
        ".";
    } else if (result.startSymbols.length === 0) {
      reason =
        "La gramática no tiene ninguna producción Σ → S, así que no puede aceptar cadenas.";
    } else {
      reason =
        "La celda t[1][" +
        result.n +
        "] = " +
        formatSet(result.table[1][result.n]) +
        " no contiene ninguno de los símbolos iniciales (" +
        result.startSymbols.join(", ") +
        "); por lo tanto no existe una derivación Σ ⇒* ω.";
    }

    container.appendChild(createElement(doc, "p", "cyk-verdict-reason", reason));
  }

  function renderCellDetail(container, result, i, j) {
    const doc = container.ownerDocument;
    clear(container);

    const trace = result.trace[i] && result.trace[i][j];
    if (!trace) {
      container.appendChild(
        createElement(doc, "p", "cyk-placeholder", "La celda t[" + i + "][" + j + "] no existe.")
      );
      return;
    }

    container.appendChild(
      createElement(
        doc,
        "h3",
        "cyk-detail-title",
        "t[" + i + "][" + j + "] — substring \"" + trace.substring + "\""
      )
    );
    container.appendChild(
      createElement(doc, "p", "cyk-detail-meta", "i = " + i + ", j = " + j)
    );

    if (trace.entries.length === 0) {
      container.appendChild(
        createElement(
          doc,
          "p",
          "cyk-placeholder",
          "Ningún no terminal deriva este substring."
        )
      );
      return;
    }

    const list = createElement(doc, "ul", "cyk-detail-list");

    trace.entries.forEach(function (entry) {
      const item = doc.createElement("li");

      if (entry.kind === "terminal") {
        item.appendChild(createElement(doc, "strong", "cyk-symbol", entry.symbol));
        item.appendChild(
          createElement(doc, "span", "cyk-detail-production", " → " + entry.terminal)
        );
        item.appendChild(
          createElement(doc, "span", "cyk-detail-note", " (caso base: A → a)")
        );
      } else {
        item.appendChild(createElement(doc, "strong", "cyk-symbol", entry.symbol));
        item.appendChild(
          createElement(doc, "span", "cyk-detail-production", " se obtiene de:")
        );

        const derivations = createElement(doc, "ul", "cyk-derivations");
        entry.derivations.forEach(function (derivation) {
          const derivationItem = doc.createElement("li");
          derivationItem.appendChild(
            createElement(
              doc,
              "code",
              "cyk-derivation-code",
              entry.symbol + " → " + derivation.B + " " + derivation.C
            )
          );
          derivationItem.appendChild(
            createElement(
              doc,
              "span",
              "cyk-detail-note",
              " con k = " +
                derivation.k +
                ": " +
                derivation.B +
                " ∈ t[" +
                i +
                "][" +
                derivation.k +
                "], " +
                derivation.C +
                " ∈ t[" +
                (i + derivation.k) +
                "][" +
                (j - derivation.k) +
                "]"
            )
          );
          derivations.appendChild(derivationItem);
        });
        item.appendChild(derivations);
      }

      list.appendChild(item);
    });

    container.appendChild(list);
  }

  function markSelectedCell(container, i, j) {
    const previous = container.querySelectorAll(".cyk-cell-selected");
    for (let index = 0; index < previous.length; index++) {
      previous[index].classList.remove("cyk-cell-selected");
    }
    const cell = container.querySelector(
      '.cyk-cell[data-i="' + i + '"][data-j="' + j + '"]'
    );
    if (cell) {
      cell.classList.add("cyk-cell-selected");
    }
  }

  return {
    formatSet: formatSet,
    renderTable: renderTable,
    renderVerdict: renderVerdict,
    renderCellDetail: renderCellDetail,
    markSelectedCell: markSelectedCell,
  };
});
