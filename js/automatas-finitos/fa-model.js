/**
 * Modelo compartido de autómata finito (AEF / AEF-λ).
 *
 *   M = (Q, S, P, I, F)
 *   P: Q × (S ∪ {λ}) → ℘(Q)
 *
 * La función de transición se guarda en un Map con clave `estado + "\0" +
 * símbolo`; cada valor es la lista de destinos en el orden en que aparecieron
 * en la entrada. Q y S conservan también su orden de aparición: las tablas y
 * las líneas de λ-clausura se muestran en ese orden.
 *
 * No conoce el DOM ni el formato de texto: el parser vive en fa-parser.js.
 *
 * Se expone como módulo UMD: window.FA / require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.FA = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const LAMBDA = "λ";

  function key(state, symbol) {
    return state + "\u0000" + symbol;
  }

  function createModel() {
    return {
      Q: [],
      Sigma: [],
      delta: new Map(),
      I: [],
      F: [],
    };
  }

  function addState(model, state) {
    if (state !== undefined && state !== null && model.Q.indexOf(state) === -1) {
      model.Q.push(state);
    }
    return model;
  }

  function addSymbol(model, symbol) {
    if (
      symbol !== LAMBDA &&
      symbol !== undefined &&
      symbol !== null &&
      model.Sigma.indexOf(symbol) === -1
    ) {
      model.Sigma.push(symbol);
    }
    return model;
  }

  function addTransition(model, from, symbol, to) {
    addState(model, from);
    addState(model, to);
    addSymbol(model, symbol);

    const transitionKey = key(from, symbol);
    let destinations = model.delta.get(transitionKey);
    if (!destinations) {
      destinations = [];
      model.delta.set(transitionKey, destinations);
    }
    if (destinations.indexOf(to) === -1) {
      destinations.push(to);
    }
    return model;
  }

  function destinations(model, state, symbol) {
    const found = model.delta.get(key(state, symbol));
    return found ? found.slice() : [];
  }

  function hasTransitions(model, state, symbol) {
    return destinations(model, state, symbol).length > 0;
  }

  /** Orden de los estados: Q (aparición) y, para desconocidos, alfabético. */
  function compareStates(model, a, b) {
    const indexA = model.Q.indexOf(a);
    const indexB = model.Q.indexOf(b);
    if (indexA !== -1 && indexB !== -1) {
      return indexA - indexB;
    }
    if (indexA !== -1) {
      return -1;
    }
    if (indexB !== -1) {
      return 1;
    }
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function sortStates(model, states) {
    const unique = [];
    (states || []).forEach(function (state) {
      if (unique.indexOf(state) === -1) {
        unique.push(state);
      }
    });
    return unique.sort(function (a, b) {
      return compareStates(model, a, b);
    });
  }

  function unionStates(model, groups) {
    const result = [];
    (groups || []).forEach(function (group) {
      (group || []).forEach(function (state) {
        if (result.indexOf(state) === -1) {
          result.push(state);
        }
      });
    });
    return sortStates(model, result);
  }

  /** λ-clausura de un estado, como lista ordenada por Q. */
  function closure(model, state) {
    const seen = new Set();
    const pending = [state];

    while (pending.length > 0) {
      const current = pending.pop();
      if (seen.has(current)) {
        continue;
      }
      seen.add(current);
      destinations(model, current, LAMBDA).forEach(function (target) {
        if (!seen.has(target)) {
          pending.push(target);
        }
      });
    }

    return sortStates(model, Array.from(seen));
  }

  /** λ-clausura de un conjunto: unión de las clausuras de sus estados. */
  function closureOfSet(model, states) {
    return unionStates(
      model,
      (states || []).map(function (state) {
        return closure(model, state);
      })
    );
  }

  /** ¿La entrada es aceptada por el AEF (con o sin transiciones λ)? */
  function accepts(model, input) {
    let current = new Set(closureOfSet(model, model.I));

    for (let index = 0; index < input.length; index++) {
      const symbol = input.charAt(index);
      const next = new Set();

      current.forEach(function (state) {
        destinations(model, state, symbol).forEach(function (target) {
          closure(model, target).forEach(function (reachable) {
            next.add(reachable);
          });
        });
      });

      if (next.size === 0) {
        return false;
      }
      current = next;
    }

    return Array.from(current).some(function (state) {
      return model.F.indexOf(state) !== -1;
    });
  }

  /** Lista [{ state, symbol, destinations }] en el orden del Map. */
  function transitions(model) {
    const list = [];
    model.delta.forEach(function (destinationsList, transitionKey) {
      const separator = transitionKey.indexOf("\u0000");
      list.push({
        state: transitionKey.slice(0, separator),
        symbol: transitionKey.slice(separator + 1),
        destinations: destinationsList.slice(),
      });
    });
    return list;
  }

  return {
    LAMBDA: LAMBDA,
    key: key,
    createModel: createModel,
    addState: addState,
    addSymbol: addSymbol,
    addTransition: addTransition,
    destinations: destinations,
    hasTransitions: hasTransitions,
    compareStates: compareStates,
    sortStates: sortStates,
    unionStates: unionStates,
    closure: closure,
    closureOfSet: closureOfSet,
    accepts: accepts,
    transitions: transitions,
  };
});
