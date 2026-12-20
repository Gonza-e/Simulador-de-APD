/**
 * ec-regex.js
 * -----------------------------------------------------------------------
 * Expresiones regulares para el módulo de ecuaciones de conjuntos.
 *
 * AST mínimo: símbolo, λ, ∅, concatenación, unión y clausura.
 * Los constructores aplican SOLO las simplificaciones del apunte:
 *
 *   ∅α = α∅ = ∅            ∅ ∪ α = α
 *   λα = αλ = α            λ* = ∅* = λ
 *   (α*)* = α*             α ∪ α = α (duplicados, conservando el orden)
 *
 * No se aplican otras identidades (por ejemplo no se compacta 11* en 1+).
 * La impresión usa paréntesis mínimos según la precedencia.
 *
 * Se expone como módulo UMD: window.ECRegex / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ECRegex = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const PRECEDENCE = {
    union: 1,
    concat: 2,
    star: 3,
    symbol: 4,
    lambda: 4,
    empty: 4,
  };

  function symbol(value) {
    return { type: "symbol", value: String(value) };
  }

  function lambda() {
    return { type: "lambda" };
  }

  function empty() {
    return { type: "empty" };
  }

  function equals(a, b) {
    if (a === b) {
      return true;
    }
    if (!a || !b || a.type !== b.type) {
      return false;
    }
    switch (a.type) {
      case "symbol":
        return a.value === b.value;
      case "lambda":
      case "empty":
        return true;
      case "star":
        return equals(a.operand, b.operand);
      case "concat":
      case "union":
        if (a.parts.length !== b.parts.length) {
          return false;
        }
        return a.parts.every(function (part, index) {
          return equals(part, b.parts[index]);
        });
      default:
        return false;
    }
  }

  /** Unión con ∅ ∪ α = α y α ∪ α = α (conserva el orden de aparición). */
  function union(parts) {
    const flat = [];

    function add(part) {
      if (!part || part.type === "empty") {
        return;
      }
      if (part.type === "union") {
        part.parts.forEach(add);
        return;
      }
      if (!flat.some(function (other) {
        return equals(other, part);
      })) {
        flat.push(part);
      }
    }

    (parts || []).forEach(add);

    if (flat.length === 0) {
      return empty();
    }
    if (flat.length === 1) {
      return flat[0];
    }
    return { type: "union", parts: flat };
  }

  /** Concatenación con ∅α = ∅ y λα = α. */
  function concat(parts) {
    const flat = [];
    let hasEmpty = false;

    (parts || []).forEach(function (part) {
      if (!part) {
        return;
      }
      if (part.type === "empty") {
        hasEmpty = true;
        return;
      }
      if (part.type === "concat") {
        part.parts.forEach(function (inner) {
          flat.push(inner);
        });
        return;
      }
      flat.push(part);
    });

    if (hasEmpty) {
      return empty();
    }

    const filtered = flat.filter(function (part) {
      return part.type !== "lambda";
    });

    if (filtered.length === 0) {
      return lambda();
    }
    if (filtered.length === 1) {
      return filtered[0];
    }
    return { type: "concat", parts: filtered };
  }

  /** Clausura con λ* = ∅* = λ y (α*)* = α*. */
  function star(part) {
    if (part.type === "empty" || part.type === "lambda") {
      return lambda();
    }
    if (part.type === "star") {
      return part;
    }
    return { type: "star", operand: part };
  }

  function nullable(node) {
    switch (node.type) {
      case "lambda":
      case "star":
        return true;
      case "empty":
      case "symbol":
        return false;
      case "union":
        return node.parts.some(nullable);
      case "concat":
        return node.parts.every(nullable);
      default:
        return false;
    }
  }

  function printNode(node, minPrecedence) {
    let text;

    switch (node.type) {
      case "symbol":
        text = node.value;
        break;
      case "lambda":
        text = "λ";
        break;
      case "empty":
        text = "∅";
        break;
      case "union":
        text = node.parts
          .map(function (part) {
            return printNode(part, 2);
          })
          .join(" ∪ ");
        break;
      case "concat":
        text = node.parts
          .map(function (part) {
            return printNode(part, 2);
          })
          .join("");
        break;
      case "star":
        text = printNode(node.operand, 3) + "*";
        break;
      default:
        text = "";
        break;
    }

    if (PRECEDENCE[node.type] < minPrecedence) {
      return "(" + text + ")";
    }
    return text;
  }

  function toText(node) {
    return printNode(node, 0);
  }

  function isLambda(node) {
    return !!node && node.type === "lambda";
  }

  function isEmpty(node) {
    return !!node && node.type === "empty";
  }

  function isVariableSymbol(node) {
    return (
      !!node && node.type === "symbol" && /^[A-Z]$/.test(node.value)
    );
  }

  function containsVariable(node) {
    if (!node) {
      return false;
    }
    switch (node.type) {
      case "symbol":
        return isVariableSymbol(node);
      case "star":
        return containsVariable(node.operand);
      case "concat":
      case "union":
        return node.parts.some(containsVariable);
      default:
        return false;
    }
  }

  function fromSymbols(symbols) {
    return union(
      (symbols || []).map(function (value) {
        return symbol(value);
      })
    );
  }

  return {
    symbol: symbol,
    lambda: lambda,
    empty: empty,
    union: union,
    concat: concat,
    star: star,
    equals: equals,
    nullable: nullable,
    toText: toText,
    isLambda: isLambda,
    isEmpty: isEmpty,
    isVariableSymbol: isVariableSymbol,
    containsVariable: containsVariable,
    fromSymbols: fromSymbols,
  };
});
