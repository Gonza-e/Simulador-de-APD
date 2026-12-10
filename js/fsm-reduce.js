/**
 * fsm-reduce.js
 * -----------------------------------------------------------------------
 * Algoritmo PURO de reducción de máquinas de estados finitos (Mealy,
 * Moore y aceptores determinísticos), siguiendo el apunte 5.4 / 5.5 y la
 * resolución manual de la cátedra.
 *
 * No conoce el DOM: devuelve el resultado y la traza como DATOS.
 *
 *   - Paso 0: los aceptores incompletos se completan con un estado trampa.
 *   - Particiones P1, P2, … con bloques numerados y el código de cada
 *     estado (números de bloque de sus sucesores, en orden de símbolos).
 *   - Nombres de bloque (unitario conserva el nombre; múltiple usa
 *     X, Y, Z, W, V, U, T…).
 *   - Tabla de reemplazo con las filas repetidas marcadas.
 *   - Estados inaccesibles calculados sobre los bloques finales.
 *   - Máquina reducida y bandera "ya reducida".
 *
 * Se expone como módulo UMD: window.FSMReduce / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./fsm-model.js"));
  } else {
    root.FSMReduce = factory(root.FSMModel);
  }
})(typeof self !== "undefined" ? self : this, function (FSMModel) {
  "use strict";

  const NAME_POOL = "XYZWVUTSRQPONMLKJIHGFEDCBA".split("");

  function setText(states) {
    return "{" + states.join(",") + "}";
  }

  function makeLookup(model) {
    const index = new Map();
    (model.transiciones || []).forEach(function (transition) {
      index.set(
        transition.de + "\u0000" + transition.entrada,
        transition
      );
    });
    return function lookup(state, symbol) {
      return index.get(state + "\u0000" + symbol) || null;
    };
  }

  function blockMap(partition) {
    const map = new Map();
    partition.blocks.forEach(function (block) {
      block.states.forEach(function (state) {
        map.set(state, block.number);
      });
    });
    return map;
  }

  function p1LegendValue(tipo, model, estado, symbols, lookup) {
    if (tipo === "mealy") {
      return symbols
        .map(function (symbol) {
          const transition = lookup(estado.id, symbol);
          return transition && transition.salida != null
            ? transition.salida
            : "?";
        })
        .join("");
    }
    if (tipo === "moore") {
      return estado.salida != null ? estado.salida : "?";
    }
    return FSMModel.isFinal(model, estado.id) ? "1" : "0";
  }

  function legendText(tipo, value) {
    if (tipo === "aceptor") {
      return value === "1" ? "final" : "no final";
    }
    return "salida " + value;
  }

  function buildP1(model, tipo, symbols, lookup) {
    const blocks = [];
    const byKey = new Map();

    model.estados.forEach(function (estado) {
      const key = p1LegendValue(tipo, model, estado, symbols, lookup);
      let block = byKey.get(key);
      if (!block) {
        block = { number: blocks.length + 1, states: [], key: key };
        byKey.set(key, block);
        blocks.push(block);
      }
      block.states.push(estado.id);
    });

    const legend = blocks.map(function (block) {
      return {
        number: block.number,
        code: block.key,
        text: legendText(tipo, block.key),
      };
    });

    return { blocks: blocks, legend: legend };
  }

  function computeCodes(model, partition, symbols, lookup) {
    const blockOf = blockMap(partition);
    const codes = {};

    model.estados.forEach(function (estado) {
      const values = symbols.map(function (symbol) {
        const transition = lookup(estado.id, symbol);
        return transition ? blockOf.get(transition.a) : 0;
      });
      codes[estado.id] = {
        values: values,
        text: values.join(""),
      };
    });

    return codes;
  }

  function refine(partition, codes) {
    const next = [];
    partition.blocks.forEach(function (block) {
      const subgroups = new Map();
      block.states.forEach(function (state) {
        const code = codes[state];
        const key = code.values.join("\u0000");
        let subgroup = subgroups.get(key);
        if (!subgroup) {
          subgroup = { number: next.length + 1, states: [] };
          subgroups.set(key, subgroup);
          next.push(subgroup);
        }
        subgroup.states.push(state);
      });
    });
    return next;
  }

  function completeAceptor(model) {
    const working = FSMModel.cloneModel(model);
    const symbols = FSMModel.alphabet(working);
    const missing = FSMModel.missingPairs(working, symbols);

    if (missing.length === 0) {
      return {
        model: working,
        step: {
          applied: false,
          trapName: null,
          missing: [],
          addedTransitions: [],
          message: "No se aplica: el aceptor ya es completo.",
        },
      };
    }

    let trapName = FSMModel.TRAP_STATE;
    let suffix = 2;
    while (FSMModel.hasState(working, trapName)) {
      trapName = FSMModel.TRAP_STATE + suffix;
      suffix++;
    }

    FSMModel.addState(working, trapName);

    const added = [];
    missing.forEach(function (pair) {
      const transition = {
        de: pair.estado,
        a: trapName,
        entrada: pair.entrada,
      };
      FSMModel.addTransition(working, transition);
      added.push(transition);
    });
    symbols.forEach(function (symbol) {
      const transition = { de: trapName, a: trapName, entrada: symbol };
      FSMModel.addTransition(working, transition);
      added.push(transition);
    });

    return {
      model: working,
      step: {
        applied: true,
        trapName: trapName,
        missing: missing,
        addedTransitions: added,
        message:
          "Se agregó el estado trampa " +
          trapName +
          " y las transiciones faltantes.",
      },
    };
  }

  function noTrapStep() {
    return {
      applied: false,
      trapName: null,
      missing: [],
      addedTransitions: [],
      message:
        "No se aplica: el paso 0 sólo completa aceptores incompletos.",
    };
  }

  function assignNames(working, partition) {
    const used = new Set();
    working.estados.forEach(function (estado) {
      used.add(estado.id);
    });

    let poolIndex = 0;
    function nextFreeName() {
      while (poolIndex < NAME_POOL.length) {
        const candidate = NAME_POOL[poolIndex];
        poolIndex++;
        if (!used.has(candidate)) {
          used.add(candidate);
          return candidate;
        }
      }
      let suffix = 1;
      while (used.has("X" + suffix)) {
        suffix++;
      }
      const candidate = "X" + suffix;
      used.add(candidate);
      return candidate;
    }

    const names = new Map();
    const blockNames = [];

    partition.blocks.forEach(function (block) {
      const name =
        block.states.length === 1 ? block.states[0] : nextFreeName();
      names.set(block.number, name);
      blockNames.push({
        number: block.number,
        name: name,
        states: block.states.slice(),
        merged: block.states.length > 1,
      });
    });

    return { names: names, blockNames: blockNames };
  }

  function buildReplacementRows(
    working,
    tipo,
    symbols,
    lookup,
    partition,
    names
  ) {
    const blockOf = blockMap(partition);
    const rows = [];

    working.estados.forEach(function (estado) {
      const blockNumber = blockOf.get(estado.id);
      const name = names.get(blockNumber);
      const block = partition.blocks.filter(function (candidate) {
        return candidate.number === blockNumber;
      })[0];
      const merged = block.states.length > 1;
      const duplicated = merged && block.states[0] !== estado.id;

      const cells = symbols.map(function (symbol) {
        const transition = lookup(estado.id, symbol);
        const destino = transition
          ? names.get(blockOf.get(transition.a))
          : "—";
        let text = destino;
        if (tipo === "mealy") {
          text =
            destino +
            "/" +
            (transition && transition.salida != null
              ? transition.salida
              : "?");
        }
        return {
          entrada: symbol,
          destino: destino,
          salida: transition ? transition.salida : null,
          text: text,
        };
      });

      rows.push({
        state: estado.id,
        label: merged ? name + "(" + estado.id + ")" : name,
        name: name,
        blockNumber: blockNumber,
        merged: merged,
        duplicated: duplicated,
        cells: cells,
        salida: estado.salida != null ? estado.salida : "",
        final: FSMModel.isFinal(working, estado.id),
      });
    });

    return rows;
  }

  function blockAdjacency(working, symbols, lookup, blockOf) {
    const transitions = new Map();
    const adjacency = new Map();

    working.estados.forEach(function (estado) {
      const blockNumber = blockOf.get(estado.id);
      if (transitions.has(blockNumber)) {
        return;
      }

      const list = symbols.map(function (symbol) {
        const transition = lookup(estado.id, symbol);
        return {
          entrada: symbol,
          destinoBlock: transition ? blockOf.get(transition.a) : null,
          salida: transition ? transition.salida : null,
        };
      });

      transitions.set(blockNumber, list);
      const neighbours = new Set();
      list.forEach(function (item) {
        if (item.destinoBlock != null) {
          neighbours.add(item.destinoBlock);
        }
      });
      adjacency.set(blockNumber, neighbours);
    });

    return { transitions: transitions, adjacency: adjacency };
  }

  function reachableBlocks(initialBlock, adjacency) {
    const reachable = new Set();
    if (initialBlock == null) {
      return reachable;
    }
    reachable.add(initialBlock);
    const queue = [initialBlock];
    while (queue.length > 0) {
      const current = queue.shift();
      const neighbours = adjacency.get(current) || new Set();
      neighbours.forEach(function (next) {
        if (!reachable.has(next)) {
          reachable.add(next);
          queue.push(next);
        }
      });
    }
    return reachable;
  }

  function reduce(model) {
    const validation = FSMModel.validate(model);
    if (!validation.ok) {
      return {
        ok: false,
        errors: validation.errors,
        warnings: validation.warnings,
        alphabet: validation.alphabet,
      };
    }

    const tipo = model.tipo;
    const original = FSMModel.cloneModel(model);
    const originalTable = FSMModel.buildTable(original);

    let working;
    let trapStep;
    if (tipo === "aceptor") {
      const completed = completeAceptor(original);
      working = completed.model;
      trapStep = completed.step;
    } else {
      working = FSMModel.cloneModel(original);
      trapStep = noTrapStep();
    }

    const symbols = FSMModel.alphabet(working);
    const lookup = makeLookup(working);

    // ---- Particiones -------------------------------------------------
    const first = buildP1(working, tipo, symbols, lookup);
    let current = {
      index: 1,
      blocks: first.blocks,
      legend: first.legend,
      codes: null,
    };
    current.codes = computeCodes(working, current, symbols, lookup);

    const partitions = [current];
    let stableLine = "";

    for (;;) {
      const nextBlocks = refine(current, current.codes);
      if (nextBlocks.length === current.blocks.length) {
        stableLine =
          "P" + (partitions.length + 1) + " = P" + partitions.length;
        break;
      }
      const next = {
        index: partitions.length + 1,
        blocks: nextBlocks,
        legend: null,
        codes: null,
      };
      next.codes = computeCodes(working, next, symbols, lookup);
      partitions.push(next);
      current = next;
    }

    const finalPartition = current;

    // ---- Nombres -----------------------------------------------------
    const named = assignNames(working, finalPartition);
    const names = named.names;
    const blockNames = named.blockNames;
    const mergedBlocks = blockNames.filter(function (block) {
      return block.merged;
    });
    const replacementNotes = mergedBlocks.map(function (block) {
      return "agrupo " + setText(block.states) + " = " + block.name;
    });

    const replacementRows = buildReplacementRows(
      working,
      tipo,
      symbols,
      lookup,
      finalPartition,
      names
    );

    // ---- Inaccesibles y máquina reducida -----------------------------
    const finalBlockOf = blockMap(finalPartition);
    const graph = blockAdjacency(working, symbols, lookup, finalBlockOf);
    const initialBlock = finalBlockOf.get(working.inicial);
    const reachable = reachableBlocks(initialBlock, graph.adjacency);

    const inaccessible = finalPartition.blocks
      .filter(function (block) {
        return !reachable.has(block.number);
      })
      .map(function (block) {
        return {
          number: block.number,
          name: names.get(block.number),
          states: block.states.slice(),
        };
      });

    const reducedStates = finalPartition.blocks
      .filter(function (block) {
        return reachable.has(block.number);
      })
      .map(function (block) {
        const estado = { id: names.get(block.number) };
        if (tipo === "moore") {
          const representative = working.estados.filter(function (candidate) {
            return candidate.id === block.states[0];
          })[0];
          estado.salida = representative ? representative.salida : "";
        }
        return estado;
      });

    const reducedTransitions = [];
    finalPartition.blocks.forEach(function (block) {
      if (!reachable.has(block.number)) {
        return;
      }
      const name = names.get(block.number);
      (graph.transitions.get(block.number) || []).forEach(function (item) {
        if (item.destinoBlock == null || !reachable.has(item.destinoBlock)) {
          return;
        }
        const transition = {
          de: name,
          a: names.get(item.destinoBlock),
          entrada: item.entrada,
        };
        if (tipo === "mealy") {
          transition.salida = item.salida;
        }
        reducedTransitions.push(transition);
      });
    });

    const reducedFinales = [];
    if (tipo === "aceptor") {
      (working.finales || []).forEach(function (finalId) {
        const blockNumber = finalBlockOf.get(finalId);
        if (blockNumber == null || !reachable.has(blockNumber)) {
          return;
        }
        const name = names.get(blockNumber);
        if (reducedFinales.indexOf(name) === -1) {
          reducedFinales.push(name);
        }
      });
    }

    const reducedModel = {
      tipo: tipo,
      estados: reducedStates,
      inicial: initialBlock != null ? names.get(initialBlock) : null,
      finales: reducedFinales,
      transiciones: reducedTransitions,
    };
    const reducedTable = FSMModel.buildTable(reducedModel);

    const alreadyReduced =
      mergedBlocks.length === 0 && inaccessible.length === 0;

    const steps = [
      { kind: "trap", title: "Paso 0 — completar el aceptor" },
      { kind: "original", title: "Máquina original y tabla" },
    ];
    partitions.forEach(function (partition) {
      steps.push({
        kind: "partition",
        index: partition.index,
        title:
          "P" +
          partition.index +
          (partition.index === 1
            ? " — 1-equivalencia"
            : " — refinamiento"),
      });
    });
    steps.push({ kind: "replacement", title: "Nueva tabla (reemplazo)" });
    steps.push({ kind: "inaccessible", title: "Estados inaccesibles" });
    steps.push({ kind: "reduced", title: "Máquina reducida" });

    return {
      ok: true,
      tipo: tipo,
      errors: [],
      warnings: validation.warnings,
      model: original,
      workingModel: working,
      originalTable: originalTable,
      trapStep: trapStep,
      alphabet: symbols,
      partitions: partitions,
      stableLine: stableLine,
      blockNames: blockNames,
      mergedBlocks: mergedBlocks,
      replacementNotes: replacementNotes,
      replacementRows: replacementRows,
      inaccessible: {
        applied: inaccessible.length > 0,
        discarded: inaccessible,
        message:
          inaccessible.length > 0
            ? "Se descartan los estados no alcanzables desde el inicial."
            : "No se aplica: todos los estados son alcanzables desde el inicial.",
      },
      reducedModel: reducedModel,
      reducedTable: reducedTable,
      alreadyReduced: alreadyReduced,
      steps: steps,
    };
  }

  return {
    reduce: reduce,
    setText: setText,
    NAME_POOL: NAME_POOL,
  };
});
