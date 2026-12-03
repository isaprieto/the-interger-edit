"use strict";

const IntegerEdit = (() => {
  const EPSILON = 1e-9;
  // Each row means a*x1 + b*x2 <= c.
  const constraints = [[5, 7, 40], [4, 2, 24], [-1, 0, 0], [0, -1, 0]];
  const objective = ([x, y]) => 8 * x + 11 * y;
  const integer = value => Math.abs(value - Math.round(value)) < EPSILON;
  const feasible = ([x, y], rows = constraints) =>
    rows.every(([a, b, c]) => a * x + b * y <= c + EPSILON);

  function solveLP(rows = constraints) {
    const vertices = [];
    for (const [i, [a, b, c]] of rows.entries()) {
      for (const [d, e, f] of rows.slice(i + 1)) {
        const determinant = a * e - b * d;
        if (Math.abs(determinant) < EPSILON) continue;
        const point = [(c * e - b * f) / determinant, (a * f - c * d) / determinant];
        if (feasible(point, rows) && !vertices.some(existing =>
          existing.every((value, index) => Math.abs(value - point[index]) < EPSILON))) {
          vertices.push(point);
        }
      }
    }

    if (!vertices.length) return null;
    const best = vertices.reduce((current, point) =>
      objective(point) > objective(current) + EPSILON ? point : current);
    return { point: best, value: objective(best), vertices };
  }

  function createSearch() {
    const nodes = [];
    const pending = [];
    let incumbent = null;
    let explored = 0;

    function add(parent, branch) {
      const node = {
        id: nodes.length + 1,
        branch,
        bounds: branch ? [...parent.bounds, branch] : [],
        children: [],
        status: "Pending",
        visit: null,
        incumbentBefore: null,
        lp: null,
      };
      nodes.push(node);
      if (parent) parent.children.push(node);
      return node;
    }

    const root = add(null, null);
    pending.push(root);

    function step() {
      const node = pending.pop();
      if (!node) return null;
      explored += 1;
      node.visit = explored;
      node.incumbentBefore = incumbent;
      node.lp = solveLP([...constraints, ...node.bounds.map(({ row }) => row)]);

      if (!node.lp) {
        node.status = "Infeasible";
      } else if (incumbent && node.lp.value <= incumbent.value + EPSILON) {
        node.status = "Pruned by bound";
      } else {
        const variable = node.lp.point.findIndex(value => !integer(value));
        if (variable === -1) {
          const point = node.lp.point.map(Math.round);
          incumbent = { point, value: objective(point), node: node.id };
          node.status = "Integer";
        } else {
          const value = node.lp.point[variable];
          const floor = Math.floor(value);
          const ceil = Math.ceil(value);
          const lower = add(node, {
            variable, symbol: "≤", limit: floor,
            row: variable === 0 ? [1, 0, floor] : [0, 1, floor],
          });
          const upper = add(node, {
            variable, symbol: "≥", limit: ceil,
            row: variable === 0 ? [-1, 0, -ceil] : [0, -1, -ceil],
          });
          node.status = "Branched";
          pending.push(upper, lower);
        }
      }
      return node;
    }

    return {
      root, nodes, step,
      get incumbent() { return incumbent; },
      get explored() { return explored; },
      get remaining() { return pending.length; },
    };
  }

  const plot = {
    left: 58, bottom: 490, scale: 68, maxX: 8, maxY: 6.5,
    toCanvas([x, y]) {
      return [this.left + this.scale * x, this.bottom - this.scale * y];
    },
  };

  return { constraints, objective, feasible, solveLP, createSearch, plot };
})();

if (typeof module !== "undefined") module.exports = IntegerEdit;
