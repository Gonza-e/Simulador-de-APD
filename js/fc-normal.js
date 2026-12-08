/**
 * Forma normal de Chomsky — pasos 5 y 6.
 *
 *   5) Expandir producciones largas (3.2, parte 1):
 *        A → X1 X2 … Xk  (k > 2)  ⇒
 *        A → X1 [X2…Xk]
 *        [X2…Xk] → X2 [X3…Xk]
 *        …
 *        [X(k-1)Xk] → X(k-1) Xk
 *
 *   6) Reemplazar terminales en producciones mixtas (3.2, parte 2):
 *        A → bC, A → Bc, A → bc  ⇒  A → [b]C, A → B[c], A → [b][c]
 *        y agregar [x] → x una sola vez por terminal.
 *
 * Los símbolos nuevos se comparten: si dos producciones generan el mismo
 * [BA], se crea una sola vez.  Lógica pura, sin DOM.
 *
 * Se expone como módulo UMD: window.FCNormal / require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./fc-bien.js"));
  } else {
    root.FCNormal = factory(root.FCBien);
  }
})(typeof self !== "undefined" ? self : this, function (FCBien) {
  "use strict";

  function helperSymbol(rhs, fromIndex) {
    return "[" + rhs.slice(fromIndex).join("") + "]";
  }

  function expandLong(grammar) {
    const source = FCBien.cloneGrammar(grammar);
    const sigma = source.sigma;

    const longProductions = source.P.filter(function (production) {
      return production.rhs.length > 2;
    });

    if (longProductions.length === 0) {
      return {
        grammar: source,
        aplica: false,
        motivo: "No hay producciones con más de dos símbolos en el lado derecho.",
        detalle: null,
      };
    }

    const resultP = [];
    const seen = new Set();
    const expanded = [];

    function push(production) {
      const key = FCBien.productionKey(production);
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      resultP.push(production);
      return true;
    }

    source.P.forEach(function (production) {
      if (production.rhs.length <= 2) {
        push(FCBien.cloneProduction(production));
        return;
      }

      const rhs = production.rhs;
      const length = rhs.length;
      const helpers = [];

      const first = {
        lhs: production.lhs,
        rhs: [rhs[0], helperSymbol(rhs, 1)],
      };
      push(first);

      for (let index = 1; index < length - 1; index++) {
        const lhs = helperSymbol(rhs, index);
        const rhsHelper =
          index === length - 2
            ? [rhs[index], rhs[index + 1]]
            : [rhs[index], helperSymbol(rhs, index + 1)];

        const helperProduction = { lhs: lhs, rhs: rhsHelper };
        const added = push(helperProduction);
        helpers.push({
          symbol: lhs,
          production: FCBien.cloneProduction(helperProduction),
          shared: !added,
        });
      }

      expanded.push({
        original: FCBien.cloneProduction(production),
        first: FCBien.cloneProduction(first),
        helpers: helpers,
      });
    });

    return {
      grammar: FCBien.normalizeGrammar(resultP, sigma),
      aplica: true,
      motivo: null,
      detalle: {
        expanded: expanded,
      },
    };
  }

  function replaceMixedTerminals(grammar) {
    const source = FCBien.cloneGrammar(grammar);
    const sigma = source.sigma;

    const mixed = source.P.filter(function (production) {
      if (production.rhs.length !== 2) {
        return false;
      }
      return production.rhs.some(function (symbol) {
        return !FCBien.isN(symbol, sigma);
      });
    });

    if (mixed.length === 0) {
      return {
        grammar: source,
        aplica: false,
        motivo:
          "No hay producciones de longitud 2 con terminales para reemplazar.",
        detalle: null,
      };
    }

    const resultP = [];
    const moves = [];
    const terminals = [];
    const terminalIndex = new Map();

    source.P.forEach(function (production) {
      if (
        production.rhs.length !== 2 ||
        production.rhs.every(function (symbol) {
          return FCBien.isN(symbol, sigma);
        })
      ) {
        resultP.push(FCBien.cloneProduction(production));
        return;
      }

      const usedTerminals = [];
      const newRhs = production.rhs.map(function (symbol) {
        if (FCBien.isN(symbol, sigma)) {
          return symbol;
        }
        const helper = "[" + symbol + "]";
        usedTerminals.push({ terminal: symbol, symbol: helper });
        if (!terminalIndex.has(symbol)) {
          terminalIndex.set(symbol, helper);
          terminals.push({ terminal: symbol, symbol: helper, added: false });
        }
        return helper;
      });

      const rewritten = {
        lhs: production.lhs,
        rhs: newRhs,
      };
      resultP.push(rewritten);
      moves.push({
        original: FCBien.cloneProduction(production),
        result: FCBien.cloneProduction(rewritten),
        terminals: usedTerminals,
      });
    });

    const seen = new Set(resultP.map(FCBien.productionKey));

    terminals.forEach(function (entry) {
      const helperProduction = {
        lhs: entry.symbol,
        rhs: [entry.terminal],
      };
      const key = FCBien.productionKey(helperProduction);
      if (!seen.has(key)) {
        seen.add(key);
        resultP.push(helperProduction);
        entry.added = true;
        entry.production = FCBien.cloneProduction(helperProduction);
      }
    });

    return {
      grammar: FCBien.normalizeGrammar(resultP, sigma),
      aplica: true,
      motivo: null,
      detalle: {
        moves: moves,
        terminals: terminals,
      },
    };
  }

  return {
    expandLong: expandLong,
    replaceMixedTerminals: replaceMixedTerminals,
  };
});
