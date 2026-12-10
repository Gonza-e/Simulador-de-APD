/**
 * fsm-graph-editor.js
 * -----------------------------------------------------------------------
 * Editor gráfico interactivo de una máquina de estados finitos (aceptor,
 * Moore o Mealy) sobre Cytoscape.js.
 *
 * Sigue los patrones del editor del APD y del AEFND, pero es un módulo
 * aparte para no modificarlos:
 *
 *   - modo "conectar" al estilo JFLAP (click origen, click destino;
 *     click dos veces en el mismo estado = auto-bucle)
 *   - un único estado inicial (marcar otro mueve el triángulo)
 *   - estados finales sólo para aceptores
 *   - Moore: nodo rotulado "q/salida"
 *   - Mealy: una arista por transición, rotulada "entrada/salida"
 *   - aceptor/Moore: aristas agrupadas por par origen-destino
 *   - círculo arrastrable para doblar cada transición (curve-geometry.js)
 *   - bloqueo inline de transiciones duplicadas (estado, entrada) en
 *     Moore y Mealy
 *   - modo de sólo lectura para el diagrama de la máquina reducida
 *
 * Se expone como módulo UMD: window.FSMGraphEditor / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("./fsm-model.js"),
      require("./fsm-graph-model.js"),
      require("../compartido/curve-geometry.js")
    );
  } else {
    root.FSMGraphEditor = factory(
      root.FSMModel,
      root.FSMGraphModel,
      root.PDACurveGeometry
    );
  }
})(typeof self !== "undefined" ? self : this, function (
  FSMModel,
  FSMGraphModel,
  PDACurveGeometry
) {
  "use strict";

  const RESERVED_PREFIX = "__anchor__";
  const HANDLE_PREFIX = "__handle__";
  const INITIAL_ARROW_DISTANCE = 36;

  const styleFns = {
    nodeBackgroundColor() {
      return "#334155";
    },
    nodeGradientStops() {
      return "#64748b #334155";
    },
    nodeBorderColor(ele) {
      return ele.data("isFinal") ? "#fbbf24" : "#94a3b8";
    },
    nodeBorderWidth(ele) {
      return ele.data("isFinal") ? 9 : 2.5;
    },
    nodeBorderStyle(ele) {
      return ele.data("isFinal") ? "double" : "solid";
    },
    edgeCurveStyle(ele) {
      return ele.data("source") === ele.data("target")
        ? "bezier"
        : "unbundled-bezier";
    },
    edgeControlPointDistance(ele) {
      return ele.data("controlPointDistance") || 0;
    },
    edgeControlPointWeight(ele) {
      const weight = ele.data("controlPointWeight");
      return weight == null ? 0.5 : weight;
    },
    edgeLoopDirection(ele) {
      return ele.data("loopAngle") != null
        ? ele.data("loopAngle") + "deg"
        : "0deg";
    },
    edgeLineColor(ele) {
      if (ele.data("manualCurve")) {
        return "#7dd3fc";
      }
      return ele.data("isMealy") ? "#c4b5fd" : "#94a3b8";
    },
  };

  /**
   * Abanico automático. Aceptor/Moore tienen una arista por par de
   * estados; Mealy puede tener varias aristas entre el mismo par, así
   * que se reparten distancias de control.
   */
  function computeFanningOffsets(descriptors) {
    const BUNDLE_GAP = 45;
    const result = new Map();
    const loopGroups = new Map();
    const pairGroups = new Map();

    (descriptors || []).forEach(function (descriptor) {
      if (descriptor.source === descriptor.target) {
        if (!loopGroups.has(descriptor.source)) {
          loopGroups.set(descriptor.source, []);
        }
        loopGroups.get(descriptor.source).push(descriptor);
        return;
      }
      const sorted = [descriptor.source, descriptor.target].slice().sort();
      const pairKey = sorted.join("::");
      if (!pairGroups.has(pairKey)) {
        pairGroups.set(pairKey, { forward: [], backward: [] });
      }
      const group = pairGroups.get(pairKey);
      if (descriptor.source === sorted[0]) {
        group.forward.push(descriptor);
      } else {
        group.backward.push(descriptor);
      }
    });

    loopGroups.forEach(function (list) {
      list.forEach(function (descriptor, index) {
        result.set(descriptor.id, { loopAngle: (index * 45) % 360 });
      });
    });

    function assign(list, hasBoth) {
      list.forEach(function (descriptor, index) {
        let distance;
        if (list.length === 1) {
          distance = hasBoth ? BUNDLE_GAP : 0;
        } else if (hasBoth) {
          distance = BUNDLE_GAP + index * BUNDLE_GAP;
        } else {
          distance = (index - (list.length - 1) / 2) * BUNDLE_GAP;
        }
        result.set(descriptor.id, {
          controlPointDistance: distance,
          controlPointWeight: 0.5,
        });
      });
    }

    pairGroups.forEach(function (group) {
      const hasBoth =
        group.forward.length > 0 && group.backward.length > 0;
      assign(group.forward, hasBoth);
      assign(group.backward, hasBoth);
    });

    return result;
  }

  function buildStylesheet() {
    return [
      {
        selector: "node[!isAnchor][!isHandle]",
        style: {
          shape: "ellipse",
          width: 56,
          height: 56,
          "background-fill": "radial-gradient",
          "background-gradient-stop-colors": styleFns.nodeGradientStops,
          "background-color": styleFns.nodeBackgroundColor,
          label: "data(label)",
          "text-valign": "center",
          "text-halign": "center",
          "font-family": "IBM Plex Mono, monospace",
          "font-size": 12,
          "font-weight": 600,
          color: "#e5edf7",
          "border-width": styleFns.nodeBorderWidth,
          "border-color": styleFns.nodeBorderColor,
          "border-style": styleFns.nodeBorderStyle,
          "transition-property": "border-width, border-color",
          "transition-duration": "0.12s",
        },
      },
      {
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
        selector: "node:selected[!isAnchor][!isHandle]",
        style: {
          "border-color": "#22d3ee",
          "underlay-color": "#22d3ee",
          "underlay-opacity": 0.35,
          "underlay-padding": 6,
        },
      },
      {
        selector: "edge[!isAnchor][!isGuide]",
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
          "font-size": 11,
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
        style: {
          "line-color": "#22d3ee",
          "target-arrow-color": "#22d3ee",
          width: 3,
        },
      },
    ];
  }

  function resolveMaybePromise(value, callback) {
    if (value && typeof value.then === "function") {
      value.then(callback);
    } else {
      callback(value);
    }
  }

  function normalizeSymbol(value, label) {
    const symbol = String(value == null ? "" : value).trim();
    if (symbol === "") {
      throw new Error(
        "El campo «" + label + "» no puede estar vacío."
      );
    }
    if (!FSMModel.SIMBOLO_PATTERN.test(symbol)) {
      throw new Error(
        'El valor "' +
          symbol +
          '" no es válido: debe ser un solo carácter alfanumérico.'
      );
    }
    return symbol;
  }

  function normalizeSymbols(value) {
    const raw = FSMGraphModel.splitSymbols(value);
    if (raw.length === 0) {
      throw new Error(
        "El símbolo de la transición no puede estar vacío."
      );
    }
    const symbols = [];
    raw.forEach(function (symbol) {
      if (!FSMModel.SIMBOLO_PATTERN.test(symbol)) {
        throw new Error(
          'El símbolo "' +
            symbol +
            '" no es válido: debe ser un solo carácter alfanumérico.'
        );
      }
      if (symbols.indexOf(symbol) === -1) {
        symbols.push(symbol);
      }
    });
    return symbols;
  }

  class FSMGraphEditor {
    constructor(container, options) {
      if (!options || !options.cytoscape) {
        throw new Error(
          "FSMGraphEditor requiere options.cytoscape (la librería cytoscape.js)."
        );
      }

      this._cytoscapeLib = options.cytoscape;
      this._tipo = FSMModel.TIPOS.indexOf(options.tipo) !== -1
        ? options.tipo
        : "aceptor";
      this._readonly = !!options.readonly;
      this._edgeCounter = 0;
      this._listeners = { change: [], edgeDoubleClick: [] };

      this.cy = this._cytoscapeLib({
        container: container || undefined,
        headless: !container,
        style: buildStylesheet(),
        elements: [],
        wheelSensitivity: 0.2,
      });

      this._interactive = !!container;
      this.eh = null;
      if (
        this._interactive &&
        !this._readonly &&
        options.edgehandlesConfig !== false
      ) {
        this._setupEdgehandles(options.edgehandlesConfig || {});
      }

      this._activeHandleEdgeId = null;
      if (!this._readonly) {
        this._wireCurveHandleEvents();
      }
    }

    // -------------------------------------------------------------
    // Curvas (mismo mecanismo que el editor del APD)
    // -------------------------------------------------------------
    _wireCurveHandleEvents() {
      this.cy.on("select unselect", "edge[!isAnchor][!isGuide]", () => {
        try {
          this._refreshCurveHandle();
        } catch (err) {
          console.error("[FSM] error en _refreshCurveHandle:", err);
        }
      });

      this.cy.on("position", "node[!isAnchor][!isHandle]", (evt) => {
        try {
          this._repositionActiveHandle();
          this._repositionAnchorFor(evt.target);
        } catch (err) {
          console.error("[FSM] error reposicionando un estado:", err);
        }
      });

      this.cy.on("position", "node[?isHandle]", (evt) => {
        try {
          this._onHandleMoved(evt.target);
        } catch (err) {
          console.error("[FSM] error en _onHandleMoved:", err);
        }
      });

      this.cy.on("remove", "edge[!isAnchor][!isGuide]", (evt) => {
        if (evt.target.id() === this._activeHandleEdgeId) {
          this._removeCurveHandle();
        }
      });

      this.cy.on("add", "edge[!isAnchor][!isGuide]", (evt) => {
        evt.target.unpanify();
      });

      this._draggingCurveEdgeId = null;

      this.cy.on("mousedown", "edge[!isAnchor][!isGuide]", (evt) => {
        const edge = evt.target;
        if (edge.data("source") === edge.data("target")) {
          return;
        }
        this._draggingCurveEdgeId = edge.id();
        if (!edge.selected()) {
          edge.select();
        }
      });

      this.cy.on("mousemove", (evt) => {
        if (!this._draggingCurveEdgeId) {
          return;
        }
        const edge = this.cy.getElementById(this._draggingCurveEdgeId);
        if (edge.length === 0 || !evt.position) {
          return;
        }
        const sourcePos = this.cy
          .getElementById(edge.data("source"))
          .position();
        const targetPos = this.cy
          .getElementById(edge.data("target"))
          .position();
        const curve = PDACurveGeometry.curveFromHandle(
          sourcePos,
          targetPos,
          evt.position
        );
        edge.data("controlPointDistance", curve.controlPointDistance);
        edge.data("controlPointWeight", curve.controlPointWeight);
        edge.data("manualCurve", true);
        this._repositionActiveHandle();
      });

      const endCurveDrag = () => {
        if (!this._draggingCurveEdgeId) {
          return;
        }
        this._draggingCurveEdgeId = null;
        this._emitChange();
      };
      this.cy.on("mouseup", endCurveDrag);
      this.cy.on("mouseout", (evt) => {
        if (evt.target === this.cy) {
          endCurveDrag();
        }
      });

      this.cy.on("dbltap", "edge[!isAnchor][!isGuide]", (evt) => {
        const edge = evt.target;
        this._emit("edgeDoubleClick", {
          edgeId: edge.id(),
          tipo: this._tipo,
          symbol: edge.data("symbol"),
          entrada: edge.data("entrada"),
          salida: edge.data("salida"),
        });
      });
    }

    _handleIdFor(edgeId) {
      return HANDLE_PREFIX + edgeId;
    }

    _removeCurveHandle() {
      if (!this._activeHandleEdgeId) {
        return;
      }
      const handle = this.cy.getElementById(
        this._handleIdFor(this._activeHandleEdgeId)
      );
      if (handle.length > 0) {
        this.cy.remove(handle);
      }
      this._activeHandleEdgeId = null;
    }

    _refreshCurveHandle() {
      const selected = this.cy
        .edges("[!isAnchor][!isGuide]:selected")
        .filter(function (edge) {
          return edge.data("source") !== edge.data("target");
        });
      this._removeCurveHandle();
      if (selected.length !== 1) {
        return;
      }

      const edge = selected[0];
      const sourceId = edge.data("source");
      const targetId = edge.data("target");
      const sourcePos = this.cy.getElementById(sourceId).position();
      const targetPos = this.cy.getElementById(targetId).position();
      const position = PDACurveGeometry.handlePosition(
        sourcePos,
        targetPos,
        edge.data("controlPointDistance") || 0,
        edge.data("controlPointWeight") != null
          ? edge.data("controlPointWeight")
          : 0.5
      );

      const handleId = this._handleIdFor(edge.id());
      this.cy.add([
        {
          group: "nodes",
          data: {
            id: handleId,
            isHandle: true,
            isAnchor: false,
            forEdge: edge.id(),
          },
          position: position,
        },
        {
          group: "edges",
          data: {
            id: handleId + "::guideSrc",
            source: handleId,
            target: sourceId,
            isGuide: true,
            isAnchor: false,
          },
        },
        {
          group: "edges",
          data: {
            id: handleId + "::guideTgt",
            source: handleId,
            target: targetId,
            isGuide: true,
            isAnchor: false,
          },
        },
      ]);
      this._activeHandleEdgeId = edge.id();
    }

    _repositionActiveHandle() {
      if (!this._activeHandleEdgeId) {
        return;
      }
      const edge = this.cy.getElementById(this._activeHandleEdgeId);
      const handle = this.cy.getElementById(
        this._handleIdFor(this._activeHandleEdgeId)
      );
      if (edge.length === 0 || handle.length === 0) {
        return;
      }
      const sourcePos = this.cy
        .getElementById(edge.data("source"))
        .position();
      const targetPos = this.cy
        .getElementById(edge.data("target"))
        .position();
      handle.position(
        PDACurveGeometry.handlePosition(
          sourcePos,
          targetPos,
          edge.data("controlPointDistance") || 0,
          edge.data("controlPointWeight") != null
            ? edge.data("controlPointWeight")
            : 0.5
        )
      );
    }

    _onHandleMoved(handleNode) {
      const edge = this.cy.getElementById(handleNode.data("forEdge"));
      if (edge.length === 0) {
        return;
      }
      const sourcePos = this.cy
        .getElementById(edge.data("source"))
        .position();
      const targetPos = this.cy
        .getElementById(edge.data("target"))
        .position();
      const curve = PDACurveGeometry.curveFromHandle(
        sourcePos,
        targetPos,
        handleNode.position()
      );
      edge.data("controlPointDistance", curve.controlPointDistance);
      edge.data("controlPointWeight", curve.controlPointWeight);
      edge.data("manualCurve", true);
    }

    resetEdgeCurve(edgeId) {
      const edge = this.cy.getElementById(edgeId);
      if (edge.length === 0) {
        throw new Error('No existe la transición "' + edgeId + '".');
      }
      edge.removeData("manualCurve");
      this._recomputeEdgeFanning();
      if (this._activeHandleEdgeId === edgeId) {
        this._refreshCurveHandle();
      }
      this._emitChange();
    }

    // -------------------------------------------------------------
    // Modo conectar
    // -------------------------------------------------------------
    enableConnectMode() {
      if (!this.eh) {
        return;
      }
      if (typeof this.eh.enable === "function") {
        this.eh.enable();
      }
      if (typeof this.eh.enableDrawMode === "function") {
        this.eh.enableDrawMode();
      }
    }

    disableConnectMode() {
      if (!this.eh) {
        return;
      }
      if (typeof this.eh.disableDrawMode === "function") {
        this.eh.disableDrawMode();
      }
      if (typeof this.eh.disable === "function") {
        this.eh.disable();
      }
    }

    _setupEdgehandles(userConfig) {
      if (typeof this.cy.edgehandles !== "function") {
        return;
      }

      const defaults = {
        canConnect: function (sourceNode, targetNode) {
          return (
            !sourceNode.data("isAnchor") &&
            !targetNode.data("isAnchor") &&
            !sourceNode.data("isHandle") &&
            !targetNode.data("isHandle")
          );
        },
        edgeParams: function () {
          return { data: {} };
        },
        hoverDelay: 150,
        snap: true,
      };

      this.eh = this.cy.edgehandles(Object.assign(defaults, userConfig));
      if (typeof this.eh.disable === "function") {
        this.eh.disable();
      }

      this.cy.on("ehcomplete", (event, sourceNode, targetNode, addedEdge) => {
        addedEdge.remove();

        const applyPayload = (payload) => {
          if (payload === null || payload === undefined) {
            return;
          }
          try {
            this.addTransition(sourceNode.id(), targetNode.id(), payload);
          } catch (err) {
            if (userConfig.onError) {
              userConfig.onError(err.message);
            } else {
              console.error("[FSM] " + err.message);
            }
          }
        };

        const result = userConfig.promptTransition
          ? userConfig.promptTransition(sourceNode.id(), targetNode.id())
          : null;

        resolveMaybePromise(result, applyPayload);
      });
    }

    // -------------------------------------------------------------
    // Eventos
    // -------------------------------------------------------------
    on(eventName, callback) {
      if (!this._listeners[eventName]) {
        this._listeners[eventName] = [];
      }
      this._listeners[eventName].push(callback);
    }

    off(eventName, callback) {
      if (!this._listeners[eventName]) {
        return;
      }
      this._listeners[eventName] = this._listeners[eventName].filter(
        function (listener) {
          return listener !== callback;
        }
      );
    }

    _emit(eventName, payload) {
      (this._listeners[eventName] || []).forEach(function (callback) {
        callback(payload);
      });
    }

    _emitChange() {
      this._emit("change", this.exportModel());
    }

    // -------------------------------------------------------------
    // Validaciones y estados
    // -------------------------------------------------------------
    _validateId(id) {
      if (typeof id !== "string" || id.trim() === "") {
        throw new Error("El identificador de estado no puede estar vacío.");
      }
      if (!FSMModel.ESTADO_PATTERN.test(id)) {
        throw new Error(
          'El estado "' +
            id +
            '" no es válido: usá identificadores alfanuméricos.'
        );
      }
      if (
        id.indexOf(RESERVED_PREFIX) === 0 ||
        id.indexOf(HANDLE_PREFIX) === 0
      ) {
        throw new Error("Ese prefijo está reservado internamente.");
      }
    }

    getTipo() {
      return this._tipo;
    }

    nextStateId() {
      const used = new Set();
      this.cy.nodes("[!isAnchor][!isHandle]").forEach(function (node) {
        used.add(node.id());
      });

      for (let index = 0; index < 26; index++) {
        const letter = String.fromCharCode(65 + index);
        if (!used.has(letter)) {
          return letter;
        }
      }
      for (let suffix = 1; suffix < 1000; suffix++) {
        for (let index = 0; index < 26; index++) {
          const candidate = String.fromCharCode(65 + index) + suffix;
          if (!used.has(candidate)) {
            return candidate;
          }
        }
      }
      throw new Error("No se pudo generar un identificador libre.");
    }

    addState(id, opts) {
      opts = opts || {};
      this._validateId(id);
      if (this.cy.getElementById(id).length > 0) {
        throw new Error('Ya existe un estado "' + id + '".');
      }

      let salida;
      if (this._tipo === "moore") {
        salida = normalizeSymbol(opts.salida, "salida");
      }

      const data = {
        id: id,
        label: FSMGraphModel.labelFor(this._tipo, id, salida),
        isInitial: false,
        isFinal: false,
        isAnchor: false,
      };
      if (this._tipo === "moore") {
        data.salida = salida;
      }

      this.cy.add({
        group: "nodes",
        data: data,
        position: this._newStatePosition(opts),
      });
      this._emitChange();
      return id;
    }

    _newStatePosition(opts) {
      if (opts.x != null && opts.y != null) {
        return { x: opts.x, y: opts.y };
      }

      const jitterX = (Math.random() - 0.5) * 60;
      const jitterY = (Math.random() - 0.5) * 60;

      if (this._interactive && this.cy.width() > 0 && this.cy.height() > 0) {
        const extent = this.cy.extent();
        return {
          x: (extent.x1 + extent.x2) / 2 + jitterX,
          y: (extent.y1 + extent.y2) / 2 + jitterY,
        };
      }

      return {
        x: Math.random() * 400 + 50,
        y: Math.random() * 300 + 50,
      };
    }

    removeState(id) {
      const node = this.cy.getElementById(id);
      if (
        node.length === 0 ||
        node.data("isAnchor") ||
        node.data("isHandle")
      ) {
        throw new Error('No existe el estado "' + id + '".');
      }
      this._removeAnchorFor(id);
      this.cy.remove(node);
      this._recomputeEdgeFanning();
      this._emitChange();
    }

    getStateData(id) {
      const node = this.cy.getElementById(id);
      if (node.length === 0) {
        return null;
      }
      return {
        id: node.id(),
        isInitial: !!node.data("isInitial"),
        isFinal: !!node.data("isFinal"),
        salida: node.data("salida"),
      };
    }

    toggleInitial(id) {
      const node = this.cy.getElementById(id);
      if (
        node.length === 0 ||
        node.data("isAnchor") ||
        node.data("isHandle")
      ) {
        throw new Error('No existe el estado "' + id + '".');
      }

      if (node.data("isInitial")) {
        this._clearInitial();
      } else {
        this._clearInitial();
        node.data("isInitial", true);
        this._addAnchorFor(id);
      }
      this._emitChange();
    }

    setInitial(id) {
      this._clearInitial();
      if (id != null) {
        const node = this.cy.getElementById(id);
        if (
          node.length === 0 ||
          node.data("isAnchor") ||
          node.data("isHandle")
        ) {
          throw new Error('No existe el estado "' + id + '".');
        }
        node.data("isInitial", true);
        this._addAnchorFor(id);
      }
      this._emitChange();
    }

    _clearInitial() {
      const self = this;
      this.cy.nodes("[!isAnchor][!isHandle]").forEach(function (node) {
        if (node.data("isInitial")) {
          node.data("isInitial", false);
          self._removeAnchorFor(node.id());
        }
      });
    }

    toggleFinal(id) {
      if (this._tipo !== "aceptor") {
        throw new Error(
          "Los estados finales sólo se usan en aceptores."
        );
      }
      const node = this.cy.getElementById(id);
      if (
        node.length === 0 ||
        node.data("isAnchor") ||
        node.data("isHandle")
      ) {
        throw new Error('No existe el estado "' + id + '".');
      }
      node.data("isFinal", !node.data("isFinal"));
      this._emitChange();
    }

    _addAnchorFor(stateId) {
      const anchorId = FSMGraphModel.anchorIdFor(stateId);
      if (this.cy.getElementById(anchorId).length > 0) {
        return;
      }
      const node = this.cy.getElementById(stateId);
      if (node.length === 0) {
        return;
      }
      const position = node.position();
      this.cy.add({
        group: "nodes",
        data: {
          id: anchorId,
          isAnchor: true,
          isInitial: false,
          isFinal: false,
        },
        position: {
          x: position.x - INITIAL_ARROW_DISTANCE,
          y: position.y,
        },
      });
    }

    _repositionAnchorFor(node) {
      if (!node.data("isInitial")) {
        return;
      }
      const anchor = this.cy.getElementById(
        FSMGraphModel.anchorIdFor(node.id())
      );
      if (anchor.length === 0) {
        return;
      }
      const position = node.position();
      anchor.position({
        x: position.x - INITIAL_ARROW_DISTANCE,
        y: position.y,
      });
    }

    _removeAnchorFor(stateId) {
      const anchor = this.cy.getElementById(
        FSMGraphModel.anchorIdFor(stateId)
      );
      if (anchor.length > 0) {
        this.cy.remove(anchor);
      }
    }

    // -------------------------------------------------------------
    // Transiciones
    // -------------------------------------------------------------
    _transitionExists(fromId, symbol, exceptEdgeId) {
      let exists = false;
      this.cy
        .edges("[!isAnchor][!isGuide]")
        .forEach(function (edge) {
          if (exists || edge.id() === exceptEdgeId) {
            return;
          }
          if (edge.data("source") !== fromId) {
            return;
          }
          if (edge.data("entrada") === symbol) {
            exists = true;
            return;
          }
          const symbols =
            edge.data("symbols") != null
              ? edge.data("symbols")
              : [edge.data("symbol")];
          if (symbols.indexOf(symbol) !== -1) {
            exists = true;
          }
        });
      return exists;
    }

    _duplicateMessage(fromId, symbol) {
      return (
        "Ya existe una transición desde " +
        fromId +
        " con la entrada " +
        symbol +
        ". Una máquina determinística no puede tener dos."
      );
    }

    addTransition(fromId, toId, payload) {
      const fromNode = this.cy.getElementById(fromId);
      const toNode = this.cy.getElementById(toId);
      if (fromNode.length === 0 || fromNode.data("isAnchor")) {
        throw new Error('No existe el estado origen "' + fromId + '".');
      }
      if (toNode.length === 0 || toNode.data("isAnchor")) {
        throw new Error('No existe el estado destino "' + toId + '".');
      }

      if (this._tipo === "mealy") {
        const entrada = normalizeSymbol(
          payload && payload.entrada,
          "entrada"
        );
        const salida = normalizeSymbol(payload && payload.salida, "salida");
        if (this._transitionExists(fromId, entrada, null)) {
          throw new Error(this._duplicateMessage(fromId, entrada));
        }
        const id = "e" + this._edgeCounter++;
        this.cy.add({
          group: "edges",
          data: {
            id: id,
            source: fromId,
            target: toId,
            entrada: entrada,
            salida: salida,
            symbol: entrada + "/" + salida,
            isMealy: true,
            isAnchor: false,
          },
        });
        this._recomputeEdgeFanning();
        this._emitChange();
        return id;
      }

      const symbols = normalizeSymbols(
        payload && payload.symbols != null ? payload.symbols : payload
      );

      if (this._tipo === "moore") {
        const self = this;
        symbols.forEach(function (symbol) {
          if (self._transitionExists(fromId, symbol, null)) {
            throw new Error(self._duplicateMessage(fromId, symbol));
          }
        });
      }

      let edge = null;
      this.cy
        .edges("[!isAnchor][!isGuide]")
        .forEach(function (candidate) {
          if (
            edge === null &&
            candidate.data("source") === fromId &&
            candidate.data("target") === toId
          ) {
            edge = candidate;
          }
        });

      if (edge) {
        const merged = FSMGraphModel.splitSymbols(edge.data("symbols"));
        symbols.forEach(function (symbol) {
          if (merged.indexOf(symbol) === -1) {
            merged.push(symbol);
          }
        });
        edge.data("symbols", merged);
        edge.data("symbol", merged.join(","));
        this._recomputeEdgeFanning();
        this._emitChange();
        return edge.id();
      }

      const id = "e" + this._edgeCounter++;
      this.cy.add({
        group: "edges",
        data: {
          id: id,
          source: fromId,
          target: toId,
          symbols: symbols,
          symbol: symbols.join(","),
          isAnchor: false,
        },
      });
      this._recomputeEdgeFanning();
      this._emitChange();
      return id;
    }

    removeTransition(edgeId) {
      const edge = this.cy.getElementById(edgeId);
      if (edge.length === 0 || edge.data("isGuide")) {
        throw new Error('No existe la transición "' + edgeId + '".');
      }
      this.cy.remove(edge);
      this._recomputeEdgeFanning();
      this._emitChange();
    }

    updateTransition(edgeId, payload) {
      const edge = this.cy.getElementById(edgeId);
      if (edge.length === 0 || edge.data("isGuide")) {
        throw new Error('No existe la transición "' + edgeId + '".');
      }

      const fromId = edge.data("source");

      if (this._tipo === "mealy") {
        const entrada = normalizeSymbol(
          payload && payload.entrada,
          "entrada"
        );
        const salida = normalizeSymbol(payload && payload.salida, "salida");
        if (this._transitionExists(fromId, entrada, edgeId)) {
          throw new Error(this._duplicateMessage(fromId, entrada));
        }
        edge.data("entrada", entrada);
        edge.data("salida", salida);
        edge.data("symbol", entrada + "/" + salida);
      } else {
        const symbols = normalizeSymbols(
          payload && payload.symbols != null ? payload.symbols : payload
        );
        if (this._tipo === "moore") {
          const self = this;
          symbols.forEach(function (symbol) {
            if (self._transitionExists(fromId, symbol, edgeId)) {
              throw new Error(self._duplicateMessage(fromId, symbol));
            }
          });
        }
        edge.data("symbols", symbols);
        edge.data("symbol", symbols.join(","));
      }

      this._recomputeEdgeFanning();
      this._emitChange();
    }

    _recomputeEdgeFanning() {
      const autoEdges = this.cy
        .edges("[!isAnchor][!isGuide]")
        .filter(function (edge) {
          return !edge.data("manualCurve");
        });
      const descriptors = autoEdges.map(function (edge) {
        return {
          id: edge.id(),
          source: edge.data("source"),
          target: edge.data("target"),
        };
      });
      const offsets = computeFanningOffsets(descriptors);
      autoEdges.forEach(function (edge) {
        const offset = offsets.get(edge.id());
        if (!offset) {
          return;
        }
        if (offset.loopAngle != null) {
          edge.data("loopAngle", offset.loopAngle);
        } else {
          edge.data("controlPointDistance", offset.controlPointDistance);
          edge.data("controlPointWeight", offset.controlPointWeight);
        }
      });
    }

    // -------------------------------------------------------------
    // Selección
    // -------------------------------------------------------------
    getSelectedStateId() {
      const selected = this.cy.nodes(
        "[!isAnchor][!isHandle]:selected"
      );
      return selected.length > 0 ? selected[0].id() : null;
    }

    getSelectedEdgeId() {
      const selected = this.cy.edges("[!isAnchor][!isGuide]:selected");
      return selected.length > 0 ? selected[0].id() : null;
    }

    // -------------------------------------------------------------
    // Carga / exportación
    // -------------------------------------------------------------
    setTipo(tipo) {
      if (FSMModel.TIPOS.indexOf(tipo) === -1) {
        throw new Error('El tipo de máquina "' + tipo + '" no es válido.');
      }
      this._tipo = tipo;
      this.clear();
    }

    loadModel(model) {
      this._tipo =
        FSMModel.TIPOS.indexOf(model.tipo) !== -1
          ? model.tipo
          : this._tipo;

      this.cy.elements().remove();
      this._activeHandleEdgeId = null;
      this._edgeCounter = 0;

      const elements = FSMGraphModel.modelToElements(model);
      this.cy.add(elements.nodes.concat(elements.edges));
      this._edgeCounter = elements.edges.length;

      if (this.cy.nodes("[!isAnchor][!isHandle]").length > 0) {
        this.cy.layout({ name: "circle", fit: true, padding: 40 }).run();
      }

      if (model.inicial != null) {
        this._addAnchorFor(model.inicial);
      }
      this._recomputeEdgeFanning();
      this._emitChange();
    }

    exportModel() {
      return FSMGraphModel.elementsToModel(this.cy, this._tipo);
    }

    fit() {
      this.cy.resize();
      this.cy.fit(undefined, 30);
    }

    clear() {
      this.cy.elements().remove();
      this._activeHandleEdgeId = null;
      this._edgeCounter = 0;
      this._emitChange();
    }

    destroy() {
      this.cy.destroy();
    }
  }

  FSMGraphEditor.computeFanningOffsets = computeFanningOffsets;
  FSMGraphEditor.styleFns = styleFns;
  FSMGraphEditor.buildStylesheet = buildStylesheet;
  FSMGraphEditor.normalizeSymbol = normalizeSymbol;
  FSMGraphEditor.normalizeSymbols = normalizeSymbols;
  FSMGraphEditor.resolveMaybePromise = resolveMaybePromise;
  FSMGraphEditor.INITIAL_ARROW_DISTANCE = INITIAL_ARROW_DISTANCE;

  return FSMGraphEditor;
});
