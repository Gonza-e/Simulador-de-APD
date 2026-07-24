/**
 * examples.js
 * -----------------------------------------------------------------------
 * Programas de ejemplo, tomados directamente del apunte de la materia
 * (Unidad IV), para que la app tenga algo con qué arrancar y para que
 * sirvan de referencia de la sintaxis. Los tres ya están validados por
 * la suite de tests (test.js, test-graph-model.js, test-graph-editor.js).
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.PDAExamples = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  return [
    {
      id: "ldp",
      name: "Doble paréntesis — L(dp)  (pág. 73)",
      description:
        "Acepta strings de paréntesis balanceados con dos tipos: ( ) y [ ]. " +
        "Ejemplos que acepta: '()', '[]', '[()]()'. Ejemplos que rechaza: '(]', '(('.",
      text: `1] scan ((,2) ([,3) (),4) (],5)
2] write (a,1)
3] write (b,1)
4] read (a,1)
5] read (b,1)

I = { 1 }
F = { 1 }`,
    },
    {
      id: "mcm",
      name: "Imagen especular con marcador central — M(cm)  (pág. 65)",
      description:
        "Acepta strings de la forma φ c φ^R, con φ ∈ (a∪b)*. Es determinístico: el símbolo " +
        "'c' marca justo la mitad. Ejemplos que acepta: 'c', 'abcba'. Ejemplo que rechaza: 'abca'.",
      text: `1] scan (a,2) (b,3) (c,4)
2] write (a,1)
3] write (b,1)
4] scan (a,5) (b,6)
5] read (a,4)
6] read (b,4)

I = { 1 }
F = { 4 }`,
    },
    {
      id: "mmi",
      name: "Imagen especular (no determinístico) — M(mi)  (pág. 66)",
      description:
        "Acepta strings de la forma φ φ^R (sin marcador central), con φ no vacío. Requiere " +
        "no-determinismo real: en cada símbolo escrito, la máquina 'prueba' si ya debe pasar " +
        "al modo comparación. Ejemplos que acepta: 'aa', 'aabbaa'. Ejemplo que rechaza: 'ab'.",
      text: `1] scan (a,2) (b,3)
2] write (a,1) (a,4)
3] write (b,1) (b,4)
4] scan (a,5) (b,6)
5] read (a,4)
6] read (b,4)

I = { 1 }
F = { 4 }`,
    },
  ];
});
