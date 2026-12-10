/**
 * Orquestador de las formas canónicas.
 *
 * Recibe una gramática (objeto parseado o texto) y devuelve:
 *
 *   {
 *     camino: "normal" | "standard",
 *     steps: [{ id, numero, titulo, fuente, aplica, motivoNoAplica,
 *               antes, despues, agregadas, eliminadas, detalle }],
 *     checkpoint,        // "Gramática bien conformada" tras el paso 4
 *     grammar,           // gramática resultante
 *     resultText,
 *     validation,        // veredicto FNC/FNG
 *     veredicto,
 *     warnings, errors,
 *     emptyLanguage
 *   }
 *
 * Los pasos que no corresponden conservan la gramática y llevan su motivo.
 * Lógica pura, sin DOM.  Se expone como módulo UMD:
 * window.FCPipeline / require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("../gramaticas-libres-contexto/cfg-grammar.js"),
      require("./fc-bien.js"),
      require("./fc-normal.js"),
      require("./fc-standard.js"),
      require("./fc-validate.js")
    );
  } else {
    root.FCPipeline = factory(
      root.CFG,
      root.FCBien,
      root.FCNormal,
      root.FCStandard,
      root.FCValidate
    );
  }
})(typeof self !== "undefined" ? self : this, function (
  CFG,
  FCBien,
  FCNormal,
  FCStandard,
  FCValidate
) {
  "use strict";

  const COMMON_STEPS = {
    lambda: {
      id: "lambda",
      numero: 1,
      titulo: "Eliminar producciones λ",
      fuente: "II.2.2.6",
    },
    sigma: {
      id: "sigma",
      numero: 2,
      titulo: "Expandir las producciones de Σ",
      fuente: "Prop. 2 (expansión)",
    },
    nongen: {
      id: "nongen",
      numero: 3,
      titulo: "Eliminar producciones no generativas",
      fuente: "II.2.2.4",
    },
    useless: {
      id: "useless",
      numero: 4,
      titulo: "Eliminar producciones inútiles",
      fuente: "II.2.2.3",
    },
  };

  const PATH_STEPS = {
    normal: {
      long: {
        id: "long",
        numero: 5,
        titulo: "Expandir producciones largas",
        fuente: "3.2, parte 1",
      },
      terminals: {
        id: "terminals",
        numero: 6,
        titulo: "Reemplazar terminales en producciones mixtas",
        fuente: "3.2, parte 2",
      },
    },
    standard: {
      left: {
        id: "left",
        numero: 5,
        titulo: "Eliminar recursión por izquierda",
        fuente: "3.3.2",
      },
      subst: {
        id: "subst",
        numero: 6,
        titulo: "Sustituir handles no terminales",
        fuente: "3.3.1",
      },
    },
  };

  function buildStep(meta, before, after, outcome) {
    const applied = !!outcome.aplica;
    const finalGrammar = applied ? after : before;
    const diff = FCBien.diffProductions(before.P, finalGrammar.P);

    return {
      id: meta.id,
      numero: meta.numero,
      titulo: meta.titulo,
      fuente: meta.fuente,
      aplica: applied,
      motivoNoAplica: applied ? null : outcome.motivo,
      antes: before.P.map(FCBien.cloneProduction),
      despues: finalGrammar.P.map(FCBien.cloneProduction),
      agregadas: diff.agregadas,
      eliminadas: diff.eliminadas,
      detalle: outcome.detalle || null,
      error: outcome.error || null,
      warning: null,
    };
  }

  function pushStep(steps, meta, before, after, outcome) {
    const step = buildStep(meta, before, after, outcome);
    steps.push(step);
    return step;
  }

  function pushNotApplicable(steps, meta, grammar, motivo) {
    return pushStep(steps, meta, grammar, grammar, {
      aplica: false,
      motivo: motivo,
      detalle: null,
    });
  }

  function analyze(input, options) {
    const config = options || {};
    const path = config.path === "standard" ? "standard" : "normal";
    const complete = !!config.completeBienConformada;

    const warnings = [];
    const errors = [];
    const steps = [];

    let grammar;

    if (typeof input === "string") {
      const parsed = CFG.parse(input);
      if (!parsed.ok) {
        return {
          ok: false,
          camino: path,
          steps: [],
          checkpoint: null,
          grammar: null,
          resultText: "",
          validation: null,
          veredicto: "",
          warnings: parsed.warnings || [],
          errors: parsed.errors || [],
          emptyLanguage: false,
          truncated: false,
        };
      }
      grammar = FCBien.fromParsed(parsed);
    } else {
      grammar = FCBien.normalizeGrammar(
        (input && input.P) || [],
        (input && input.sigma) || FCBien.START
      );
    }

    if (grammar.P.length === 0) {
      return {
        ok: false,
        camino: path,
        steps: [],
        checkpoint: null,
        grammar: grammar,
        resultText: "",
        validation: null,
        veredicto: "",
        warnings: warnings,
        errors: [
          {
            line: 0,
            message: "La gramática está vacía: no hay producciones para transformar.",
          },
        ],
        emptyLanguage: true,
        truncated: false,
      };
    }

    let stopped = false;
    let truncated = false;

    function run(meta, operation) {
      if (stopped) {
        return false;
      }

      const before = grammar;
      const outcome = operation(before);

      if (outcome.error) {
        errors.push(outcome.error);
        const step = pushStep(steps, meta, before, before, {
          aplica: outcome.aplica,
          motivo: outcome.motivo,
          detalle: null,
          error: outcome.error,
        });
        step.warning =
          "El paso no pudo completarse; se conserva la gramática anterior.";
        stopped = true;
        return false;
      }

      grammar = outcome.grammar;
      const step = pushStep(steps, meta, before, grammar, outcome);
      const limit = FCBien.checkLimit(grammar);

      if (limit) {
        step.warning = limit.message;
        warnings.push(limit.message);
        truncated = true;
        stopped = true;
        return false;
      }

      return true;
    }

    run(COMMON_STEPS.lambda, FCBien.eliminateLambda);
    run(COMMON_STEPS.sigma, FCBien.expandSigma);
    run(COMMON_STEPS.nongen, function (current) {
      return FCBien.eliminateNongen(current, {
        mode: path,
        complete: complete,
      });
    });
    run(COMMON_STEPS.useless, FCBien.eliminateUseless);

    const checkpoint = FCValidate.validateWellFormed(grammar);
    const uselessStep = steps.filter(function (step) {
      return step.id === "useless";
    })[0];
    const emptyLanguage = !!(
      (uselessStep &&
        uselessStep.detalle &&
        uselessStep.detalle.emptyLanguage) ||
      grammar.P.length === 0
    );

    if (emptyLanguage) {
      warnings.push(
        "Σ no es productiva: L(G) = ∅. No existe forma normal ni estándar para esta gramática."
      );
    }

    if (!stopped && !emptyLanguage) {
      if (path === "normal") {
        run(PATH_STEPS.normal.long, FCNormal.expandLong);
        run(PATH_STEPS.normal.terminals, FCNormal.replaceMixedTerminals);
      } else {
        run(PATH_STEPS.standard.left, FCStandard.eliminateLeftRecursion);
        run(PATH_STEPS.standard.subst, FCStandard.substituteHandles);
      }
    } else if (!stopped && emptyLanguage) {
      const remaining =
        path === "normal"
          ? [PATH_STEPS.normal.long, PATH_STEPS.normal.terminals]
          : [PATH_STEPS.standard.left, PATH_STEPS.standard.subst];

      remaining.forEach(function (meta) {
        pushNotApplicable(
          steps,
          meta,
          grammar,
          "L(G) = ∅: no hay forma canónica que calcular."
        );
      });
    }

    let validation;
    if (path === "normal") {
      validation = FCValidate.validateCNF(grammar);
    } else {
      validation = FCValidate.validateGNF(grammar);
    }

    const nombreForma =
      path === "normal" ? "forma normal de Chomsky" : "forma estándar de Greibach";

    let veredicto;
    if (emptyLanguage) {
      veredicto = "No hay forma canónica: L(G) = ∅.";
    } else if (validation.ok) {
      veredicto = "✓ La gramática está en " + nombreForma + ".";
    } else {
      veredicto =
        "✗ La gramática no está en " +
        nombreForma +
        ": " +
        validation.message;
    }

    return {
      ok: errors.length === 0,
      camino: path,
      steps: steps,
      checkpoint: checkpoint,
      grammar: grammar,
      resultText: FCBien.formatGrammar(grammar.P),
      validation: validation,
      veredicto: veredicto,
      warnings: warnings,
      errors: errors,
      emptyLanguage: emptyLanguage,
      truncated: truncated,
    };
  }

  return {
    analyze: analyze,
    COMMON_STEPS: COMMON_STEPS,
    PATH_STEPS: PATH_STEPS,
  };
});
