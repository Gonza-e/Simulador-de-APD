/**
 * apdglc-render.js
 * -----------------------------------------------------------------------
 * Render de la pantalla "APD → GLC".
 *
 * No conoce el algoritmo: recibe el resultado de js/conversion-automata-pila-gramatica/apdglc.js y dibuja
 * las instrucciones impropias, B/N/L(M), las seis reglas de la Tabla 2 y
 * la gramática G completa.
 *
 * Toda la presentación va por clases CSS; no se escribe style inline.
 *
 * Se expone como módulo UMD: window.APDGLCRender / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.APDGLCRender = factory();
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

  function clear(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function appendText(parent, text) {
    parent.appendChild(parent.ownerDocument.createTextNode(text));
    return parent;
  }

  function code(doc, className, text) {
    return createElement(doc, "code", className, text);
  }

  function formatSet(items) {
    return items.length === 0 ? "{ }" : "{ " + items.join(", ") + " }";
  }

  function banner(doc, kind, title, text) {
    const box = createElement(doc, "div", "apdglc-banner apdglc-banner-" + kind);
    box.appendChild(createElement(doc, "strong", null, title));
    if (text) {
      appendText(box, " " + text);
    }
    return box;
  }

  /* =====================================================================
     APD impropio
     ===================================================================== */

  function renderImproper(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    container.appendChild(
      banner(
        doc,
        "error",
        "El APD no es propio.",
        "No se aplican las reglas de la Tabla 2."
      )
    );

    const list = createElement(doc, "ul", "apdglc-improper-list");
    result.improper.forEach(function (item) {
      const entry = doc.createElement("li");
      entry.appendChild(
        code(
          doc,
          "apdglc-production",
          item.label + "] write (" + item.symbol + "," + item.to + ")"
        )
      );
      appendText(entry, " — el estado " + item.to + " rotula un read.");
      list.appendChild(entry);
    });
    container.appendChild(list);

    const aviso = (result.errors || [])
      .map(function (error) {
        return error.message;
      })
      .join(" ");

    container.appendChild(
      banner(
        doc,
        "warning",
        "Conversión pendiente.",
        aviso ||
          "Convertí el APD a propio (Proposición 1) antes de construir la GLC."
      )
    );
  }

  /* =====================================================================
     B, N y lenguaje
     ===================================================================== */

  function renderSets(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    /* ---------------------------------------------------------------
       B con el origen de cada estado
       --------------------------------------------------------------- */
    const bBlock = createElement(doc, "section", "apdglc-set-block");
    bBlock.appendChild(
      createElement(
        doc,
        "h3",
        "apdglc-subtitle",
        "B = I ∪ { q' / q] write (u,q') }"
      )
    );
    bBlock.appendChild(
      createElement(
        doc,
        "p",
        "apdglc-formula",
        "B = " + formatSet(result.B)
      )
    );

    if (result.Bdetalle.length === 0) {
      bBlock.appendChild(
        createElement(doc, "p", "apdglc-empty", "B es vacío.")
      );
    } else {
      const table = createElement(doc, "table", "apdglc-set-table");
      const thead = doc.createElement("thead");
      const headRow = doc.createElement("tr");
      headRow.appendChild(createElement(doc, "th", null, "Estado"));
      headRow.appendChild(createElement(doc, "th", null, "Origen"));
      thead.appendChild(headRow);
      table.appendChild(thead);

      const tbody = doc.createElement("tbody");
      result.Bdetalle.forEach(function (item) {
        const row = doc.createElement("tr");
        const stateCell = doc.createElement("td");
        stateCell.appendChild(code(doc, "apdglc-production", item.estado));
        row.appendChild(stateCell);
        row.appendChild(
          createElement(doc, "td", null, item.origenes.join("; "))
        );
        tbody.appendChild(row);
      });
      table.appendChild(tbody);
      bBlock.appendChild(table);
    }
    container.appendChild(bBlock);

    /* ---------------------------------------------------------------
       N listado
       --------------------------------------------------------------- */
    const nBlock = createElement(doc, "section", "apdglc-set-block");
    nBlock.appendChild(
      createElement(
        doc,
        "h3",
        "apdglc-subtitle",
        "N = { N(q,q') / q ∈ B, q' ∈ Q }"
      )
    );
    nBlock.appendChild(
      createElement(
        doc,
        "p",
        "apdglc-formula",
        "|N| = " + result.N.length + "   ·   Q = " + formatSet(result.Q)
      )
    );

    if (result.N.length === 0) {
      nBlock.appendChild(
        createElement(doc, "p", "apdglc-empty", "N es vacío.")
      );
    } else {
      const list = createElement(doc, "div", "apdglc-n-list");
      result.N.forEach(function (item) {
        list.appendChild(
          createElement(doc, "span", "apdglc-chip", item.nombre)
        );
      });
      nBlock.appendChild(list);
    }
    container.appendChild(nBlock);

    /* ---------------------------------------------------------------
       Lenguaje
       --------------------------------------------------------------- */
    const languageBlock = createElement(doc, "section", "apdglc-set-block");
    languageBlock.appendChild(
      createElement(doc, "h3", "apdglc-subtitle", "Lenguaje")
    );
    languageBlock.appendChild(
      createElement(doc, "p", "apdglc-formula", result.lenguaje.formula)
    );
    languageBlock.appendChild(
      createElement(
        doc,
        "p",
        "apdglc-formula apdglc-language",
        result.lenguaje.texto
      )
    );
    container.appendChild(languageBlock);
  }

  /* =====================================================================
     Las seis reglas
     ===================================================================== */

  function ruleTable(doc, rule) {
    const table = createElement(doc, "table", "apdglc-rule-table");
    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");
    headRow.appendChild(createElement(doc, "th", "apdglc-col-condition", "Condición"));
    headRow.appendChild(
      createElement(doc, "th", null, "Instrucciones de M que coinciden")
    );
    headRow.appendChild(
      createElement(doc, "th", "apdglc-col-production", "Producciones de G")
    );
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");
    rule.filas.forEach(function (fila) {
      const row = doc.createElement("tr");

      const conditionCell = doc.createElement("td");
      conditionCell.className = "apdglc-col-condition";
      conditionCell.appendChild(
        code(doc, "apdglc-condition", fila.condicion)
      );
      row.appendChild(conditionCell);

      const instructionCell = doc.createElement("td");
      instructionCell.appendChild(
        code(doc, "apdglc-instruction", fila.instrucciones)
      );
      row.appendChild(instructionCell);

      const productionCell = doc.createElement("td");
      productionCell.className = "apdglc-col-production";
      productionCell.appendChild(
        code(doc, "apdglc-production", fila.produccion)
      );
      row.appendChild(productionCell);

      tbody.appendChild(row);
    });
    table.appendChild(tbody);
    return table;
  }

  function renderRules(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    for (let numero = 1; numero <= 6; numero++) {
      const rule = result.reglas[numero];
      if (!rule) {
        continue;
      }

      const block = createElement(doc, "section", "apdglc-rule");
      const head = createElement(doc, "div", "apdglc-rule-head");

      const title = createElement(doc, "h3", "apdglc-rule-title");
      title.appendChild(
        createElement(doc, "span", "apdglc-rule-number", "R" + numero)
      );
      title.appendChild(
        createElement(doc, "span", "apdglc-rule-name", rule.titulo)
      );
      head.appendChild(title);

      head.appendChild(
        code(doc, "apdglc-rule-pattern", rule.patron)
      );
      block.appendChild(head);

      if (!rule.aplica) {
        const noApply = createElement(doc, "div", "apdglc-noapply");
        noApply.appendChild(createElement(doc, "strong", null, "No se aplica."));
        appendText(noApply, " " + rule.motivo);
        block.appendChild(noApply);
      } else {
        block.appendChild(ruleTable(doc, rule));
      }

      container.appendChild(block);
    }
  }

  /* =====================================================================
     Gramática completa
     ===================================================================== */

  function renderGrammar(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    if (result.total === 0) {
      container.appendChild(
        banner(
          doc,
          "warning",
          "Sin producciones.",
          "Ninguna de las seis reglas generó producciones para este APD."
        )
      );
      return;
    }

    const table = createElement(doc, "table", "apdglc-grammar-table");
    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");
    headRow.appendChild(createElement(doc, "th", "apdglc-col-index", "#"));
    headRow.appendChild(createElement(doc, "th", "apdglc-col-rule", "Regla"));
    headRow.appendChild(createElement(doc, "th", null, "Producción"));
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");
    result.productions.forEach(function (production, index) {
      const row = doc.createElement("tr");

      row.appendChild(
        createElement(doc, "td", "apdglc-col-index", String(index + 1))
      );

      const ruleCell = doc.createElement("td");
      ruleCell.className = "apdglc-col-rule";
      ruleCell.appendChild(
        createElement(doc, "span", "apdglc-rule-chip", "R" + production.regla)
      );
      row.appendChild(ruleCell);

      const productionCell = doc.createElement("td");
      productionCell.appendChild(
        code(doc, "apdglc-production", production.texto)
      );
      row.appendChild(productionCell);

      tbody.appendChild(row);
    });
    table.appendChild(tbody);
    container.appendChild(table);

    const summary = [1, 2, 3, 4, 5, 6]
      .map(function (numero) {
        return "R" + numero + ": " + result.counts[numero];
      })
      .join("  ·  ");

    const total = createElement(doc, "p", "apdglc-total");
    total.appendChild(
      createElement(
        doc,
        "strong",
        null,
        "Total: " + result.total + " producciones."
      )
    );
    appendText(total, " " + summary);
    container.appendChild(total);
  }

  return {
    renderImproper: renderImproper,
    renderSets: renderSets,
    renderRules: renderRules,
    renderGrammar: renderGrammar,
  };
});
