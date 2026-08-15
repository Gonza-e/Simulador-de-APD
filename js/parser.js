/**
 * parser.js
 * -----------------------------------------------------------------------
 * Convierte la notación textual de un Aceptor Push-Down a un modelo de
 * datos plano que el resto de la app (simulador, editor gráfico) consume.
 *
 * Sintaxis soportada (una instrucción por línea):
 *
 *   q] scan (a,q1) (b,q2) ...
 *   q] write (u,q1) (u,q2) ...
 *   q] read  (u,q1) (u,q2) ...
 *   I = { q1, q2, ... }
 *   F = { q1, q2, ... }
 *
 * - Cada estado rotula EXACTAMENTE un tipo de instrucción (scan/write/read).
 * - Un estado puede tener varios pares (símbolo, destino) => no determinismo.
 * - Los símbolos pueden ser de más de un caracter (tokens), separados por
 *   la coma dentro del paréntesis.
 * - Los estados I y F pueden declararse en cualquier lugar del programa,
 *   y puede haber más de una línea I=... o F=... (se van uniendo).
 *
 * Este módulo NO ejecuta el autómata; sólo produce un objeto:
 *
 *   {
 *     instructions: Map<label, { label, type, transitions:[{symbol,to}] }>,
 *     initialStates: Set<string>,
 *     finalStates:   Set<string>,
 *     errors:  [ {line, message} ],   // errores bloqueantes
 *     warnings:[ {line, message} ]    // advertencias no bloqueantes
 *   }
 *
 * Se expone como módulo UMD: funciona con <script> plano en el navegador
 * (crea window.PDAParser) y también con require() en Node (para tests).
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.PDAParser = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const TYPES = ["scan", "write", "read"];

  /**
   * Extrae los pares (símbolo,destino) de forma manual (no con regex),
   * porque el símbolo puede ser LITERALMENTE "(" o ")" -- como en el
   * propio ejemplo del apunte: `1] scan ((,2) ([,3) (),4) (],5)`.
   * Ahí el paréntesis exterior es el delimitador del par, y el símbolo
   * "(" o ")" aparece inmediatamente después. Una regex que use "()"
   * como delimitador y a la vez excluya "()" del contenido no puede
   * representar ese caso, así que escaneamos carácter a carácter:
   *
   *   (  <symbol hasta la próxima ','>  ,  <dest hasta el próximo ')'>  )
   *
   * Esto asume que el estado destino nunca contiene ')' en su nombre
   * (razonable) y que el símbolo nunca contiene ',' (razonable).
   */
  function extractPairs(rest) {
    const pairs = [];
    const problems = [];
    let i = 0;
    const n = rest.length;

    function skipSpaces() {
      while (i < n && /\s/.test(rest[i])) i++;
    }

    skipSpaces();
    while (i < n) {
      if (rest[i] !== "(") {
        break; // sobra texto que no arranca un par nuevo -> leftover
      }
      i++; // consume '('
      const symStart = i;
      while (i < n && rest[i] !== ",") i++;
      if (i >= n) {
        problems.push(`Falta la coma en el par que empieza en "${rest.slice(symStart - 1)}"`);
        break;
      }
      const symbol = rest.slice(symStart, i).trim();
      i++; // consume ','
      const destStart = i;
      while (i < n && rest[i] !== ")") i++;
      if (i >= n) {
        problems.push(`Falta el paréntesis de cierre en el par que empieza en "${rest.slice(symStart - 1)}"`);
        break;
      }
      const dest = rest.slice(destStart, i).trim();
      i++; // consume ')'
      pairs.push({ symbol, to: dest });
      skipSpaces();
    }

    const leftover = rest.slice(i).trim();
    return { pairs, leftover, problems };
  }

  function parseProgram(text) {
    const instructions = new Map();
    const initialStates = new Set();
    const finalStates = new Set();
    const errors = [];
    const warnings = [];

    const lines = text.split("\n");

    const instructionLineRe = /^\s*([^\]\s]+)\s*\]\s*([A-Za-zÁÉÍÓÚáéíóú]+)\s*(.*)$/;
    const setLineRe = /^\s*(I|F)\s*=\s*\{([^}]*)\}\s*$/i;
    const seenLabels = new Set(); // para detectar rótulos duplicados aunque
    // la primera definición haya tenido otro error y no llegara a instructions

    lines.forEach((rawLine, idx) => {
      const lineNum = idx + 1;
      const line = rawLine.replace(/\/\/.*$/, "").trim(); // permite comentarios //
      if (line === "") return;

      // Línea I = {...} o F = {...}
      const setMatch = line.match(setLineRe);
      if (setMatch) {
        const kind = setMatch[1].toUpperCase();
        const names = setMatch[2]
          .split(",")
          .map((s) => s.trim())
          .filter((s) => s.length > 0);
        if (names.length === 0) {
          warnings.push({ line: lineNum, message: `Conjunto ${kind} vacío.` });
        }
        names.forEach((n) => (kind === "I" ? initialStates.add(n) : finalStates.add(n)));
        return;
      }

      // Línea de instrucción q] tipo (a,q1) (b,q2) ...
      const instrMatch = line.match(instructionLineRe);
      if (!instrMatch) {
        errors.push({
          line: lineNum,
          message: `No se pudo interpretar la línea: "${rawLine.trim()}". ` +
            `Formato esperado: "q] scan (a,q1) (b,q2)" o "I = {q1,q2}".`,
        });
        return;
      }

      const label = instrMatch[1].trim();
      const typeRaw = instrMatch[2].trim().toLowerCase();
      const rest = instrMatch[3];

      // Normalización de tipo (acepta español como alias opcional)
      const typeAliases = { scan: "scan", write: "write", escribe: "write", read: "read", lee: "read" };
      const type = typeAliases[typeRaw];

      if (!type) {
        errors.push({
          line: lineNum,
          message: `Tipo de instrucción desconocido "${typeRaw}" en el estado "${label}". ` +
            `Debe ser uno de: ${TYPES.join(", ")}.`,
        });
        return;
      }

      if (seenLabels.has(label)) {
        errors.push({
          line: lineNum,
          message: `El estado "${label}" ya fue definido antes (rótulo duplicado). ` +
            `Cada estado debe aparecer en una única línea con todos sus pares (símbolo,destino).`,
        });
        return;
      }
      seenLabels.add(label);

      const { pairs, leftover, problems } = extractPairs(rest);

      problems.forEach((p) => {
        errors.push({ line: lineNum, message: `Estado "${label}": ${p}` });
      });

      if (leftover.length > 0) {
        warnings.push({
          line: lineNum,
          message: `Texto no reconocido después de los pares (símbolo,destino): "${leftover}".`,
        });
      }

      if (pairs.length === 0) {
        if (problems.length > 0) {
          // Ya se reportó el problema puntual más arriba (paréntesis
          // sin cerrar, etc.); no hace falta un segundo error genérico.
          return;
        }
        // Estado deliberadamente vacío (p.ej. "7] scan" sin nada más):
        // se acepta como un estado de detención con tipo asignado.
        // Sirve para marcar un estado puramente de aceptación: nunca
        // hay ninguna instrucción aplicable en él, así que si es un
        // estado final y la pila está vacía al llegar, se acepta.
        warnings.push({
          line: lineNum,
          message: `El estado "${label}" (${type}) no tiene transiciones: funciona como estado de ` +
            `detención (se acepta si es un estado final y la pila está vacía al llegar a él).`,
        });
        instructions.set(label, { label, type, transitions: [] });
        return;
      }

      pairs.forEach((p) => {
        if (p.symbol === "") {
          errors.push({
            line: lineNum,
            message: `El estado "${label}" tiene un par con símbolo vacío. ` +
              `Las instrucciones scan/write/read requieren un símbolo.`,
          });
        }
        if (p.to === "") {
          errors.push({
            line: lineNum,
            message: `El estado "${label}" tiene un par con estado destino vacío.`,
          });
        }
      });

      instructions.set(label, { label, type, transitions: pairs });
    });

    // Validaciones cruzadas (no bloqueantes: el simulador puede igual
    // tratar un destino inexistente como estado "de detención").
    instructions.forEach((instr) => {
      instr.transitions.forEach((t) => {
        if (t.to !== "" && !instructions.has(t.to)) {
          warnings.push({
            line: null,
            message: `El estado "${instr.label}" referencia el estado destino "${t.to}", ` +
              `que no tiene instrucción propia (se comportará como estado de detención).`,
          });
        }
      });
    });

    if (initialStates.size === 0) {
      warnings.push({ line: null, message: "No se definió ningún estado inicial (I)." });
    }
    if (finalStates.size === 0) {
      warnings.push({ line: null, message: "No se definió ningún estado final (F)." });
    }

    return { instructions, initialStates, finalStates, errors, warnings };
  }

  // Serializa el modelo de vuelta a texto (útil para el editor gráfico,
  // que construye el modelo por otro lado y necesita mostrar el texto).
  function serializeProgram(pda) {
    const lines = [];
    pda.instructions.forEach((instr) => {
      const pairs = instr.transitions.map((t) => `(${t.symbol},${t.to})`).join(" ");
      lines.push(pairs ? `${instr.label}] ${instr.type} ${pairs}` : `${instr.label}] ${instr.type}`);
    });
    lines.push(`I = { ${Array.from(pda.initialStates).join(", ")} }`);
    lines.push(`F = { ${Array.from(pda.finalStates).join(", ")} }`);
    return lines.join("\n");
  }

  return { parseProgram, serializeProgram, TYPES };
});
