/**
 * Núcleo del algoritmo CYK (Cocke-Younger-Kasami) para gramáticas en
 * Forma Normal de Chomsky.
 *
 * Dada una gramática en FNC y un string ω = a1 … an, calcula
 *   t[i][j] = { A / A ⇒* a_i a_(i+1) … a_(i+j-1) }
 * con 1 ≤ i ≤ n y 1 ≤ j ≤ n-i+1.
 *
 * Salida:
 *   {
 *     n,               // longitud de ω (en símbolos)
 *     input,           // string original
 *     symbols,         // ω separado en símbolos (Array.from)
 *     table,           // table[i][j] = [A, ...] ordenado alfabéticamente
 *     trace,           // trace[i][j] = { i, j, substring, entries: [...] }
 *     accepted,        // ω ∈ L(G)
 *     startSymbols,    // no terminales S con Σ → S
 *     acceptingSymbols,// S ∈ t[1][n] con Σ → S (vacío si n = 0)
 *     hasLambda        // existe Σ → λ
 *   }
 *
 * Cada entrada de trace[i][j] describe por qué el no terminal está en la
 * celda: kind "terminal" (producción A → a) o kind "split" (divisiones
 * k con pares (B, C) tales que A → BC).
 *
 * Se expone como módulo UMD: funciona con <script> plano en el navegador
 * (crea window.CYK) y también con require() en Node (para tests).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CYK = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const START = "Σ";
  const KEY_SEPARATOR = "\u0000";

  function isNonterminal(symbol) {
    return symbol === START || /^[A-Z]$/.test(symbol);
  }

  function isLambdaToken(token) {
    const value = String(token == null ? "" : token).trim();
    return value === "" || value === "λ" || value === "ε" || value.toLowerCase() === "lambda";
  }

  function compareSymbols(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function addUnique(list, value) {
    if (list.indexOf(value) === -1) {
      list.push(value);
    }
  }

  function getProductions(grammar) {
    const raw = Array.isArray(grammar)
      ? grammar
      : (grammar && grammar.productions) || [];
    return raw.filter(function (p) {
      return p && typeof p.lhs === "string" && Array.isArray(p.rhs);
    });
  }

  /**
   * Indexa las producciones para resolver las consultas del algoritmo:
   *   - terminalMap: a -> [A] para A → a
   *   - pairMap:     (B, C) -> [A] para A → BC
   *   - startSymbols: [S] para Σ → S
   */
  function buildIndex(productions) {
    const terminalMap = new Map();
    const pairMap = new Map();
    const startSymbols = [];
    let hasLambda = false;

    function addToMap(map, key, lhs) {
      if (!map.has(key)) {
        map.set(key, []);
      }
      addUnique(map.get(key), lhs);
    }

    productions.forEach(function (production) {
      const lhs = production.lhs;
      const rhs = production.rhs;

      if (lhs === START) {
        if (rhs.length === 0 || (rhs.length === 1 && isLambdaToken(rhs[0]))) {
          hasLambda = true;
        } else if (rhs.length === 1 && isNonterminal(rhs[0])) {
          addUnique(startSymbols, rhs[0]);
        }
        return;
      }

      if (rhs.length === 1 && !isNonterminal(rhs[0]) && rhs[0] !== "") {
        addToMap(terminalMap, rhs[0], lhs);
      } else if (
        rhs.length === 2 &&
        isNonterminal(rhs[0]) &&
        isNonterminal(rhs[1])
      ) {
        addToMap(pairMap, rhs[0] + KEY_SEPARATOR + rhs[1], lhs);
      }
    });

    startSymbols.sort(compareSymbols);
    return { terminalMap, pairMap, startSymbols, hasLambda };
  }

  function makeTerminalEntry(symbol, terminal, production) {
    return {
      symbol: symbol,
      kind: "terminal",
      terminal: terminal,
      production: production,
    };
  }

  function makeSplitEntry(symbol) {
    return { symbol: symbol, kind: "split", derivations: [] };
  }

  /**
   * Ejecuta CYK.
   *
   * @param {Object|Array} grammar  Gramática del parser (usa .productions)
   *                                o directamente un array de producciones
   *                                { lhs, rhs }.
   * @param {string} input          String ω.
   */
  function run(grammar, input) {
    const text = String(input == null ? "" : input);
    const symbols = Array.from(text);
    const n = symbols.length;
    const productions = getProductions(grammar);
    const index = buildIndex(productions);

    const table = [];
    const trace = [];
    for (let i = 1; i <= n; i++) {
      table[i] = [];
      trace[i] = [];
    }

    // Caso base: j = 1.
    for (let i = 1; i <= n; i++) {
      const terminal = symbols[i - 1];
      const symbolsHere = new Set();
      const entriesBySymbol = new Map();
      const candidates = index.terminalMap.get(terminal) || [];

      candidates.forEach(function (lhs) {
        if (symbolsHere.has(lhs)) {
          return;
        }
        symbolsHere.add(lhs);
        const production = {
          lhs: lhs,
          rhs: [terminal],
        };
        entriesBySymbol.set(lhs, makeTerminalEntry(lhs, terminal, production));
      });

      const cellSymbols = Array.from(symbolsHere).sort(compareSymbols);
      table[i][1] = cellSymbols;
      trace[i][1] = {
        i: i,
        j: 1,
        substring: terminal,
        entries: cellSymbols.map(function (symbol) {
          return entriesBySymbol.get(symbol);
        }),
      };
    }

    // Caso general: j ≥ 2.
    for (let j = 2; j <= n; j++) {
      for (let i = 1; i + j - 1 <= n; i++) {
        const symbolsHere = new Set();
        const entriesBySymbol = new Map();
        const seenDerivations = new Set();

        for (let k = 1; k <= j - 1; k++) {
          const left = table[i][k];
          const right = table[i + k][j - k];

          for (let b = 0; b < left.length; b++) {
            for (let c = 0; c < right.length; c++) {
              const B = left[b];
              const C = right[c];
              const candidates = index.pairMap.get(B + KEY_SEPARATOR + C) || [];

              for (let p = 0; p < candidates.length; p++) {
                const lhs = candidates[p];
                const derivationKey = k + KEY_SEPARATOR + B + KEY_SEPARATOR + C + KEY_SEPARATOR + lhs;
                if (seenDerivations.has(derivationKey)) {
                  continue;
                }
                seenDerivations.add(derivationKey);

                if (!symbolsHere.has(lhs)) {
                  symbolsHere.add(lhs);
                  entriesBySymbol.set(lhs, makeSplitEntry(lhs));
                }
                entriesBySymbol.get(lhs).derivations.push({
                  k: k,
                  B: B,
                  C: C,
                  production: { lhs: lhs, rhs: [B, C] },
                });
              }
            }
          }
        }

        const cellSymbols = Array.from(symbolsHere).sort(compareSymbols);
        table[i][j] = cellSymbols;
        trace[i][j] = {
          i: i,
          j: j,
          substring: symbols.slice(i - 1, i - 1 + j).join(""),
          entries: cellSymbols.map(function (symbol) {
            return entriesBySymbol.get(symbol);
          }),
        };
      }
    }

    let accepted = false;
    let acceptingSymbols = [];

    if (n === 0) {
      accepted = index.hasLambda;
    } else {
      const top = table[1][n] || [];
      acceptingSymbols = index.startSymbols.filter(function (symbol) {
        return top.indexOf(symbol) !== -1;
      });
      accepted = acceptingSymbols.length > 0;
    }

    return {
      n: n,
      input: text,
      symbols: symbols,
      table: table,
      trace: trace,
      accepted: accepted,
      startSymbols: index.startSymbols,
      acceptingSymbols: acceptingSymbols,
      hasLambda: index.hasLambda,
    };
  }

  return {
    run: run,
    isNonterminal: isNonterminal,
    isLambdaToken: isLambdaToken,
  };
});
