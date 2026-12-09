/**
 * fsm-render.js
 * -----------------------------------------------------------------------
 * Render de la pantalla de reducción de máquinas de estados finitos.
 *
 * No conoce el algoritmo: recibe el resultado de fsm-reduce.js y dibuja
 * la traza como se resuelve a mano:
 *
 *   1. Paso 0 (estado trampa en aceptores incompletos)
 *   2. Tabla original
 *   3. Particiones P1…Pf con bloques numerados, códigos y leyenda
 *   4. Nueva tabla con filas repetidas tachadas
 *   5. Estados inaccesibles
 *   6. Máquina reducida (tabla + contenedor del diagrama)
 *
 * Cada bloque es un <article class="red-step" data-step="n"> para que la
 * pantalla lo revele paso a paso.
 *
 * Se expone como módulo UMD: window.FSMRender / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.FSMRender = factory();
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

  function setText(states) {
    return "{" + states.join(",") + "}";
  }

  function renderModelTable(container, model, tableData) {
    const doc = container.ownerDocument;
    const wrapper = createElement(doc, "div", "red-table-wrap");
    const table = createElement(doc, "table", "red-table");
    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");

    headRow.appendChild(createElement(doc, "th", "red-corner", "q"));
    tableData.alphabet.forEach(function (symbol) {
      headRow.appendChild(createElement(doc, "th", null, symbol));
    });
    if (tableData.extraHeader) {
      headRow.appendChild(createElement(doc, "th", null, tableData.extraHeader));
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");
    tableData.rows.forEach(function (row) {
      const tr = doc.createElement("tr");
      if (row.estado === model.inicial) {
        tr.className = "red-row-initial";
      }

      tr.appendChild(
        createElement(doc, "td", "red-row-label", row.estado)
      );

      row.cells.forEach(function (cell) {
        const td = createElement(
          doc,
          "td",
          cell.destino == null ? "red-cell-missing" : null,
          cell.text
        );
        tr.appendChild(td);
      });

      if (model.tipo === "moore") {
        tr.appendChild(
          createElement(doc, "td", "red-output-cell", row.salida)
        );
      } else if (model.tipo === "aceptor") {
        tr.appendChild(
          createElement(
            doc,
            "td",
            row.final ? "red-final-cell" : null,
            row.final ? "1" : ""
          )
        );
      }

      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    wrapper.appendChild(table);
    container.appendChild(wrapper);
    return table;
  }

  function renderTrap(container, result) {
    const doc = container.ownerDocument;
    const step = result.trapStep;

    container.appendChild(
      createElement(doc, "p", "red-note", step.message)
    );

    if (!step.applied) {
      return;
    }

    if (step.missing.length > 0) {
      container.appendChild(
        createElement(
          doc,
          "p",
          "red-detail",
          "Pares (estado, entrada) faltantes: " +
            step.missing
              .map(function (pair) {
                return "(" + pair.estado + ", " + pair.entrada + ")";
              })
              .join(", ") +
            "."
        )
      );
    }

    const list = createElement(doc, "ul", "red-transition-list");
    step.addedTransitions.forEach(function (transition) {
      list.appendChild(
        createElement(
          doc,
          "li",
          "red-transition-item",
          transition.de +
            ", " +
            transition.entrada +
            " → " +
            transition.a
        )
      );
    });
    container.appendChild(list);
  }

  function renderPartition(container, partition, isLast, stableLine) {
    const doc = container.ownerDocument;

    const expression = createElement(
      doc,
      "p",
      "red-partition-expression",
      "P" +
        partition.index +
        " = { " +
        partition.blocks
          .map(function (block) {
            return setText(block.states);
          })
          .join(" ") +
        " }"
    );
    container.appendChild(expression);

    const blocks = createElement(doc, "div", "red-blocks");
    partition.blocks.forEach(function (block) {
      const blockDiv = createElement(doc, "div", "red-block");
      blockDiv.appendChild(
        createElement(doc, "span", "red-block-number", String(block.number))
      );

      const statesDiv = createElement(doc, "div", "red-block-states");
      block.states.forEach(function (state) {
        const stateSpan = createElement(doc, "span", "red-state");
        stateSpan.appendChild(
          createElement(doc, "span", "red-state-id", state)
        );
        const code = partition.codes && partition.codes[state]
          ? partition.codes[state].text
          : "";
        stateSpan.appendChild(
          createElement(doc, "span", "red-state-code", code)
        );
        statesDiv.appendChild(stateSpan);
      });
      blockDiv.appendChild(statesDiv);
      blocks.appendChild(blockDiv);
    });
    container.appendChild(blocks);

    if (partition.index === 1 && partition.legend.length > 0) {
      container.appendChild(
        createElement(
          doc,
          "p",
          "red-legend",
          "Leyenda: " +
            partition.legend
              .map(function (entry) {
                return entry.number + " → " + entry.text;
              })
              .join(" · ")
        )
      );
    }

    if (partition.index === 1) {
      container.appendChild(
        createElement(
          doc,
          "p",
          "red-help",
          "El código de cada estado son los números de bloque de sus sucesores, en orden de símbolos."
        )
      );
    }

    if (isLast && stableLine) {
      container.appendChild(
        createElement(doc, "p", "red-stable", stableLine)
      );
    }
  }

  function renderReplacement(container, result) {
    const doc = container.ownerDocument;

    if (result.replacementNotes.length === 0) {
      container.appendChild(
        createElement(
          doc,
          "p",
          "red-note",
          "No hay bloques con más de un estado: no se reemplaza ningún estado."
        )
      );
    } else {
      const notes = createElement(doc, "div", "red-notes");
      result.replacementNotes.forEach(function (note) {
        notes.appendChild(
          createElement(doc, "p", "red-note red-note-merge", note)
        );
      });
      container.appendChild(notes);
    }

    const wrapper = createElement(doc, "div", "red-table-wrap");
    const table = createElement(doc, "table", "red-table");
    const thead = doc.createElement("thead");
    const headRow = doc.createElement("tr");

    headRow.appendChild(createElement(doc, "th", "red-corner", "q"));
    result.alphabet.forEach(function (symbol) {
      headRow.appendChild(createElement(doc, "th", null, symbol));
    });
    if (result.tipo === "moore") {
      headRow.appendChild(createElement(doc, "th", null, "Salida"));
    } else if (result.tipo === "aceptor") {
      headRow.appendChild(createElement(doc, "th", null, "F"));
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = doc.createElement("tbody");
    result.replacementRows.forEach(function (row) {
      const tr = doc.createElement("tr");
      if (row.state === result.model.inicial) {
        tr.classList.add("red-row-initial");
      }
      if (row.duplicated) {
        tr.classList.add("red-row-duplicate");
      }

      const labelCell = createElement(doc, "td", "red-row-label", row.label);
      if (row.duplicated) {
        labelCell.appendChild(
          createElement(
            doc,
            "span",
            "red-duplicate-note",
            "son iguales, borro uno"
          )
        );
      }
      tr.appendChild(labelCell);

      row.cells.forEach(function (cell) {
        tr.appendChild(createElement(doc, "td", null, cell.text));
      });

      if (result.tipo === "moore") {
        tr.appendChild(
          createElement(doc, "td", "red-output-cell", row.salida)
        );
      } else if (result.tipo === "aceptor") {
        tr.appendChild(
          createElement(
            doc,
            "td",
            row.final ? "red-final-cell" : null,
            row.final ? "1" : ""
          )
        );
      }

      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    wrapper.appendChild(table);
    container.appendChild(wrapper);
  }

  function renderInaccessible(container, result) {
    const doc = container.ownerDocument;
    const info = result.inaccessible;

    container.appendChild(createElement(doc, "p", "red-note", info.message));

    if (!info.applied) {
      return;
    }

    const list = createElement(doc, "ul", "red-inaccessible-list");
    info.discarded.forEach(function (block) {
      const item = doc.createElement("li");
      const name = createElement(doc, "code", "red-inaccessible-name", block.name);
      item.appendChild(name);
      item.appendChild(
        doc.createTextNode(" = " + setText(block.states))
      );
      list.appendChild(item);
    });
    container.appendChild(list);
  }

  function renderReduced(container, result) {
    const doc = container.ownerDocument;

    if (result.alreadyReduced) {
      container.appendChild(
        createElement(
          doc,
          "p",
          "red-note red-note-ok",
          "La máquina ya está reducida."
        )
      );
    }

    renderModelTable(container, result.reducedModel, result.reducedTable);

    const diagram = createElement(doc, "div", "red-reduced-diagram");
    const canvas = createElement(doc, "div", "red-reduced-canvas");
    canvas.id = "red-reduced-graph";
    diagram.appendChild(canvas);
    container.appendChild(diagram);

    container.appendChild(
      createElement(
        doc,
        "p",
        "red-diagram-help",
        "Diagrama de sólo lectura: podés arrastrar para moverte y usar la rueda para hacer zoom."
      )
    );

    const caption = createElement(doc, "p", "red-diagram-caption");
    caption.appendChild(
      createElement(doc, "span", "red-caption-label", "Inicial: ")
    );
    caption.appendChild(
      createElement(doc, "code", "red-caption-value", result.reducedModel.inicial)
    );
    if (result.tipo === "aceptor") {
      caption.appendChild(
        createElement(doc, "span", "red-caption-label", " · Finales: ")
      );
      caption.appendChild(
        createElement(
          doc,
          "code",
          "red-caption-value",
          setText(result.reducedModel.finales)
        )
      );
    } else {
      caption.appendChild(
        createElement(doc, "span", "red-caption-label", " · Estados: ")
      );
      caption.appendChild(
        createElement(
          doc,
          "code",
          "red-caption-value",
          String(result.reducedModel.estados.length)
        )
      );
    }
    container.appendChild(caption);

    return canvas;
  }

  function renderAll(root, result) {
    const doc = root.ownerDocument;
    clear(root);

    let step = 0;
    function addSection(title, className) {
      const article = createElement(
        doc,
        "article",
        "red-step " + (className || "")
      );
      article.setAttribute("data-step", String(step));
      step++;
      article.appendChild(
        createElement(doc, "h2", "red-subtitle", title)
      );
      root.appendChild(article);
      return article;
    }

    const trapSection = addSection(
      "Paso 0 — completar el aceptor",
      "red-step-trap"
    );
    renderTrap(trapSection, result);

    const originalSection = addSection(
      "Máquina original y tabla",
      "red-step-original"
    );
    renderModelTable(originalSection, result.model, result.originalTable);

    result.partitions.forEach(function (partition, index) {
      const section = addSection(
        "P" +
          partition.index +
          (partition.index === 1
            ? " — 1-equivalencia"
            : " — refinamiento"),
        "red-step-partition"
      );
      renderPartition(
        section,
        partition,
        index === result.partitions.length - 1,
        result.stableLine
      );
    });

    const replacementSection = addSection(
      "Nueva tabla (reemplazo de estados)",
      "red-step-replacement"
    );
    renderReplacement(replacementSection, result);

    const inaccessibleSection = addSection(
      "Estados inaccesibles",
      "red-step-inaccessible"
    );
    renderInaccessible(inaccessibleSection, result);

    const reducedSection = addSection(
      "Máquina reducida",
      "red-step-reduced"
    );
    const reducedStep = step - 1;
    const reducedCanvas = renderReduced(reducedSection, result);

    return {
      stepCount: step,
      reducedStep: reducedStep,
      reducedCanvas: reducedCanvas,
      sections: Array.prototype.slice.call(
        root.querySelectorAll(".red-step")
      ),
    };
  }

  return {
    renderAll: renderAll,
    renderModelTable: renderModelTable,
    renderTrap: renderTrap,
    renderPartition: renderPartition,
    renderReplacement: renderReplacement,
    renderInaccessible: renderInaccessible,
    renderReduced: renderReduced,
    setText: setText,
  };
});
