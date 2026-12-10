/**
 * Validadores de formas canónicas.
 *
 *   - bien conformada: Σ → λ, Σ → A (A ∈ N) y A → α con α ∈ (N∪T)* − N,
 *     α ≠ λ, además de que todas las producciones sean útiles;
 *   - FNC: Σ → λ, Σ → A, A → BC (B, C ∈ N) y A → a (a ∈ T);
 *   - FNG: Σ → λ, Σ → A y A → aα (a ∈ T, α ∈ (N∪T)*).
 *
 * Devuelven la primera producción que no cumple.  Lógica pura, sin DOM.
 *
 * Se expone como módulo UMD: window.FCValidate / require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("../gramaticas-libres-contexto/cfg-useless.js"),
      require("./fc-bien.js")
    );
  } else {
    root.FCValidate = factory(root.CFGUseless, root.FCBien);
  }
})(typeof self !== "undefined" ? self : this, function (CFGUseless, FCBien) {
  "use strict";

  function fail(production, motivo) {
    const prefix = production
      ? FCBien.formatProduction(production) + " — "
      : "";
    return {
      ok: false,
      production: production ? FCBien.cloneProduction(production) : null,
      motivo: motivo,
      message: prefix + motivo,
    };
  }

  function ok(message) {
    return {
      ok: true,
      production: null,
      motivo: null,
      message: message,
    };
  }

  function checkStart(production, sigma) {
    if (production.rhs.indexOf(sigma) !== -1) {
      return "Σ no puede aparecer en el lado derecho de una producción.";
    }

    if (production.lhs === sigma) {
      if (production.rhs.length === 0) {
        return null;
      }
      if (
        production.rhs.length === 1 &&
        FCBien.isN(production.rhs[0], sigma)
      ) {
        return null;
      }
      return "Σ solo puede tener Σ → λ o Σ → A con A ∈ N.";
    }

    if (!FCBien.isN(production.lhs, sigma)) {
      return "El lado izquierdo debe ser un no terminal (o Σ).";
    }

    return null;
  }

  function validateWellFormed(grammar) {
    const sigma = grammar.sigma || FCBien.START;

    if (!grammar.P || grammar.P.length === 0) {
      return fail(null, "La gramática no tiene producciones.");
    }

    for (let index = 0; index < grammar.P.length; index++) {
      const production = grammar.P[index];
      const startError = checkStart(production, sigma);
      if (startError) {
        return fail(production, startError);
      }

      if (production.lhs === sigma) {
        continue;
      }

      if (production.rhs.length === 0) {
        return fail(
          production,
          "No puede haber producciones λ entre no terminales."
        );
      }

      if (
        production.rhs.length === 1 &&
        FCBien.isN(production.rhs[0], sigma)
      ) {
        return fail(
          production,
          "No puede haber producciones no generativas A → B."
        );
      }
    }

    const usefulness = CFGUseless.analyze(grammar);

    if (usefulness.emptyLanguage) {
      return fail(
        null,
        "Σ no es productiva: L(G) = ∅, por lo que no hay forma canónica."
      );
    }

    if (usefulness.uselessIds && usefulness.uselessIds.length > 0) {
      const useless = usefulness.productions[usefulness.uselessIds[0]];
      return fail(useless, "La producción es inútil.");
    }

    return ok("La gramática está bien conformada.");
  }

  function validateCNF(grammar) {
    const sigma = grammar.sigma || FCBien.START;

    if (!grammar.P || grammar.P.length === 0) {
      return fail(null, "La gramática no tiene producciones.");
    }

    for (let index = 0; index < grammar.P.length; index++) {
      const production = grammar.P[index];
      const startError = checkStart(production, sigma);
      if (startError) {
        return fail(production, startError);
      }

      if (production.lhs === sigma) {
        continue;
      }

      if (production.rhs.length === 1) {
        if (FCBien.isN(production.rhs[0], sigma)) {
          return fail(
            production,
            "En FNC, una producción de longitud 1 debe ser A → a con a ∈ T."
          );
        }
        continue;
      }

      if (production.rhs.length === 2) {
        if (
          !FCBien.isN(production.rhs[0], sigma) ||
          !FCBien.isN(production.rhs[1], sigma)
        ) {
          return fail(
            production,
            "En FNC, una producción de longitud 2 debe ser A → BC con B, C ∈ N."
          );
        }
        continue;
      }

      return fail(
        production,
        "En FNC solo se permiten producciones de longitud 1 o 2."
      );
    }

    return ok("La gramática está en forma normal de Chomsky.");
  }

  function validateGNF(grammar) {
    const sigma = grammar.sigma || FCBien.START;

    if (!grammar.P || grammar.P.length === 0) {
      return fail(null, "La gramática no tiene producciones.");
    }

    for (let index = 0; index < grammar.P.length; index++) {
      const production = grammar.P[index];
      const startError = checkStart(production, sigma);
      if (startError) {
        return fail(production, startError);
      }

      if (production.lhs === sigma) {
        continue;
      }

      if (production.rhs.length === 0) {
        return fail(
          production,
          "En FNG, un no terminal no puede producir λ."
        );
      }

      if (FCBien.isN(production.rhs[0], sigma)) {
        return fail(
          production,
          "En FNG, toda producción de un no terminal debe empezar con un terminal."
        );
      }
    }

    return ok("La gramática está en forma estándar de Greibach.");
  }

  return {
    validateWellFormed: validateWellFormed,
    validateCNF: validateCNF,
    validateGNF: validateGNF,
  };
});
