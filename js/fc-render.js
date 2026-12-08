/**
 * Render de la pantalla "Formas canónicas".
 *
 * Recibe el resultado de fc-pipeline y dibuja un bloque por paso, el punto
 * de control de bien conformada y el resultado final.  Toda la presentación
 * va por clases CSS; no se escriben estilos inline.
 *
 * Se expone como módulo UMD: window.FCRender / require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./fc-bien.js"));
  } else {
    root.FCRender = factory(root.FCBien);
  }
})(typeof self !== "undefined" ? self : this, function (FCBien) {
  "use strict";

  const EXPLANATIONS = {
    lambda:
      "Se calcula ANUL y se expande cada producción suprimiendo o conservando sus símbolos anulables. Las producciones λ se eliminan; si Σ es anulable se conserva Σ → λ.",
    sigma:
      "Cada producción de Σ que no sea Σ → A ni Σ → λ se reemplaza por Σ → S0 y S0 → α, con un único S0 nuevo para todas.",
    nongen:
      "Se construye el autómata M(G) de producciones A → B, se calculan Q, I y F y se reemplazan los caminos simples por no terminales nuevos [X…Y].",
    useless:
      "Se aplica el marcado T (generan terminales) y el marcado Σ (alcanzables desde Σ). Las producciones que no quedan en P_Σ se eliminan.",
    long:
      "Cada producción con más de dos símbolos se parte en producciones binarias usando no terminales nuevos [X2…Xk], [X3…Xk], ….",
    terminals:
      "En las producciones de longitud 2 que contienen terminales, cada terminal x se reemplaza por [x] y se agrega [x] → x una sola vez.",
    left:
      "Se calcula el grafo de handles, SNRI y M. Cada X ∈ SNRI se procesa en orden inverso: primero sustituye handles de M y después elimina su recursión directa con un Z nuevo.",
    subst:
      "Para cada no terminal X, en orden de aparición, se sustituyen sus handles no terminales por las producciones actuales del handle. Después de cada ronda se eliminan las producciones inútiles.",
  };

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

  function appendCode(parent, text, className) {
    parent.appendChild(
      parent.ownerDocument.createTextNode(" ")
    );
    parent.appendChild(
      createElement(parent.ownerDocument, "code", className || "fc-code", text)
    );
    return parent;
  }

  function formatRhsList(list) {
    if (!list || list.length === 0) {
      return "∅";
    }
    return "{ " + list.map(FCBien.formatRhs).join(", ") + " }";
  }

  function formatProductionList(productions) {
    if (!productions || productions.length === 0) {
      return "∅";
    }
    return "{ " + productions.map(FCBien.formatProduction).join(", ") + " }";
  }

  function setOf(productions) {
    const set = new Set();
    (productions || []).forEach(function (production) {
      set.add(FCBien.productionKey(production));
    });
    return set;
  }

  function renderProductionList(container, step) {
    const doc = container.ownerDocument;
    clear(container);

    const added = setOf(step.agregadas);
    const removed = setOf(step.eliminadas);
    const list = createElement(doc, "ul", "fc-prod-list");

    step.despues.forEach(function (production) {
      const key = FCBien.productionKey(production);
      const item = createElement(
        doc,
        "li",
        "fc-prod" + (step.aplica && added.has(key) ? " fc-prod-added" : "")
      );
      item.appendChild(
        createElement(
          doc,
          "code",
          "fc-prod-code",
          FCBien.formatProduction(production)
        )
      );
      if (step.aplica && added.has(key)) {
        item.appendChild(
          createElement(doc, "span", "fc-prod-tag", "nueva")
        );
      }
      list.appendChild(item);
    });

    step.eliminadas.forEach(function (production) {
      const key = FCBien.productionKey(production);
      if (!removed.has(key)) {
        return;
      }
      const item = createElement(doc, "li", "fc-prod fc-prod-removed");
      item.appendChild(
        createElement(
          doc,
          "code",
          "fc-prod-code",
          FCBien.formatProduction(production)
        )
      );
      item.appendChild(
        createElement(doc, "span", "fc-prod-tag", "eliminada")
      );
      list.appendChild(item);
    });

    if (list.childNodes.length === 0) {
      container.appendChild(
        createElement(doc, "p", "fc-note", "Sin producciones.")
      );
      return;
    }

    container.appendChild(list);
  }

  function renderSubstitutions(container, substitutions) {
    const doc = container.ownerDocument;

    if (!substitutions || substitutions.length === 0) {
      container.appendChild(
        createElement(
          doc,
          "p",
          "fc-note",
          "Sin sustituciones en este paso."
        )
      );
      return;
    }

    const list = createElement(doc, "ul", "fc-detail-list");
    substitutions.forEach(function (entry) {
      const item = doc.createElement("li");

      if (entry.dropped) {
        item.appendChild(
          createElement(
            doc,
            "code",
            "fc-detail-code",
            FCBien.formatProduction(entry.from)
          )
        );
        appendText(item, " se elimina: el handle no tiene producciones.");
      } else {
        item.appendChild(
          createElement(
            doc,
            "code",
            "fc-detail-code",
            FCBien.formatProduction(entry.from)
          )
        );
        appendText(item, " con ");
        item.appendChild(
          createElement(
            doc,
            "code",
            "fc-detail-code",
            FCBien.formatProduction(entry.using)
          )
        );
        appendText(item, " ⇒ ");
        item.appendChild(
          createElement(
            doc,
            "code",
            "fc-detail-code",
            FCBien.formatProduction(entry.to)
          )
        );
      }

      list.appendChild(item);
    });
    container.appendChild(list);
  }

  function renderSigmaDetail(container, detail) {
    const doc = container.ownerDocument;
    const block = createElement(doc, "div", "fc-detail");

    block.appendChild(
      createElement(
        doc,
        "p",
        "fc-detail-line",
        "Símbolo nuevo: " + detail.newSymbol
      )
    );

    const list = createElement(doc, "ul", "fc-detail-list");
    detail.moves.forEach(function (move) {
      const item = doc.createElement("li");
      item.appendChild(
        createElement(
          doc,
          "code",
          "fc-detail-code",
          FCBien.formatProduction(move.original)
        )
      );
      appendText(item, " ⇒ ");
      item.appendChild(
        createElement(
          doc,
          "code",
          "fc-detail-code",
          move.result.map(FCBien.formatProduction).join(" ; ")
        )
      );
      list.appendChild(item);
    });
    block.appendChild(list);
    container.appendChild(block);
  }

  function renderLongDetail(container, detail) {
    const doc = container.ownerDocument;
    const block = createElement(doc, "div", "fc-detail");

    detail.expanded.forEach(function (group) {
      const card = createElement(doc, "div", "fc-detail-card");
      card.appendChild(
        createElement(
          doc,
          "h4",
          "fc-detail-title",
          FCBien.formatProduction(group.original)
        )
      );

      const list = createElement(doc, "ul", "fc-detail-list");
      const first = doc.createElement("li");
      first.appendChild(
        createElement(
          doc,
          "code",
          "fc-detail-code",
          FCBien.formatProduction(group.first)
        )
      );
      list.appendChild(first);

      group.helpers.forEach(function (helper) {
        const item = doc.createElement("li");
        item.appendChild(
          createElement(
            doc,
            "code",
            "fc-detail-code",
            FCBien.formatProduction(helper.production)
          )
        );
        if (helper.shared) {
          item.appendChild(
            createElement(doc, "span", "fc-prod-tag", "compartida")
          );
        }
        list.appendChild(item);
      });

      card.appendChild(list);
      block.appendChild(card);
    });

    container.appendChild(block);
  }

  function renderTerminalsDetail(container, detail) {
    const doc = container.ownerDocument;
    const block = createElement(doc, "div", "fc-detail");

    const list = createElement(doc, "ul", "fc-detail-list");
    detail.moves.forEach(function (move) {
      const item = doc.createElement("li");
      item.appendChild(
        createElement(
          doc,
          "code",
          "fc-detail-code",
          FCBien.formatProduction(move.original)
        )
      );
      appendText(item, " ⇒ ");
      item.appendChild(
        createElement(
          doc,
          "code",
          "fc-detail-code",
          FCBien.formatProduction(move.result)
        )
      );
      list.appendChild(item);
    });
    block.appendChild(list);

    if (detail.terminals.length > 0) {
      const terminalsLine = createElement(doc, "p", "fc-detail-line");
      terminalsLine.appendChild(
        createElement(doc, "strong", null, "Terminales reemplazados: ")
      );
      detail.terminals.forEach(function (entry, index) {
        if (index > 0) {
          appendText(terminalsLine, ", ");
        }
        terminalsLine.appendChild(
          createElement(
            doc,
            "code",
            "fc-detail-code",
            entry.symbol + " → " + entry.terminal
          )
        );
      });
      block.appendChild(terminalsLine);
    }

    container.appendChild(block);
  }

  function renderNongenDetail(container, detail) {
    const doc = container.ownerDocument;
    const block = createElement(doc, "div", "fc-detail");

    block.appendChild(
      createElement(doc, "p", "fc-detail-line", "Q = " + FCBien.formatSet(detail.Q))
    );
    block.appendChild(
      createElement(doc, "p", "fc-detail-line", "I = " + FCBien.formatSet(detail.I))
    );
    block.appendChild(
      createElement(doc, "p", "fc-detail-line", "F = " + FCBien.formatSet(detail.F))
    );

    if (detail.paths && detail.paths.length > 0) {
      const list = createElement(doc, "ul", "fc-detail-list");
      detail.paths.forEach(function (path) {
        const item = doc.createElement("li");
        item.appendChild(
          createElement(
            doc,
            "code",
            "fc-detail-code",
            (path.states.length === 1
              ? path.states[0] + " (vacío)"
              : path.states.join(" → ")) +
              "  ⇒  " +
              path.symbol
          )
        );
        list.appendChild(item);
      });
      block.appendChild(list);
    }

    container.appendChild(block);
  }

  function renderLambdaDetail(container, detail) {
    const doc = container.ownerDocument;
    const block = createElement(doc, "div", "fc-detail");

    block.appendChild(
      createElement(
        doc,
        "p",
        "fc-detail-line",
        "ANUL = " + FCBien.formatSet(detail.ANUL)
      )
    );

    if (detail.hasUnit) {
      const warning = createElement(doc, "div", "fc-banner fc-banner-warning");
      warning.appendChild(
        createElement(doc, "strong", null, "Aviso.")
      );
      appendText(
        warning,
        " El resultado puede contener producciones no generativas; corresponde el paso 3."
      );
      block.appendChild(warning);
    }

    container.appendChild(block);
  }

  function renderUselessDetail(container, detail) {
    const doc = container.ownerDocument;
    const block = createElement(doc, "div", "fc-detail");

    block.appendChild(
      createElement(
        doc,
        "p",
        "fc-detail-line",
        "Producciones útiles: " + detail.useful.length
      )
    );
    block.appendChild(
      createElement(
        doc,
        "p",
        "fc-detail-line",
        "Producciones inútiles: " + detail.useless.length
      )
    );
    if (detail.emptyLanguage) {
      block.appendChild(
        createElement(
          doc,
          "p",
          "fc-detail-line fc-detail-danger",
          "Σ ∉ N_T: el lenguaje generado es vacío."
        )
      );
    }

    container.appendChild(block);
  }

  function renderLeftDetail(container, detail) {
    const doc = container.ownerDocument;
    const block = createElement(doc, "div", "fc-detail");

    block.appendChild(
      createElement(
        doc,
        "p",
        "fc-detail-line",
        "Orden de procesamiento: " + detail.order.filter(function (symbol) {
          return detail.snri.indexOf(symbol) !== -1;
        }).join(", ")
      )
    );
    block.appendChild(
      createElement(
        doc,
        "p",
        "fc-detail-line",
        "SNRI = " + FCBien.formatSet(detail.snri)
      )
    );
    block.appendChild(
      createElement(
        doc,
        "p",
        "fc-detail-line",
        "M inicial = " + FCBien.formatSet(detail.initialM)
      )
    );

    detail.xs.forEach(function (entry) {
      const card = createElement(doc, "div", "fc-detail-card");
      card.appendChild(
        createElement(doc, "h4", "fc-detail-title", "X = " + entry.symbol)
      );
      card.appendChild(
        createElement(
          doc,
          "p",
          "fc-detail-line",
          "M antes = " + FCBien.formatSet(entry.mBefore) +
            " · M después = " + FCBien.formatSet(entry.mAfter)
        )
      );

      card.appendChild(
        createElement(doc, "h5", "fc-detail-subtitle", "Paso 1")
      );
      renderSubstitutions(card, entry.paso1.substitutions);
      card.appendChild(
        createElement(
          doc,
          "p",
          "fc-detail-line",
          "Producciones de " + entry.symbol + " después del Paso 1: " +
            formatProductionList(entry.paso1.result)
        )
      );

      card.appendChild(
        createElement(doc, "h5", "fc-detail-subtitle", "Paso 2")
      );

      if (!entry.paso2.applies) {
        card.appendChild(
          createElement(
            doc,
            "p",
            "fc-note",
            "No hay recursión directa por izquierda."
          )
        );
      } else if (!entry.paso2.helper) {
        card.appendChild(
          createElement(
            doc,
            "p",
            "fc-detail-line",
            "No hay producciones no recursivas: las reglas de " +
              entry.symbol +
              " quedan inútiles y se eliminan."
          )
        );
      } else {
        card.appendChild(
          createElement(
            doc,
            "p",
            "fc-detail-line",
            "β = " + formatRhsList(entry.paso2.betas) +
              " · α = " + formatRhsList(entry.paso2.alphas) +
              " · Z = " + entry.paso2.helper
          )
        );
        if (entry.paso2.added.length > 0) {
          const list = createElement(doc, "ul", "fc-detail-list");
          entry.paso2.added.forEach(function (production) {
            const item = doc.createElement("li");
            item.appendChild(
              createElement(
                doc,
                "code",
                "fc-detail-code",
                FCBien.formatProduction(production)
              )
            );
            list.appendChild(item);
          });
          card.appendChild(list);
        }
      }

      block.appendChild(card);
    });

    if (detail.useless && detail.useless.aplica) {
      block.appendChild(
        createElement(
          doc,
          "p",
          "fc-detail-line",
          "Al final del paso se eliminan producciones inútiles: " +
            formatProductionList(detail.useless.removed)
        )
      );
    }

    container.appendChild(block);
  }

  function renderSubstDetail(container, detail) {
    const doc = container.ownerDocument;
    const block = createElement(doc, "div", "fc-detail");

    if (!detail.xs || detail.xs.length === 0) {
      block.appendChild(
        createElement(doc, "p", "fc-note", "No hay no terminales para procesar.")
      );
      container.appendChild(block);
      return;
    }

    detail.xs.forEach(function (entry) {
      const card = createElement(doc, "div", "fc-detail-card");
      card.appendChild(
        createElement(doc, "h4", "fc-detail-title", "X = " + entry.symbol)
      );

      if (!entry.rounds || entry.rounds.length === 0) {
        card.appendChild(
          createElement(
            doc,
            "p",
            "fc-note",
            "Sin handles no terminales."
          )
        );
      }

      entry.rounds.forEach(function (round) {
        const roundBlock = createElement(doc, "div", "fc-round");
        roundBlock.appendChild(
          createElement(
            doc,
            "h5",
            "fc-detail-subtitle",
            "Ronda " + round.round
          )
        );
        renderSubstitutions(roundBlock, round.substitutions);

        if (round.removedByUseless.length > 0) {
          roundBlock.appendChild(
            createElement(
              doc,
              "p",
              "fc-detail-line",
              "Producciones inútiles eliminadas: " +
                formatProductionList(round.removedByUseless)
            )
          );
        }

        roundBlock.appendChild(
          createElement(
            doc,
            "p",
            "fc-detail-line",
            "Producciones de " + entry.symbol + " después de la ronda: " +
              formatProductionList(round.after)
          )
        );

        card.appendChild(roundBlock);
      });

      block.appendChild(card);
    });

    container.appendChild(block);
  }

  function renderDetail(container, step) {
    if (!step.detalle) {
      return;
    }

    if (step.id === "lambda") {
      renderLambdaDetail(container, step.detalle);
    } else if (step.id === "sigma") {
      renderSigmaDetail(container, step.detalle);
    } else if (step.id === "nongen") {
      renderNongenDetail(container, step.detalle);
    } else if (step.id === "useless") {
      renderUselessDetail(container, step.detalle);
    } else if (step.id === "long") {
      renderLongDetail(container, step.detalle);
    } else if (step.id === "terminals") {
      renderTerminalsDetail(container, step.detalle);
    } else if (step.id === "left") {
      renderLeftDetail(container, step.detalle);
    } else if (step.id === "subst") {
      renderSubstDetail(container, step.detalle);
    }
  }

  function renderStep(doc, step) {
    const article = createElement(
      doc,
      "article",
      "fc-step" + (step.aplica ? "" : " fc-step-na")
    );

    const header = createElement(doc, "div", "fc-step-header");
    header.appendChild(
      createElement(doc, "span", "fc-step-index", step.numero + "]")
    );

    const titleWrap = createElement(doc, "div", "fc-step-titles");
    titleWrap.appendChild(
      createElement(doc, "h3", "fc-step-title", step.titulo)
    );
    titleWrap.appendChild(
      createElement(doc, "span", "fc-step-source", "Apunte · " + step.fuente)
    );
    header.appendChild(titleWrap);
    article.appendChild(header);

    article.appendChild(
      createElement(doc, "p", "fc-step-explanation", EXPLANATIONS[step.id] || "")
    );

    if (step.numero <= 4) {
      const note = createElement(doc, "p", "fc-step-note");
      appendText(note, "Detalle completo en el ");
      const link = createElement(doc, "a", "fc-link", "simulador de transformaciones de GLC");
      link.setAttribute("href", "glc.html");
      note.appendChild(link);
      appendText(note, ".");
      article.appendChild(note);
    }

    if (!step.aplica) {
      const noApply = createElement(doc, "div", "fc-no-aplica");
      noApply.appendChild(createElement(doc, "strong", null, "No se aplica."));
      if (step.motivoNoAplica) {
        appendText(noApply, " " + step.motivoNoAplica);
      }
      article.appendChild(noApply);
    } else {
      renderDetail(article, step);
    }

    if (step.error) {
      const error = createElement(doc, "div", "fc-banner fc-banner-danger");
      error.appendChild(createElement(doc, "strong", null, "Error."));
      appendText(error, " " + (step.error.message || "No se pudo aplicar el paso."));
      article.appendChild(error);
    }

    if (step.warning) {
      const warning = createElement(doc, "div", "fc-banner fc-banner-warning");
      warning.appendChild(createElement(doc, "strong", null, "Aviso."));
      appendText(warning, " " + step.warning);
      article.appendChild(warning);
    }

    article.appendChild(
      createElement(doc, "h4", "fc-grammar-title", "Gramática resultante")
    );
    const grammar = createElement(doc, "div", "fc-grammar");
    renderProductionList(grammar, step);
    article.appendChild(grammar);

    return article;
  }

  function renderCheckpoint(doc, checkpoint, result) {
    const block = createElement(
      doc,
      "section",
      "fc-checkpoint " +
        (checkpoint.ok ? "fc-checkpoint-ok" : "fc-checkpoint-fail")
    );

    block.appendChild(
      createElement(
        doc,
        "h3",
        "fc-checkpoint-title",
        checkpoint.ok
          ? "Gramática bien conformada ✓"
          : "Gramática bien conformada ✗"
      )
    );

    if (!checkpoint.ok) {
      block.appendChild(
        createElement(
          doc,
          "p",
          "fc-checkpoint-text",
          checkpoint.message || "La gramática no cumple la forma bien conformada."
        )
      );

      if (result && result.camino === "standard") {
        block.appendChild(
          createElement(
            doc,
            "p",
            "fc-checkpoint-text",
            "En el camino B se puede continuar sin llevar a bien conformada completa: la sustitución de handles absorbe las producciones no generativas."
          )
        );
      }
    }

    return block;
  }

  function renderFinal(doc, result) {
    const block = createElement(doc, "section", "fc-final");
    const formName =
      result.camino === "normal"
        ? "Forma normal de Chomsky"
        : "Forma estándar de Greibach";

    block.appendChild(
      createElement(doc, "h3", "fc-final-title", "Resultado · " + formName)
    );

    if (result.emptyLanguage) {
      const banner = createElement(doc, "div", "fc-banner fc-banner-danger");
      banner.appendChild(
        createElement(doc, "strong", null, "L(G) = ∅.")
      );
      appendText(
        banner,
        " Σ no es productiva: no existe una forma canónica para esta gramática."
      );
      block.appendChild(banner);
    }

    const text = createElement(doc, "pre", "fc-final-text");
    text.textContent = result.resultText || "Sin producciones.";
    block.appendChild(text);

    const verdict = createElement(
      doc,
      "div",
      "fc-verdict " + (result.validation && result.validation.ok
        ? "fc-verdict-ok"
        : "fc-verdict-fail")
    );
    verdict.appendChild(
      createElement(
        doc,
        "strong",
        null,
        result.validation && result.validation.ok ? "✓ " : "✗ "
      )
    );
    appendText(verdict, result.veredicto.replace(/^[✓✗]\s*/, ""));
    block.appendChild(verdict);

    if (
      result.validation &&
      !result.validation.ok &&
      result.validation.production
    ) {
      const failing = createElement(doc, "p", "fc-failing");
      failing.appendChild(
        createElement(doc, "strong", null, "Producción que no cumple: ")
      );
      failing.appendChild(
        createElement(
          doc,
          "code",
          "fc-code",
          FCBien.formatProduction(result.validation.production)
        )
      );
      block.appendChild(failing);
    }

    const actions = createElement(doc, "div", "fc-final-actions");
    const copy = createElement(
      doc,
      "button",
      "pda-btn pda-btn-secondary",
      "Copiar resultado"
    );
    copy.setAttribute("type", "button");
    copy.setAttribute("id", "fc-copy");
    actions.appendChild(copy);
    block.appendChild(actions);

    return block;
  }

  function render(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    const summary = createElement(doc, "div", "fc-summary");
    summary.appendChild(
      createElement(
        doc,
        "span",
        "fc-summary-item",
        result.camino === "normal"
          ? "Camino A · Forma normal de Chomsky"
          : "Camino B · Forma estándar de Greibach"
      )
    );
    summary.appendChild(
      createElement(
        doc,
        "span",
        "fc-summary-item",
        result.steps.length + " pasos"
      )
    );
    container.appendChild(summary);

    result.steps.forEach(function (step) {
      container.appendChild(renderStep(doc, step));

      if (step.numero === 4 && result.checkpoint) {
        container.appendChild(renderCheckpoint(doc, result.checkpoint, result));
      }
    });

    container.appendChild(renderFinal(doc, result));
  }

  return {
    render: render,
  };
});
