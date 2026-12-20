/**
 * ec-parser.js
 * -----------------------------------------------------------------------
 * Parser del sistema de ecuaciones de conjuntos escrito a mano.
 *
 * Formato (una ecuación por línea):
 *
 *   A = 1A ∪ 0B ∪ λ
 *   B = (1 ∪ 11*0)B ∪ 11*1A
 *   L = A ∪ B
 *
 * Unión: ∪ o |. Clausura: *. Concatenación por yuxtaposición. Paréntesis.
 * λ / lambda / ε para la cadena vacía y ∅ para el conjunto vacío.
 * Incógnitas: una letra mayúscula. Terminales: minúsculas o dígitos.
 * L es la línea opcional del objetivo (si falta, L = la primera incógnita).
 *
 * El parser normaliza cada lado derecho a términos `r X`: desarrolla la
 * concatenación sobre la unión solo cuando hace falta para que la
 * incógnita quede al final (por ejemplo 0(B ∪ C) → 0B ∪ 0C), pero conserva
 * los coeficientes regulares agrupados (por ejemplo (1 ∪ 11*0)A).
 *
 * Se expone como módulo UMD: window.ECParser / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./ec-regex.js"));
  } else {
    root.ECParser = factory(root.ECRegex);
  }
})(typeof self !== "undefined" ? self : this, function (ECRegex) {
  "use strict";

  function isVariable(value) {
    return /^[A-Z]$/.test(value);
  }

  function tokenize(line) {
    const tokens = [];
    let index = 0;

    while (index < line.length) {
      const char = line.charAt(index);

      if (/\s/.test(char)) {
        index += 1;
        continue;
      }

      const rest = line.slice(index);
      if (rest.toLowerCase().indexOf("lambda") === 0) {
        tokens.push({ type: "lambda" });
        index += 6;
        continue;
      }

      if (char === "∪" || char === "|") {
        tokens.push({ type: "union" });
        index += 1;
        continue;
      }
      if (char === "*") {
        tokens.push({ type: "star" });
        index += 1;
        continue;
      }
      if (char === "(") {
        tokens.push({ type: "lparen" });
        index += 1;
        continue;
      }
      if (char === ")") {
        tokens.push({ type: "rparen" });
        index += 1;
        continue;
      }
      if (char === "∅") {
        tokens.push({ type: "empty" });
        index += 1;
        continue;
      }
      if (char === "λ" || char === "ε") {
        tokens.push({ type: "lambda" });
        index += 1;
        continue;
      }
      if (/[A-Z]/.test(char)) {
        tokens.push({ type: "variable", value: char });
        index += 1;
        continue;
      }
      if (/[a-z0-9]/.test(char)) {
        tokens.push({ type: "terminal", value: char });
        index += 1;
        continue;
      }

      throw new Error("símbolo inválido «" + char + "»");
    }

    return tokens;
  }

  function parseExpression(tokens, state) {
    const parts = [parseConcat(tokens, state)];

    while (state.index < tokens.length && tokens[state.index].type === "union") {
      state.index += 1;
      parts.push(parseConcat(tokens, state));
    }

    return ECRegex.union(parts);
  }

  function parseConcat(tokens, state) {
    const factors = [];

    while (state.index < tokens.length) {
      const type = tokens[state.index].type;
      if (type === "union" || type === "rparen") {
        break;
      }
      factors.push(parseFactor(tokens, state));
    }

    if (factors.length === 0) {
      throw new Error("se esperaba una expresión");
    }

    return ECRegex.concat(factors);
  }

  function parseFactor(tokens, state) {
    let node = parseAtom(tokens, state);

    while (state.index < tokens.length && tokens[state.index].type === "star") {
      state.index += 1;
      node = ECRegex.star(node);
    }

    return node;
  }

  function parseAtom(tokens, state) {
    if (state.index >= tokens.length) {
      throw new Error("se esperaba una expresión");
    }

    const token = tokens[state.index];
    state.index += 1;

    switch (token.type) {
      case "variable":
        return ECRegex.symbol(token.value);
      case "terminal":
        return ECRegex.symbol(token.value);
      case "lambda":
        return ECRegex.lambda();
      case "empty":
        return ECRegex.empty();
      case "lparen": {
        const expression = parseExpression(tokens, state);
        if (state.index >= tokens.length || tokens[state.index].type !== "rparen") {
          throw new Error("falta cerrar un paréntesis");
        }
        state.index += 1;
        return expression;
      }
      case "rparen":
        throw new Error("paréntesis de más");
      default:
        throw new Error("se esperaba una expresión");
    }
  }

  function parseFullExpression(text) {
    const tokens = tokenize(text);
    if (tokens.length === 0) {
      throw new Error("se esperaba una expresión");
    }
    const state = { index: 0 };
    const expression = parseExpression(tokens, state);
    if (state.index < tokens.length) {
      throw new Error("símbolo inesperado");
    }
    return expression;
  }

  function findVariableStar(node) {
    if (!node) {
      return false;
    }
    if (node.type === "star") {
      if (ECRegex.containsVariable(node.operand)) {
        return true;
      }
      return findVariableStar(node.operand);
    }
    if (node.type === "union" || node.type === "concat") {
      return node.parts.some(findVariableStar);
    }
    return false;
  }

  function productTerms(node, line, errors) {
    const factors = node.type === "concat" ? node.parts.slice() : [node];
    const lastIndex = factors.length - 1;

    for (let index = 0; index < factors.length; index += 1) {
      if (ECRegex.containsVariable(factors[index]) && index !== lastIndex) {
        errors.push({
          line: line,
          message: "lineal por izquierda: no soportada",
        });
        return [];
      }
    }

    const last = factors[lastIndex];

    if (!ECRegex.containsVariable(last)) {
      return [
        {
          coef: ECRegex.concat(factors),
          variable: null,
        },
      ];
    }

    if (ECRegex.isVariableSymbol(last)) {
      return [
        {
          coef: ECRegex.concat(factors.slice(0, lastIndex)),
          variable: last.value,
        },
      ];
    }

    if (last.type === "union") {
      const prefix = factors.slice(0, lastIndex);
      let terms = [];
      last.parts.forEach(function (branch) {
        terms = terms.concat(
          productTerms(
            ECRegex.concat(prefix.concat([branch])),
            line,
            errors
          )
        );
      });
      return terms;
    }

    errors.push({
      line: line,
      message: "lineal por izquierda: no soportada",
    });
    return [];
  }

  function expressionToTerms(expression, line, errors) {
    if (findVariableStar(expression)) {
      errors.push({
        line: line,
        message: "incógnita dentro de una clausura: no soportada",
      });
      return [];
    }

    const branches =
      expression.type === "union" ? expression.parts : [expression];
    let terms = [];

    branches.forEach(function (branch) {
      terms = terms.concat(productTerms(branch, line, errors));
    });

    const unique = [];
    terms.forEach(function (term) {
      if (ECRegex.isEmpty(term.coef)) {
        return;
      }
      const duplicated = unique.some(function (other) {
        return (
          other.variable === term.variable &&
          ECRegex.equals(other.coef, term.coef)
        );
      });
      if (!duplicated) {
        unique.push(term);
      }
    });
    return unique;
  }

  function objectiveNames(expression) {
    const branches =
      expression.type === "union" ? expression.parts : [expression];
    const names = [];

    for (let index = 0; index < branches.length; index += 1) {
      const branch = branches[index];
      if (!ECRegex.isVariableSymbol(branch)) {
        return null;
      }
      if (names.indexOf(branch.value) === -1) {
        names.push(branch.value);
      }
    }
    return names;
  }

  /**
   * Devuelve { ok, errors, system }.
   * errors: [{ line, message }].
   */
  function parseSystem(text) {
    const lines = String(text == null ? "" : text).split(/\r?\n/);
    const errors = [];
    const equations = [];
    const byName = new Map();
    let objective = null;

    lines.forEach(function (raw, index) {
      const lineNumber = index + 1;
      const line = raw.trim();

      if (line === "" || line.charAt(0) === "#") {
        return;
      }

      const equalsIndex = line.indexOf("=");
      if (equalsIndex === -1) {
        errors.push({
          line: lineNumber,
          message: "falta el signo = en la ecuación",
        });
        return;
      }

      const lhs = line.slice(0, equalsIndex).trim();
      const rhs = line.slice(equalsIndex + 1).trim();

      if (!isVariable(lhs)) {
        errors.push({
          line: lineNumber,
          message: "la incógnita debe ser una letra mayúscula",
        });
        return;
      }
      if (rhs === "") {
        errors.push({
          line: lineNumber,
          message: "falta el lado derecho de la ecuación",
        });
        return;
      }

      let expression;
      try {
        expression = parseFullExpression(rhs);
      } catch (error) {
        errors.push({ line: lineNumber, message: error.message });
        return;
      }

      if (lhs === "L") {
        if (objective) {
          errors.push({
            line: lineNumber,
            message: "el objetivo L está definido dos veces",
          });
          return;
        }
        const names = objectiveNames(expression);
        if (!names || names.length === 0) {
          errors.push({
            line: lineNumber,
            message: "el objetivo L debe ser una unión de incógnitas",
          });
          return;
        }
        objective = { names: names, line: lineNumber };
        return;
      }

      if (byName.has(lhs)) {
        errors.push({
          line: lineNumber,
          message: "la incógnita " + lhs + " está definida dos veces",
        });
        return;
      }

      const terms = expressionToTerms(expression, lineNumber, errors);
      const equation = {
        name: lhs,
        number: equations.length + 1,
        terms: terms,
        line: lineNumber,
      };
      byName.set(lhs, equation);
      equations.push(equation);
    });

    equations.forEach(function (equation) {
      equation.terms.forEach(function (term) {
        if (term.variable && !byName.has(term.variable)) {
          errors.push({
            line: equation.line,
            message: "la incógnita " + term.variable + " no está definida",
          });
        }
      });
    });

    let targets;
    if (objective) {
      objective.names.forEach(function (name) {
        if (!byName.has(name)) {
          errors.push({
            line: objective.line,
            message:
              "el objetivo L usa la incógnita " +
              name +
              ", que no está definida",
          });
        }
      });
      targets = objective.names.slice();
    } else if (equations.length > 0) {
      targets = [equations[0].name];
    } else {
      targets = [];
    }

    if (equations.length === 0 && errors.length === 0) {
      errors.push({
        line: 1,
        message: "no hay ecuaciones para resolver",
      });
    }

    if (errors.length > 0) {
      return { ok: false, errors: errors, system: null };
    }

    return {
      ok: true,
      errors: [],
      system: {
        source: "text",
        equations: equations,
        L: targets,
        order: equations.map(function (equation) {
          return equation.name;
        }),
      },
    };
  }

  return {
    parseSystem: parseSystem,
    tokenize: tokenize,
  };
});
