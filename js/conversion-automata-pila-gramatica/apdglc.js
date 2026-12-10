/**
 * apdglc.js
 * -----------------------------------------------------------------------
 * Construcción de una GLC a partir de un APD propio, aplicando la Tabla 2
 * de SSL3 (Unidad IV, I.5.3 y 5.4).
 *
 * Entrada: el modelo ya parseado por js/automatas-pila/parser.js:
 *
 *   {
 *     instructions: Map<label, { label, type, transitions:[{symbol,to}] }>,
 *     initialStates: Set<string>,
 *     finalStates:   Set<string>
 *   }
 *
 * No parsea texto ni ejecuta el autómata: sólo aplica las seis reglas.
 * No simplifica la gramática, no elimina producciones inútiles y no
 * convierte APD impropios.
 *
 * Salida:
 *
 *   {
 *     proper, improper[],
 *     Q, B, Bdetalle, N, Nnombres, lenguaje,
 *     reglas: { 1..6 }, productions, counts, total,
 *     errors, warnings
 *   }
 *
 * Cada regla es { numero, titulo, patron, condicion, aplica, motivo, filas }
 * y cada fila es { condicion, instrucciones, produccion, regla, lhs, rhs }.
 *
 * Se expone como módulo UMD: window.APDGLC / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.APDGLC = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const START = "Σ";
  const LAMBDA = "λ";

  const RULE_INFO = {
    1: {
      titulo: "Regla 1",
      patron: "q] scan (s,q'), q ∈ B",
      condicion: "q ∈ B",
    },
    2: {
      titulo: "Regla 2",
      patron: 'q"] scan (s,q\'), q ∈ B',
      condicion: "q ∈ B",
    },
    3: {
      titulo: "Regla 3",
      patron: 'q"] write (u,p) y p\'] read (u,q\'), q ∈ B',
      condicion: "q ∈ B",
    },
    4: {
      titulo: "Regla 4",
      patron: "q] write (u,p) y p'] read (u,q'), q ∈ B",
      condicion: "q ∈ B",
    },
    5: {
      titulo: "Regla 5",
      patron: "q ∈ I, q' ∈ F",
      condicion: "q ∈ I, q' ∈ F",
    },
    6: {
      titulo: "Regla 6",
      patron: "I ∩ F ≠ ∅",
      condicion: "I ∩ F ≠ ∅",
    },
  };

  /* =====================================================================
     Utilidades de formato y orden
     ===================================================================== */

  function naturalCompare(a, b) {
    const left = String(a).match(/(\d+|\D+)/g) || [];
    const right = String(b).match(/(\d+|\D+)/g) || [];
    const length = Math.min(left.length, right.length);

    for (let i = 0; i < length; i++) {
      const leftIsNumber = /^\d+$/.test(left[i]);
      const rightIsNumber = /^\d+$/.test(right[i]);

      if (leftIsNumber && rightIsNumber) {
        const difference = parseInt(left[i], 10) - parseInt(right[i], 10);
        if (difference !== 0) {
          return difference;
        }
      } else if (left[i] !== right[i]) {
        return left[i] < right[i] ? -1 : 1;
      }
    }

    return left.length - right.length;
  }

  function toList(value) {
    if (!value) {
      return [];
    }
    if (typeof value.forEach === "function" && typeof value.has === "function") {
      return Array.from(value);
    }
    if (Array.isArray(value)) {
      return value.slice();
    }
    if (typeof value === "object") {
      return Object.keys(value);
    }
    return [];
  }

  function uniqueSorted(items) {
    const seen = new Set();
    const result = [];

    items.forEach(function (item) {
      if (item === null || item === undefined || item === "") {
        return;
      }
      const key = String(item);
      if (!seen.has(key)) {
        seen.add(key);
        result.push(key);
      }
    });

    result.sort(naturalCompare);
    return result;
  }

  function formatSet(items) {
    return items.length === 0 ? "{ }" : "{ " + items.join(", ") + " }";
  }

  function formatN(q, q2) {
    return "N(" + q + "," + q2 + ")";
  }

  function formatProduction(lhs, rhs) {
    return rhs.length === 0 ? lhs + " → " + LAMBDA : lhs + " → " + rhs.join(" ");
  }

  function formatTransition(instruction, transition) {
    return (
      instruction.label +
      "] " +
      instruction.type +
      " (" +
      transition.symbol +
      "," +
      transition.to +
      ")"
    );
  }

  function formatPair(writeInstruction, writeTransition, readInstruction, readTransition) {
    return (
      formatTransition(writeInstruction, writeTransition) +
      " · " +
      formatTransition(readInstruction, readTransition)
    );
  }

  function makeRow(regla, condicion, instrucciones, lhs, rhs) {
    return {
      condicion: condicion,
      instrucciones: instrucciones,
      produccion: formatProduction(lhs, rhs),
      regla: regla,
      lhs: lhs,
      rhs: rhs.slice(),
    };
  }

  /* =====================================================================
     Acceso al modelo del parser
     ===================================================================== */

  function getInstruction(model, label) {
    const map = model && model.instructions;
    if (!map) {
      return null;
    }
    if (typeof map.get === "function") {
      return map.get(label) || null;
    }
    return map[label] || null;
  }

  function allInstructions(model) {
    const map = model && model.instructions;
    if (!map) {
      return [];
    }

    let list;
    if (typeof map.values === "function") {
      list = Array.from(map.values());
    } else {
      list = Object.keys(map).map(function (key) {
        return map[key];
      });
    }

    return list
      .filter(function (instruction) {
        return instruction && typeof instruction.label === "string";
      })
      .map(function (instruction) {
        return {
          label: instruction.label,
          type: instruction.type,
          transitions: Array.isArray(instruction.transitions)
            ? instruction.transitions.slice()
            : [],
        };
      })
      .sort(function (a, b) {
        return naturalCompare(a.label, b.label);
      });
  }

  /* =====================================================================
     Motivos de "No se aplica"
     ===================================================================== */

  function ruleReason(numero, context) {
    switch (numero) {
      case 1:
        return "ningún scan tiene rótulo en B";
      case 2:
        if (context.scans.length === 0) {
          return "M no tiene instrucciones scan";
        }
        if (context.B.length === 0) {
          return "no hay estados en B (I vacío y ningún write tiene sucesor)";
        }
        return "las instrucciones scan no tienen alternativas";
      case 3:
        return "no hay un par write (u) / read (u)";
      case 4:
        return "ningún write tiene su rótulo en B, o no hay read con el mismo símbolo";
      case 5:
        return "no hay (q ∈ I, q' ∈ F) (I o F vacíos)";
      case 6:
        return "I ∩ F = ∅";
      default:
        return "";
    }
  }

  function makeRule(numero, filas, context) {
    const info = RULE_INFO[numero];
    return {
      numero: numero,
      titulo: info.titulo,
      patron: info.patron,
      condicion: info.condicion,
      aplica: filas.length > 0,
      motivo: filas.length > 0 ? null : ruleReason(numero, context),
      filas: filas,
    };
  }

  /* =====================================================================
     Construcción
     ===================================================================== */

  function buildGrammar(model) {
    const emptyLanguage = {
      pares: [],
      texto: "L(M) = ∅",
      formula: "L(M) = ∪ T(q,q') con q ∈ I, q' ∈ F",
    };

    if (!model || !model.instructions) {
      return {
        proper: false,
        improper: [],
        Q: [],
        B: [],
        Bdetalle: [],
        N: [],
        Nnombres: [],
        lenguaje: emptyLanguage,
        reglas: {},
        productions: [],
        counts: {},
        total: 0,
        errors: [{ line: 0, message: "El modelo del APD no es válido." }],
        warnings: [],
      };
    }

    const instructions = allInstructions(model);
    const initial = uniqueSorted(toList(model.initialStates));
    const final = uniqueSorted(toList(model.finalStates));

    const scans = instructions.filter(function (instruction) {
      return instruction.type === "scan";
    });
    const writes = instructions.filter(function (instruction) {
      return instruction.type === "write";
    });
    const reads = instructions.filter(function (instruction) {
      return instruction.type === "read";
    });

    /* -----------------------------------------------------------------
       Q = estados que rotulan una instrucción, o aparecen como
       sucesores, o están en I o F.
       ----------------------------------------------------------------- */
    const qSet = new Set();
    instructions.forEach(function (instruction) {
      qSet.add(instruction.label);
      instruction.transitions.forEach(function (transition) {
        if (transition.to) {
          qSet.add(transition.to);
        }
      });
    });
    initial.forEach(function (state) {
      qSet.add(state);
    });
    final.forEach(function (state) {
      qSet.add(state);
    });
    const Q = uniqueSorted(Array.from(qSet));

    /* -----------------------------------------------------------------
       B = I ∪ { q' / q] write (u,q') }, guardando el origen.
       ----------------------------------------------------------------- */
    const bOrigins = new Map();

    function addOrigin(state, origin) {
      if (!state) {
        return;
      }
      if (!bOrigins.has(state)) {
        bOrigins.set(state, []);
      }
      const origins = bOrigins.get(state);
      if (origins.indexOf(origin) === -1) {
        origins.push(origin);
      }
    }

    initial.forEach(function (state) {
      addOrigin(state, "I");
    });

    writes.forEach(function (instruction) {
      instruction.transitions.forEach(function (transition) {
        addOrigin(
          transition.to,
          formatTransition(instruction, transition)
        );
      });
    });

    const B = uniqueSorted(Array.from(bOrigins.keys()));
    const Bdetalle = B.map(function (state) {
      return {
        estado: state,
        origenes: bOrigins.get(state).slice(),
      };
    });

    /* -----------------------------------------------------------------
       N = { N(q,q') / q ∈ B, q' ∈ Q }.
       ----------------------------------------------------------------- */
    const N = [];
    B.forEach(function (q) {
      Q.forEach(function (q2) {
        N.push({ q: q, q2: q2, nombre: formatN(q, q2) });
      });
    });

    /* -----------------------------------------------------------------
       Precondición: APD propio.
       ----------------------------------------------------------------- */
    const improper = [];

    writes.forEach(function (instruction) {
      instruction.transitions.forEach(function (transition) {
        const target = getInstruction(model, transition.to);
        if (target && target.type === "read") {
          improper.push({
            label: instruction.label,
            type: "write",
            symbol: transition.symbol,
            to: transition.to,
            texto:
              instruction.label +
              "] write (" +
              transition.symbol +
              "," +
              transition.to +
              "): el estado " +
              transition.to +
              " rotula un read",
          });
        }
      });
    });

    const languagePairs = [];
    initial.forEach(function (q) {
      final.forEach(function (q2) {
        languagePairs.push({ q: q, q2: q2, nombre: "T(" + q + "," + q2 + ")" });
      });
    });

    const lenguaje = {
      pares: languagePairs,
      texto:
        languagePairs.length === 0
          ? "L(M) = ∅"
          : "L(M) = " +
            languagePairs
              .map(function (pair) {
                return pair.nombre;
              })
              .join(" ∪ "),
      formula: "L(M) = ∪ T(q,q') con q ∈ I, q' ∈ F",
    };

    if (improper.length > 0) {
      return {
        proper: false,
        improper: improper,
        Q: Q,
        B: B,
        Bdetalle: Bdetalle,
        N: N,
        Nnombres: N.map(function (item) {
          return item.nombre;
        }),
        lenguaje: lenguaje,
        reglas: {},
        productions: [],
        counts: {},
        total: 0,
        errors: [
          {
            line: 0,
            message:
              "Convertí el APD a propio (Proposición 1) antes de construir la GLC.",
          },
        ],
        warnings: [],
      };
    }

    const bSet = new Set(B);

    /* -----------------------------------------------------------------
       Regla 1: q] scan (s,q'), q ∈ B  ⇒  N(q,q') → s
       ----------------------------------------------------------------- */
    const filas1 = [];
    scans.forEach(function (scan) {
      if (!bSet.has(scan.label)) {
        return;
      }
      scan.transitions.forEach(function (transition) {
        filas1.push(
          makeRow(
            1,
            scan.label + " ∈ B",
            formatTransition(scan, transition),
            formatN(scan.label, transition.to),
            [transition.symbol]
          )
        );
      });
    });

    /* -----------------------------------------------------------------
       Regla 2: q"] scan (s,q'), q ∈ B  ⇒  N(q,q') → N(q,q") s
       ----------------------------------------------------------------- */
    const filas2 = [];
    B.forEach(function (q) {
      scans.forEach(function (scan) {
        scan.transitions.forEach(function (transition) {
          filas2.push(
            makeRow(
              2,
              q + " ∈ B",
              formatTransition(scan, transition),
              formatN(q, transition.to),
              [formatN(q, scan.label), transition.symbol]
            )
          );
        });
      });
    });

    /* -----------------------------------------------------------------
       Regla 3: q"] write (u,p) y p'] read (u,q'), q ∈ B
                ⇒  N(q,q') → N(q,q") N(p,p')
       ----------------------------------------------------------------- */
    const filas3 = [];
    B.forEach(function (q) {
      writes.forEach(function (writeInstruction) {
        writeInstruction.transitions.forEach(function (writeTransition) {
          reads.forEach(function (readInstruction) {
            readInstruction.transitions.forEach(function (readTransition) {
              if (readTransition.symbol !== writeTransition.symbol) {
                return;
              }
              filas3.push(
                makeRow(
                  3,
                  q + " ∈ B",
                  formatPair(
                    writeInstruction,
                    writeTransition,
                    readInstruction,
                    readTransition
                  ),
                  formatN(q, readTransition.to),
                  [
                    formatN(q, writeInstruction.label),
                    formatN(writeTransition.to, readInstruction.label),
                  ]
                )
              );
            });
          });
        });
      });
    });

    /* -----------------------------------------------------------------
       Regla 4: q] write (u,p) y p'] read (u,q'), q ∈ B
                ⇒  N(q,q') → N(p,p')
       ----------------------------------------------------------------- */
    const filas4 = [];
    writes.forEach(function (writeInstruction) {
      if (!bSet.has(writeInstruction.label)) {
        return;
      }
      writeInstruction.transitions.forEach(function (writeTransition) {
        reads.forEach(function (readInstruction) {
          readInstruction.transitions.forEach(function (readTransition) {
            if (readTransition.symbol !== writeTransition.symbol) {
              return;
            }
            filas4.push(
              makeRow(
                4,
                writeInstruction.label + " ∈ B",
                formatPair(
                  writeInstruction,
                  writeTransition,
                  readInstruction,
                  readTransition
                ),
                formatN(writeInstruction.label, readTransition.to),
                [formatN(writeTransition.to, readInstruction.label)]
              )
            );
          });
        });
      });
    });

    /* -----------------------------------------------------------------
       Regla 5: q ∈ I, q' ∈ F  ⇒  Σ → N(q,q')
       ----------------------------------------------------------------- */
    const filas5 = [];
    initial.forEach(function (q) {
      final.forEach(function (q2) {
        filas5.push(
          makeRow(
            5,
            q + " ∈ I; " + q2 + " ∈ F",
            "I = " + formatSet(initial) + "; F = " + formatSet(final),
            START,
            [formatN(q, q2)]
          )
        );
      });
    });

    /* -----------------------------------------------------------------
       Regla 6: I ∩ F ≠ ∅  ⇒  Σ → λ
       ----------------------------------------------------------------- */
    const intersection = initial.filter(function (state) {
      return final.indexOf(state) !== -1;
    });
    const filas6 = [];
    if (intersection.length > 0) {
      filas6.push(
        makeRow(
          6,
          "I ∩ F = " + formatSet(intersection) + " ≠ ∅",
          intersection.join(", ") + " ∈ I ∩ F",
          START,
          []
        )
      );
    }

    const context = {
      B: B,
      scans: scans,
      writes: writes,
      reads: reads,
      initial: initial,
      final: final,
    };

    const reglas = {
      1: makeRule(1, filas1, context),
      2: makeRule(2, filas2, context),
      3: makeRule(3, filas3, context),
      4: makeRule(4, filas4, context),
      5: makeRule(5, filas5, context),
      6: makeRule(6, filas6, context),
    };

    const productions = [];
    const counts = {};
    [1, 2, 3, 4, 5, 6].forEach(function (numero) {
      counts[numero] = reglas[numero].filas.length;
      reglas[numero].filas.forEach(function (fila) {
        productions.push({
          regla: numero,
          lhs: fila.lhs,
          rhs: fila.rhs.slice(),
          texto: fila.produccion,
        });
      });
    });

    return {
      proper: true,
      improper: [],
      Q: Q,
      B: B,
      Bdetalle: Bdetalle,
      N: N,
      Nnombres: N.map(function (item) {
        return item.nombre;
      }),
      lenguaje: lenguaje,
      reglas: reglas,
      productions: productions,
      counts: counts,
      total: productions.length,
      errors: [],
      warnings: [],
    };
  }

  return {
    buildGrammar: buildGrammar,
    formatN: formatN,
    formatProduction: formatProduction,
    RULE_INFO: RULE_INFO,
    START: START,
    LAMBDA: LAMBDA,
  };
});
