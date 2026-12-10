/**
 * fsm-model.js
 * -----------------------------------------------------------------------
 * Modelo puro de máquinas de estados finitos con salida:
 *
 *   - aceptor: AEF determinístico; los estados finales llevan la salida 1.
 *   - moore:   la salida está asociada al estado (h(q)).
 *   - mealy:   la salida está asociada a la transición (g(q, s)).
 *
 * No conoce el DOM ni Cytoscape. Devuelve tablas y validaciones como datos
 * para que el render y el algoritmo de reducción trabajen por separado.
 *
 * Se expone como módulo UMD: window.FSMModel / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.FSMModel = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const TIPOS = ["aceptor", "moore", "mealy"];
  const ESTADO_PATTERN = /^[A-Za-z0-9]+$/;
  const SIMBOLO_PATTERN = /^[A-Za-z0-9]$/;
  const TRAP_STATE = "∅";
  const MAX_ESTADOS_AVISO = 100;

  function createModel(tipo) {
    return {
      tipo: TIPOS.indexOf(tipo) !== -1 ? tipo : "aceptor",
      estados: [],
      inicial: null,
      finales: [],
      transiciones: [],
    };
  }

  function cloneModel(model) {
    const source = model || {};
    return {
      tipo: source.tipo,
      estados: (source.estados || []).map(function (estado) {
        return { id: estado.id, salida: estado.salida };
      }),
      inicial: source.inicial != null ? source.inicial : null,
      finales: (source.finales || []).slice(),
      transiciones: (source.transiciones || []).map(function (transition) {
        return {
          de: transition.de,
          a: transition.a,
          entrada: transition.entrada,
          salida: transition.salida,
        };
      }),
    };
  }

  function stateIndex(model, id) {
    for (let index = 0; index < model.estados.length; index++) {
      if (model.estados[index].id === id) {
        return index;
      }
    }
    return -1;
  }

  function getState(model, id) {
    const index = stateIndex(model, id);
    return index === -1 ? null : model.estados[index];
  }

  function hasState(model, id) {
    return stateIndex(model, id) !== -1;
  }

  function initialIds(model) {
    if (Array.isArray(model.iniciales) && model.iniciales.length > 0) {
      const unique = [];
      model.iniciales.forEach(function (id) {
        if (unique.indexOf(id) === -1) {
          unique.push(id);
        }
      });
      return unique;
    }
    return model.inicial != null ? [model.inicial] : [];
  }

  function setInitial(model, id) {
    model.inicial = id == null ? null : id;
    delete model.iniciales;
    return model;
  }

  function addState(model, id, salida) {
    if (hasState(model, id)) {
      if (salida !== undefined) {
        getState(model, id).salida = salida;
      }
      return getState(model, id);
    }
    const estado = { id: id };
    if (salida !== undefined) {
      estado.salida = salida;
    }
    model.estados.push(estado);
    return estado;
  }

  function removeState(model, id) {
    model.estados = model.estados.filter(function (estado) {
      return estado.id !== id;
    });
    model.finales = (model.finales || []).filter(function (finalId) {
      return finalId !== id;
    });
    model.transiciones = (model.transiciones || []).filter(function (transition) {
      return transition.de !== id && transition.a !== id;
    });
    if (model.inicial === id) {
      model.inicial = null;
    }
    if (Array.isArray(model.iniciales)) {
      model.iniciales = model.iniciales.filter(function (initialId) {
        return initialId !== id;
      });
    }
    return model;
  }

  function setStateOutput(model, id, salida) {
    const estado = getState(model, id);
    if (!estado) {
      throw new Error('No existe el estado "' + id + '".');
    }
    estado.salida = salida;
    return estado;
  }

  function toggleFinal(model, id, forceValue) {
    const finales = model.finales || (model.finales = []);
    const position = finales.indexOf(id);
    const shouldBeFinal =
      forceValue != null ? !!forceValue : position === -1;
    if (shouldBeFinal && position === -1) {
      finales.push(id);
    } else if (!shouldBeFinal && position !== -1) {
      finales.splice(position, 1);
    }
    return shouldBeFinal;
  }

  function addTransition(model, transition) {
    const next = {
      de: transition.de,
      a: transition.a,
      entrada: transition.entrada,
    };
    if (transition.salida !== undefined) {
      next.salida = transition.salida;
    }
    model.transiciones.push(next);
    return next;
  }

  function removeTransition(model, predicate) {
    const before = model.transiciones.length;
    model.transiciones = model.transiciones.filter(function (transition, index) {
      return !predicate(transition, index);
    });
    return before !== model.transiciones.length;
  }

  function transitionsFrom(model, stateId) {
    return (model.transiciones || []).filter(function (transition) {
      return transition.de === stateId;
    });
  }

  function transitionsFor(model, stateId, entrada) {
    return (model.transiciones || []).filter(function (transition) {
      return transition.de === stateId && transition.entrada === entrada;
    });
  }

  function transitionFor(model, stateId, entrada) {
    const found = transitionsFor(model, stateId, entrada);
    return found.length > 0 ? found[0] : null;
  }

  function alphabet(model) {
    const symbols = [];
    (model.transiciones || []).forEach(function (transition) {
      if (
        transition.entrada !== undefined &&
        transition.entrada !== null &&
        transition.entrada !== "" &&
        symbols.indexOf(transition.entrada) === -1
      ) {
        symbols.push(transition.entrada);
      }
    });
    return symbols.sort(function (a, b) {
      return a < b ? -1 : a > b ? 1 : 0;
    });
  }

  function isFinal(model, id) {
    return (model.finales || []).indexOf(id) !== -1;
  }

  function missingPairs(model, symbols) {
    const missing = [];
    (model.estados || []).forEach(function (estado) {
      (symbols || []).forEach(function (symbol) {
        if (transitionsFor(model, estado.id, symbol).length === 0) {
          missing.push({ estado: estado.id, entrada: symbol });
        }
      });
    });
    return missing;
  }

  function duplicatePairs(model) {
    const seen = new Map();
    const duplicates = [];
    (model.transiciones || []).forEach(function (transition) {
      const key = transition.de + "\u0000" + transition.entrada;
      const count = (seen.get(key) || 0) + 1;
      seen.set(key, count);
      if (count === 2) {
        duplicates.push({
          estado: transition.de,
          entrada: transition.entrada,
        });
      }
    });
    return duplicates;
  }

  function formatPairList(pairs) {
    return pairs
      .map(function (pair) {
        return "(" + pair.estado + ", " + pair.entrada + ")";
      })
      .join(", ");
  }

  function validate(model) {
    const errors = [];
    const warnings = [];
    const source = model || {};

    if (TIPOS.indexOf(source.tipo) === -1) {
      errors.push(
        'El tipo de máquina "' +
          source.tipo +
          '" no es válido: usá aceptor, moore o mealy.'
      );
      return { ok: false, errors: errors, warnings: warnings, alphabet: [] };
    }

    if (!Array.isArray(source.estados)) {
      errors.push("La máquina no tiene una lista de estados válida.");
      return { ok: false, errors: errors, warnings: warnings, alphabet: [] };
    }

    if (source.estados.length === 0) {
      errors.push("La máquina no tiene estados: agregá al menos uno.");
    }

    if (source.estados.length > MAX_ESTADOS_AVISO) {
      warnings.push(
        "La máquina tiene más de " +
          MAX_ESTADOS_AVISO +
          " estados; la reducción puede ser lenta."
      );
    }

    const ids = new Set();
    source.estados.forEach(function (estado) {
      if (!estado || typeof estado.id !== "string" || estado.id.trim() === "") {
        errors.push("Hay un estado sin identificador.");
        return;
      }
      if (
        estado.id !== TRAP_STATE &&
        !ESTADO_PATTERN.test(estado.id)
      ) {
        errors.push(
          'El estado "' +
            estado.id +
            '" no es válido: usá identificadores alfanuméricos.'
        );
      }
      if (ids.has(estado.id)) {
        errors.push('El estado "' + estado.id + '" está repetido.');
      }
      ids.add(estado.id);
    });

    const initials = initialIds(source);
    if (initials.length === 0) {
      errors.push(
        "La máquina no tiene estado inicial: marcá uno con «Inicial»."
      );
    } else if (initials.length > 1) {
      if (source.tipo === "aceptor") {
        errors.push(
          "El aceptor es no determinístico: tiene varios estados iniciales. " +
            "Convertilo primero a AEFD con el simulador AEFND → AEFD."
        );
      } else {
        errors.push(
          "La máquina tiene varios estados iniciales: dejá uno solo."
        );
      }
    } else if (!hasState(source, initials[0])) {
      errors.push(
        'El estado inicial "' + initials[0] + '" no existe en la máquina.'
      );
    }

    (source.finales || []).forEach(function (id) {
      if (!hasState(source, id)) {
        errors.push('El estado final "' + id + '" no existe en la máquina.');
      }
    });

    if (source.tipo !== "aceptor" && (source.finales || []).length > 0) {
      warnings.push(
        "Los estados finales sólo se usan en aceptores; se ignoran para este tipo."
      );
    }

    if (!Array.isArray(source.transiciones)) {
      errors.push("La máquina no tiene una lista de transiciones válida.");
      return { ok: false, errors: errors, warnings: warnings, alphabet: [] };
    }

    if (source.transiciones.length === 0) {
      errors.push(
        "La máquina no tiene transiciones: definí al menos una para inferir el alfabeto."
      );
    }

    source.transiciones.forEach(function (transition) {
      if (!transition || !hasState(source, transition.de)) {
        errors.push(
          'Hay una transición desde un estado inexistente "' +
            (transition && transition.de) +
            '".'
        );
        return;
      }
      if (!hasState(source, transition.a)) {
        errors.push(
          'Hay una transición hacia un estado inexistente "' +
            transition.a +
            '".'
        );
      }
      if (
        typeof transition.entrada !== "string" ||
        !SIMBOLO_PATTERN.test(transition.entrada)
      ) {
        errors.push(
          'La entrada "' +
            transition.entrada +
            '" no es válida: debe ser un solo carácter alfanumérico.'
        );
      }
      if (
        source.tipo === "mealy" &&
        (typeof transition.salida !== "string" ||
          !SIMBOLO_PATTERN.test(transition.salida))
      ) {
        errors.push(
          "La transición " +
            transition.de +
            " –" +
            transition.entrada +
            "→ " +
            transition.a +
            " no tiene una salida válida (un carácter alfanumérico)."
        );
      }
    });

    if (source.tipo === "moore") {
      source.estados.forEach(function (estado) {
        if (
          typeof estado.salida !== "string" ||
          !SIMBOLO_PATTERN.test(estado.salida)
        ) {
          errors.push(
            'El estado "' +
              estado.id +
              '" no tiene una salida válida (un carácter alfanumérico).'
          );
        }
      });
    }

    const symbols = alphabet(source);

    if (symbols.length === 0 && source.transiciones.length > 0) {
      errors.push(
        "No se pudo inferir el alfabeto: revisá las entradas de las transiciones."
      );
    }

    const duplicates = duplicatePairs(source);
    if (duplicates.length > 0) {
      if (source.tipo === "aceptor") {
        errors.push(
          "El aceptor es no determinístico: hay varias transiciones para " +
            formatPairList(duplicates) +
            ". Convertilo primero a AEFD con el simulador AEFND → AEFD."
        );
      } else {
        errors.push(
          "Hay más de una transición para " +
            formatPairList(duplicates) +
            "."
        );
      }
    }

    if (
      (source.tipo === "moore" || source.tipo === "mealy") &&
      symbols.length > 0
    ) {
      const missing = missingPairs(source, symbols);
      if (missing.length > 0) {
        errors.push(
          "La máquina está incompleta: faltan las transiciones " +
            formatPairList(missing) +
            "."
        );
      }
    }

    return {
      ok: errors.length === 0,
      errors: errors,
      warnings: warnings,
      alphabet: symbols,
    };
  }

  function buildTable(model) {
    const symbols = alphabet(model);
    const headers = ["Estado"].concat(symbols);
    let extraHeader = null;

    if (model.tipo === "moore") {
      extraHeader = "Salida";
      headers.push(extraHeader);
    } else if (model.tipo === "aceptor") {
      extraHeader = "F";
      headers.push(extraHeader);
    }

    const rows = (model.estados || []).map(function (estado) {
      const cells = symbols.map(function (symbol) {
        const transition = transitionFor(model, estado.id, symbol);
        let text = transition ? transition.a : "—";
        if (transition && model.tipo === "mealy") {
          text =
            transition.a +
            "/" +
            (transition.salida != null ? transition.salida : "?");
        }
        return {
          entrada: symbol,
          destino: transition ? transition.a : null,
          salida: transition ? transition.salida : null,
          text: text,
        };
      });

      return {
        estado: estado.id,
        cells: cells,
        salida: estado.salida != null ? estado.salida : "",
        final: isFinal(model, estado.id),
      };
    });

    return {
      tipo: model.tipo,
      alphabet: symbols,
      headers: headers,
      extraHeader: extraHeader,
      rows: rows,
      estadoFinal: function (row) {
        return row.final;
      },
    };
  }

  function formatTransition(transition) {
    let text =
      transition.de + " –" + transition.entrada + "→ " + transition.a;
    if (transition.salida != null) {
      text += "/" + transition.salida;
    }
    return text;
  }

  return {
    TIPOS: TIPOS,
    TRAP_STATE: TRAP_STATE,
    MAX_ESTADOS_AVISO: MAX_ESTADOS_AVISO,
    ESTADO_PATTERN: ESTADO_PATTERN,
    SIMBOLO_PATTERN: SIMBOLO_PATTERN,
    createModel: createModel,
    cloneModel: cloneModel,
    stateIndex: stateIndex,
    getState: getState,
    hasState: hasState,
    initialIds: initialIds,
    setInitial: setInitial,
    addState: addState,
    removeState: removeState,
    setStateOutput: setStateOutput,
    toggleFinal: toggleFinal,
    addTransition: addTransition,
    removeTransition: removeTransition,
    transitionsFrom: transitionsFrom,
    transitionsFor: transitionsFor,
    transitionFor: transitionFor,
    alphabet: alphabet,
    isFinal: isFinal,
    missingPairs: missingPairs,
    duplicatePairs: duplicatePairs,
    formatPairList: formatPairList,
    validate: validate,
    buildTable: buildTable,
    formatTransition: formatTransition,
  };
});
