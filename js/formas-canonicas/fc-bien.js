/**
 * Formas canónicas — pasos 1 a 4 del camino común.
 *
 * Envuelve los módulos puros existentes de transformaciones de GLC:
 *
 *   - cfg-lambda.js   → eliminación de producciones λ
 *   - cfg-nongen.js   → eliminación de producciones no generativas
 *   - cfg-useless.js  → eliminación de producciones inútiles
 *
 * y agrega la expansión de las producciones de Σ.  No modifica ninguno de
 * esos módulos: sólo adapta su entrada/salida a la representación interna de
 * esta pantalla.
 *
 * Además exporta helpers de gramática que usan los demás módulos de formas
 * canónicas (clasificación de símbolos, normalización, diferencias, nombres
 * nuevos, etc.).  Todo es lógica pura: no toca el DOM.
 *
 * Se expone como módulo UMD: window.FCBien / require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("../gramaticas-libres-contexto/cfg-grammar.js"),
      require("../gramaticas-libres-contexto/cfg-lambda.js"),
      require("../gramaticas-libres-contexto/cfg-nongen.js"),
      require("../gramaticas-libres-contexto/cfg-useless.js")
    );
  } else {
    root.FCBien = factory(
      root.CFG,
      root.CFGLambda,
      root.CFGNongen,
      root.CFGUseless
    );
  }
})(typeof self !== "undefined" ? self : this, function (
  CFG,
  CFGLambda,
  CFGNongen,
  CFGUseless
) {
  "use strict";

  const START = "Σ";
  const MAX_PRODUCTIONS = 500;

  /* =====================================================================
     Símbolos y gramáticas
     ===================================================================== */

  function isBracketSymbol(symbol) {
    return (
      typeof symbol === "string" &&
      symbol.length >= 3 &&
      symbol.charAt(0) === "[" &&
      symbol.charAt(symbol.length - 1) === "]"
    );
  }

  function isNonterminal(symbol) {
    return (
      symbol === START ||
      /^[A-Z]$/.test(symbol) ||
      /^[A-Z][0-9]+$/.test(symbol) ||
      isBracketSymbol(symbol)
    );
  }

  function isN(symbol, sigma) {
    return symbol !== (sigma || START) && isNonterminal(symbol);
  }

  function isTerminal(symbol, sigma) {
    return !isNonterminal(symbol);
  }

  function compareSymbols(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function productionKey(production) {
    return production.lhs + "\u0000" + production.rhs.join("\u0000");
  }

  function cloneProduction(production) {
    return { lhs: production.lhs, rhs: production.rhs.slice() };
  }

  function normalizeGrammar(productions, sigma) {
    const start = sigma || START;
    const seen = new Set();
    const clean = [];

    (productions || []).forEach(function (production) {
      const candidate = {
        lhs: production.lhs,
        rhs: (production.rhs || []).slice(),
      };
      const key = productionKey(candidate);
      if (seen.has(key)) {
        return;
      }
      seen.add(key);
      clean.push(candidate);
    });

    const nonterminals = new Set();
    const terminals = new Set();

    clean.forEach(function (production) {
      if (isN(production.lhs, start)) {
        nonterminals.add(production.lhs);
      }
      production.rhs.forEach(function (symbol) {
        if (isN(symbol, start)) {
          nonterminals.add(symbol);
        } else {
          terminals.add(symbol);
        }
      });
    });

    return {
      sigma: start,
      N: Array.from(nonterminals).sort(compareSymbols),
      T: Array.from(terminals).sort(compareSymbols),
      P: clean,
    };
  }

  function cloneGrammar(grammar) {
    return normalizeGrammar(grammar.P, grammar.sigma || START);
  }

  function fromParsed(parsed) {
    return normalizeGrammar(parsed.P, parsed.sigma || START);
  }

  function toModuleGrammar(grammar) {
    return {
      sigma: grammar.sigma || START,
      N: grammar.N.slice(),
      T: grammar.T.slice(),
      P: grammar.P.map(cloneProduction),
    };
  }

  function grammarSymbols(grammar) {
    const symbols = new Set(grammar.N);
    symbols.add(grammar.sigma || START);
    return symbols;
  }

  function formatProduction(production) {
    return CFG.formatProduction(production);
  }

  function formatRhs(rhs) {
    return CFG.formatRhs(rhs);
  }

  function formatGrammar(productions) {
    return CFG.format(productions || []);
  }

  function formatSet(items) {
    if (!items || items.length === 0) {
      return "∅";
    }
    return "{ " + items.join(", ") + " }";
  }

  function formatProductionList(productions) {
    if (!productions || productions.length === 0) {
      return "∅";
    }
    return "(" + productions.map(formatProduction).join(", ") + ")";
  }

  function sameProductionSet(left, right) {
    const a = new Set((left || []).map(productionKey));
    const b = new Set((right || []).map(productionKey));
    if (a.size !== b.size) {
      return false;
    }
    let equal = true;
    a.forEach(function (key) {
      if (!b.has(key)) {
        equal = false;
      }
    });
    return equal;
  }

  function diffProductions(before, after) {
    const beforeKeys = new Set((before || []).map(productionKey));
    const afterKeys = new Set((after || []).map(productionKey));

    return {
      agregadas: (after || [])
        .filter(function (production) {
          return !beforeKeys.has(productionKey(production));
        })
        .map(cloneProduction),
      eliminadas: (before || [])
        .filter(function (production) {
          return !afterKeys.has(productionKey(production));
        })
        .map(cloneProduction),
    };
  }

  function appearanceOrder(productions, sigma) {
    const start = sigma || START;
    const order = [];
    const seen = new Set();

    function add(symbol) {
      if (isN(symbol, start) && !seen.has(symbol)) {
        seen.add(symbol);
        order.push(symbol);
      }
    }

    (productions || []).forEach(function (production) {
      add(production.lhs);
      production.rhs.forEach(add);
    });

    return order;
  }

  /* =====================================================================
     Nombres nuevos
     ===================================================================== */

  /** Expansión de Σ: S si está libre; después R, Q, … y S1, S2… */
  function nextSigmaName(used) {
    const pool = [
      "S", "R", "Q", "P", "O", "M", "L", "K", "J", "I",
      "H", "G", "F", "E", "D", "B", "A", "T", "U", "V",
      "W", "X", "Y", "Z",
    ];
    for (let index = 0; index < pool.length; index++) {
      if (!used.has(pool[index])) {
        return pool[index];
      }
    }
    let suffix = 1;
    while (used.has("S" + suffix)) {
      suffix++;
    }
    return "S" + suffix;
  }

  /** Recursión izquierda: Z, Y, X, …, A y después Z1, Z2… */
  function nextLeftName(used) {
    const pool = "ZYXWVUTSRQPONMLKJIHGFEDCBA".split("");
    for (let index = 0; index < pool.length; index++) {
      if (!used.has(pool[index])) {
        return pool[index];
      }
    }
    let suffix = 1;
    while (used.has("Z" + suffix)) {
      suffix++;
    }
    return "Z" + suffix;
  }

  function checkLimit(grammar) {
    if (grammar.P.length > MAX_PRODUCTIONS) {
      return {
        message:
          "La gramática superó el tope de " +
          MAX_PRODUCTIONS +
          " producciones (" +
          grammar.P.length +
          "); se detiene la transformación para no generar una gramática inmanejable.",
      };
    }
    return null;
  }

  /* =====================================================================
     Paso 1 — producciones λ
     ===================================================================== */

  function eliminateLambda(grammar) {
    const source = cloneGrammar(grammar);
    const sigma = source.sigma;

    const hasLambda = source.P.some(function (production) {
      return production.lhs !== sigma && production.rhs.length === 0;
    });

    if (!hasLambda) {
      return {
        grammar: source,
        aplica: false,
        motivo: "No hay producciones A → λ con A ≠ Σ.",
        detalle: null,
      };
    }

    const analysis = CFGLambda.analyze(toModuleGrammar(source));

    if (analysis.errors && analysis.errors.length > 0) {
      return {
        grammar: source,
        aplica: true,
        motivo: null,
        error: analysis.errors[0],
        detalle: null,
      };
    }

    const result = normalizeGrammar(analysis.result.P, sigma);

    return {
      grammar: result,
      aplica: true,
      motivo: null,
      detalle: {
        modulo: "λ",
        ANUL: analysis.ANUL.slice(),
        hasUnit: analysis.hasUnit,
        iteraciones: analysis.anulIterations.map(function (iteration) {
          return {
            index: iteration.index,
            symbols: iteration.symbols.slice(),
            nuevos: iteration.newSymbols.map(function (entry) {
              return {
                symbol: entry.symbol,
                production: cloneProduction(entry.production),
              };
            }),
            stable: iteration.stable,
          };
        }),
      },
    };
  }

  /* =====================================================================
     Paso 2 — expansión de las producciones de Σ
     ===================================================================== */

  function expandSigma(grammar) {
    const source = cloneGrammar(grammar);
    const sigma = source.sigma;

    const targets = source.P.filter(function (production) {
      if (production.lhs !== sigma) {
        return false;
      }
      if (production.rhs.length === 0) {
        return false;
      }
      return !(
        production.rhs.length === 1 && isN(production.rhs[0], sigma)
      );
    });

    if (targets.length === 0) {
      return {
        grammar: source,
        aplica: false,
        motivo: "Σ solo tiene producciones Σ → A y/o Σ → λ.",
        detalle: null,
      };
    }

    const used = grammarSymbols(source);
    const newSymbol = nextSigmaName(used);
    used.add(newSymbol);

    const resultP = [];
    const moves = [];

    source.P.forEach(function (production) {
      if (targets.indexOf(production) === -1) {
        resultP.push(cloneProduction(production));
        return;
      }

      const first = { lhs: sigma, rhs: [newSymbol] };
      const second = { lhs: newSymbol, rhs: production.rhs.slice() };
      resultP.push(first);
      resultP.push(second);
      moves.push({
        original: cloneProduction(production),
        result: [cloneProduction(first), cloneProduction(second)],
      });
    });

    return {
      grammar: normalizeGrammar(resultP, sigma),
      aplica: true,
      motivo: null,
      detalle: {
        newSymbol: newSymbol,
        moves: moves,
      },
    };
  }

  /* =====================================================================
     Paso 3 — producciones no generativas
     ===================================================================== */

  function unitProductions(grammar) {
    const sigma = grammar.sigma;
    return grammar.P.filter(function (production) {
      return (
        production.lhs !== sigma &&
        production.rhs.length === 1 &&
        isN(production.rhs[0], sigma)
      );
    });
  }

  function hasUnitCycle(grammar) {
    const sigma = grammar.sigma;
    const adjacency = new Map();

    grammar.N.forEach(function (symbol) {
      adjacency.set(symbol, []);
    });

    unitProductions(grammar).forEach(function (production) {
      if (!adjacency.has(production.lhs)) {
        adjacency.set(production.lhs, []);
      }
      adjacency.get(production.lhs).push(production.rhs[0]);
    });

    const state = new Map();

    function visit(symbol) {
      state.set(symbol, 1);
      const neighbours = adjacency.get(symbol) || [];
      for (let index = 0; index < neighbours.length; index++) {
        const next = neighbours[index];
        if (state.get(next) === 1) {
          return true;
        }
        if (!state.get(next) && visit(next)) {
          return true;
        }
      }
      state.set(symbol, 2);
      return false;
    }

    const symbols = Array.from(adjacency.keys());
    for (let index = 0; index < symbols.length; index++) {
      if (!state.get(symbols[index]) && visit(symbols[index])) {
        return true;
      }
    }
    return false;
  }

  function eliminateNongen(grammar, options) {
    const source = cloneGrammar(grammar);
    const config = options || {};
    const mode = config.mode === "standard" ? "standard" : "normal";
    const complete = !!config.complete;

    const units = unitProductions(source);

    if (units.length === 0) {
      return {
        grammar: source,
        aplica: false,
        motivo: "No hay producciones A → B con A, B ∈ N.",
        detalle: null,
      };
    }

    if (mode === "standard" && !complete && !hasUnitCycle(source)) {
      return {
        grammar: source,
        aplica: false,
        motivo:
          "No hay un ciclo X ⇒+ X de producciones no generativas y no se pidió llevar a bien conformada completa; la sustitución de handles las absorbe.",
        detalle: null,
      };
    }

    const analysis = CFGNongen.analyze(toModuleGrammar(source));

    if (!analysis.ok || (analysis.errors && analysis.errors.length > 0)) {
      return {
        grammar: source,
        aplica: true,
        motivo: null,
        error:
          (analysis.errors && analysis.errors[0]) || {
            line: 0,
            message: "No se pudo aplicar la eliminación de no generativas.",
          },
        detalle: null,
      };
    }

    const result = normalizeGrammar(analysis.result.P, source.sigma);

    return {
      grammar: result,
      aplica: true,
      motivo: null,
      detalle: {
        modulo: "no generativas",
        Q: analysis.Q.slice(),
        I: analysis.I.slice(),
        F: analysis.F.slice(),
        unitProductions: units.map(cloneProduction),
        paths: analysis.paths.map(function (path) {
          return {
            symbol: path.symbol,
            states: path.states.slice(),
            start: path.start,
            end: path.end,
          };
        }),
        complete: complete,
      },
    };
  }

  /* =====================================================================
     Paso 4 — producciones inútiles
     ===================================================================== */

  function eliminateUseless(grammar) {
    const source = cloneGrammar(grammar);
    const analysis = CFGUseless.analyze(toModuleGrammar(source));

    if (analysis.uselessIds.length === 0) {
      return {
        grammar: source,
        aplica: false,
        motivo: "Todas las producciones son útiles.",
        detalle: null,
      };
    }

    const result = normalizeGrammar(analysis.result.P, source.sigma);

    return {
      grammar: result,
      aplica: true,
      motivo: null,
      detalle: {
        modulo: "inútiles",
        emptyLanguage: analysis.emptyLanguage,
        useful: analysis.useful.map(cloneProduction),
        useless: analysis.useless.map(cloneProduction),
        Q: analysis.Q.slice(),
        M: analysis.M.slice(),
      },
    };
  }

  return {
    START: START,
    MAX_PRODUCTIONS: MAX_PRODUCTIONS,
    isBracketSymbol: isBracketSymbol,
    isNonterminal: isNonterminal,
    isN: isN,
    isTerminal: isTerminal,
    productionKey: productionKey,
    cloneProduction: cloneProduction,
    normalizeGrammar: normalizeGrammar,
    cloneGrammar: cloneGrammar,
    fromParsed: fromParsed,
    toModuleGrammar: toModuleGrammar,
    grammarSymbols: grammarSymbols,
    formatProduction: formatProduction,
    formatRhs: formatRhs,
    formatGrammar: formatGrammar,
    formatSet: formatSet,
    formatProductionList: formatProductionList,
    sameProductionSet: sameProductionSet,
    diffProductions: diffProductions,
    appearanceOrder: appearanceOrder,
    nextSigmaName: nextSigmaName,
    nextLeftName: nextLeftName,
    checkLimit: checkLimit,
    eliminateLambda: eliminateLambda,
    expandSigma: expandSigma,
    unitProductions: unitProductions,
    hasUnitCycle: hasUnitCycle,
    eliminateNongen: eliminateNongen,
    eliminateUseless: eliminateUseless,
  };
});
