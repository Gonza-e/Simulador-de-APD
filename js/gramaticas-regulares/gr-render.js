/**
 * Render de la pantalla "Gramáticas regulares".
 *
 * No conoce los algoritmos: recibe el resultado de gr-linear.js y dibuja
 * el tipo detectado, la tabla de construcción, la conversión, la gramática
 * resultante, las derivaciones y la equivalencia.
 *
 * Toda la presentación va por clases CSS; no se escribe style inline.
 *
 * Se expone como módulo UMD: window.GRRender / require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("../gramaticas-libres-contexto/cfg-grammar.js"),
      require("./gr-linear.js")
    );
  } else {
    root.GRRender = factory(root.CFG, root.GRLinear);
  }
})(typeof self !== "undefined" ? self : this, function (CFG, GRLinear) {
  "use strict";

  const LAMBDA = CFG.LAMBDA;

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

  function displayWord(word) {
    return word === "" ? LAMBDA : word;
  }

  function formatAlphabet(alphabet) {
    if (!alphabet || alphabet.length === 0) {
      return "{ } (solo λ)";
    }
    return "{ " + alphabet.join(", ") + " }";
  }

  function formatErrorList(errors) {
    return (errors || [])
      .map(function (error) {
        const prefix = error.line > 0 ? "Línea " + error.line + ": " : "";
        return prefix + error.message;
      })
      .join(" ");
  }

  /* =====================================================================
     Tipo detectado
     ===================================================================== */

  function renderType(container, info) {
    const doc = container.ownerDocument;
    clear(container);

    const kind = info.kind;
    const direction = info.direction;
    const labels = {
      derecha: "Gramática lineal por derecha ✓",
      izquierda: "Gramática lineal por izquierda ✓",
      ambas: "Gramática lineal por derecha e izquierda ✓",
    };

    const box = createElement(doc, "div", "gr-type");
    box.appendChild(
      createElement(
        doc,
        "span",
        "gr-type-badge" + (kind === "ambas" ? " gr-type-both" : " gr-type-ok"),
        labels[kind] || "Tipo no reconocido"
      )
    );

    const conversionText =
      direction === "derecha"
        ? "Conversión aplicada: derecha → izquierda."
        : "Conversión aplicada: izquierda → derecha.";
    box.appendChild(
      createElement(doc, "p", "gr-type-detail", conversionText)
    );

    if (kind === "ambas") {
      box.appendChild(
        createElement(
          doc,
          "p",
          "gr-note gr-note-warning",
          "Aviso: la gramática es a la vez lineal por derecha y por izquierda (solo producciones terminales y/o Σ → λ). Con dirección Automática se aplica derecha → izquierda."
        )
      );
    }

    container.appendChild(box);
  }

  /* =====================================================================
     Tabla de construcción del apunte
     ===================================================================== */

  function renderConstruction(container, direction) {
    const doc = container.ownerDocument;
    clear(container);

    const isRight = direction === "derecha";
    const sourceLabel = isRight ? "Si G tiene" : "Si G′ tiene";
    const targetLabel = isRight ? "luego G′ tiene" : "luego G tiene";

    const table = createElement(doc, "table", "gr-table gr-construction-table");
    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");
    headRow.appendChild(createElement(doc, "th", null, sourceLabel));
    headRow.appendChild(createElement(doc, "th", null, targetLabel));
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");
    const rows = GRLinear.CONSTRUCTION_TABLES[direction] || [];

    rows.forEach(function (row) {
      const tr = doc.createElement("tr");

      const sourceCell = doc.createElement("td");
      sourceCell.appendChild(
        createElement(doc, "span", "gr-rule", row.regla + ".")
      );
      sourceCell.appendChild(code(doc, "gr-production", row.origen));
      tr.appendChild(sourceCell);

      const targetCell = doc.createElement("td");
      targetCell.appendChild(code(doc, "gr-production", row.destino));
      tr.appendChild(targetCell);

      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    container.appendChild(table);
    container.appendChild(
      createElement(
        doc,
        "p",
        "gr-table-note",
        isRight
          ? "Reglas R1–R5: la tabla del apunte para pasar de lineal por derecha a lineal por izquierda."
          : "Reglas L1–L5: la misma tabla leída al revés para pasar de lineal por izquierda a lineal por derecha."
      )
    );
  }

  /* =====================================================================
     Tabla de conversión
     ===================================================================== */

  function renderConversion(container, conversion) {
    const doc = container.ownerDocument;
    clear(container);

    const isRight = conversion.direction === "derecha";
    const sourceLabel = isRight ? "Producción de G" : "Producción de G′";
    const targetLabel = isRight ? "Producción de G′" : "Producción de G";

    const table = createElement(doc, "table", "gr-table gr-conversion-table");
    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");
    headRow.appendChild(createElement(doc, "th", null, sourceLabel));
    headRow.appendChild(createElement(doc, "th", "gr-col-rule", "Regla"));
    headRow.appendChild(createElement(doc, "th", null, targetLabel));
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");

    conversion.rows.forEach(function (row) {
      const tr = doc.createElement("tr");

      const sourceCell = doc.createElement("td");
      sourceCell.appendChild(
        code(doc, "gr-production", row.produccionOrigen)
      );
      tr.appendChild(sourceCell);

      const ruleCell = doc.createElement("td");
      ruleCell.className = "gr-col-rule";
      ruleCell.appendChild(
        createElement(doc, "span", "gr-rule gr-rule-chip", row.regla)
      );
      tr.appendChild(ruleCell);

      const targetCell = doc.createElement("td");
      targetCell.appendChild(
        code(doc, "gr-production", row.produccionDestino)
      );
      tr.appendChild(targetCell);

      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    container.appendChild(table);
    container.appendChild(
      createElement(
        doc,
        "p",
        "gr-table-note",
        "Una fila por producción, en el mismo orden que la gramática de entrada."
      )
    );
  }

  /* =====================================================================
     Gramática resultante
     ===================================================================== */

  function renderFinal(container, conversion) {
    const doc = container.ownerDocument;
    clear(container);

    container.appendChild(
      createElement(doc, "pre", "gr-grammar-output", conversion.resultText)
    );
    container.appendChild(
      createElement(
        doc,
        "p",
        "gr-table-note",
        conversion.rows.length +
          " producciones generadas a partir de " +
          conversion.rows.length +
          " producciones de entrada."
      )
    );
  }

  /* =====================================================================
     Derivaciones
     ===================================================================== */

  function derivationTable(doc, steps, withRule) {
    const table = createElement(doc, "table", "gr-table gr-derivation-table");
    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");
    headRow.appendChild(createElement(doc, "th", "gr-col-step", "Paso"));
    headRow.appendChild(createElement(doc, "th", null, "Producción"));
    if (withRule) {
      headRow.appendChild(createElement(doc, "th", "gr-col-rule", "Regla"));
    }
    headRow.appendChild(createElement(doc, "th", null, "Forma sentencial"));
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");

    steps.forEach(function (step, index) {
      const tr = doc.createElement("tr");

      tr.appendChild(
        createElement(doc, "td", "gr-col-step", String(index + 1))
      );

      const productionCell = doc.createElement("td");
      productionCell.appendChild(
        code(doc, "gr-production", step.produccion)
      );
      tr.appendChild(productionCell);

      if (withRule) {
        const ruleCell = doc.createElement("td");
        ruleCell.className = "gr-col-rule";
        ruleCell.appendChild(
          createElement(doc, "span", "gr-rule gr-rule-chip", step.regla || "—")
        );
        tr.appendChild(ruleCell);
      }

      const formCell = doc.createElement("td");
      formCell.appendChild(
        code(
          doc,
          "gr-sentential",
          step.from + " ⇒ " + step.to
        )
      );
      tr.appendChild(formCell);

      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    return table;
  }

  function renderDerivation(container, options) {
    const doc = container.ownerDocument;
    clear(container);

    const source = options.source;
    const mirrored = options.mirrored;
    const sourceName = options.sourceName || "G";
    const targetName = options.targetName || "G′";

    if (!source || !source.ok) {
      const banner = createElement(doc, "div", "gr-banner gr-banner-error");
      banner.appendChild(createElement(doc, "strong", null, "Error."));
      appendText(
        banner,
        " " + formatErrorList((source && source.errors) || [])
      );
      container.appendChild(banner);
      return;
    }

    if (!source.accepted) {
      const banner = createElement(doc, "div", "gr-banner gr-banner-warning");
      banner.appendChild(createElement(doc, "strong", null, "Sin derivación."));
      appendText(
        banner,
        " " +
          (source.message ||
            "ω = " +
              displayWord(source.word) +
              " ∉ L(" +
              sourceName +
              ").")
      );
      container.appendChild(banner);
      return;
    }

    const sourceBlock = createElement(doc, "section", "gr-derivation-block");
    sourceBlock.appendChild(
      createElement(
        doc,
        "h4",
        "gr-mini-title",
        "Derivación en " + sourceName
      )
    );
    sourceBlock.appendChild(
      createElement(doc, "p", "gr-derivation-line", source.derivation)
    );
    sourceBlock.appendChild(derivationTable(doc, source.steps, false));
    container.appendChild(sourceBlock);

    const mirroredBlock = createElement(
      doc,
      "section",
      "gr-derivation-block"
    );
    mirroredBlock.appendChild(
      createElement(
        doc,
        "h4",
        "gr-mini-title",
        "Derivación espejada en " + targetName
      )
    );

    if (!mirrored || !mirrored.ok) {
      const banner = createElement(doc, "div", "gr-banner gr-banner-error");
      banner.appendChild(
        createElement(doc, "strong", null, "No se pudo espejar.")
      );
      appendText(
        banner,
        " " + formatErrorList((mirrored && mirrored.errors) || [])
      );
      mirroredBlock.appendChild(banner);
    } else {
      mirroredBlock.appendChild(
        createElement(doc, "p", "gr-derivation-line", mirrored.derivation)
      );
      mirroredBlock.appendChild(derivationTable(doc, mirrored.steps, true));
      mirroredBlock.appendChild(
        createElement(
          doc,
          "p",
          "gr-table-note",
          "La derivación espejada usa las producciones mapeadas en orden inverso."
        )
      );
    }

    container.appendChild(mirroredBlock);
  }

  /* =====================================================================
     Equivalencia
     ===================================================================== */

  function renderEquivalence(container, result, names) {
    const doc = container.ownerDocument;
    clear(container);

    if (!result || (result.errors && result.errors.length > 0)) {
      const banner = createElement(doc, "div", "gr-banner gr-banner-error");
      banner.appendChild(createElement(doc, "strong", null, "Error."));
      appendText(banner, " " + formatErrorList((result && result.errors) || []));
      container.appendChild(banner);
      return;
    }

    const sourceName = (names && names.sourceName) || "G";
    const targetName = (names && names.targetName) || "G′";

    const banner = createElement(
      doc,
      "div",
      "gr-banner " + (result.ok ? "gr-banner-success" : "gr-banner-error")
    );
    banner.appendChild(
      createElement(
        doc,
        "strong",
        null,
        result.ok ? "✓ Equivalencia verificada." : "✗ Diferencia encontrada."
      )
    );
    appendText(
      banner,
      result.ok
        ? " L(" +
            sourceName +
            ") = L(" +
            targetName +
            ") para todos los strings de longitud ≤ " +
            result.maxLength +
            "."
        : " Hay strings que una gramática acepta y la otra no."
    );
    container.appendChild(banner);

    container.appendChild(
      createElement(
        doc,
        "p",
        "gr-equivalence-counts",
        "Se compararon " +
          result.compared +
          " strings de longitud ≤ " +
          result.maxLength +
          " sobre " +
          formatAlphabet(result.alphabet) +
          ". " +
          sourceName +
          " acepta " +
          result.accepted1 +
          "; " +
          targetName +
          " acepta " +
          result.accepted2 +
          "."
      )
    );

    if (!result.ok && result.mismatches.length > 0) {
      const list = createElement(doc, "ul", "gr-mismatch-list");
      result.mismatches.slice(0, 12).forEach(function (mismatch) {
        const item = doc.createElement("li");
        item.appendChild(
          code(doc, "gr-production", displayWord(mismatch.word))
        );
        appendText(
          item,
          mismatch.inFirst
            ? " ∈ L(" + sourceName + ") pero ∉ L(" + targetName + ")."
            : " ∉ L(" + sourceName + ") pero ∈ L(" + targetName + ")."
        );
        list.appendChild(item);
      });
      container.appendChild(list);

      if (result.mismatches.length > 12) {
        container.appendChild(
          createElement(
            doc,
            "p",
            "gr-table-note",
            "Se muestran los primeros 12 de " +
              result.mismatches.length +
              " strings diferentes."
          )
        );
      }
    }
  }

  return {
    renderType: renderType,
    renderConstruction: renderConstruction,
    renderConversion: renderConversion,
    renderFinal: renderFinal,
    renderDerivation: renderDerivation,
    renderEquivalence: renderEquivalence,
  };
});
