/**
 * test-runner.js
 * -----------------------------------------------------------------------
 * Capa de lógica pura (sin DOM) entre el simulador y la UI de testing.
 * Toma resultados crudos de simulator.js y los enriquece con lo que la
 * interfaz necesita para mostrar: tokenización de la entrada, formato de
 * configuraciones al estilo (q, φ, σ) del apunte, estadísticas de la
 * corrida, y el bosque (forest) de árboles listo para layout/render.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./simulator.js"));
  } else {
    root.PDATestRunner = factory(root.PDASimulator);
  }
})(typeof self !== "undefined" ? self : this, function (PDASimulator) {
  "use strict";

  /**
   * Tokeniza un string de entrada. Si contiene espacios, se interpreta
   * como una secuencia de símbolos (tokens) separados por espacio, lo
   * que permite alfabetos con símbolos de más de un caracter. Si no
   * tiene espacios, cada caracter es un símbolo (caso más común).
   */
  function tokenize(inputStr) {
    const trimmed = inputStr.trim();
    if (trimmed === "") return [];
    if (/\s/.test(trimmed)) {
      return trimmed.split(/\s+/);
    }
    return Array.from(trimmed);
  }

  // Formatea el string ya consumido (φ) o la pila (σ) para mostrar,
  // igual que la notación del apunte: concatenado sin separadores si
  // son símbolos de 1 caracter, con espacios si son tokens más largos.
  function formatSymbols(symbols) {
    if (symbols.length === 0) return "λ";
    const allSingleChar = symbols.every((s) => s.length === 1);
    return allSingleChar ? symbols.join("") : symbols.join(" ");
  }

  // Representa una configuración (q, φ, σ) como texto, tal como aparece
  // en los ejemplos del apunte: "(4, abcba, λ)".
  function formatConfiguration(node, tokens) {
    const phi = formatSymbols(tokens.slice(0, node.pos));
    const sigma = formatSymbols(node.stack);
    return `(${node.state}, ${phi}, ${sigma})`;
  }

  // Describe la acción que llevó a este nodo desde su padre, para
  // anotar las flechas del árbol: "scan: a", "write: b", "read: a".
  function formatAction(node) {
    if (!node.action) return "";
    if (node.action.type === "init") return "inicio";
    return `${node.action.type}: ${node.action.symbol}`;
  }

  /**
   * Convierte la lista plana de nodos (con parentId) que devuelve
   * simulate() en un bosque de árboles anidados (children:[...]),
   * más cómodo para layout/render. Puede haber varias raíces si el
   * APD tiene más de un estado inicial.
   */
  function buildForest(nodes) {
    const withChildren = nodes.map((n) => Object.assign({}, n, { children: [] }));
    const roots = [];
    withChildren.forEach((n) => {
      if (n.parentId === null) {
        roots.push(n);
      } else {
        withChildren[n.parentId].children.push(n);
      }
    });
    return roots;
  }

  // Profundidad máxima alcanzada en la simulación (longitud del camino
  // más largo desde alguna raíz hasta alguna hoja).
  function maxDepth(nodes) {
    const depthOf = new Array(nodes.length).fill(0);
    let max = 0;
    nodes.forEach((n, i) => {
      if (n.parentId !== null) {
        depthOf[i] = depthOf[n.parentId] + 1;
      }
      if (depthOf[i] > max) max = depthOf[i];
    });
    return max;
  }

  /**
   * Corre un único string contra el APD y devuelve un resultado
   * enriquecido, listo para que la UI lo muestre (tabla de resumen,
   * árbol de configuraciones, camino de aceptación resaltado).
   */
  function runSingleTest(pda, inputStr, options) {
    const tokens = tokenize(inputStr);
    const raw = PDASimulator.simulate(pda, tokens, options);

    const statusCounts = { active: 0, accepted: 0, rejected: 0, "loop-cut": 0 };
    raw.nodes.forEach((n) => statusCounts[n.status] = (statusCounts[n.status] || 0) + 1);

    const acceptingPaths = raw.acceptingNodeIds.map((id) => PDASimulator.pathTo(raw.nodes, id));

    return {
      input: inputStr,
      tokens,
      accepted: raw.accepted,
      truncated: raw.truncated,
      totalNodes: raw.nodes.length,
      maxDepth: maxDepth(raw.nodes),
      statusCounts,
      nodes: raw.nodes,
      acceptingNodeIds: raw.acceptingNodeIds,
      acceptingPaths,
      forest: buildForest(raw.nodes),
      formatConfiguration: (node) => formatConfiguration(node, tokens),
      formatAction,
    };
  }

  /**
   * Corre una tanda de strings (uno por línea, típicamente) y devuelve
   * un resultado por cada uno más un resumen agregado.
   */
  function runBatchTest(pda, inputStrings, options) {
    const results = inputStrings.map((s) => runSingleTest(pda, s, options));
    const summary = {
      total: results.length,
      accepted: results.filter((r) => r.accepted).length,
      rejected: results.filter((r) => !r.accepted).length,
      truncated: results.filter((r) => r.truncated).length,
    };
    return { results, summary };
  }

  return {
    tokenize,
    formatSymbols,
    formatConfiguration,
    formatAction,
    buildForest,
    maxDepth,
    runSingleTest,
    runBatchTest,
  };
});
