/**
 * simulator.js
 * -----------------------------------------------------------------------
 * Motor de simulación de un Aceptor Push-Down, siguiendo la semántica de
 * la teoría (Unidad IV):
 *
 *   Configuración = (q, φ, σ)   q: estado, φ: prefijo de entrada explorado,
 *                                σ: contenido de la pila
 *
 *   - scan(s,q'): aplicable si el próximo símbolo de entrada es s.
 *                 Consume ese símbolo y pasa a q'.
 *   - write(u,q'): SIEMPRE aplicable (no depende de entrada ni pila).
 *                  Apila u y pasa a q'.
 *   - read(u,q'): aplicable si el tope de pila es u.
 *                 Desapila y pasa a q'.
 *
 *   Si un estado tiene varios pares aplicables a la vez (branching real,
 *   como en las instrucciones write con múltiples destinos, o un scan/read
 *   con dos símbolos que igual matchean) se generan varias configuraciones
 *   hijas: esto es exactamente el no-determinismo "a la JFLAP" pedido.
 *
 *   Se llega a una configuración de PARADA cuando no hay ninguna
 *   instrucción aplicable (o el estado no tiene instrucción propia).
 *   Esa configuración se acepta si y sólo si:
 *     - toda la entrada fue explorada (φ = ω completo)
 *     - la pila está vacía
 *     - el estado actual pertenece a F
 *
 * Como las instrucciones write no consumen nada, un programa mal escrito
 * puede ciclar infinitamente (motivo por el cual la teoría define los
 * "aceptores propios"). Este motor corta cualquier rama que repita una
 * configuración ya vista en su propio camino (loop-cut) y aplica además
 * un tope global de pasos (maxSteps) como red de seguridad.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.PDASimulator = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const DEFAULT_MAX_STEPS = 20000;
  const DEFAULT_MAX_NODES = 5000;

  function stackKey(stack) {
    return stack.join("\u0001");
  }

  function configKey(state, pos, stack) {
    return state + "\u0002" + pos + "\u0002" + stackKey(stack);
  }

  /**
   * Determina las transiciones aplicables desde una configuración dada.
   * Devuelve { applicable: [...], reason } donde reason describe por qué
   * no hay ninguna aplicable (útil para mostrar en la UI).
   */
  function applicableTransitions(instr, symbols, input, pos, stack) {
    if (!instr) {
      return { applicable: [], reason: "El estado no tiene instrucción propia (detención)." };
    }
    if (instr.type === "scan") {
      if (pos >= input.length) {
        return { applicable: [], reason: "No quedan símbolos de entrada para explorar (scan)." };
      }
      const current = input[pos];
      const applicable = instr.transitions.filter((t) => t.symbol === current);
      if (applicable.length === 0) {
        return {
          applicable: [],
          reason: `El símbolo de entrada actual "${current}" no coincide con ningún caso de scan.`,
        };
      }
      return { applicable, reason: null };
    }
    if (instr.type === "write") {
      // write siempre es aplicable, para TODOS sus pares (esto genera
      // el branching no determinístico aunque no dependa de la entrada).
      return { applicable: instr.transitions, reason: null };
    }
    if (instr.type === "read") {
      if (stack.length === 0) {
        return { applicable: [], reason: "La pila está vacía; no se puede leer (read)." };
      }
      const top = stack[stack.length - 1];
      const applicable = instr.transitions.filter((t) => t.symbol === top);
      if (applicable.length === 0) {
        return {
          applicable: [],
          reason: `El símbolo en el tope de la pila "${top}" no coincide con ningún caso de read.`,
        };
      }
      return { applicable, reason: null };
    }
    return { applicable: [], reason: "Tipo de instrucción desconocido." };
  }

  /**
   * Ejecuta la simulación completa de `input` sobre el APD `pda`.
   *
   * pda = { instructions: Map, initialStates: Set, finalStates: Set }
   * input = string de símbolos (ya tokenizado como array) o string simple
   *         (en cuyo caso se toma un símbolo = un caracter).
   *
   * Devuelve:
   *   {
   *     accepted: boolean,
   *     nodes: [ { id, parentId, state, pos, stack:[...], action, status } ],
   *     acceptingNodeIds: [ids],
   *     truncated: boolean   // si se cortó por el tope de nodos/pasos
   *   }
   *
   * status de cada nodo: "active" | "accepted" | "rejected" | "loop-cut"
   */
  function simulate(pda, inputSymbols, options) {
    options = options || {};
    const maxSteps = options.maxSteps || DEFAULT_MAX_STEPS;
    const maxNodes = options.maxNodes || DEFAULT_MAX_NODES;

    const input = Array.isArray(inputSymbols) ? inputSymbols : Array.from(inputSymbols);

    const nodes = [];
    const acceptingNodeIds = [];
    let truncated = false;
    let steps = 0;

    // Cola BFS. Cada item: { nodeId, state, pos, stack, visited:Set<key> }
    const queue = [];

    function pushNode(parentId, state, pos, stack, action) {
      const id = nodes.length;
      nodes.push({
        id,
        parentId,
        state,
        pos,
        stack: stack.slice(),
        action: action || null, // { type, symbol } que generó este nodo
        status: "active",
      });
      return id;
    }

    // Configuraciones iniciales: una por cada estado inicial.
    pda.initialStates.forEach((initState) => {
      const id = pushNode(null, initState, 0, [], { type: "init" });
      queue.push({
        nodeId: id,
        state: initState,
        pos: 0,
        stack: [],
        visited: new Set([configKey(initState, 0, [])]),
      });
    });

    while (queue.length > 0) {
      if (steps++ > maxSteps || nodes.length > maxNodes) {
        truncated = true;
        break;
      }
      const cur = queue.shift();
      const instr = pda.instructions.get(cur.state);

      const { applicable, reason } = applicableTransitions(
        instr,
        null,
        input,
        cur.pos,
        cur.stack
      );

      if (applicable.length === 0) {
        // Configuración de parada: se evalúa aceptación.
        const isFinal = pda.finalStates.has(cur.state);
        const inputDone = cur.pos === input.length;
        const stackEmpty = cur.stack.length === 0;
        if (isFinal && inputDone && stackEmpty) {
          nodes[cur.nodeId].status = "accepted";
          acceptingNodeIds.push(cur.nodeId);
        } else {
          nodes[cur.nodeId].status = "rejected";
          nodes[cur.nodeId].reason =
            reason ||
            (!isFinal
              ? "El estado de detención no es final."
              : !stackEmpty
              ? "La pila no quedó vacía."
              : "No se exploró todo el string de entrada.");
        }
        continue;
      }

      // Branching: una rama hija por cada transición aplicable.
      applicable.forEach((t) => {
        let newPos = cur.pos;
        let newStack = cur.stack.slice();
        let action;

        if (instr.type === "scan") {
          newPos = cur.pos + 1;
          action = { type: "scan", symbol: t.symbol };
        } else if (instr.type === "write") {
          newStack = newStack.concat([t.symbol]);
          action = { type: "write", symbol: t.symbol };
        } else if (instr.type === "read") {
          newStack = newStack.slice(0, -1);
          action = { type: "read", symbol: t.symbol };
        }

        const key = configKey(t.to, newPos, newStack);
        const childId = pushNode(cur.nodeId, t.to, newPos, newStack, action);

        if (cur.visited.has(key)) {
          // Esta rama ya pasó por esta misma configuración exacta antes:
          // seguir sería un ciclo infinito sin progreso. Se corta.
          nodes[childId].status = "loop-cut";
          nodes[childId].reason = "Configuración repetida en el mismo camino (ciclo detectado).";
          return;
        }

        const newVisited = new Set(cur.visited);
        newVisited.add(key);
        queue.push({ nodeId: childId, state: t.to, pos: newPos, stack: newStack, visited: newVisited });
      });
    }

    return {
      accepted: acceptingNodeIds.length > 0,
      nodes,
      acceptingNodeIds,
      truncated,
    };
  }

  /**
   * Reconstruye el camino de aceptación (lista de configuraciones) desde
   * la raíz hasta un nodo dado, siguiendo parentId. Útil para mostrar
   * "la" secuencia de movimientos como en los ejemplos del apunte.
   */
  function pathTo(nodes, nodeId) {
    const path = [];
    let cur = nodes[nodeId];
    while (cur) {
      path.unshift(cur);
      cur = cur.parentId === null ? null : nodes[cur.parentId];
    }
    return path;
  }

  return { simulate, pathTo };
});
