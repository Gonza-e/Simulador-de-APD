/**
 * graph-model.js
 * -----------------------------------------------------------------------
 * Puente PURO (sin DOM, sin Cytoscape corriendo) entre:
 *
 *   - el modelo de datos del autómata (el mismo que produce parser.js:
 *     { instructions: Map, initialStates: Set, finalStates: Set })
 *   - los "elements" que Cytoscape.js necesita para dibujar el grafo
 *     ({ nodes: [...], edges: [...] })
 *
 * Se mantiene deliberadamente separado de graph-editor.js (que sí maneja
 * una instancia viva de Cytoscape con interacción de mouse) para poder
 * testear la conversión ida-y-vuelta sin necesidad de un navegador.
 *
 * Convenciones de representación (alineadas a la notación del apunte,
 * que ya usa las letras S/R/W dentro de cada nodo):
 *
 *   - Cada nodo = un estado. data.type ∈ {"scan","write","read", null}.
 *     type=null significa "estado de detención" (referenciado como
 *     destino pero sin instrucción propia).
 *   - data.isInitial / data.isFinal: booleanos (soporta múltiples
 *     iniciales y finales, tal como pide la consigna).
 *   - Cada arista = un par (símbolo,destino) de una instrucción.
 *     data.symbol es el símbolo (de entrada si el origen es scan, de
 *     pila si es write/read).
 *   - Los nodos "anchor" (triángulos de estado inicial, al estilo JFLAP)
 *     se marcan con data.isAnchor=true y jamás forman parte del modelo:
 *     elementsToModel los ignora explícitamente.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.PDAGraphModel = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const TYPE_LETTER = { scan: "S", write: "W", read: "R" };

  function anchorIdFor(stateId) {
    return `__anchor__${stateId}`;
  }

  /**
   * Convierte { instructions, initialStates, finalStates } a elementos
   * de Cytoscape. NO incluye los nodos "anchor" (triángulo de estado inicial):
   * eso es responsabilidad de graph-editor.js (es un detalle de
   * presentación, no del modelo).
   */
  function modelToElements(pda) {
    const labels = new Set();
    pda.instructions.forEach((instr) => {
      labels.add(instr.label);
      instr.transitions.forEach((t) => labels.add(t.to));
    });
    pda.initialStates.forEach((s) => labels.add(s));
    pda.finalStates.forEach((s) => labels.add(s));

    const nodes = Array.from(labels).map((label) => {
      const instr = pda.instructions.get(label);
      return {
        group: "nodes",
        data: {
          id: label,
          label,
          type: instr ? instr.type : null,
          typeLetter: instr ? TYPE_LETTER[instr.type] : "",
          isInitial: pda.initialStates.has(label),
          isFinal: pda.finalStates.has(label),
          isAnchor: false,
        },
      };
    });

    const edges = [];
    let counter = 0;
    pda.instructions.forEach((instr) => {
      instr.transitions.forEach((t) => {
        edges.push({
          group: "edges",
          data: {
            id: `e${counter++}`,
            source: instr.label,
            target: t.to,
            symbol: t.symbol,
            isAnchor: false,
          },
        });
      });
    });

    return { nodes, edges };
  }

  /**
   * Reconstruye el modelo { instructions, initialStates, finalStates }
   * a partir de una instancia viva de Cytoscape (o de cualquier objeto
   * que exponga .nodes() y .edges() con la misma forma, para poder
   * testear sin un cytoscape real si hiciera falta).
   *
   * Ignora nodos/aristas "anchor". Los nodos con type=null NO generan
   * entrada en `instructions` (son estados de detención implícitos),
   * igual que hace el simulador con estados sin instrucción propia.
   */
  function elementsToModel(cy) {
    const instructions = new Map();
    const initialStates = new Set();
    const finalStates = new Set();
    const warnings = [];

    cy.nodes().forEach((n) => {
      const d = n.data();
      if (d.isAnchor || d.isHandle) return;
      if (d.isInitial) initialStates.add(d.id);
      if (d.isFinal) finalStates.add(d.id);
      if (d.type) {
        instructions.set(d.id, { label: d.id, type: d.type, transitions: [] });
      }
    });

    cy.edges().forEach((e) => {
      const d = e.data();
      if (d.isAnchor || d.isGuide) return;
      const instr = instructions.get(d.source);
      if (!instr) {
        warnings.push(
          `Hay una transición saliendo del estado "${d.source}", pero ese estado no ` +
            `tiene un tipo asignado (scan/write/read). Se ignora esa transición.`
        );
        return;
      }
      instr.transitions.push({ symbol: d.symbol, to: d.target });
    });

    instructions.forEach((instr) => {
      if (instr.transitions.length === 0) {
        warnings.push(
          `El estado "${instr.label}" tiene tipo "${instr.type}" pero ninguna transición saliente.`
        );
      }
    });

    return { instructions, initialStates, finalStates, warnings };
  }

  return { modelToElements, elementsToModel, anchorIdFor, TYPE_LETTER };
});
