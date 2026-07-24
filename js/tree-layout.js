/**
 * tree-layout.js
 * -----------------------------------------------------------------------
 * Calcula posiciones (x,y) para dibujar un bosque de árboles (el árbol
 * de configuraciones de la simulación) como un diagrama de niveles:
 * cada nivel de profundidad es una fila (y = profundidad * levelHeight),
 * y dentro de cada fila los nodos se ordenan de forma que cada padre
 * quede centrado sobre sus hijos (layout clásico de árbol simplificado,
 * sin evitar solapamiento entre subárboles de tamaños muy distintos,
 * lo cual es aceptable para árboles poco profundos como los que genera
 * el simulador en la mayoría de los casos de prueba).
 *
 * Es un módulo puro: no toca el DOM ni Cytoscape, así que se testea
 * directamente con Node sin necesidad de navegador.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.PDATreeLayout = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const DEFAULTS = { nodeSpacingX: 70, levelSpacingY: 90, treeGap: 100 };

  /**
   * @param {Array} roots  bosque de árboles con forma {id, children:[...]}
   *   (como devuelve buildForest en test-runner.js)
   * @param {object} [options]
   * @returns {Map<number, {x:number, y:number, depth:number}>}
   */
  function layoutForest(roots, options) {
    const opts = Object.assign({}, DEFAULTS, options);
    const positions = new Map();
    let cursorX = 0;

    function layoutNode(node, depth) {
      if (!node.children || node.children.length === 0) {
        const x = cursorX * opts.nodeSpacingX;
        cursorX++;
        positions.set(node.id, { x, y: depth * opts.levelSpacingY, depth });
        return x;
      }
      const childXs = node.children.map((c) => layoutNode(c, depth + 1));
      const x = (Math.min(...childXs) + Math.max(...childXs)) / 2;
      positions.set(node.id, { x, y: depth * opts.levelSpacingY, depth });
      return x;
    }

    roots.forEach((root) => {
      layoutNode(root, 0);
      // Espacio extra entre árboles distintos (varios estados iniciales)
      cursorX += Math.round(opts.treeGap / opts.nodeSpacingX);
    });

    return positions;
  }

  // Dimensiones totales del dibujo (para setear el viewBox del SVG).
  function computeBounds(positions) {
    let minX = Infinity, maxX = -Infinity, maxY = -Infinity;
    positions.forEach((p) => {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    });
    if (positions.size === 0) return { minX: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
    return { minX, maxX, maxY, width: maxX - minX, height: maxY };
  }

  return { layoutForest, computeBounds };
});
