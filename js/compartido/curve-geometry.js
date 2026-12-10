/**
 * curve-geometry.js
 * -----------------------------------------------------------------------
 * Funciones puras (sin Cytoscape, sin DOM) para poder "doblar" una
 * transición arrastrando un punto de control, al estilo JFLAP.
 *
 * Cytoscape dibuja una arista "unbundled-bezier" a partir de dos números:
 *   - controlPointWeight: en qué punto de la línea recta origen-destino
 *     se apoya la curva (0 = pegado al origen, 1 = pegado al destino,
 *     0.5 = en el medio).
 *   - controlPointDistance: a qué distancia perpendicular de esa línea
 *     recta se aleja la curva (positivo = un lado, negativo = el otro).
 *
 * Estas dos funciones son inversas entre sí:
 *   handlePosition(...)  : (distance, weight) -> {x, y} en el plano
 *   curveFromHandle(...) : {x, y} en el plano -> (distance, weight)
 *
 * Un "handle" es un punto que el usuario puede arrastrar libremente con
 * el mouse; cada vez que se mueve, se recalculan distance/weight con
 * curveFromHandle y se los aplica a la arista. Para dibujar el handle
 * en su posición inicial (por ejemplo, al seleccionar una arista que
 * todavía no fue editada a mano), se usa handlePosition.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.PDACurveGeometry = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // Clamps el peso para que el handle nunca quede pegado exactamente
  // sobre uno de los dos nodos (ahí la curva degenera visualmente).
  const MIN_WEIGHT = 0.08;
  const MAX_WEIGHT = 0.92;

  /**
   * A partir de una posición libre del handle, calcula qué distancia y
   * peso de curva de Cytoscape la reproducen.
   *
   * @param {{x:number,y:number}} srcPos posición actual del nodo origen
   * @param {{x:number,y:number}} tgtPos posición actual del nodo destino
   * @param {{x:number,y:number}} handlePos posición donde soltó el mouse
   * @returns {{controlPointDistance:number, controlPointWeight:number}}
   */
  function curveFromHandle(srcPos, tgtPos, handlePos) {
    const dx = tgtPos.x - srcPos.x;
    const dy = tgtPos.y - srcPos.y;
    const lenSq = dx * dx + dy * dy;

    if (lenSq === 0) {
      // Los dos nodos están exactamente en el mismo punto (caso degenerado,
      // no debería pasar en la práctica ya que los estados no se solapan).
      return { controlPointDistance: 0, controlPointWeight: 0.5 };
    }

    const len = Math.sqrt(lenSq);

    // t = proyección del handle sobre la línea recta origen-destino,
    // parametrizada de 0 (origen) a 1 (destino).
    const rawT = ((handlePos.x - srcPos.x) * dx + (handlePos.y - srcPos.y) * dy) / lenSq;
    const t = Math.max(MIN_WEIGHT, Math.min(MAX_WEIGHT, rawT));

    // Punto sobre la línea recta correspondiente a ese t.
    const lineX = srcPos.x + dx * t;
    const lineY = srcPos.y + dy * t;

    // Vector perpendicular unitario (girado 90°), misma convención que
    // usa Cytoscape internamente para "vectorNormInverse".
    const nx = -dy / len;
    const ny = dx / len;

    // Distancia firmada del handle a la línea recta, proyectada sobre
    // la perpendicular (positiva de un lado, negativa del otro).
    const vx = handlePos.x - lineX;
    const vy = handlePos.y - lineY;
    const distance = vx * nx + vy * ny;

    return { controlPointDistance: distance, controlPointWeight: t };
  }

  /**
   * Inversa de curveFromHandle: dado distance/weight, calcula dónde
   * debería dibujarse el handle para representarlos visualmente.
   *
   * @param {{x:number,y:number}} srcPos
   * @param {{x:number,y:number}} tgtPos
   * @param {number} distance
   * @param {number} weight
   * @returns {{x:number,y:number}}
   */
  function handlePosition(srcPos, tgtPos, distance, weight) {
    const dx = tgtPos.x - srcPos.x;
    const dy = tgtPos.y - srcPos.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;

    const t = Math.max(MIN_WEIGHT, Math.min(MAX_WEIGHT, weight != null ? weight : 0.5));
    const lineX = srcPos.x + dx * t;
    const lineY = srcPos.y + dy * t;

    const nx = -dy / len;
    const ny = dx / len;

    return { x: lineX + nx * (distance || 0), y: lineY + ny * (distance || 0) };
  }

  return { curveFromHandle, handlePosition, MIN_WEIGHT, MAX_WEIGHT };
});
