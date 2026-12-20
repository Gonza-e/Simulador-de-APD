/**
 * ec-system.js
 * -----------------------------------------------------------------------
 * Núcleo puro del módulo de ecuaciones de conjuntos.
 *
 *   - fromAutomaton(model): sistema de la Proposición 2 a partir de un AEF
 *     (modelo de fa-model.js), sin transiciones λ.
 *   - prepare(system): reglas previas del apunte (estados trampa de no
 *     aceptación e inaccesibles), con la traza de lo que se elimina.
 *   - solve(system, options): eliminación de incógnitas con la regla de
 *     Arden, prop.distrib. y sustitución hacia atrás. Devuelve el sistema
 *     reducido, la traza como DATOS y el resultado L.
 *
 * El orden de eliminación puede ser inverso (por defecto), directo o
 * manual. No conoce el DOM: el render vive en ec-render.js.
 *
 * Se expone como módulo UMD: window.ECSystem / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("./ec-regex.js"),
      require("../automatas-finitos/fa-model.js")
    );
  } else {
    root.ECSystem = factory(root.ECRegex, root.FA);
  }
})(typeof self !== "undefined" ? self : this, function (ECRegex, FA) {
  "use strict";

  function copyTerm(term) {
    return { coef: term.coef, variable: term.variable };
  }

  function copyEquation(equation) {
    return {
      name: equation.name,
      number: equation.number,
      terms: equation.terms.map(copyTerm),
      line: equation.line,
    };
  }

  function termToRegex(term) {
    if (term.variable === null) {
      return term.coef;
    }
    return ECRegex.concat([term.coef, ECRegex.symbol(term.variable)]);
  }

  function formatTerm(term) {
    return ECRegex.toText(termToRegex(term));
  }

  function formatTerms(terms) {
    if (!terms || terms.length === 0) {
      return "∅";
    }
    return terms.map(formatTerm).join(" ∪ ");
  }

  function formatEquation(equation) {
    return equation.name + " = " + formatTerms(equation.terms);
  }

  function factorText(node) {
    if (node.type === "union") {
      return "(" + ECRegex.toText(node) + ")";
    }
    return ECRegex.toText(node);
  }

  /**
   * Agrupa los términos como en el apunte: primero los coeficientes de la
   * propia incógnita (forma de Arden), luego las demás incógnitas en orden
   * de aparición y al final las constantes como términos separados.
   */
  function groupTerms(terms, ownVariable) {
    const variableOrder = [];
    const coefficients = new Map();
    const constants = [];

    terms.forEach(function (term) {
      if (term.variable === null) {
        const duplicated = constants.some(function (other) {
          return ECRegex.equals(other.coef, term.coef);
        });
        if (!duplicated) {
          constants.push(copyTerm(term));
        }
        return;
      }

      if (!coefficients.has(term.variable)) {
        coefficients.set(term.variable, []);
        variableOrder.push(term.variable);
      }
      coefficients.get(term.variable).push(term.coef);
    });

    if (ownVariable && variableOrder.indexOf(ownVariable) !== -1) {
      variableOrder.splice(variableOrder.indexOf(ownVariable), 1);
      variableOrder.unshift(ownVariable);
    }

    const grouped = variableOrder.map(function (name) {
      return {
        coef: ECRegex.union(coefficients.get(name)),
        variable: name,
      };
    });

    constants.forEach(function (term) {
      grouped.push(term);
    });

    return grouped;
  }

  function formatArdenEquation(name, ownTerms, otherTerms) {
    const coefficient = ECRegex.union(
      ownTerms.map(function (term) {
        return term.coef;
      })
    );
    let text = formatTerm({ coef: coefficient, variable: name });

    if (otherTerms.length === 1) {
      text += " ∪ " + formatTerm(otherTerms[0]);
    } else if (otherTerms.length > 1) {
      text += " ∪ (" + formatTerms(otherTerms) + ")";
    }

    return name + " = " + text;
  }

  function formatSolution(pStar, qTerms) {
    if (qTerms.length === 0) {
      return "∅";
    }
    if (qTerms.length === 1) {
      return formatTerm({
        coef: ECRegex.concat([pStar, qTerms[0].coef]),
        variable: qTerms[0].variable,
      });
    }
    if (ECRegex.isLambda(pStar)) {
      return formatTerms(qTerms);
    }
    return ECRegex.toText(pStar) + "(" + formatTerms(qTerms) + ")";
  }

  function fromAutomaton(model) {
    const errors = [];

    if (!model || !model.Q || model.Q.length === 0) {
      errors.push("El autómata no tiene estados.");
    }
    if (!model || !model.I || model.I.length === 0) {
      errors.push("El AEF no tiene estado inicial.");
    }

    const lambdaTransitions = model
      ? FA.transitions(model).filter(function (transition) {
          return transition.symbol === FA.LAMBDA;
        })
      : [];

    if (lambdaTransitions.length > 0) {
      errors.push(
        "El AEF tiene transiciones λ: pasalo primero a AEFND con el simulador AEF-λ → AEFND."
      );
    }

    if (errors.length > 0) {
      return { ok: false, errors: errors, system: null };
    }

    const equations = model.Q.map(function (state, index) {
      const terms = [];

      model.Q.forEach(function (destination) {
        const symbols = [];
        model.Sigma.forEach(function (symbol) {
          if (
            FA.destinations(model, state, symbol).indexOf(destination) !== -1
          ) {
            symbols.push(symbol);
          }
        });

        if (symbols.length > 0) {
          symbols.sort();
          terms.push({
            coef: ECRegex.fromSymbols(symbols),
            variable: destination,
          });
        }
      });

      if (model.F.indexOf(state) !== -1) {
        terms.push({ coef: ECRegex.lambda(), variable: null });
      }

      return {
        name: state,
        number: index + 1,
        terms: terms,
        line: null,
      };
    });

    return {
      ok: true,
      errors: [],
      system: {
        source: "automaton",
        equations: equations,
        L: model.I.slice(),
        order: model.Q.slice(),
        model: model,
      },
    };
  }

  function prepare(system) {
    const equations = system.equations.map(copyEquation);
    const byName = new Map();
    equations.forEach(function (equation) {
      byName.set(equation.name, equation);
    });

    const allNames = equations.map(function (equation) {
      return equation.name;
    });

    // 1. Estados trampa de no aceptación: no alcanzan ninguna constante.
    const productive = new Set();
    let changed = true;
    while (changed) {
      changed = false;
      equations.forEach(function (equation) {
        if (productive.has(equation.name)) {
          return;
        }
        const reachesConstant = equation.terms.some(function (term) {
          return term.variable === null || productive.has(term.variable);
        });
        if (reachesConstant) {
          productive.add(equation.name);
          changed = true;
        }
      });
    }

    const trapNames = allNames.filter(function (name) {
      return !productive.has(name);
    });

    const removedTerms = [];
    equations.forEach(function (equation) {
      if (!productive.has(equation.name)) {
        return;
      }
      equation.terms = equation.terms.filter(function (term) {
        if (term.variable !== null && !productive.has(term.variable)) {
          removedTerms.push({
            equation: equation.name,
            number: equation.number,
            text: formatTerm(term),
          });
          return false;
        }
        return true;
      });
    });

    let active = equations.filter(function (equation) {
      return productive.has(equation.name);
    });

    let targets = system.L.filter(function (name) {
      return productive.has(name);
    });

    const trapRule = {
      applied: trapNames.length > 0 || removedTerms.length > 0,
      removed: trapNames.map(function (name) {
        return { name: name, number: byName.get(name).number };
      }),
      removedTerms: removedTerms,
    };

    // 2. Estados inaccesibles desde las incógnitas de L.
    let inaccessible = [];
    if (targets.length === 0) {
      active = [];
    } else {
      const reachable = new Set(targets);
      const pending = targets.slice();

      while (pending.length > 0) {
        const name = pending.shift();
        const equation = byName.get(name);
        if (!equation) {
          continue;
        }
        equation.terms.forEach(function (term) {
          if (term.variable !== null && !reachable.has(term.variable)) {
            reachable.add(term.variable);
            pending.push(term.variable);
          }
        });
      }

      inaccessible = active
        .filter(function (equation) {
          return !reachable.has(equation.name);
        })
        .map(function (equation) {
          return equation.name;
        });

      active = active.filter(function (equation) {
        return reachable.has(equation.name);
      });
    }

    const inaccessibleRule = {
      applied: inaccessible.length > 0,
      removed: inaccessible.map(function (name) {
        return { name: name, number: byName.get(name).number };
      }),
    };

    return {
      system: {
        source: system.source,
        equations: active,
        L: targets,
        order: system.order,
        model: system.model,
      },
      rules: {
        trap: trapRule,
        inaccessible: inaccessibleRule,
      },
    };
  }

  function resolveOrder(system, options) {
    const variables = system.equations.map(function (equation) {
      return equation.name;
    });
    const mode = (options && options.order) || "inverse";

    if (mode === "manual") {
      const manual = ((options && options.manualOrder) || [])
        .map(function (name) {
          return String(name).trim();
        })
        .filter(function (name) {
          return name !== "";
        });

      const isPermutation =
        manual.length === variables.length &&
        new Set(manual).size === manual.length &&
        variables.every(function (name) {
          return manual.indexOf(name) !== -1;
        });

      if (!isPermutation) {
        return {
          error:
            "El orden manual debe ser una permutación de las incógnitas vigentes: " +
            (variables.join(", ") || "ninguna") +
            ".",
        };
      }
      return { order: manual };
    }

    const outside = variables.filter(function (name) {
      return system.L.indexOf(name) === -1;
    });
    const inside = variables.filter(function (name) {
      return system.L.indexOf(name) !== -1;
    });

    if (mode === "direct") {
      return { order: outside.concat(inside) };
    }

    return {
      order: outside
        .slice()
        .reverse()
        .concat(inside.slice().reverse()),
    };
  }

  function joinDisplay(parts) {
    const unique = [];
    parts.forEach(function (part) {
      if (unique.indexOf(part) === -1) {
        unique.push(part);
      }
    });
    return unique.length === 0 ? "∅" : unique.join(" ∪ ");
  }

  function solve(system, options) {
    const prepared = prepare(system);
    const work = prepared.system;
    const notes = [];
    const steps = [];

    const orderResult = resolveOrder(work, options);
    if (orderResult.error) {
      return {
        ok: false,
        errors: [orderResult.error],
        sourceSystem: system,
        system: work,
        rules: prepared.rules,
      };
    }
    const order = orderResult.order;

    const equations = work.equations.map(copyEquation);
    const byName = new Map();
    equations.forEach(function (equation) {
      byName.set(equation.name, equation);
    });

    const solutions = new Map();
    const solvedNames = new Set();

    order.forEach(function (name) {
      const equation = byName.get(name);
      if (!equation) {
        return;
      }

      equation.terms = groupTerms(equation.terms, name);

      const ownTerms = equation.terms.filter(function (term) {
        return term.variable === name;
      });
      const otherTerms = equation.terms.filter(function (term) {
        return term.variable !== name;
      });

      let solution;

      if (ownTerms.length === 0) {
        steps.push({
          kind: "no-arden",
          label: null,
          text:
            name +
            " no aparece en su lado derecho: " +
            name +
            " = " +
            formatTerms(otherTerms),
        });
        solution = {
          variable: name,
          hadArden: false,
          pStar: ECRegex.lambda(),
          q: otherTerms.map(copyTerm),
          number: equation.number,
        };
      } else {
        const coefficient = ECRegex.union(
          ownTerms.map(function (term) {
            return term.coef;
          })
        );
        const pStar = ECRegex.star(coefficient);

        if (ECRegex.nullable(coefficient)) {
          notes.push(
            "En la regla de Arden de " +
              name +
              ", P contiene λ: " +
              name +
              " = P*Q es la solución mínima."
          );
        }

        steps.push({
          kind: "arden",
          label: "Regla de Arden en (" + equation.number + ")",
          text: formatArdenEquation(name, ownTerms, otherTerms),
        });
        steps.push({
          kind: "arden-result",
          label: null,
          text: name + " = " + formatSolution(pStar, otherTerms),
        });

        solution = {
          variable: name,
          hadArden: true,
          pStar: pStar,
          q: otherTerms.map(copyTerm),
          number: equation.number,
        };
      }

      solution.resolved =
        solution.q.length === 0
          ? []
          : solution.q.map(function (term) {
              return {
                coef: ECRegex.concat([solution.pStar, term.coef]),
                variable: term.variable,
              };
            });

      solutions.set(name, solution);
      solvedNames.add(name);

      equations.forEach(function (other) {
        if (solvedNames.has(other.name)) {
          return;
        }
        if (
          !other.terms.some(function (term) {
            return term.variable === name;
          })
        ) {
          return;
        }

        const displayTerms = [];
        const expandedTerms = [];
        let factorized = false;

        other.terms.forEach(function (term) {
          if (term.variable !== name) {
            displayTerms.push(formatTerm(term));
            expandedTerms.push(copyTerm(term));
            return;
          }

          if (solution.q.length === 0) {
            return;
          }

          if (solution.q.length === 1) {
            const replacement = {
              coef: ECRegex.concat([
                term.coef,
                solution.pStar,
                solution.q[0].coef,
              ]),
              variable: solution.q[0].variable,
            };
            displayTerms.push(formatTerm(replacement));
            expandedTerms.push(replacement);
            return;
          }

          const prefix = ECRegex.concat([term.coef, solution.pStar]);

          if (ECRegex.isLambda(prefix)) {
            solution.q.forEach(function (qTerm) {
              const replacement = {
                coef: ECRegex.concat([qTerm.coef]),
                variable: qTerm.variable,
              };
              displayTerms.push(formatTerm(replacement));
              expandedTerms.push(replacement);
            });
            return;
          }

          factorized = true;
          displayTerms.push(
            factorText(prefix) + "(" + formatTerms(solution.q) + ")"
          );
          solution.q.forEach(function (qTerm) {
            expandedTerms.push({
              coef: ECRegex.concat([
                term.coef,
                solution.pStar,
                qTerm.coef,
              ]),
              variable: qTerm.variable,
            });
          });
        });

        steps.push({
          kind: "replace",
          label: "Reemplazamos " + name + " en (" + other.number + ")",
          text: other.name + " = " + joinDisplay(displayTerms),
        });

        if (factorized) {
          steps.push({
            kind: "distrib",
            label: "prop.distrib.",
            text: other.name + " = " + formatTerms(expandedTerms),
          });
        }

        const grouped = groupTerms(expandedTerms, other.name);
        const expandedText = other.name + " = " + formatTerms(expandedTerms);
        const groupedText = other.name + " = " + formatTerms(grouped);

        if (groupedText !== expandedText) {
          steps.push({
            kind: "distrib",
            label: "prop.distrib.",
            text: groupedText,
          });
        }

        other.terms = grouped;
      });
    });

    // Sustitución hacia atrás para las incógnitas de L.
    const resolved = new Map();
    order
      .slice()
      .reverse()
      .forEach(function (name) {
        const solution = solutions.get(name);
        if (!solution) {
          return;
        }

        let terms = solution.resolved.map(copyTerm);
        let guard = 0;
        let substituted = true;

        while (substituted && guard < 50) {
          substituted = false;
          guard += 1;
          const next = [];

          terms.forEach(function (term) {
            if (term.variable !== null && resolved.has(term.variable)) {
              resolved.get(term.variable).forEach(function (resolvedTerm) {
                next.push({
                  coef: ECRegex.concat([term.coef, resolvedTerm.coef]),
                  variable: resolvedTerm.variable,
                });
              });
              substituted = true;
            } else {
              next.push(term);
            }
          });

          terms = next;
        }

        const grouped = groupTerms(terms, name);

        if (work.L.indexOf(name) !== -1) {
          const before = name + " = " + formatTerms(solution.resolved);
          const after = name + " = " + formatTerms(grouped);
          if (before !== after) {
            steps.push({
              kind: "back",
              label: "Sustitución hacia atrás",
              text: after,
            });
          }
        }

        resolved.set(name, grouped);
      });

    const resultTerms = [];
    work.L.forEach(function (name) {
      (resolved.get(name) || []).forEach(function (term) {
        const duplicated = resultTerms.some(function (other) {
          return (
            other.variable === term.variable &&
            ECRegex.equals(other.coef, term.coef)
          );
        });
        if (!duplicated) {
          resultTerms.push(copyTerm(term));
        }
      });
    });

    const resultText =
      (work.source === "automaton" ? "L(M) = " : "L = ") +
      formatTerms(resultTerms);

    steps.push({
      kind: "result",
      label: null,
      text: resultText,
    });

    if (resultTerms.length === 0) {
      notes.push(
        "L = ∅: la incógnita objetivo no alcanza ningún estado final."
      );
    }

    return {
      ok: true,
      errors: [],
      sourceSystem: system,
      system: work,
      rules: prepared.rules,
      order: order,
      steps: steps,
      result: {
        terms: resultTerms,
        text: resultText,
        expr: ECRegex.union(resultTerms.map(termToRegex)),
      },
      notes: notes,
    };
  }

  return {
    fromAutomaton: fromAutomaton,
    prepare: prepare,
    solve: solve,
    resolveOrder: resolveOrder,
    groupTerms: groupTerms,
    formatTerm: formatTerm,
    formatTerms: formatTerms,
    formatEquation: formatEquation,
    termToRegex: termToRegex,
  };
});
