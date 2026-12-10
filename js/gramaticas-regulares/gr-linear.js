/**
 * Gramática lineal por derecha ↔ gramática lineal por izquierda.
 *
 * Referencia: SSL2, Unidad III, II.3.3 (Teorema 6, Ejemplo 14) y la tabla
 * de construcción del apunte.
 *
 * Formas estrictas:
 *   - lineal por derecha:  A → aB, A → a  y  Σ → λ
 *   - lineal por izquierda: A → Ba, A → a  y  Σ → λ
 * con A ∈ N ∪ {Σ}, B ∈ N, a ∈ T (un único terminal).
 *
 * La conversión usa la tabla del apunte:
 *
 *   R1. Σ → sA  ⇒  A → s       L1. A → s   ⇒  Σ → sA
 *   R2. A → sB  ⇒  B → As      L2. B → As  ⇒  A → sB
 *   R3. A → s   ⇒  Σ → As      L3. Σ → As  ⇒  A → s
 *   R4. Σ → s   ⇒  Σ → s       L4. Σ → s   ⇒  Σ → s
 *   R5. Σ → λ   ⇒  Σ → λ       L5. Σ → λ   ⇒  Σ → λ
 *
 * La derivación espejada aplica las producciones mapeadas en orden inverso,
 * como en la figura del apunte.
 *
 * Se expone como módulo UMD: window.GRLinear / require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("../gramaticas-libres-contexto/cfg-grammar.js"));
  } else {
    root.GRLinear = factory(root.CFG);
  }
})(typeof self !== "undefined" ? self : this, function (CFG) {
  "use strict";

  const START = CFG.START;
  const LAMBDA = CFG.LAMBDA;

  const CONSTRUCTION_TABLES = {
    derecha: [
      { regla: "R1", origen: "Σ → sA", destino: "A → s" },
      { regla: "R2", origen: "A → sB", destino: "B → As" },
      { regla: "R3", origen: "A → s", destino: "Σ → As" },
      { regla: "R4", origen: "Σ → s", destino: "Σ → s" },
      { regla: "R5", origen: "Σ → λ", destino: "Σ → λ" },
    ],
    izquierda: [
      { regla: "L1", origen: "A → s", destino: "Σ → sA" },
      { regla: "L2", origen: "B → As", destino: "A → sB" },
      { regla: "L3", origen: "Σ → As", destino: "A → s" },
      { regla: "L4", origen: "Σ → s", destino: "Σ → s" },
      { regla: "L5", origen: "Σ → λ", destino: "Σ → λ" },
    ],
  };

  function normalizeGrammar(input) {
    if (typeof input === "string") {
      return CFG.parse(input);
    }
    if (input && Array.isArray(input.P)) {
      if (input.ok === undefined) {
        return {
          ok: true,
          N: input.N || [],
          T: input.T || [],
          P: input.P,
          sigma: input.sigma || START,
          errors: input.errors || [],
          warnings: input.warnings || [],
        };
      }
      return input;
    }
    return CFG.parse("");
  }

  function cloneProduction(production) {
    return {
      lhs: production.lhs,
      rhs: production.rhs.slice(),
    };
  }

  function format(production) {
    return CFG.formatProduction(production);
  }

  function formatLine(line) {
    return line > 0 ? "Línea " + line + ": " : "";
  }

  function isNonterminal(symbol) {
    return CFG.isNonterminal(symbol);
  }

  function isTerminal(symbol) {
    return !isNonterminal(symbol);
  }

  function sortSymbols(items) {
    return items.slice().sort(function (a, b) {
      return a < b ? -1 : a > b ? 1 : 0;
    });
  }

  function buildGrammar(productions) {
    const nonterminals = new Set();
    const terminals = new Set();

    productions.forEach(function (production) {
      if (production.lhs !== START) {
        nonterminals.add(production.lhs);
      }
      production.rhs.forEach(function (symbol) {
        if (symbol === START) {
          return;
        }
        if (isNonterminal(symbol)) {
          nonterminals.add(symbol);
        } else {
          terminals.add(symbol);
        }
      });
    });

    return {
      N: sortSymbols(Array.from(nonterminals)),
      T: sortSymbols(Array.from(terminals)),
      P: productions.map(cloneProduction),
      sigma: START,
    };
  }

  function normalizeWord(word) {
    const value = String(word == null ? "" : word).trim();
    if (value === "" || value === "λ" || value === "ε" || value.toLowerCase() === "lambda") {
      return "";
    }
    return value.replace(/\s+/g, "");
  }

  function displayWord(word) {
    return word === "" ? LAMBDA : word;
  }

  /* =====================================================================
     Clasificación y validación de la forma estricta
     ===================================================================== */

  function classify(input) {
    const grammar = normalizeGrammar(input);
    const errors = [];
    const warnings = [];

    if (!grammar.ok) {
      return {
        ok: false,
        kind: null,
        grammar: grammar,
        errors: (grammar.errors || []).slice(),
        warnings: (grammar.warnings || []).slice(),
        hasRight: false,
        hasLeft: false,
      };
    }

    const P = grammar.P || [];
    if (P.length === 0) {
      errors.push({
        line: 0,
        message: "La gramática está vacía: escribí al menos una producción.",
      });
      return {
        ok: false,
        kind: null,
        grammar: grammar,
        errors: errors,
        warnings: warnings,
        hasRight: false,
        hasLeft: false,
      };
    }

    // Los avisos de "no tiene producciones" se convierten en errores con
    // línea; el resto de los avisos del parser se conserva.
    (grammar.warnings || []).forEach(function (warning) {
      const text = String(warning.message || "");
      if (
        text.indexOf("no tiene producciones propias") === -1 &&
        text.indexOf("No hay producciones para Σ") === -1
      ) {
        warnings.push({ line: warning.line, message: warning.message });
      }
    });

    const defined = new Set();
    P.forEach(function (production) {
      defined.add(production.lhs);
    });

    if (!defined.has(START)) {
      errors.push({
        line: 0,
        message:
          "No hay producciones para Σ (el símbolo distinguido): la gramática no tiene símbolo inicial.",
      });
    }

    const referenced = new Map();
    P.forEach(function (production) {
      production.rhs.forEach(function (symbol) {
        if (isNonterminal(symbol) && symbol !== START && !referenced.has(symbol)) {
          referenced.set(symbol, production.line);
        }
      });
    });

    referenced.forEach(function (line, symbol) {
      if (!defined.has(symbol)) {
        errors.push({
          line: line,
          message:
            "El no terminal " +
            symbol +
            " se usa en una producción pero no tiene producciones propias.",
        });
      }
    });

    let hasRight = false;
    let hasLeft = false;
    let firstRightLine = null;
    let firstLeftLine = null;
    let terminalProductions = 0;
    let lambdaProductions = 0;

    P.forEach(function (production) {
      const rhs = production.rhs;
      const line = production.line;
      const shown = format(production);

      if (rhs.indexOf(START) !== -1) {
        errors.push({
          line: line,
          message:
            "Σ no puede aparecer en el lado derecho de " + shown + ".",
        });
        return;
      }

      if (rhs.length === 0) {
        if (production.lhs !== START) {
          errors.push({
            line: line,
            message:
              "La cadena vacía (λ) solo se permite como Σ → λ; " +
              shown +
              " no es válida.",
          });
        } else {
          lambdaProductions++;
        }
        return;
      }

      if (rhs.length === 1) {
        const symbol = rhs[0];
        if (isNonterminal(symbol)) {
          errors.push({
            line: line,
            message:
              "La producción " +
              shown +
              " es unitaria (un no terminal solo); la forma lineal exige un terminal.",
          });
          return;
        }
        terminalProductions++;
        return;
      }

      if (rhs.length > 2) {
        errors.push({
          line: line,
          message:
            "El lado derecho de " +
            shown +
            " tiene más de un terminal; la forma lineal admite a lo sumo uno.",
        });
        return;
      }

      const first = rhs[0];
      const second = rhs[1];
      const firstIsN = isNonterminal(first);
      const secondIsN = isNonterminal(second);

      if (!firstIsN && !secondIsN) {
        errors.push({
          line: line,
          message:
            "El lado derecho de " +
            shown +
            " tiene más de un terminal; la forma lineal admite a lo sumo uno.",
        });
        return;
      }

      if (firstIsN && secondIsN) {
        errors.push({
          line: line,
          message:
            "El lado derecho de " +
            shown +
            " tiene dos no terminales; la forma lineal exige un terminal y un no terminal.",
        });
        return;
      }

      if (firstIsN) {
        hasLeft = true;
        if (firstLeftLine === null) {
          firstLeftLine = line;
        }
      } else {
        hasRight = true;
        if (firstRightLine === null) {
          firstRightLine = line;
        }
      }
    });

    if (hasRight && hasLeft) {
      const mixedLine = Math.max(
        firstRightLine === null ? 0 : firstRightLine,
        firstLeftLine === null ? 0 : firstLeftLine
      );
      errors.push({
        line: mixedLine,
        message:
          "La gramática no es lineal pura: mezcla producciones lineales por derecha (A → aB, línea " +
          firstRightLine +
          ") y por izquierda (A → Ba, línea " +
          firstLeftLine +
          ").",
      });
    }

    let kind = null;
    if (errors.length === 0) {
      if (hasRight && hasLeft) {
        kind = null;
      } else if (hasRight) {
        kind = "derecha";
      } else if (hasLeft) {
        kind = "izquierda";
      } else {
        kind = "ambas";
      }
    }

    if (kind === "ambas") {
      if (terminalProductions === 0 && lambdaProductions > 0) {
        warnings.push({
          line: 0,
          message:
            "La gramática solo tiene Σ → λ: es a la vez lineal por derecha y por izquierda.",
        });
      } else {
        warnings.push({
          line: 0,
          message:
            "Solo hay producciones terminales (y quizá Σ → λ): la gramática es a la vez lineal por derecha y por izquierda; con dirección Automática se aplica derecha → izquierda.",
        });
      }
    }

    return {
      ok: errors.length === 0,
      kind: kind,
      grammar: grammar,
      errors: errors,
      warnings: warnings,
      hasRight: hasRight,
      hasLeft: hasLeft,
      terminalProductions: terminalProductions,
      lambdaProductions: lambdaProductions,
    };
  }

  /* =====================================================================
     Conversión derecha → izquierda
     ===================================================================== */

  function mapRightProduction(production) {
    const rhs = production.rhs;

    if (production.lhs === START) {
      if (rhs.length === 0) {
        return { regla: "R5", target: { lhs: START, rhs: [] } };
      }
      if (rhs.length === 1 && isTerminal(rhs[0])) {
        return { regla: "R4", target: { lhs: START, rhs: [rhs[0]] } };
      }
      if (
        rhs.length === 2 &&
        isTerminal(rhs[0]) &&
        isNonterminal(rhs[1])
      ) {
        return { regla: "R1", target: { lhs: rhs[1], rhs: [rhs[0]] } };
      }
      return null;
    }

    if (rhs.length === 1 && isTerminal(rhs[0])) {
      return {
        regla: "R3",
        target: { lhs: START, rhs: [production.lhs, rhs[0]] },
      };
    }
    if (rhs.length === 2 && isTerminal(rhs[0]) && isNonterminal(rhs[1])) {
      return {
        regla: "R2",
        target: { lhs: rhs[1], rhs: [production.lhs, rhs[0]] },
      };
    }
    return null;
  }

  function rightToLeft(input) {
    const cls = classify(input);

    if (!cls.ok) {
      return {
        ok: false,
        direction: "derecha",
        kind: cls.kind,
        rows: [],
        errors: cls.errors,
        warnings: cls.warnings,
      };
    }

    if (cls.kind === "izquierda") {
      return {
        ok: false,
        direction: "derecha",
        kind: cls.kind,
        rows: [],
        errors: [
          {
            line: 0,
            message:
              "La gramática es lineal por izquierda; usá la conversión izquierda → derecha.",
          },
        ],
        warnings: cls.warnings,
      };
    }

    const rows = [];
    const targetProductions = [];
    const errors = [];

    cls.grammar.P.forEach(function (production, id) {
      const mapped = mapRightProduction(production);
      if (!mapped) {
        errors.push({
          line: production.line,
          message:
            "La producción " +
            format(production) +
            " no se puede convertir con la tabla derecha → izquierda.",
        });
        return;
      }

      rows.push({
        id: id,
        sourceId: id,
        produccionOrigen: format(production),
        regla: mapped.regla,
        produccionDestino: format(mapped.target),
        origen: cloneProduction(production),
        destino: cloneProduction(mapped.target),
      });
      targetProductions.push(cloneProduction(mapped.target));
    });

    if (errors.length > 0) {
      return {
        ok: false,
        direction: "derecha",
        kind: cls.kind,
        rows: rows,
        errors: errors,
        warnings: cls.warnings,
      };
    }

    const resultGrammar = buildGrammar(targetProductions);

    return {
      ok: true,
      direction: "derecha",
      kind: cls.kind,
      sourceGrammar: cls.grammar,
      rows: rows,
      productions: targetProductions,
      grammar: resultGrammar,
      resultText: CFG.format(targetProductions),
      errors: [],
      warnings: cls.warnings,
    };
  }

  /* =====================================================================
     Conversión izquierda → derecha
     ===================================================================== */

  function mapLeftProduction(production) {
    const rhs = production.rhs;

    if (production.lhs === START) {
      if (rhs.length === 0) {
        return { regla: "L5", target: { lhs: START, rhs: [] } };
      }
      if (rhs.length === 1 && isTerminal(rhs[0])) {
        return { regla: "L4", target: { lhs: START, rhs: [rhs[0]] } };
      }
      if (
        rhs.length === 2 &&
        isNonterminal(rhs[0]) &&
        isTerminal(rhs[1])
      ) {
        return { regla: "L3", target: { lhs: rhs[0], rhs: [rhs[1]] } };
      }
      return null;
    }

    if (rhs.length === 1 && isTerminal(rhs[0])) {
      return {
        regla: "L1",
        target: { lhs: START, rhs: [rhs[0], production.lhs] },
      };
    }
    if (rhs.length === 2 && isNonterminal(rhs[0]) && isTerminal(rhs[1])) {
      return {
        regla: "L2",
        target: { lhs: rhs[0], rhs: [rhs[1], production.lhs] },
      };
    }
    return null;
  }

  function leftToRight(input) {
    const cls = classify(input);

    if (!cls.ok) {
      return {
        ok: false,
        direction: "izquierda",
        kind: cls.kind,
        rows: [],
        errors: cls.errors,
        warnings: cls.warnings,
      };
    }

    if (cls.kind === "derecha") {
      return {
        ok: false,
        direction: "izquierda",
        kind: cls.kind,
        rows: [],
        errors: [
          {
            line: 0,
            message:
              "La gramática es lineal por derecha; usá la conversión derecha → izquierda.",
          },
        ],
        warnings: cls.warnings,
      };
    }

    const rows = [];
    const targetProductions = [];
    const errors = [];

    cls.grammar.P.forEach(function (production, id) {
      const mapped = mapLeftProduction(production);
      if (!mapped) {
        errors.push({
          line: production.line,
          message:
            "La producción " +
            format(production) +
            " no se puede convertir con la tabla izquierda → derecha.",
        });
        return;
      }

      rows.push({
        id: id,
        sourceId: id,
        produccionOrigen: format(production),
        regla: mapped.regla,
        produccionDestino: format(mapped.target),
        origen: cloneProduction(production),
        destino: cloneProduction(mapped.target),
      });
      targetProductions.push(cloneProduction(mapped.target));
    });

    if (errors.length > 0) {
      return {
        ok: false,
        direction: "izquierda",
        kind: cls.kind,
        rows: rows,
        errors: errors,
        warnings: cls.warnings,
      };
    }

    const resultGrammar = buildGrammar(targetProductions);

    return {
      ok: true,
      direction: "izquierda",
      kind: cls.kind,
      sourceGrammar: cls.grammar,
      rows: rows,
      productions: targetProductions,
      grammar: resultGrammar,
      resultText: CFG.format(targetProductions),
      errors: [],
      warnings: cls.warnings,
    };
  }

  /* =====================================================================
     Derivaciones
     ===================================================================== */

  function indexedProductions(grammar) {
    const byLhs = new Map();

    (grammar.P || []).forEach(function (production, id) {
      const item = {
        id: id,
        lhs: production.lhs,
        rhs: production.rhs.slice(),
        line: production.line,
      };
      if (!byLhs.has(item.lhs)) {
        byLhs.set(item.lhs, []);
      }
      byLhs.get(item.lhs).push(item);
    });

    return byLhs;
  }

  function stepObject(production, from, to, position) {
    return {
      id: production.id,
      from: from,
      to: to,
      production: {
        lhs: production.lhs,
        rhs: production.rhs.slice(),
      },
      produccion: format(production),
      position: position,
    };
  }

  function deriveRightFromClass(cls, word) {
    const w = normalizeWord(word);
    const n = w.length;

    if (!cls.ok) {
      return {
        ok: false,
        accepted: false,
        word: w,
        steps: [],
        derivation: null,
        errors: cls.errors,
        warnings: cls.warnings,
      };
    }

    if (cls.kind === "izquierda") {
      return {
        ok: false,
        accepted: false,
        word: w,
        steps: [],
        derivation: null,
        errors: [
          {
            line: 0,
            message:
              "La gramática es lineal por izquierda; usá deriveLeft para derivar.",
          },
        ],
        warnings: cls.warnings,
      };
    }

    const byLhs = indexedProductions(cls.grammar);
    const memo = new Map();
    const choice = new Map();

    function key(nonterminal, index) {
      return nonterminal + "\u0000" + index;
    }

    function can(nonterminal, index) {
      const cacheKey = key(nonterminal, index);
      if (memo.has(cacheKey)) {
        return memo.get(cacheKey);
      }

      memo.set(cacheKey, false);

      if (index === n) {
        if (nonterminal === START) {
          const productions = byLhs.get(START) || [];
          const lambda = productions.find(function (production) {
            return production.rhs.length === 0;
          });
          if (lambda) {
            choice.set(cacheKey, { production: lambda, next: index });
            memo.set(cacheKey, true);
            return true;
          }
        }
        return false;
      }

      const productions = byLhs.get(nonterminal) || [];

      for (let i = 0; i < productions.length; i++) {
        const production = productions[i];
        const rhs = production.rhs;

        if (rhs.length === 1 && isTerminal(rhs[0])) {
          if (index === n - 1 && rhs[0] === w.charAt(index)) {
            choice.set(cacheKey, { production: production, next: index + 1 });
            memo.set(cacheKey, true);
            return true;
          }
        } else if (
          rhs.length === 2 &&
          isTerminal(rhs[0]) &&
          isNonterminal(rhs[1])
        ) {
          if (
            rhs[0] === w.charAt(index) &&
            can(rhs[1], index + 1)
          ) {
            choice.set(cacheKey, { production: production, next: index + 1 });
            memo.set(cacheKey, true);
            return true;
          }
        }
      }

      return false;
    }

    if (!can(START, 0)) {
      return {
        ok: true,
        accepted: false,
        word: w,
        steps: [],
        derivation: null,
        forms: [],
        kind: cls.kind,
        message:
          "ω = " +
          displayWord(w) +
          " ∉ L(G): no se encontró una derivación.",
      };
    }

    const steps = [];
    const forms = [START];
    let nonterminal = START;
    let index = 0;

    while (nonterminal !== null) {
      const selected = choice.get(key(nonterminal, index));
      if (!selected) {
        break;
      }

      const production = selected.production;
      const from = w.slice(0, index) + nonterminal;
      let to;

      if (production.rhs.length === 0) {
        to = LAMBDA;
      } else if (production.rhs.length === 1) {
        to = w.slice(0, selected.next);
      } else {
        to = w.slice(0, selected.next) + production.rhs[1];
      }

      steps.push(stepObject(production, from, to, index));
      forms.push(to);

      nonterminal =
        production.rhs.length === 2 ? production.rhs[1] : null;
      index = selected.next;
    }

    return {
      ok: true,
      accepted: true,
      word: w,
      steps: steps,
      forms: forms,
      derivation: forms.join(" ⇒ "),
      kind: cls.kind,
    };
  }

  function deriveLeftFromClass(cls, word) {
    const w = normalizeWord(word);
    const n = w.length;

    if (!cls.ok) {
      return {
        ok: false,
        accepted: false,
        word: w,
        steps: [],
        derivation: null,
        errors: cls.errors,
        warnings: cls.warnings,
      };
    }

    if (cls.kind === "derecha") {
      return {
        ok: false,
        accepted: false,
        word: w,
        steps: [],
        derivation: null,
        errors: [
          {
            line: 0,
            message:
              "La gramática es lineal por derecha; usá deriveRight para derivar.",
          },
        ],
        warnings: cls.warnings,
      };
    }

    const byLhs = indexedProductions(cls.grammar);
    const memo = new Map();
    const choice = new Map();

    function key(nonterminal, index) {
      return nonterminal + "\u0000" + index;
    }

    function can(nonterminal, index) {
      const cacheKey = key(nonterminal, index);
      if (memo.has(cacheKey)) {
        return memo.get(cacheKey);
      }

      memo.set(cacheKey, false);

      if (index === 0) {
        if (nonterminal === START && n === 0) {
          const productions = byLhs.get(START) || [];
          const lambda = productions.find(function (production) {
            return production.rhs.length === 0;
          });
          if (lambda) {
            choice.set(cacheKey, { production: lambda, next: 0 });
            memo.set(cacheKey, true);
            return true;
          }
        }
        return false;
      }

      const productions = byLhs.get(nonterminal) || [];

      for (let i = 0; i < productions.length; i++) {
        const production = productions[i];
        const rhs = production.rhs;

        if (rhs.length === 1 && isTerminal(rhs[0])) {
          if (index === 1 && rhs[0] === w.charAt(0)) {
            choice.set(cacheKey, { production: production, next: 0 });
            memo.set(cacheKey, true);
            return true;
          }
        } else if (
          rhs.length === 2 &&
          isNonterminal(rhs[0]) &&
          isTerminal(rhs[1])
        ) {
          if (
            rhs[1] === w.charAt(index - 1) &&
            can(rhs[0], index - 1)
          ) {
            choice.set(cacheKey, { production: production, next: index - 1 });
            memo.set(cacheKey, true);
            return true;
          }
        }
      }

      return false;
    }

    if (!can(START, n)) {
      return {
        ok: true,
        accepted: false,
        word: w,
        steps: [],
        derivation: null,
        forms: [],
        kind: cls.kind,
        message:
          "ω = " +
          displayWord(w) +
          " ∉ L(G): no se encontró una derivación.",
      };
    }

    const steps = [];
    const forms = [START];
    let nonterminal = START;
    let index = n;

    while (nonterminal !== null) {
      const selected = choice.get(key(nonterminal, index));
      if (!selected) {
        break;
      }

      const production = selected.production;
      const from = nonterminal + w.slice(index);
      let to;

      if (production.rhs.length === 0) {
        to = LAMBDA;
      } else if (production.rhs.length === 1) {
        to = w;
      } else {
        to = production.rhs[0] + w.slice(selected.next);
      }

      steps.push(stepObject(production, from, to, index));
      forms.push(to);

      nonterminal =
        production.rhs.length === 2 ? production.rhs[0] : null;
      index = selected.next;
    }

    return {
      ok: true,
      accepted: true,
      word: w,
      steps: steps,
      forms: forms,
      derivation: forms.join(" ⇒ "),
      kind: cls.kind,
    };
  }

  function deriveRight(input, word) {
    return deriveRightFromClass(classify(input), word);
  }

  function deriveLeft(input, word) {
    return deriveLeftFromClass(classify(input), word);
  }

  /**
   * Espeja una derivación: usa las producciones mapeadas en orden inverso.
   *
   * Acepta dos formas:
   *   mirrorDerivation(derivacion, conversion)
   *   mirrorDerivation(gramatica, word, conversion)
   */
  function mirrorDerivation(derivationOrGrammar, wordOrConversion, maybeConversion) {
    let derivation = null;
    let conversion = null;

    if (
      derivationOrGrammar &&
      Array.isArray(derivationOrGrammar.steps) &&
      wordOrConversion &&
      wordOrConversion.rows
    ) {
      derivation = derivationOrGrammar;
      conversion = wordOrConversion;
    } else if (
      derivationOrGrammar &&
      Array.isArray(derivationOrGrammar.rows) &&
      wordOrConversion &&
      Array.isArray(wordOrConversion.steps)
    ) {
      conversion = derivationOrGrammar;
      derivation = wordOrConversion;
    } else if (maybeConversion) {
      conversion = maybeConversion;
      const cls = classify(derivationOrGrammar);
      if (!cls.ok) {
        return {
          ok: false,
          accepted: false,
          steps: [],
          derivation: null,
          errors: cls.errors,
        };
      }
      derivation =
        conversion.direction === "derecha"
          ? deriveRightFromClass(cls, wordOrConversion)
          : deriveLeftFromClass(cls, wordOrConversion);
    } else {
      return {
        ok: false,
        accepted: false,
        steps: [],
        derivation: null,
        errors: [
          {
            line: 0,
            message:
              "mirrorDerivation necesita una derivación y una conversión (o una gramática, ω y la conversión).",
          },
        ],
      };
    }

    if (!conversion || !conversion.ok) {
      return {
        ok: false,
        accepted: false,
        steps: [],
        derivation: null,
        errors: (conversion && conversion.errors) || [
          { line: 0, message: "La conversión no es válida." },
        ],
      };
    }

    if (!derivation || !derivation.ok || !derivation.accepted) {
      return {
        ok: false,
        accepted: false,
        steps: [],
        derivation: null,
        errors: (derivation && derivation.errors) || [
          {
            line: 0,
            message:
              "ω = " +
              displayWord(normalizeWord(derivation && derivation.word)) +
              " ∉ L(G): no hay derivación para espejar.",
          },
        ],
      };
    }

    const rowsById = new Map();
    conversion.rows.forEach(function (row) {
      rowsById.set(row.id, row);
    });

    const reversed = derivation.steps.slice().reverse();
    const steps = [];
    const forms = [START];
    let current = START;

    for (let i = 0; i < reversed.length; i++) {
      const sourceStep = reversed[i];
      const row = rowsById.get(sourceStep.id);

      if (!row) {
        return {
          ok: false,
          accepted: false,
          steps: steps,
          derivation: null,
          errors: [
            {
              line: 0,
              message:
                "No se encontró la producción mapeada para " +
                sourceStep.produccion +
                ".",
            },
          ],
        };
      }

      const target = row.destino;
      const position = current.indexOf(target.lhs);

      if (position === -1) {
        return {
          ok: false,
          accepted: false,
          steps: steps,
          derivation: null,
          errors: [
            {
              line: 0,
              message:
                "La producción " +
                row.produccionDestino +
                " no se puede aplicar sobre " +
                current +
                ".",
            },
          ],
        };
      }

      let to =
        current.slice(0, position) +
        target.rhs.join("") +
        current.slice(position + target.lhs.length);

      if (to === "") {
        to = LAMBDA;
      }

      steps.push({
        from: current,
        to: to,
        production: cloneProduction(target),
        produccion: row.produccionDestino,
        regla: row.regla,
        sourceProduction: sourceStep.production,
        sourceId: sourceStep.id,
      });
      forms.push(to);
      current = to;
    }

    return {
      ok: true,
      accepted: true,
      word: derivation.word,
      steps: steps,
      forms: forms,
      derivation: forms.join(" ⇒ "),
      direction: conversion.direction,
    };
  }

  /* =====================================================================
     Reconocimiento y equivalencia
     ===================================================================== */

  function accepts(input, word) {
    const cls = classify(input);
    if (!cls.ok) {
      return false;
    }
    const derivation =
      cls.kind === "izquierda"
        ? deriveLeftFromClass(cls, word)
        : deriveRightFromClass(cls, word);
    return derivation.ok && derivation.accepted === true;
  }

  function generateWords(alphabet, maxLength) {
    const words = [];

    function generate(prefix, depth) {
      words.push(prefix);
      if (depth >= maxLength) {
        return;
      }
      for (let i = 0; i < alphabet.length; i++) {
        generate(prefix + alphabet[i], depth + 1);
      }
    }

    generate("", 0);
    return words;
  }

  function equivalentUpTo(g1, g2, maxLength) {
    const numericLength = Number(maxLength);
    const limit = Math.max(
      0,
      Number.isFinite(numericLength) ? Math.floor(numericLength) : 0
    );
    const cls1 = classify(g1);
    const cls2 = classify(g2);
    const errors = [];

    if (!cls1.ok) {
      (cls1.errors || []).forEach(function (error) {
        errors.push({
          line: error.line,
          message: "Gramática 1: " + error.message,
        });
      });
    }
    if (!cls2.ok) {
      (cls2.errors || []).forEach(function (error) {
        errors.push({
          line: error.line,
          message: "Gramática 2: " + error.message,
        });
      });
    }

    if (errors.length > 0) {
      return {
        ok: false,
        compared: 0,
        accepted1: 0,
        accepted2: 0,
        mismatches: [],
        alphabet: [],
        maxLength: limit,
        errors: errors,
      };
    }

    const alphabetSet = new Set();
    (cls1.grammar.T || []).forEach(function (symbol) {
      alphabetSet.add(symbol);
    });
    (cls2.grammar.T || []).forEach(function (symbol) {
      alphabetSet.add(symbol);
    });

    const alphabet = sortSymbols(Array.from(alphabetSet));
    const words = generateWords(alphabet, limit);
    const mismatches = [];
    let accepted1 = 0;
    let accepted2 = 0;

    words.forEach(function (word) {
      const first =
        cls1.kind === "izquierda"
          ? deriveLeftFromClass(cls1, word)
          : deriveRightFromClass(cls1, word);
      const second =
        cls2.kind === "izquierda"
          ? deriveLeftFromClass(cls2, word)
          : deriveRightFromClass(cls2, word);

      const inFirst = first.ok && first.accepted === true;
      const inSecond = second.ok && second.accepted === true;

      if (inFirst) {
        accepted1++;
      }
      if (inSecond) {
        accepted2++;
      }
      if (inFirst !== inSecond) {
        mismatches.push({
          word: word,
          inFirst: inFirst,
          inSecond: inSecond,
        });
      }
    });

    return {
      ok: mismatches.length === 0,
      compared: words.length,
      accepted1: accepted1,
      accepted2: accepted2,
      mismatches: mismatches,
      alphabet: alphabet,
      maxLength: limit,
      errors: [],
    };
  }

  return {
    classify: classify,
    classifyKind: function (input) {
      return classify(input).kind;
    },
    rightToLeft: rightToLeft,
    leftToRight: leftToRight,
    deriveRight: deriveRight,
    deriveLeft: deriveLeft,
    mirrorDerivation: mirrorDerivation,
    accepts: accepts,
    equivalentUpTo: equivalentUpTo,
    CONSTRUCTION_TABLES: CONSTRUCTION_TABLES,
    normalizeWord: normalizeWord,
    displayWord: displayWord,
    formatLine: formatLine,
  };
});
