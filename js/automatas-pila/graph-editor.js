/**
 * graph-editor.js
 * -----------------------------------------------------------------------
 * Envoltura interactiva sobre Cytoscape.js que expone una API de alto
 * nivel para editar un APD visualmente: agregar/quitar estados, asignar
 * su tipo (scan/write/read), dibujar transiciones, marcar uno o varios
 * estados como iniciales/finales, etc.
 *
 * Diseño para que sea testeable sin navegador:
 *   - Toda la lógica de "qué son los datos" vive acá, en métodos puros
 *     sobre la instancia de Cytoscape (que puede ser headless).
 *   - Lo único que requiere un navegador real es la interacción de
 *     mouse (arrastrar para conectar, vía cytoscape-edgehandles), que
 *     se activa sólo si se provee un `container` real y la extensión.
 *     Esa interacción, al completarse, termina llamando a los mismos
 *     métodos (addTransition, etc.) que se pueden invocar programática-
 *     mente, así que toda la lógica de negocio queda cubierta por tests
 *     aunque el drag-and-drop en sí no se pueda simular acá.
 *
 * Convenciones visuales (inspiradas en la notación del propio apunte,
 * que ya usa las letras S/R/W dentro de cada nodo):
 *   - Color de nodo según tipo de instrucción (scan/write/read/detención)
 *   - Estado final => borde doble (estilo "double circle" de JFLAP)
 *   - Estado inicial => triángulo sólido (JFLAP-style) apuntando al estado, no una flecha con línea
 *   - Transiciones paralelas entre el mismo par de nodos se abanican
 *     automáticamente para no superponerse.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./graph-model.js"), require("../compartido/curve-geometry.js"));
  } else {
    root.PDAGraphEditor = factory(root.PDAGraphModel, root.PDACurveGeometry);
  }
})(typeof self !== "undefined" ? self : this, function (PDAGraphModel, PDACurveGeometry) {
  "use strict";

  const TYPE_COLORS = {
    scan: "#3b82f6", // azul
    write: "#f59e0b", // ámbar
    read: "#10b981", // verde
    null: "#9ca3af", // gris = estado de detención (sin tipo)
  };

  const RESERVED_PREFIX = "__anchor__";
  const HANDLE_PREFIX = "__handle__";

  // Marcador de build: se loguea a consola al conectar los eventos del
  // handle de curvas, para poder confirmar desde DevTools que el
  // navegador está corriendo esta versión y no una copia en caché.
  const PDA_BUILD_ID = "auto-layout-anchor-fix-1";

  // Distancia del centro del triángulo-marcador de estado inicial al
  // centro del estado real. Calculada para que el vértice del triángulo
  // (a shape-polygon width/2 = 11px de su propio centro) quede tocando
  // el borde del círculo del estado (radio 25, con nodos de 50px): 25+11=36.
  const INITIAL_ARROW_DISTANCE = 36;

  // -------------------------------------------------------------------
  // Utilidades de color puras (para el gradiente "glossy" de los nodos).
  // -------------------------------------------------------------------
  function clamp255(n) {
    return Math.max(0, Math.min(255, Math.round(n)));
  }
  function mixWithColor(hex, target, amount) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const tr = (target >> 16) & 0xff;
    const tg = (target >> 8) & 0xff;
    const tb = target & 0xff;
    const toHex = (n) => clamp255(n).toString(16).padStart(2, "0");
    return `#${toHex(r + (tr - r) * amount)}${toHex(g + (tg - g) * amount)}${toHex(b + (tb - b) * amount)}`;
  }
  function lightenColor(hex, amount) {
    return mixWithColor(hex, 0xffffff, amount);
  }
  function darkenColor(hex, amount) {
    return mixWithColor(hex, 0x000000, amount);
  }

  // -------------------------------------------------------------------
  // Funciones de estilo puras (sin Cytoscape), para poder testearlas
  // directo con un objeto falso {data(key){...}} sin necesitar canvas
  // ni el motor de estilos de Cytoscape (que en modo headless puro no
  // se resuelve sin un renderer real -- se verificó explícitamente).
  // -------------------------------------------------------------------
  const styleFns = {
    nodeBackgroundColor(ele) {
      return TYPE_COLORS[ele.data("type")] || TYPE_COLORS.null;
    },
    // Gradiente radial claro->color base, para un look más "pulido" que
    // un relleno plano. Cytoscape centra el radial automáticamente en
    // el propio nodo, así que sólo hace falta definir los dos colores.
    nodeGradientStops(ele) {
      const base = styleFns.nodeBackgroundColor(ele);
      return `${lightenColor(base, 0.55)} ${base}`;
    },
    // Borde en un tono más oscuro del mismo color (en vez de un gris
    // neutro para todos), para que cada estado se vea como una unidad
    // de color coherente en vez de "relleno + marco separado".
    nodeBorderColor(ele) {
      const base = styleFns.nodeBackgroundColor(ele);
      return darkenColor(base, 0.45);
    },
    nodeLabel(ele) {
      const letter = ele.data("typeLetter");
      return letter ? `${ele.data("label")}\n(${letter})` : `${ele.data("label")}\n(¿?)`;
    },
    // JFLAP dibuja el estado final como círculo doble (dos líneas
    // concéntricas con espacio entre medio). El estilo CSS "double"
    // necesita bastante ancho para que el hueco se note; con 3px queda
    // indistinguible de un borde simple, por eso los finales usan 9px.
    nodeBorderWidth(ele) {
      return ele.data("isFinal") ? 9 : 3;
    },
    nodeBorderStyle(ele) {
      return ele.data("isFinal") ? "double" : "solid";
    },
    edgeCurveStyle(ele) {
      return ele.data("source") === ele.data("target") ? "bezier" : "unbundled-bezier";
    },
    edgeControlPointDistance(ele) {
      return ele.data("controlPointDistance") || 0;
    },
    edgeControlPointWeight(ele) {
      const w = ele.data("controlPointWeight");
      return w == null ? 0.5 : w;
    },
    edgeLoopDirection(ele) {
      return ele.data("loopAngle") != null ? `${ele.data("loopAngle")}deg` : "0deg";
    },
    // Las aristas que el usuario ya "dobló" a mano se resaltan con un
    // trazo levemente más marcado, para que se note que tienen una
    // forma manual y no automática.
    edgeLineColor(ele) {
      if (ele.data("manualCurve")) return "#7dd3fc";
      return "#94a3b8";
    },
  };

  // -------------------------------------------------------------------
  // computeFanningOffsets: función PURA (sin Cytoscape) que decide cómo
  // curvar cada arista para que no se solapen.
  //
  // Regla clave (lo que pedía la consigna, al estilo JFLAP): si entre
  // dos estados A y B hay transiciones en AMBOS sentidos (A->B y B->A),
  // cada sentido se curva hacia un lado distinto -- y ese lado se decide
  // de forma CANÓNICA (según el orden alfabético de los ids, no según
  // quién se dibujó primero), para que no dependa del orden en que el
  // usuario fue creando las transiciones.
  //
  // Si sólo hay un sentido entre A y B (con uno o varios símbolos), esas
  // aristas simplemente se abren en abanico alrededor de la línea recta,
  // sin sesgo hacia ningún lado (no hay con qué "competir" del otro lado).
  //
  // @param {Array<{id,source,target}>} descriptors
  // @returns {Map<id, {controlPointDistance:number} | {loopAngle:number}>}
  // -------------------------------------------------------------------
  function computeFanningOffsets(descriptors) {
    const BUNDLE_GAP = 45; // separación entre los dos sentidos cuando hay ida y vuelta
    const FAN_STEP = 28; // separación entre aristas del mismo sentido (multi-símbolo)
    const LOOP_STEP = 45; // separación angular entre auto-bucles del mismo estado

    const result = new Map();
    const loopGroups = new Map(); // stateId -> [descriptor]
    const pairGroups = new Map(); // "a::b" (ordenado) -> { forward:[], backward:[] }

    descriptors.forEach((d) => {
      if (d.source === d.target) {
        if (!loopGroups.has(d.source)) loopGroups.set(d.source, []);
        loopGroups.get(d.source).push(d);
        return;
      }
      const sorted = [d.source, d.target].slice().sort();
      const key = sorted.join("::");
      if (!pairGroups.has(key)) pairGroups.set(key, { forward: [], backward: [] });
      const group = pairGroups.get(key);
      // "forward" = el sentido que va desde el id menor (alfabéticamente)
      // hacia el mayor; es una convención arbitraria pero FIJA, así que
      // el resultado no depende del orden de creación de las aristas.
      if (d.source === sorted[0]) group.forward.push(d);
      else group.backward.push(d);
    });

    loopGroups.forEach((list) => {
      list.forEach((d, i) => result.set(d.id, { loopAngle: (i * LOOP_STEP) % 360 }));
    });

    pairGroups.forEach((group) => {
      const hasBoth = group.forward.length > 0 && group.backward.length > 0;
      // OJO: para curve-style "unbundled-bezier", Cytoscape ya invierte
      // internamente el vector perpendicular del sentido "swapped" (la
      // vuelta) respecto al sentido "canónico" que registró primero
      // (ver edge-control-points.mjs: swappedpairInfo niega
      // vectorNormInverse). Por lo tanto, para que ambos sentidos se
      // curven hacia lados FÍSICAMENTE opuestos, hay que asignarles el
      // MISMO signo acá -- si les diéramos signos opuestos, el efecto
      // se cancela y las dos aristas terminan del mismo lado (superpuestas).
      const assign = (list) => {
        const n = list.length;
        list.forEach((d, i) => {
          const within = (i - (n - 1) / 2) * FAN_STEP;
          const bias = hasBoth ? BUNDLE_GAP : 0;
          result.set(d.id, { controlPointDistance: bias + within });
        });
      };
      assign(group.forward);
      assign(group.backward);
    });

    return result;
  }

  function buildStylesheet() {
    return [
      {
        selector: "node[!isAnchor][!isHandle]",
        style: {
          shape: "ellipse",
          width: 50,
          height: 50,
          "background-fill": "radial-gradient",
          "background-gradient-stop-colors": styleFns.nodeGradientStops,
          "background-color": styleFns.nodeBackgroundColor, // fallback si el renderer no soporta gradiente
          label: styleFns.nodeLabel,
          "text-wrap": "wrap",
          "text-valign": "center",
          "text-halign": "center",
          "font-family": "IBM Plex Mono, monospace",
          "font-size": 11,
          "font-weight": 600,
          color: "#0b1220",
          "border-width": styleFns.nodeBorderWidth,
          "border-color": styleFns.nodeBorderColor,
          "border-style": styleFns.nodeBorderStyle,
          "transition-property": "border-width, border-color",
          "transition-duration": "0.12s",
        },
      },
      {
        // Marcador de estado inicial, al estilo JFLAP: un TRIÁNGULO
        // sólido apuntando hacia el estado (no una flecha con línea).
        // Cytoscape no tiene una forma "triángulo apuntando a la
        // derecha" predefinida (su 'triangle' built-in apunta hacia
        // arriba, y no hay propiedad de rotación de forma), así que se
        // arma a mano con shape:'polygon' + shape-polygon-points en el
        // espacio normalizado -1..1: (1,0) es el vértice/ápice
        // apuntando a la derecha, y los otros dos puntos forman la base
        // a la izquierda.
        selector: "node[?isAnchor]",
        style: {
          shape: "polygon",
          "shape-polygon-points": "1, 0, -1, -0.85, -1, 0.85",
          width: 22,
          height: 22,
          "background-color": "#22d3ee",
          "border-width": 1.5,
          "border-color": "#083344",
          label: "",
        },
      },
      {
        // Punto de control arrastrable para "doblar" una transición a
        // mano (ver _refreshCurveHandle). Sólo aparece mientras la
        // arista correspondiente está seleccionada. Círculo HUECO
        // (sin relleno, sólo borde) para que se distinga claramente de
        // los estados (que sí tienen relleno) incluso en un diagrama
        // cargado de líneas y etiquetas.
        selector: "node[?isHandle]",
        style: {
          shape: "ellipse",
          width: 22,
          height: 22,
          "background-opacity": 0,
          "border-width": 3,
          "border-color": "#ffffff",
          "border-opacity": 1,
          "underlay-color": "#22d3ee",
          "underlay-opacity": 0.45,
          "underlay-padding": 5,
          "z-index": 999,
          label: "",
        },
      },
      {
        // Líneas guía punteadas del handle hacia los dos estados que
        // conecta la transición seleccionada: ayudan a ubicar el
        // círculo en diagramas con muchas líneas cruzadas.
        selector: "edge[?isGuide]",
        style: {
          width: 1,
          "line-color": "#ffffff",
          "line-style": "dashed",
          "line-dash-pattern": [4, 4],
          "line-opacity": 0.5,
          "target-arrow-shape": "none",
          "source-arrow-shape": "none",
          "curve-style": "straight",
          "z-index": 998,
          label: "",
          events: "no",
        },
      },
      {
        // Selección: glow suave + borde cian (en vez de un simple cambio
        // de color), para un feedback más "pulido" de qué está activo.
        selector: "node:selected[!isAnchor][!isHandle]",
        style: {
          "border-color": "#22d3ee",
          "underlay-color": "#22d3ee",
          "underlay-opacity": 0.35,
          "underlay-padding": 6,
        },
      },
      {
        selector: "edge[!isAnchor]",
        style: {
          width: 2.2,
          "line-color": styleFns.edgeLineColor,
          "target-arrow-color": styleFns.edgeLineColor,
          "target-arrow-shape": "triangle",
          "arrow-scale": 1.1,
          "curve-style": styleFns.edgeCurveStyle,
          "control-point-distances": styleFns.edgeControlPointDistance,
          "control-point-weights": styleFns.edgeControlPointWeight,
          "loop-direction": styleFns.edgeLoopDirection,
          "loop-sweep": "50deg",
          label: "data(symbol)",
          "font-family": "IBM Plex Mono, monospace",
          "font-size": 10,
          color: "#e5edf7",
          "text-background-color": "#16213a",
          "text-background-opacity": 0.92,
          "text-background-shape": "round-rectangle",
          "text-background-padding": 3,
          "text-border-width": 1,
          "text-border-color": "#2c3b57",
          "text-border-opacity": 1,
        },
      },
      {
        selector: "edge:selected",
        style: { "line-color": "#22d3ee", "target-arrow-color": "#22d3ee", width: 3 },
      },
    ];
  }

  // Pequeño helper aislado (y por eso testeable sin edgehandles real):
  // ejecuta `callback` con el valor final de `value`, sin importar si
  // `value` es un string plano (como devuelve window.prompt) o una
  // Promise (como devuelve nuestro modal propio, que es asincrónico).
  function resolveMaybePromise(value, callback) {
    if (value && typeof value.then === "function") {
      value.then(callback);
    } else {
      callback(value);
    }
  }

  class PDAGraphEditor {
    /**
     * @param {HTMLElement|null} container  div real en el navegador, o
     *   null para modo headless (tests / uso sin renderizar).
     * @param {object} options
     * @param {Function} options.cytoscape  referencia a la librería cytoscape
     *   (window.cytoscape en el navegador, o require('cytoscape') en tests).
     * @param {object} [options.edgehandlesConfig] config adicional para
     *   cytoscape-edgehandles, o `false` para desactivarlo explícitamente.
     */
    constructor(container, options) {
      if (!options || !options.cytoscape) {
        throw new Error("PDAGraphEditor requiere options.cytoscape (la librería cytoscape.js).");
      }
      this._cytoscapeLib = options.cytoscape;
      this._edgeCounter = 0;
      this._listeners = { change: [] };

      this.cy = this._cytoscapeLib({
        container: container || undefined,
        headless: !container,
        style: buildStylesheet(),
        elements: [],
        wheelSensitivity: 0.2,
      });

      this._interactive = !!container;
      this.eh = null;
      if (this._interactive && options.edgehandlesConfig !== false) {
        this._setupEdgehandles(options.edgehandlesConfig || {});
      }

      this._activeHandleEdgeId = null;
      this._wireCurveHandleEvents();
      console.log("[APD] PDAGraphEditor listo (build " + PDA_BUILD_ID + ")");
    }

    // -------------------------------------------------------------
    // Edición de curvas: un pequeño "handle" (círculo blanco hueco) aparece sobre
    // la arista seleccionada; arrastrarlo dobla la transición como en
    // JFLAP. Internamente el handle es un nodo más de Cytoscape (así
    // el drag-and-drop nativo funciona gratis), pero nunca forma parte
    // del modelo del autómata (se filtra en graph-model.js igual que
    // los nodos-ancla).
    // -------------------------------------------------------------
    _wireCurveHandleEvents() {
      // Seleccionar/deseleccionar una arista muestra u oculta su handle.
      this.cy.on("select unselect", "edge[!isAnchor]", () => {
        try {
          this._refreshCurveHandle();
        } catch (err) {
          console.error("[APD] error en _refreshCurveHandle:", err);
        }
      });

      // Si el usuario mueve un estado real, dos cosas deben "seguirlo":
      // el handle de edición de curva (si hay uno activo para una
      // arista conectada), y el triángulo de estado inicial (si este
      // estado es uno de los iniciales) -- ninguno de los dos debe
      // quedar flotando en la posición vieja.
      this.cy.on("position", "node[!isAnchor][!isHandle]", (evt) => {
        try {
          this._repositionActiveHandle();
          this._repositionAnchorFor(evt.target);
        } catch (err) {
          console.error("[APD] error reposicionando tras mover un estado:", err);
        }
      });

      // Cuando el propio handle se arrastra, recalculamos la curva.
      this.cy.on("position", "node[?isHandle]", (evt) => {
        try {
          this._onHandleMoved(evt.target);
        } catch (err) {
          console.error("[APD] error en _onHandleMoved:", err);
        }
      });

      // Si la arista se borra por cualquier vía, su handle no debe
      // quedar huérfano.
      this.cy.on("remove", "edge[!isAnchor]", (evt) => {
        if (evt.target.id() === this._activeHandleEdgeId) this._removeCurveHandle();
      });

      // -----------------------------------------------------------
      // Arrastre DIRECTO sobre la línea de la transición para doblarla.
      // Esto es además (no en reemplazo) del círculo-handle: mientras
      // que el círculo depende de acertarle a un elemento chico y
      // separado, esto reacciona al mousedown sobre la MISMA línea que
      // ya sabemos que el usuario puede clickear (porque así la
      // selecciona hoy). Es el mecanismo principal para "curvarla más
      // o menos"; el círculo + líneas guía quedan como indicador visual
      // de hacia dónde está apuntando la curva actual.
      //
      // OJO -- hallazgo importante leyendo el código fuente de
      // Cytoscape (load-listeners.mjs): las ARISTAS tienen
      // `pannable: true` por defecto (a propósito: arrastrar sobre una
      // arista está pensado para "pasar de largo" hacia el paneo del
      // fondo). La primera corrección que probamos acá fue deshabilitar
      // cy.userPanningEnabled() durante el arrastre, pero eso tiene un
      // efecto secundario peor: el propio código de Cytoscape dice
      // literalmente "si el paneo de usuario está deshabilitado, entrá
      // en modo selección de caja (box-select) en su lugar" -- así que
      // sin querer cambiamos "se panea todo" por "se dibuja un
      // rectángulo de selección invisible", que es por lo que la curva
      // seguía sin cambiar. La corrección real es marcar cada
      // transición como NO pannable (unpanify) apenas se crea, para que
      // ni el paneo NI el box-select se disparen al arrastrarla --  sin
      // tocar ninguna configuración global de paneo/selección.
      // -----------------------------------------------------------
      this.cy.on("add", "edge[!isAnchor]", (evt) => evt.target.unpanify());

      this._draggingCurveEdgeId = null;

      this.cy.on("mousedown", "edge[!isAnchor]", (evt) => {
        const edge = evt.target;
        if (edge.data("source") === edge.data("target")) return; // auto-bucles: fuera de alcance
        this._draggingCurveEdgeId = edge.id();
        if (!edge.selected()) edge.select();
      });

      this.cy.on("mousemove", (evt) => {
        if (!this._draggingCurveEdgeId) return;
        const edge = this.cy.getElementById(this._draggingCurveEdgeId);
        if (edge.length === 0 || !evt.position) return;
        const srcPos = this.cy.getElementById(edge.data("source")).position();
        const tgtPos = this.cy.getElementById(edge.data("target")).position();
        const { controlPointDistance, controlPointWeight } = PDACurveGeometry.curveFromHandle(
          srcPos,
          tgtPos,
          evt.position
        );
        edge.data("controlPointDistance", controlPointDistance);
        edge.data("controlPointWeight", controlPointWeight);
        edge.data("manualCurve", true);
        this._repositionActiveHandle(); // el círculo visual acompaña, si está visible
      });

      const endCurveDrag = () => {
        if (!this._draggingCurveEdgeId) return;
        this._draggingCurveEdgeId = null;
        this._emitChange();
      };
      this.cy.on("mouseup", endCurveDrag);
      this.cy.on("mouseout", (evt) => {
        // Si el mouse se va del canvas mientras se arrastraba, cortamos
        // la edición para no dejarla "pegada" al cursor indefinidamente.
        if (evt.target === this.cy) endCurveDrag();
      });

      // -----------------------------------------------------------
      // Doble click sobre una transición: pedir un símbolo nuevo. Acá
      // sólo se emite el evento 'edgeDoubleClick' con el id; quien
      // arma el diálogo (con estilo propio, no un prompt() nativo) es
      // quien use PDAGraphEditor (ver main.js).
      // -----------------------------------------------------------
      this.cy.on("dbltap", "edge[!isAnchor]", (evt) => {
        this._emit("edgeDoubleClick", { edgeId: evt.target.id(), currentSymbol: evt.target.data("symbol") });
      });
    }

    _handleIdFor(edgeId) {
      return `${HANDLE_PREFIX}${edgeId}`;
    }

    _removeCurveHandle() {
      if (!this._activeHandleEdgeId) return;
      const handle = this.cy.getElementById(this._handleIdFor(this._activeHandleEdgeId));
      // cy.remove en cascada también borra las 2 líneas guía conectadas
      // al handle (son aristas que lo tienen como origen/destino).
      if (handle.length > 0) this.cy.remove(handle);
      this._activeHandleEdgeId = null;
    }

    // Muestra el handle (círculo hueco blanco) de la arista actualmente
    // seleccionada, junto con dos líneas guía punteadas hacia los
    // estados que conecta -- para que sea fácil de ubicar incluso en un
    // diagrama con muchas transiciones cruzadas. Oculta cualquier otro
    // handle que hubiera quedado de una selección anterior.
    _refreshCurveHandle() {
      const selected = this.cy.edges("[!isAnchor]:selected").filter((e) => e.data("source") !== e.data("target"));
      this._removeCurveHandle();
      if (selected.length !== 1) return;

      const edge = selected[0];
      const srcId = edge.data("source");
      const tgtId = edge.data("target");
      const srcPos = this.cy.getElementById(srcId).position();
      const tgtPos = this.cy.getElementById(tgtId).position();
      const pos = PDACurveGeometry.handlePosition(
        srcPos,
        tgtPos,
        edge.data("controlPointDistance") || 0,
        edge.data("controlPointWeight") != null ? edge.data("controlPointWeight") : 0.5
      );

      const handleId = this._handleIdFor(edge.id());
      this.cy.add([
        {
          group: "nodes",
          data: { id: handleId, isHandle: true, isAnchor: false, forEdge: edge.id() },
          position: pos,
        },
        {
          group: "edges",
          data: { id: `${handleId}::guideSrc`, source: handleId, target: srcId, isGuide: true, isAnchor: false },
        },
        {
          group: "edges",
          data: { id: `${handleId}::guideTgt`, source: handleId, target: tgtId, isGuide: true, isAnchor: false },
        },
      ]);
      this._activeHandleEdgeId = edge.id();
    }

    // Reacomoda (sin recalcular valores) el handle visible para que
    // siga la curva cuando se mueve alguno de los estados que conecta.
    _repositionActiveHandle() {
      if (!this._activeHandleEdgeId) return;
      const edge = this.cy.getElementById(this._activeHandleEdgeId);
      const handle = this.cy.getElementById(this._handleIdFor(this._activeHandleEdgeId));
      if (edge.length === 0 || handle.length === 0) return;
      const srcPos = this.cy.getElementById(edge.data("source")).position();
      const tgtPos = this.cy.getElementById(edge.data("target")).position();
      const pos = PDACurveGeometry.handlePosition(
        srcPos,
        tgtPos,
        edge.data("controlPointDistance") || 0,
        edge.data("controlPointWeight") != null ? edge.data("controlPointWeight") : 0.5
      );
      handle.position(pos);
    }

    // El usuario arrastró el handle: recalculamos distance/weight a
    // partir de su nueva posición y se los aplicamos a la arista, que
    // queda marcada como "editada a mano" (ya no se retoca con el
    // abanico automático hasta que se resetee explícitamente).
    _onHandleMoved(handleNode) {
      const edgeId = handleNode.data("forEdge");
      const edge = this.cy.getElementById(edgeId);
      if (edge.length === 0) return;
      const srcPos = this.cy.getElementById(edge.data("source")).position();
      const tgtPos = this.cy.getElementById(edge.data("target")).position();
      const { controlPointDistance, controlPointWeight } = PDACurveGeometry.curveFromHandle(
        srcPos,
        tgtPos,
        handleNode.position()
      );
      edge.data("controlPointDistance", controlPointDistance);
      edge.data("controlPointWeight", controlPointWeight);
      edge.data("manualCurve", true);
    }

    // Descarta el ajuste manual de una transición y la vuelve a dejar
    // en manos del abanico automático (computeFanningOffsets).
    resetEdgeCurve(edgeId) {
      const edge = this.cy.getElementById(edgeId);
      if (edge.length === 0) throw new Error(`No existe la transición "${edgeId}".`);
      edge.removeData("manualCurve");
      this._recomputeEdgeFanning();
      if (this._activeHandleEdgeId === edgeId) this._refreshCurveHandle();
      this._emitChange();
    }

    // Corre un layout automático (p.ej. "cose") SÓLO sobre los estados
    // y transiciones reales -- nunca sobre los triángulos de estado
    // inicial ni el handle de edición de curvas.
    //
    // Motivo: el triángulo ya no tiene ninguna arista conectándolo al
    // estado (se sacó a propósito, ver el pedido de "que sea un
    // triángulo, no una flecha"), así que para un algoritmo de fuerzas
    // como 'cose' es un nodo totalmente DESCONECTADO -- y esos suelen
    // terminar en cualquier posición según la física del layout, sin
    // relación alguna con el estado que deberían acompañar. Antes el
    // triángulo se reposicionaba con el offset correcto cada vez que
    // el ESTADO se movía (evento 'position'), pero si el layout
    // TAMBIÉN movía al triángulo por su cuenta (por ser un nodo más
    // para 'cose'), quién "ganaba" dependía del orden en que se
    // asentaban los nodos -- de ahí que a veces quedara bien y a veces
    // en cualquier lugar. La solución es que el layout ni se entere de
    // que el triángulo existe: se lo excluye del conjunto de elementos
    // sobre el que corre, y se lo reposiciona a mano una vez que el
    // layout terminó.
    runAutoLayout(options) {
      const opts = Object.assign({ name: "cose", fit: true, padding: 40 }, options);
      const realElements = this.cy.elements("node[!isAnchor][!isHandle], edge[!isAnchor][!isGuide]");
      const layout = realElements.layout(opts);

      const fixDecorations = () => {
        this.cy.nodes("[?isInitial]").forEach((n) => this._repositionAnchorFor(n));
        this._repositionActiveHandle();
      };

      layout.one("layoutstop", fixDecorations);
      layout.run();
      fixDecorations(); // por si el layout no es animado y no dispara 'layoutstop' de forma asincrónica
      return layout;
    }

    // -------------------------------------------------------------
    // Modo "conectar" (como el botón de transiciones de JFLAP): activa
    // el modo dibujo de cytoscape-edgehandles, donde CADA click sobre
    // un estado inicia/termina una transición en vez de seleccionarlo.
    // Clickear dos veces el mismo estado genera un auto-bucle.
    // -------------------------------------------------------------
    // -------------------------------------------------------------
    // Modo "conectar" (como el botón de transiciones de JFLAP): activa
    // el modo dibujo de cytoscape-edgehandles, donde CADA click sobre
    // un estado inicia/termina una transición en vez de seleccionarlo.
    // Clickear dos veces el mismo estado genera un auto-bucle.
    //
    // OJO: cytoscape-edgehandles queda "enabled" por defecto ni bien se
    // registra (incluso con drawMode en false), lo que activa su propio
    // indicador al pasar el mouse cerca del borde de CUALQUIER nodo y
    // puede competir con el arrastre normal (por ejemplo, con el círculo
    // de edición de curvas). Por eso acá no sólo togglea drawMode, sino
    // toda la extensión: fuera del modo conectar, edgehandles queda
    // completamente apagado y no interfiere en nada.
    // -------------------------------------------------------------
    enableConnectMode() {
      if (!this.eh) return;
      if (typeof this.eh.enable === "function") this.eh.enable();
      if (typeof this.eh.enableDrawMode === "function") this.eh.enableDrawMode();
    }
    disableConnectMode() {
      if (!this.eh) return;
      if (typeof this.eh.disableDrawMode === "function") this.eh.disableDrawMode();
      if (typeof this.eh.disable === "function") this.eh.disable();
    }

    // -------------------------------------------------------------
    // Interacción de mouse (sólo tiene efecto real con container+navegador)
    // -------------------------------------------------------------
    _setupEdgehandles(userConfig) {
      if (typeof this.cy.edgehandles !== "function") {
        // La extensión no fue registrada (cytoscape.use(edgehandles)) antes
        // de crear esta instancia; se omite silenciosamente en modo headless.
        return;
      }
      const defaults = {
        canConnect: (sourceNode, targetNode) => !sourceNode.data("isAnchor") && !targetNode.data("isAnchor"),
        edgeParams: () => ({ data: {} }),
        hoverDelay: 150,
        snap: true,
      };
      this.eh = this.cy.edgehandles(Object.assign(defaults, userConfig));
      // Apagada por defecto: sólo se enciende explícitamente al activar
      // el modo conectar (ver enableConnectMode). Ver nota más arriba.
      if (typeof this.eh.disable === "function") this.eh.disable();

      // Cuando el usuario termina de arrastrar (o, en modo dibujo,
      // termina de clickear origen y destino), pedimos el símbolo y
      // delegamos en addTransition (la MISMA función que se puede
      // llamar programáticamente / desde tests). promptSymbol puede
      // devolver el string directamente (como window.prompt) o una
      // Promise (como nuestro modal propio, que es asincrónico);
      // soportamos ambos casos.
      this.cy.on("ehcomplete", (event, sourceNode, targetNode, addedEdge) => {
        addedEdge.remove(); // descartamos la arista "cruda" de edgehandles...

        const applySymbol = (symbol) => {
          if (symbol === null || symbol === undefined || symbol === "") return; // cancelado
          try {
            this.addTransition(sourceNode.id(), targetNode.id(), symbol);
          } catch (err) {
            if (userConfig.onError) userConfig.onError(err.message);
            else window.alert(err.message);
          }
        };

        const result = userConfig.promptSymbol
          ? userConfig.promptSymbol(sourceNode.id(), targetNode.id())
          : window.prompt(`Símbolo para la transición ${sourceNode.id()} → ${targetNode.id()}:`, "");

        resolveMaybePromise(result, applySymbol);
      });
    }

    // -------------------------------------------------------------
    // Eventos
    // -------------------------------------------------------------
    on(eventName, cb) {
      if (!this._listeners[eventName]) this._listeners[eventName] = [];
      this._listeners[eventName].push(cb);
    }
    off(eventName, cb) {
      if (!this._listeners[eventName]) return;
      this._listeners[eventName] = this._listeners[eventName].filter((f) => f !== cb);
    }
    _emit(eventName, payload) {
      (this._listeners[eventName] || []).forEach((cb) => cb(payload));
    }
    _emitChange() {
      this._emit("change", this.exportModel());
    }

    // -------------------------------------------------------------
    // Validaciones de identificadores
    // -------------------------------------------------------------
    _validateId(id) {
      if (typeof id !== "string" || id.trim() === "") {
        throw new Error("El identificador de estado no puede estar vacío.");
      }
      if (/\s/.test(id)) {
        throw new Error(`El identificador de estado "${id}" no puede contener espacios.`);
      }
      if (id.startsWith(RESERVED_PREFIX) || id.startsWith(HANDLE_PREFIX)) {
        throw new Error(`Ese prefijo está reservado internamente.`);
      }
    }

    // -------------------------------------------------------------
    // Estados
    // -------------------------------------------------------------
    addState(id, opts) {
      opts = opts || {};
      this._validateId(id);
      if (this.cy.getElementById(id).length > 0) {
        throw new Error(`Ya existe un estado "${id}".`);
      }
      const type = opts.type || null;
      this.cy.add({
        group: "nodes",
        data: {
          id,
          label: id,
          type,
          typeLetter: type ? PDAGraphModel.TYPE_LETTER[type] : "",
          isInitial: false,
          isFinal: false,
          isAnchor: false,
        },
        position: this._newStatePosition(opts),
      });
      this._emitChange();
      return id;
    }

    // Dónde ubicar un estado nuevo si no se especificó una posición
    // explícita: en el centro de lo que el usuario está mirando AHORA
    // (el viewport visible), no en un punto fijo del "mundo" del grafo
    // que podría estar lejos de la pantalla si se paneó o se hizo zoom.
    // Con jitter chico para que agregar varios seguidos no los apile
    // exactamente uno sobre otro.
    _newStatePosition(opts) {
      if (opts.x != null && opts.y != null) return { x: opts.x, y: opts.y };

      const jitterX = (Math.random() - 0.5) * 60;
      const jitterY = (Math.random() - 0.5) * 60;

      if (this._interactive && this.cy.width() > 0 && this.cy.height() > 0) {
        const ext = this.cy.extent(); // {x1,y1,x2,y2,...} visible AHORA, en coords del modelo
        return {
          x: opts.x != null ? opts.x : (ext.x1 + ext.x2) / 2 + jitterX,
          y: opts.y != null ? opts.y : (ext.y1 + ext.y2) / 2 + jitterY,
        };
      }

      // Headless o sin tamaño real (tests): no hay "viewport visible",
      // así que se mantiene el comportamiento anterior.
      return {
        x: opts.x != null ? opts.x : Math.random() * 400 + 50,
        y: opts.y != null ? opts.y : Math.random() * 300 + 50,
      };
    }

    removeState(id) {
      const node = this.cy.getElementById(id);
      if (node.length === 0) throw new Error(`No existe el estado "${id}".`);
      this._removeAnchorFor(id);
      this.cy.remove(node); // cascada: cytoscape borra también las aristas conectadas
      this._recomputeEdgeFanning();
      this._emitChange();
    }

    relabelState(oldId, newId) {
      const node = this.cy.getElementById(oldId);
      if (node.length === 0) throw new Error(`No existe el estado "${oldId}".`);
      this._validateId(newId);
      if (oldId === newId) return;
      if (this.cy.getElementById(newId).length > 0) {
        throw new Error(`Ya existe un estado "${newId}".`);
      }

      const d = Object.assign({}, node.data());
      const pos = Object.assign({}, node.position());
      const wasInitial = d.isInitial;

      // Reconectar aristas que tocaban oldId hacia newId.
      const incoming = node.incomers("edge[!isAnchor]");
      const outgoing = node.outgoers("edge[!isAnchor]");
      const edgesToRebuild = [];
      incoming.forEach((e) =>
        edgesToRebuild.push({ source: e.data("source"), target: newId, symbol: e.data("symbol") })
      );
      outgoing.forEach((e) =>
        edgesToRebuild.push({ source: newId, target: e.data("target"), symbol: e.data("symbol") })
      );

      this._removeAnchorFor(oldId);
      this.cy.remove(node); // se lleva puestas las aristas viejas también

      d.id = newId;
      d.label = newId;
      this.cy.add({ group: "nodes", data: d, position: pos });

      edgesToRebuild.forEach((e) => {
        this.cy.add({
          group: "edges",
          data: { id: `e${this._edgeCounter++}`, source: e.source, target: e.target, symbol: e.symbol, isAnchor: false },
        });
      });

      if (wasInitial) this._addAnchorFor(newId);
      this._recomputeEdgeFanning();
      this._emitChange();
    }

    setStateType(id, type) {
      const node = this.cy.getElementById(id);
      if (node.length === 0) throw new Error(`No existe el estado "${id}".`);
      if (type !== null && !["scan", "write", "read"].includes(type)) {
        throw new Error(`Tipo inválido "${type}". Debe ser scan, write, read, o null.`);
      }
      node.data("type", type);
      node.data("typeLetter", type ? PDAGraphModel.TYPE_LETTER[type] : "");
      this._emitChange();
    }

    toggleInitial(id, forceValue) {
      const node = this.cy.getElementById(id);
      if (node.length === 0) throw new Error(`No existe el estado "${id}".`);
      const newVal = forceValue != null ? !!forceValue : !node.data("isInitial");
      node.data("isInitial", newVal);
      if (newVal) this._addAnchorFor(id);
      else this._removeAnchorFor(id);
      this._emitChange();
    }

    toggleFinal(id, forceValue) {
      const node = this.cy.getElementById(id);
      if (node.length === 0) throw new Error(`No existe el estado "${id}".`);
      const newVal = forceValue != null ? !!forceValue : !node.data("isFinal");
      node.data("isFinal", newVal);
      this._emitChange();
    }

    _addAnchorFor(stateId) {
      const anchorId = PDAGraphModel.anchorIdFor(stateId);
      if (this.cy.getElementById(anchorId).length > 0) return; // ya existe
      const node = this.cy.getElementById(stateId);
      const pos = node.position();
      this.cy.add({
        group: "nodes",
        data: { id: anchorId, isAnchor: true, isInitial: false, isFinal: false },
        position: { x: pos.x - INITIAL_ARROW_DISTANCE, y: pos.y },
      });
    }

    // Si `node` es un estado inicial (tiene triángulo propio), lo
    // reposiciona para que siga acompañándolo al lado izquierdo,
    // tocando el círculo -- se llama cada vez que un estado real se
    // mueve (drag, auto-ordenar, etc.), no sólo al crear el triángulo.
    _repositionAnchorFor(node) {
      if (!node.data("isInitial")) return;
      const anchor = this.cy.getElementById(PDAGraphModel.anchorIdFor(node.id()));
      if (anchor.length === 0) return;
      const pos = node.position();
      anchor.position({ x: pos.x - INITIAL_ARROW_DISTANCE, y: pos.y });
    }

    _removeAnchorFor(stateId) {
      const anchorId = PDAGraphModel.anchorIdFor(stateId);
      const anchorNode = this.cy.getElementById(anchorId);
      if (anchorNode.length > 0) this.cy.remove(anchorNode);
    }

    // -------------------------------------------------------------
    // Transiciones
    // -------------------------------------------------------------
    addTransition(fromId, toId, symbol) {
      const fromNode = this.cy.getElementById(fromId);
      const toNode = this.cy.getElementById(toId);
      if (fromNode.length === 0) throw new Error(`No existe el estado origen "${fromId}".`);
      if (toNode.length === 0) throw new Error(`No existe el estado destino "${toId}".`);
      if (fromNode.data("isAnchor") || toNode.data("isAnchor")) {
        throw new Error("No se pueden crear transiciones hacia/desde nodos internos.");
      }
      if (!fromNode.data("type")) {
        throw new Error(
          `El estado "${fromId}" todavía no tiene un tipo asignado (scan/write/read). ` +
            `Asigná el tipo antes de agregarle transiciones.`
        );
      }
      if (symbol === undefined || symbol === null || symbol === "") {
        throw new Error("El símbolo de la transición no puede estar vacío.");
      }
      const id = `e${this._edgeCounter++}`;
      this.cy.add({
        group: "edges",
        data: { id, source: fromId, target: toId, symbol: String(symbol), isAnchor: false },
      });
      this._recomputeEdgeFanning();
      this._emitChange();
      return id;
    }

    removeTransition(edgeId) {
      const edge = this.cy.getElementById(edgeId);
      if (edge.length === 0) throw new Error(`No existe la transición "${edgeId}".`);
      this.cy.remove(edge);
      this._recomputeEdgeFanning();
      this._emitChange();
    }

    // Cambia el símbolo de una transición ya existente (usado por el
    // doble click sobre una arista, ver evento 'edgeDoubleClick').
    setTransitionSymbol(edgeId, symbol) {
      const edge = this.cy.getElementById(edgeId);
      if (edge.length === 0) throw new Error(`No existe la transición "${edgeId}".`);
      if (symbol === undefined || symbol === null || symbol === "") {
        throw new Error("El símbolo de la transición no puede estar vacío.");
      }
      edge.data("symbol", String(symbol));
      this._emitChange();
    }

    // Recalcula el "abanico" de aristas: llama a la función pura
    // computeFanningOffsets (testeable sin Cytoscape) y aplica el
    // resultado a los datos de cada arista real -- salvo las que el
    // usuario ya dobló a mano (manualCurve), que se dejan intactas.
    _recomputeEdgeFanning() {
      const autoEdges = this.cy.edges("[!isAnchor]").filter((e) => !e.data("manualCurve"));
      const descriptors = autoEdges.map((e) => ({
        id: e.id(),
        source: e.data("source"),
        target: e.data("target"),
      }));
      const offsets = computeFanningOffsets(descriptors);
      autoEdges.forEach((e) => {
        const o = offsets.get(e.id());
        if (o.loopAngle != null) e.data("loopAngle", o.loopAngle);
        else {
          e.data("controlPointDistance", o.controlPointDistance);
          e.data("controlPointWeight", 0.5);
        }
      });
    }

    // -------------------------------------------------------------
    // Selección (para que la UI sepa sobre qué estado/transición
    // actuar cuando el usuario aprieta un botón de la barra de
    // herramientas, en vez de tener que tocar this.cy directamente).
    // -------------------------------------------------------------
    getSelectedStateId() {
      const sel = this.cy.nodes("[!isAnchor][!isHandle]:selected");
      return sel.length > 0 ? sel[0].id() : null;
    }

    getSelectedEdgeId() {
      const sel = this.cy.edges("[!isAnchor]:selected");
      return sel.length > 0 ? sel[0].id() : null;
    }

    // -------------------------------------------------------------
    // Carga / exportación del modelo completo
    // -------------------------------------------------------------
    loadModel(pda) {
      this.cy.elements().remove();
      this._edgeCounter = 0;
      const { nodes, edges } = PDAGraphModel.modelToElements(pda);
      this.cy.add(nodes.concat(edges));
      this._edgeCounter = edges.length;

      if (this.cy.nodes().length > 0) {
        this.cy.layout({ name: "circle", fit: true, padding: 40 }).run();
      }

      pda.initialStates.forEach((s) => this._addAnchorFor(s));
      this._recomputeEdgeFanning();
      this._emitChange();
    }

    exportModel() {
      return PDAGraphModel.elementsToModel(this.cy);
    }

    toProgramText(serializeProgram) {
      // Se recibe serializeProgram (de parser.js) por parámetro para no
      // generar una dependencia dura de este módulo hacia parser.js.
      return serializeProgram(this.exportModel());
    }

    clear() {
      this.cy.elements().remove();
      this._edgeCounter = 0;
      this._emitChange();
    }

    destroy() {
      this.cy.destroy();
    }
  }

  // Se exponen para poder testear la lógica de estilo/abanico como
  // funciones puras, sin depender del motor de estilos de Cytoscape
  // (que en modo headless puro no se resuelve sin un renderer real).
  PDAGraphEditor.computeFanningOffsets = computeFanningOffsets;
  PDAGraphEditor.styleFns = styleFns;
  PDAGraphEditor.INITIAL_ARROW_DISTANCE = INITIAL_ARROW_DISTANCE;
  PDAGraphEditor.HANDLE_PREFIX = HANDLE_PREFIX;
  PDAGraphEditor.lightenColor = lightenColor;
  PDAGraphEditor.darkenColor = darkenColor;
  PDAGraphEditor.resolveMaybePromise = resolveMaybePromise;
  PDAGraphEditor.buildStylesheet = buildStylesheet;

  return PDAGraphEditor;
});
