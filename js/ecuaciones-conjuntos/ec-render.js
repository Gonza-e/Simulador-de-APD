/**
 * ec-render.js
 * -----------------------------------------------------------------------
 * Render de la pantalla de ecuaciones de conjuntos.
 *
 * No conoce el algoritmo: recibe el resultado de ec-system.js y dibuja
 * el sistema numerado, la línea de L, las reglas previas, la resolución
 * línea por línea, el resultado con botón copiar, las notas y el diagrama
 * del AEF de entrada (SVGAutomaton reutilizado tal cual).
 *
 * Toda la presentación va por clases CSS. Los pasos aceptan
 * { visibleSteps } para revelarse de a uno.
 *
 * Se expone como módulo UMD: window.ECRender / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("./ec-system.js"),
      require("../automatas-finitos/fa-model.js"),
      require("../compartido/svg-automaton.js")
    );
  } else {
    root.ECRender = factory(root.ECSystem, root.FA, root.SVGAutomaton);
  }
})(typeof self !== "undefined" ? self : this, function (
  ECSystem,
  FA,
  SVGAutomaton
) {
  "use strict";

  function clear(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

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

  function visibleCount(options, total) {
    if (!options || options.visibleSteps == null) {
      return total;
    }
    return Math.max(0, Math.min(total, options.visibleSteps));
  }

  function equationByName(system, name) {
    if (!system || !system.equations) {
      return null;
    }
    for (let index = 0; index < system.equations.length; index += 1) {
      if (system.equations[index].name === name) {
        return system.equations[index];
      }
    }
    return null;
  }

  function formatEquationLine(equation) {
    if (!equation) {
      return "";
    }
    return (
      "(" +
      equation.number +
      ") " +
      equation.name +
      " = " +
      ECSystem.formatTerms(equation.terms)
    );
  }

  function renderEquationList(container, system) {
    const doc = container.ownerDocument;
    clear(container);

    if (!system || system.equations.length === 0) {
      container.appendChild(
        createElement(doc, "p", "ec-empty", "No quedan ecuaciones para resolver.")
      );
      return;
    }

    system.equations.forEach(function (equation) {
      const row = createElement(doc, "div", "ec-equation");
      row.appendChild(
        createElement(doc, "span", "ec-equation-number", "(" + equation.number + ")")
      );
      row.appendChild(
        createElement(
          doc,
          "code",
          "ec-equation-text",
          equation.name + " = " + ECSystem.formatTerms(equation.terms)
        )
      );
      container.appendChild(row);
    });
  }

  function renderL(container, system) {
    const doc = container.ownerDocument;
    clear(container);

    const prefix = system.source === "automaton" ? "L(M) = " : "L = ";
    const text =
      system.L.length === 0 ? "∅" : system.L.join(" ∪ ");

    const row = createElement(doc, "div", "ec-target");
    row.appendChild(createElement(doc, "span", "ec-target-label", prefix.trim()));
    row.appendChild(createElement(doc, "code", "ec-target-value", text));
    container.appendChild(row);
  }

  function renderRules(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    const rules = result.rules;
    const source = result.sourceSystem;

    function ruleBlock(title, applied, lines) {
      const block = createElement(doc, "div", "ec-rule-block");
      block.appendChild(createElement(doc, "h4", "ec-rule-title", title));

      if (!applied) {
        block.appendChild(createElement(doc, "p", "ec-empty", "No se aplica."));
      } else {
        lines.forEach(function (line) {
          block.appendChild(createElement(doc, "p", "ec-rule-text", line));
        });
      }

      container.appendChild(block);
      return block;
    }

    const trapLines = [];
    if (rules.trap.removed.length > 0) {
      trapLines.push(
        "Se eliminan las ecuaciones: " +
          rules.trap.removed
            .map(function (item) {
              return formatEquationLine(equationByName(source, item.name));
            })
            .join(" · ")
      );
    }
    if (rules.trap.removedTerms.length > 0) {
      const groups = [];
      rules.trap.removedTerms.forEach(function (item) {
        let group = groups.filter(function (candidate) {
          return candidate.number === item.number;
        })[0];
        if (!group) {
          group = { number: item.number, equation: item.equation, terms: [] };
          groups.push(group);
        }
        group.terms.push(item.text);
      });
      trapLines.push(
        "Se quitan los términos que las contienen: " +
          groups
            .map(function (group) {
              return (
                "en (" +
                group.number +
                ") " +
                group.equation +
                ": " +
                group.terms.join(", ")
              );
            })
            .join(" · ")
      );
    }

    ruleBlock(
      "Estados trampa de no aceptación",
      rules.trap.applied,
      trapLines
    );

    const inaccessibleLines = [];
    if (rules.inaccessible.removed.length > 0) {
      inaccessibleLines.push(
        "Se omiten las ecuaciones que no intervienen en L: " +
          rules.inaccessible.removed
            .map(function (item) {
              return formatEquationLine(equationByName(source, item.name));
            })
            .join(" · ")
      );
    }

    ruleBlock(
      "Estados inaccesibles",
      rules.inaccessible.applied,
      inaccessibleLines
    );

    if (rules.trap.applied || rules.inaccessible.applied) {
      const reduced = createElement(doc, "div", "ec-reduced");
      reduced.appendChild(
        createElement(doc, "h4", "ec-rule-title", "Sistema reducido")
      );
      const list = createElement(doc, "div", "ec-equation-list");
      renderEquationList(list, result.system);
      reduced.appendChild(list);
      const target = createElement(doc, "div", "ec-reduced-target");
      renderL(target, result.system);
      reduced.appendChild(target);
      container.appendChild(reduced);
    }
  }

  function renderSteps(container, result, options) {
    const doc = container.ownerDocument;
    clear(container);

    const total = result.steps.length;
    const count = visibleCount(options, total);
    const list = createElement(doc, "ol", "ec-steps-list");

    result.steps.slice(0, count).forEach(function (step) {
      const item = createElement(
        doc,
        "li",
        "ec-step ec-step-" + step.kind
      );
      if (step.label) {
        item.appendChild(
          createElement(doc, "span", "ec-step-label", step.label + ":")
        );
      }
      item.appendChild(createElement(doc, "code", "ec-step-text", step.text));
      list.appendChild(item);
    });

    container.appendChild(list);

    if (count === 0) {
      container.appendChild(
        createElement(
          doc,
          "p",
          "ec-empty",
          "Usá «Paso siguiente» para ver la resolución línea por línea."
        )
      );
    }
  }

  function copyToClipboard(text) {
    if (
      typeof navigator !== "undefined" &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === "function"
    ) {
      return navigator.clipboard.writeText(text);
    }

    return new Promise(function (resolve, reject) {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
        resolve();
      } catch (error) {
        reject(error);
      }
    });
  }

  function renderResult(container, result, options) {
    const doc = container.ownerDocument;
    clear(container);

    const total = result.steps.length;
    const count = visibleCount(options, total);
    if (count < total) {
      return;
    }

    const box = createElement(doc, "div", "ec-result-box");
    box.appendChild(
      createElement(doc, "code", "ec-result-expression", result.result.text)
    );

    const button = createElement(doc, "button", "pda-btn pda-btn-ghost ec-copy", "Copiar");
    button.type = "button";
    button.addEventListener("click", function () {
      copyToClipboard(result.result.text)
        .then(function () {
          button.textContent = "Copiado";
        })
        .catch(function () {
          button.textContent = "No se pudo copiar";
        });
    });
    box.appendChild(button);

    container.appendChild(box);
  }

  function renderNotes(container, result) {
    const doc = container.ownerDocument;
    clear(container);

    if (!result.notes || result.notes.length === 0) {
      container.appendChild(
        createElement(doc, "p", "ec-empty", "Sin notas adicionales.")
      );
      return;
    }

    const list = createElement(doc, "ul", "ec-notes-list");
    result.notes.forEach(function (note) {
      list.appendChild(createElement(doc, "li", "ec-note", note));
    });
    container.appendChild(list);
  }

  function buildEdges(model) {
    const edges = [];
    FA.transitions(model).forEach(function (transition) {
      if (transition.symbol === FA.LAMBDA) {
        return;
      }
      transition.destinations.forEach(function (destination) {
        edges.push({
          from: transition.state,
          to: destination,
          label: transition.symbol,
          title:
            transition.state +
            ", " +
            transition.symbol +
            " → " +
            destination,
        });
      });
    });
    return edges;
  }

  function renderDiagram(container, system) {
    const doc = container.ownerDocument;
    clear(container);

    if (system.source !== "automaton" || !system.model) {
      return;
    }

    SVGAutomaton.render(container, {
      classPrefix: "ec",
      markerId: "ec-arrow",
      svgClass: "ec-automaton-svg",
      ariaLabel: "AEF de entrada",
      states: system.model.Q,
      initial: system.model.I,
      final: system.model.F,
      edges: buildEdges(system.model),
      nodeRadius: 28,
    });

    const caption = createElement(doc, "p", "ec-diagram-caption");
    caption.appendChild(
      createElement(doc, "span", "ec-caption-label", "Inicial: ")
    );
    caption.appendChild(
      createElement(
        doc,
        "code",
        "ec-caption-value",
        "{" + system.model.I.join(", ") + "}"
      )
    );
    caption.appendChild(
      createElement(doc, "span", "ec-caption-label", " · Finales: ")
    );
    caption.appendChild(
      createElement(
        doc,
        "code",
        "ec-caption-value",
        "{" + system.model.F.join(", ") + "}"
      )
    );
    container.appendChild(caption);
  }

  function renderAll(containers, result, options) {
    if (containers.system) {
      renderEquationList(containers.system, result.sourceSystem);
    }
    if (containers.target) {
      renderL(containers.target, result.sourceSystem);
    }
    if (containers.rules) {
      renderRules(containers.rules, result);
    }
    if (containers.steps) {
      renderSteps(containers.steps, result, options);
    }
    if (containers.result) {
      renderResult(containers.result, result, options);
    }
    if (containers.notes) {
      renderNotes(containers.notes, result);
    }
    if (containers.diagram) {
      renderDiagram(containers.diagram, result.sourceSystem);
    }
  }

  return {
    renderAll: renderAll,
    renderEquationList: renderEquationList,
    renderL: renderL,
    renderRules: renderRules,
    renderSteps: renderSteps,
    renderResult: renderResult,
    renderNotes: renderNotes,
    renderDiagram: renderDiagram,
  };
});
